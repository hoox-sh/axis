// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// This file is part of axis.
//
// axis is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// axis is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with axis.  If not, see <https://www.gnu.org/licenses/>.
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Apply stage 1 — run context + series alignment (F-25).
 *
 * Pure input shaping extracted from `runAndApplyInner`: which bars the engine
 * evaluates, which inputs/strategy overrides apply, and how the resulting
 * series map onto the chart axis (time-join for session/stream windows,
 * index tail-align fallback). No chart or store mutations here.
 *
 * @module indicators/apply-context
 */

import type { Bar } from '../store/types';
import type { RunOptions, RunResult } from './runner';
import { EDITOR_RUN_KEY, store } from '../store';
import { commitSeriesMap } from '../chart/commit-store';
// NOTE: single documented cycle — runner.ts owns these helpers and imports
// this stage module for orchestration. All cross-uses happen inside function
// bodies at call time (never during module evaluation), so ESM live bindings
// resolve safely under bun/vite/tsc.
import {
  alignSeriesMapToTimes,
  alignSeriesToTimes,
  extractShippedEngineTimes,
  extendSeriesToWindow,
  getOhlcvTimesForApply,
  missingChartTimes,
  resolveInputPrecedence,
  resolveOverlayFlag,
  resolveStrategyPrecedence,
  seriesWouldHideOnPrice,
  tailAlignSeriesMap,
  tailAlignSeriesToWindow,
} from './runner';
import type { PlotMetaEntry } from '../results/plot-visuals';
import {
  isBarcolorKind,
  isBgcolorKind,
  isFillKind,
  isOhlcPlotKind,
  isShapeKind,
  normalizePlotKind,
  splitSeriesByKind,
} from '../results/plot-visuals';
import {
  timesFromWindowAxis,
  timesFromWindowOnChart,
  windowAxisFromMeta,
} from '../results/window-axis';
import { resolveScriptDisplayName } from './run-target';
import { detectDeclaredOverlay, detectScriptKind } from './script-meta';
import { engineHoleTimes } from './engine-hole-guard';
import { appendLog } from '../store';

/**
 * The bars, input bag and strategy bag one run will use, captured before the
 * engine call so a later store replacement cannot desync the result.
 */
export interface ResolvedRunContext {
  ind:
    { inputValues?: Record<string, unknown>; strategyProps?: Record<string, unknown> } | undefined;
  inputs: Record<string, unknown> | undefined;
  strategyProps: Record<string, unknown>;
  bars: Bar[];
  chartTick: boolean;
}

/**
 * Resolve which bars/inputs/strategy overrides an evaluation uses.
 * Captured up front because `store.bars` can be replaced between capture and
 * evaluation (progressive slices, live appends).
 */
export function resolveRunContext(
  script: string,
  indicatorId: string | undefined,
  opts: RunOptions,
): ResolvedRunContext {
  void script;
  // Prefer explicit opts.inputs / strategyProps; else per-indicator saved; else editor.
  // Empty `{}` is "not provided" — never wipe saved Script Settings.
  const ind = indicatorId ? store.scripts.find((s) => s.id === indicatorId) : undefined;
  const inputs = resolveInputPrecedence(opts.inputs, ind?.inputValues, undefined, false);
  // Explicit bag for this script only — never fall through to editorStrategyProps
  const strategyProps =
    resolveStrategyPrecedence(
      opts.strategyProps,
      ind?.strategyProps,
      !opts.skipEditorDraft ? store.editorStrategyProps : undefined,
      { allowEditorDraft: !indicatorId },
    ) ?? {};
  // Capture the exact bars the engine will evaluate so the resulting series
  // align 1:1 with the time axis we build below. A live tick or a private
  // bar slice must not desync series from bars (see getOhlcvTimesForApply).
  const bars = (
    Array.isArray(opts.bars) && opts.bars.length ? opts.bars : store.bars || []
  ) as Bar[];
  // A live tick is only a chart-series tick when the caller did NOT override
  // the window. Record that here: by the time `runScript` runs, `store.bars`
  // may already be a different array (DSM progressive slices, live appends),
  // so comparing references down there misfires on every turbulent tick.
  const chartTick = opts.liveTick === true && !(Array.isArray(opts.bars) && opts.bars.length);
  return { ind, inputs, strategyProps, bars, chartTick };
}

/**
 * One run's series joined onto the chart axis, plus the routing decisions
 * (script name/type, overlay, alignment mode) the later stages need.
 */
export interface AlignedApplySeries {
  ohlcvTimes: number[];
  plotMeta: Record<string, PlotMetaEntry>;
  seriesMap: Record<string, unknown[] | (number | null)[]>;
  split: ReturnType<typeof splitSeriesByKind>;
  scriptName: string;
  scriptType: string;
  overlay: boolean;
  needsAlign: boolean;
  resultTimes: number[] | null;
  chartWindowBars: number;
  /**
   * Chart bar times the engine's axis skipped (an internal hole in the engine's
   * own series). The chart path breaks line plots there instead of letting
   * Lightweight Charts span the `na` rows with a straight connector.
   */
  gapTimes: number[];
  /**
   * The subset of {@link gapTimes} that sits **inside** the engine axis' own
   * span — a genuine hole, not a shorter window. The chart guard holds the last
   * good plots while such a run is repaired. `null` = the run shipped no
   * explicit bar axis, so a hole can be neither ruled in nor out.
   */
  holeTimes: number[] | null;
  /**
   * A session/stream run whose engine shipped no bar axis while its series
   * length disagrees with the chart window: a live push over a moved window
   * (gap fill, backfill, slide while the tab was idle), or any run whose
   * length misses the window by more than a few appended bars (a different
   * window, not a race). Index tail-pinning would shift stale values onto
   * new bars and LWC would span the `na` gap as a long diagonal — the apply
   * must be skipped instead so the last good plots stay on screen until a
   * full run with an axis arrives.
   */
  staleNoAxis: boolean;
}

/**
 * Join the engine's series onto the chart axis. Session-backed runs
 * (`meta.sessionVia` containing `session`) and stream-backed runs
 * (`stream-full` / `stream-delta`) evaluate a window that slides independently
 * of the local chart window, so join by bar time when the engine shipped its
 * axis. Equal-length series without an axis keep the index zip; a length
 * mismatch without an axis on a live push (`staleNoAxis`) must NOT tail-pin —
 * the caller skips the apply and keeps the last good plots. A length mismatch
 * with an axis (fresh `/run` vs a chart that grew DSM/forming bars) always
 * aligns so fills/lines/markers zip on the window.
 */
/**
 * Scripts already warned about a session run without an engine bar axis.
 *
 * A session/stream run whose engine ships no axis is tail-pinned onto the
 * chart; the warning must not repeat on every live tick.
 */
const noEngineAxisWarned = new Set<string>();
const staleSkipWarned = new Set<string>();

function warnOnceNoEngineAxis(scriptName: string): void {
  const key = String(scriptName || 'script');
  if (noEngineAxisWarned.has(key)) return;
  noEngineAxisWarned.add(key);
  appendLog(
    'warn',
    'Engine returned no bar axis for a session run — the series is pinned to the chart tail',
    'run',
  );
}

function warnOnceStaleSkip(scriptName: string): void {
  const key = String(scriptName || 'script');
  if (staleSkipWarned.has(key)) return;
  staleSkipWarned.add(key);
  appendLog(
    'warn',
    'Skipped a stale session apply (no bar axis over a moved window) — keeping last good plots',
    'run',
  );
}

/** @internal test helper — clear the warn-once registry. */
export function _resetNoEngineAxisWarnForTests(): void {
  noEngineAxisWarned.clear();
  staleSkipWarned.clear();
}

/**
 * Join a run's series onto the chart bar axis (apply stage 1).
 *
 * No chart or store mutation — the only side effects are Scriptlogs lines
 * (warn-once for the no-axis cases). Session/stream runs and any run whose
 * engine shipped a bar axis are joined by bar time; equal-length axis-less runs
 * keep the index zip; a shorter axis-less live push is tail-extended (or
 * head-padded when the gap is large), and a stale window is surfaced as
 * `staleNoAxis` so the caller can skip the apply and keep the last good plots.
 * Also resolves `overlay`, demoting an oscillator-scale series that would
 * vanish on the price pane unless the script explicitly declared `overlay=true`.
 *
 * @param script - Pine source, used to resolve the script's display name
 * @param result - the run payload to align
 * @param bars - the exact bars the engine evaluated
 * @param opts - silence flag, existing card name, and whether this is a live push
 * @returns the aligned series map plus the routing decisions
 */
export function alignApplySeries(
  script: string,
  result: RunResult,
  bars: Bar[],
  opts: {
    silent: boolean;
    existingName?: string;
    livePush?: boolean;
    /** Script id (or the editor slot) that owns the committed values. */
    owner?: string;
  },
): AlignedApplySeries {
  const ohlcvTimes = getOhlcvTimesForApply(bars);
  const plotMeta = {
    ...((result as { plot_meta?: Record<string, PlotMetaEntry> }).plot_meta || {}),
    ...((result.meta?.plot_meta || {}) as Record<string, PlotMetaEntry>),
  };
  const sessionVia = String(result.meta?.['sessionVia'] || '');
  // Stream-backed runs (`stream-full` / `stream-delta`) evaluate a window the
  // engine owns, exactly like session-backed runs — join by bar time.
  const sessionAligned = sessionVia.includes('session') || sessionVia.startsWith('stream-');
  const chartWindowBars = ohlcvTimes.length;
  const engineWindowBars = Number(result.meta?.['windowBars']);
  const engineClampedTail =
    Number.isFinite(engineWindowBars) &&
    engineWindowBars > 0 &&
    engineWindowBars !== chartWindowBars;
  const rawSeries = (result.series || {}) as Record<string, unknown[] | (number | null)[]>;
  let lengthMismatch = false;
  let seriesLen = 0;
  for (const arr of Object.values(rawSeries)) {
    if (Array.isArray(arr)) {
      if (arr.length > 0 && arr.length !== chartWindowBars) lengthMismatch = true;
      if (arr.length > seriesLen) seriesLen = arr.length;
    }
  }
  // The legacy `plots[]` fallback is zipped against the chart axis by index,
  // so a length mismatch there mis-plots **every** value (no error, no cue).
  if (!lengthMismatch && Array.isArray(result.plots) && result.plots.length) {
    if (result.plots.length !== chartWindowBars) lengthMismatch = true;
  }
  if (Array.isArray(result.plots) && result.plots.length > seriesLen) {
    seriesLen = result.plots.length;
  }
  /**
   * Tolerance for the fresh-run tail-pin: bars appended (or a forming bar
   * sliding in) while the engine evaluated shift lengths by a handful, and
   * pinning bridges those. Anything beyond it is a *different window*, not a
   * race — pinning would displace every value (a 9577-bar engine window
   * tail-pinned onto a 5000-bar chart shifts the whole overlay by 4577).
   */
  const PIN_TOLERANCE_BARS = 8;
  const grossMismatch =
    lengthMismatch && seriesLen > 0 && Math.abs(seriesLen - chartWindowBars) > PIN_TOLERANCE_BARS;
  const needsAlignBase = sessionAligned || engineClampedTail || lengthMismatch;
  // Always read the engine axis when it exists. A same-length series can still
  // cover a different window (session replica, or a slide that dropped the
  // head and appended a bar so length is unchanged). Checking only the last
  // stamp misses a head-shifted window whose tip happens to match.
  const shippedTimes = extractShippedEngineTimes(result);
  const engineTimes = shippedTimes ?? timesFromWindowAxis(windowAxisFromMeta(result.meta));
  const engineFirst = engineTimes?.length ? engineTimes[0]! : null;
  const engineLast = engineTimes?.length ? engineTimes[engineTimes.length - 1]! : null;
  const chartFirst = ohlcvTimes.length ? ohlcvTimes[0]! : null;
  const chartLast = ohlcvTimes.length ? ohlcvTimes[ohlcvTimes.length - 1]! : null;
  const windowMismatch =
    (engineLast != null && chartLast != null && engineLast !== chartLast) ||
    (engineFirst != null && chartFirst != null && engineFirst !== chartFirst);
  const needsAlign = needsAlignBase || windowMismatch;
  let resultTimes = needsAlign ? engineTimes : null;
  // Gappy 1m windows cannot reconstruct `t0+i·span`. Recover the evaluated
  // slice from the chart axis so apply time-joins instead of head-padding
  // (EMA crash sliding onto newer candles, phantom right margin).
  if (needsAlign && !resultTimes) {
    resultTimes = timesFromWindowOnChart(windowAxisFromMeta(result.meta), ohlcvTimes);
  }
  // A session/stream run whose engine shipped **no** bar axis cannot be
  // time-joined. On a **live push** over a *shorter* series than the chart,
  // tail-pin would misplace values (gap/slide diagonals) — skip and keep
  // last good plots until a full with an axis arrives.
  // When the engine series is **longer** than the chart (common: replica /
  // DSM holds 20k while the rolling window is 5k), tail-clamp is safe: take
  // the newest `chartWindowBars` values onto the painted tip. When it is
  // **shorter** (a 500-bar script snapshot on a 5000-bar rolling window), head
  // pad with `null` so the newest values land on the newest bars instead of
  // skipping the whole apply — that used to leave indicators frozen on every
  // live push (`skipped: 'stale-no-axis'`) until the snapshot outgrew the
  // window. `tailAlignSeriesMap` handles both directions.
  // Fresh full evaluations keep the small-mismatch tail-pin; gross shorter
  // or unknown windows still skip. Free-tier `windowBars` still clamps.
  const canTailClampLive = opts.livePush === true && lengthMismatch && chartWindowBars > 0;
  const staleNoAxis =
    sessionAligned &&
    !resultTimes &&
    lengthMismatch &&
    !engineClampedTail &&
    !canTailClampLive &&
    (opts.livePush === true || grossMismatch);
  // When the engine evaluated a shorter window than the chart (a new forming
  // bar arrived after evaluation), keep the series as a prefix and pad the
  // tip with null. Head-padding would slide every value onto a newer candle;
  // hold-forward would paint a stale tip and look like a few-bar lag.
  let seriesMap: Record<string, unknown[] | (number | null)[]>;
  if (staleNoAxis) {
    seriesMap = rawSeries;
  } else if (!needsAlign) {
    seriesMap = rawSeries;
  } else if (resultTimes) {
    // A free-tier `windowBars` clamp is newest-N, not a prefix of t0. Time-join
    // only when the axis length matches the series; otherwise tail-pin so the
    // newest values stay on the newest bars.
    if (engineClampedTail && seriesLen > 0 && resultTimes.length !== seriesLen) {
      seriesMap = tailAlignSeriesMap(rawSeries, chartWindowBars);
    } else {
      seriesMap = alignSeriesMapToTimes(rawSeries, resultTimes, ohlcvTimes);
    }
  } else if (!engineClampedTail && lengthMismatch) {
    // No engine axis. A bars-in /run is a prefix of the chart (candles that
    // arrived during eval, or applyRollingWindow vs store.bars). Keep the
    // prefix and null the unevaluated tip — never copy the last value forward.
    // Live session snapshots larger than 8 bars stay newest-N (maxGap=8).
    const maxGap = opts.livePush === true && sessionAligned ? 8 : Math.max(8, chartWindowBars);
    seriesMap = {};
    for (const [key, arr] of Object.entries(rawSeries)) {
      if (Array.isArray(arr) && arr.length < chartWindowBars) {
        seriesMap[key] = extendSeriesToWindow(arr, chartWindowBars, maxGap);
      } else if (Array.isArray(arr)) {
        seriesMap[key] = tailAlignSeriesToWindow(arr, chartWindowBars);
      } else {
        seriesMap[key] = arr;
      }
    }
  } else {
    seriesMap = tailAlignSeriesMap(rawSeries, chartWindowBars);
  }
  // When a named series ends in `na` (the backend evaluated history but not
  // the forming candle), fill that trailing run from the legacy `plots[]`
  // array, which the backend always ships complete. Series are head-padded
  // by `tailAlignSeriesMap` (`tailAlignSeriesToWindow`), so a short series
  // already keeps its newest value on the newest bar; this only fills an
  // explicit trailing `na`, never a positional shift.
  //
  // `plots[]` is a **single line** (the legacy first-plot payload), so it may
  // only back-fill that one line: a marker column (`plotshape` / `plotchar`)
  // uses `null` for "no marker", and filling it with the legacy line's price
  // values turned every empty cell truthy — a triangle on every bar. The same
  // applies to bgcolor/barcolor/fill/ohlc columns. With several line series
  // the array cannot be attributed to a specific plot, so skip the fill
  // rather than shift one plot's values onto another.
  if (result.plots && Array.isArray(result.plots) && result.plots.length > 0 && seriesMap) {
    const plotsAligned = !needsAlign
      ? result.plots
      : resultTimes
        ? alignSeriesToTimes(result.plots, resultTimes, ohlcvTimes)
        : tailAlignSeriesToWindow(result.plots, chartWindowBars);
    const lineKeys: string[] = [];
    for (const [key, arr] of Object.entries(seriesMap)) {
      if (!Array.isArray(arr)) continue;
      const kind = normalizePlotKind(plotMeta[key]?.kind);
      if (
        isShapeKind(kind) ||
        isBgcolorKind(kind) ||
        isBarcolorKind(kind) ||
        isFillKind(kind) ||
        isOhlcPlotKind(kind)
      ) {
        continue;
      }
      lineKeys.push(key);
    }
    if (lineKeys.length === 1) {
      const arr = seriesMap[lineKeys[0]!] as unknown[];
      for (let i = arr.length - 1; i >= 0; i--) {
        if (arr[i] == null || arr[i] === undefined) {
          const plotVal = plotsAligned[i];
          if (plotVal != null && Number.isFinite(plotVal)) {
            arr[i] = plotVal;
          } else {
            break;
          }
        }
      }
    }
  }
  // Commit-once: every bar behind the tip keeps the value the chart already
  // painted. Only the forming tip (and a bar never seen before) takes this
  // run's value. Plots, plotshape, bgcolor, fills and barcolor all derive from
  // these columns, so one merge here seals all of them.
  seriesMap = commitSeriesMap(
    `${store.symbol}|${store.interval}|${opts.owner ?? EDITOR_RUN_KEY}`,
    seriesMap,
    ohlcvTimes,
  );
  const split = splitSeriesByKind(seriesMap, plotMeta);
  // A session/stream run whose engine shipped **no** bar axis is tail-pinned
  // onto the chart only when the window is unchanged (see `staleNoAxis`).
  // An *unchanged* tick carries no series at all (the client reuses its cached
  // result), so there is nothing to pin — warning there was noise.
  const hasPaintableSeries =
    split.lines.length > 0 || (Array.isArray(result.plots) && result.plots.length > 0);
  if (sessionAligned && !resultTimes && !staleNoAxis && hasPaintableSeries) {
    warnOnceNoEngineAxis(resolveScriptDisplayName(script, undefined));
  } else if (staleNoAxis) {
    warnOnceStaleSkip(resolveScriptDisplayName(script, undefined));
  }
  if (engineClampedTail && !sessionAligned && !opts.silent) {
    appendLog(
      'info',
      `Engine bar cap: evaluated newest ${Math.round(engineWindowBars)} bars`,
      'run',
    );
  }

  // Line-like series only — bgcolor/plotshape handled below
  const seriesEntries = split.lines.map((e) => [e.key, e.values] as const);

  // Pine: indicator defaults overlay=false; strategy defaults overlay=true.
  // The script source wins over an engine that omits the flag (the server
  // WebSocket mapper used to drop `script_type`, and a blank type defaults to
  // the price pane). Explicit `overlay=false` in source is never coerced to
  // true, including when the series is still empty (guest 5000-bar cap retry).
  const overlayFlag = result.meta?.overlay as unknown;
  const declared = detectDeclaredOverlay(script);
  const engineType = scriptTypeOf(result);
  const sourceKind = detectScriptKind(script);
  const routedType = engineType || (sourceKind !== 'unknown' ? sourceKind : '');
  let overlay = declared == null ? resolveOverlayFlag(overlayFlag, routedType) : declared;
  const overlayExplicitTrue =
    declared === true ||
    (declared == null && (overlayFlag === true || overlayFlag === 1 || overlayFlag === 'true'));

  // Oscillator-scale plots (RSI, MACD, …) on the price pane are effectively
  // invisible (values ~0–100 vs BTC price). Auto-demote to a sub-pane UNLESS
  // the script explicitly asked for overlay=true (respect the author's intent).
  // Plots-only payloads (no line series yet) still count — that is the shape
  // a capped server run returns before series keys are filled.
  const hideProbe: ReadonlyArray<readonly [string, unknown[]]> = seriesEntries.length
    ? seriesEntries
    : [['plot', Array.isArray(result.plots) ? result.plots : []]];
  if (overlay && !overlayExplicitTrue && seriesWouldHideOnPrice(hideProbe, bars)) {
    overlay = false;
    if (!opts.silent) {
      appendLog(
        'info',
        'Plot scale ≪ price — showing in sub-pane (declare overlay=false for oscillators)',
        'plot',
      );
    }
  }

  const existingName = opts.existingName;
  const scriptName = resolveScriptDisplayName(
    script,
    result.meta?.script_name != null ? String(result.meta.script_name) : null,
    existingName,
  );
  return {
    ohlcvTimes,
    plotMeta,
    seriesMap,
    split,
    scriptName,
    scriptType: scriptTypeOf(result),
    overlay,
    needsAlign,
    resultTimes,
    chartWindowBars,
    gapTimes: staleNoAxis ? [] : missingChartTimes(ohlcvTimes, resultTimes),
    holeTimes: staleNoAxis || !shippedTimes ? null : engineHoleTimes(ohlcvTimes, shippedTimes),
    staleNoAxis,
  };
}

/**
 * Chart-guard preflight for a run that has **not** been aligned yet.
 *
 * Used before a run is published to Results / the Data Window so a withheld
 * run never lands there. Cheap: it only reads the run's shipped axis and the
 * cached chart axis — no series join, no commit.
 *
 * @param result the run payload
 * @param bars the bars the engine evaluated
 * @returns `[]` when the shipped axis is clean, the skipped chart times when it
 *   is holed, or `null` when the run shipped no explicit axis
 */
export function runHoleTimes(result: RunResult, bars: Bar[]): number[] | null {
  const shipped = extractShippedEngineTimes(result);
  if (!shipped) return null;
  return engineHoleTimes(getOhlcvTimesForApply(bars), shipped);
}

function scriptTypeOf(result: RunResult): string {
  return String(
    (result.meta as { script_type?: string } | undefined)?.script_type ||
      (result.meta as { kind?: string } | undefined)?.kind ||
      '',
  ).toLowerCase();
}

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
 * Apply stage 3 — chart mutations for overlay payloads (F-25).
 *
 * LWC series mutations extracted from `runAndApplyInner`: overlay lines,
 * OHLC overlays, badges, bgcolor bands, fills, shape markers, barcolors and
 * the non-overlay price-pane repair. {@link applyPlotsAndMarkers} paints
 * plots and markers in one `runApplyTransaction` commit (concept §5.5 / §6.1).
 *
 * @module indicators/apply-mutations
 */

import { appendLog, EDITOR_RUN_KEY, store } from '../store';
import { getActiveDrawingLayer } from '../chart/drawing-layer';
import { ensureScriptPaneLayer } from '../chart/manager-access';
import { getVisibleBars, isReplayActive } from '../chart/bar-replay';
import type { PaneManager } from '../chart/pane-manager';
import {
  barcolorSeriesToMap,
  bgcolorSeriesToHistogramData,
  plotDisplayHas,
  PLOT_DISPLAY,
  resolvePlotFillBands,
  shapeSeriesToMarkers,
  type PlotMetaEntry,
  type ShapeMarkerSpec,
} from '../results/plot-visuals';
import type { OverlayLine, OverlayOhlc } from './apply-overlays';
import type { splitSeriesByKind } from '../results/plot-visuals';
import { notePlotLengthSkew, noteSeriesPastTip, type SyncSampleOpts } from '../chart/v1/invariants';
import { extendSeriesToWindow } from './runner';
import { runApplyTransaction, type ApplyResult } from '../engine/v1/apply-transaction';
import {
  applyStrategyMarkers,
  buildStrategyMarkerPlan,
  type StrategyApplyContext,
  type StrategyMarkerPlan,
} from './apply-strategy';

/**
 * Inputs for the chart-mutation stage: the pane manager, the resolved
 * pane/overlay, the built overlay and split payloads, plot meta and series,
 * bar times, and the owner/silence/forceFull flags that scope every write.
 */
export interface ChartMutationContext {
  manager: PaneManager;
  paneId: string;
  overlay: boolean;
  overlayLines: OverlayLine[];
  overlayOhlc: OverlayOhlc[];
  split: ReturnType<typeof splitSeriesByKind>;
  plotMeta: Record<string, PlotMetaEntry>;
  seriesMap: Record<string, unknown[] | (number | null)[]>;
  ohlcvTimes: number[];
  silent: boolean;
  indicatorId: string | undefined;
  forceFull: boolean;
  /**
   * Chart bar times the engine's axis skipped (internal hole). Line plots break
   * their stroke there instead of spanning the `na` rows with a connector.
   */
  gapTimes?: readonly number[];
  /**
   * When true, skip `setShapeMarkers` so the caller can paint shapes in the
   * same apply transaction as plots (concept §5.5 / §6.1).
   */
  skipShapeMarkers?: boolean;
}

/** plotshape / plotchar markers. Pure — does not touch the chart. */
export function buildShapeMarkers(
  ctx: Pick<ChartMutationContext, 'split' | 'ohlcvTimes'>,
): ShapeMarkerSpec[] {
  return ctx.split.shapes
    .filter(({ meta }) => plotDisplayHas(meta.display, PLOT_DISPLAY.pane))
    .flatMap(({ key, values, meta }) =>
      shapeSeriesToMarkers(ctx.ohlcvTimes, values, meta, { idPrefix: key }),
    );
}

/**
 * Paint plotshape / plotchar markers under the script's owner id.
 *
 * Mutates the chart with one owner-scoped `setShapeMarkers` on the script pane
 * (`price` for overlay scripts). Called even with an empty list when the run
 * declared shape plots, so a condition that stopped firing clears its markers.
 *
 * @param ctx - manager, owner id, overlay flag, pane id, silence flag, split
 * @param markers - prebuilt markers from {@link buildShapeMarkers}
 */
export function applyShapeMarkers(
  ctx: Pick<
    ChartMutationContext,
    'manager' | 'indicatorId' | 'overlay' | 'paneId' | 'silent' | 'split'
  >,
  markers: ShapeMarkerSpec[],
): void {
  const shapeOwner = ctx.indicatorId ?? EDITOR_RUN_KEY;
  if (markers.length || ctx.split.shapes.length) {
    ctx.manager.setShapeMarkers(markers, shapeOwner, ctx.overlay ? 'price' : ctx.paneId);
  }
  if (markers.length && !ctx.silent) {
    appendLog('ok', `plotshape: ${markers.length} marker(s)`, 'plot');
  }
}

/** Inputs for {@link applyPlotsAndMarkers}: the mutation and strategy contexts. */
export type PlotsAndMarkersInput = {
  mutation: ChartMutationContext;
  strategy: StrategyApplyContext;
};

/**
 * One synchronous apply: build markers, then paint markers and plots in a
 * single `runApplyTransaction` commit.
 *
 * Marker setters run before plot `setData`/`update` so a throw in
 * `setShapeMarkers` / `setTradeMarkers` never leaves a new plot generation
 * on the chart. Overlay=false shapes need a plot series as host, so they
 * are re-applied once after plots.
 */
export function applyPlotsAndMarkers(input: PlotsAndMarkersInput): ApplyResult {
  let shapeMarkers: ShapeMarkerSpec[] = [];
  let strategyPlan: StrategyMarkerPlan | undefined;
  const mutation = input.mutation;
  const shapePane = mutation.overlay ? 'price' : mutation.paneId;
  return runApplyTransaction({
    lastSeq: 0,
    seq: null,
    steps: [
      () => {
        shapeMarkers = buildShapeMarkers(mutation);
      },
      () => {
        strategyPlan = buildStrategyMarkerPlan(input.strategy);
      },
    ],
    commit: () => {
      applyShapeMarkers(mutation, shapeMarkers);
      applyStrategyMarkers(input.strategy, strategyPlan);
      applyChartMutations({ ...mutation, skipShapeMarkers: true });
      if (shapePane !== 'price' && (shapeMarkers.length || mutation.split.shapes.length)) {
        applyShapeMarkers(mutation, shapeMarkers);
      }
    },
  });
}

function lastFiniteTime(values: readonly number[]): number | null {
  for (let i = values.length - 1; i >= 0; i--) {
    const value = values[i];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
}

function lastOverlayTimes(ctx: ChartMutationContext): number[] {
  const times: number[] = [];
  const pushLast = (rows: readonly { time: number }[] | undefined) => {
    if (!rows?.length) return;
    for (let i = rows.length - 1; i >= 0; i--) {
      const time = rows[i]?.time;
      if (typeof time === 'number' && Number.isFinite(time)) {
        times.push(time);
        return;
      }
    }
  };
  for (const line of ctx.overlayLines) pushLast(line.data);
  for (const ohlc of ctx.overlayOhlc) pushLast(ohlc.data);
  return times;
}

/**
 * Paint every non-line artifact for this run and repair pane ownership.
 *
 * Mutates the chart: syncs overlay lines and OHLC, bgcolor bands, `fill` bands,
 * barcolor tints, shape markers (unless `skipShapeMarkers`) and corner badges;
 * audits plot-length and time-axis parity; and drops this owner's leftover
 * series from the price pane when the script is not an overlay. Optional manager
 * features (`syncOverlayOhlc`, `refreshBadges`, `applyBarColors`, …) are
 * guarded, but the core `syncOverlayLines` / `syncBgcolorBands` calls are not —
 * callers keep their own try/catch around this stage.
 *
 * @param ctx - payloads plus the owner/silence/forceFull flags to paint under
 * @param sample - sampling hooks for the parity warnings (defaults to DEV)
 */
export function applyChartMutations(ctx: ChartMutationContext, sample?: SyncSampleOpts): void {
  const plotLengths: number[] = [];
  for (const column of Object.values(ctx.seriesMap)) {
    if (Array.isArray(column)) plotLengths.push(column.length);
  }
  const sampleOpts: SyncSampleOpts = {
    dev: sample?.dev ?? (typeof import.meta !== 'undefined' && import.meta.env?.DEV === true),
    rand: sample?.rand,
    warn: sample?.warn,
  };
  notePlotLengthSkew(ctx.ohlcvTimes.length, plotLengths, sampleOpts);
  const seriesTimes = lastOverlayTimes(ctx);
  if (seriesTimes.length) {
    noteSeriesPastTip(lastFiniteTime(ctx.ohlcvTimes), seriesTimes, sampleOpts);
  }
  const overlayOwner = {
    ownerId: ctx.indicatorId ?? EDITOR_RUN_KEY,
    forceFull: ctx.forceFull,
    gapTimes: ctx.gapTimes,
  };
  ctx.manager.syncOverlayLines(ctx.paneId, ctx.overlayLines, overlayOwner);
  // plotbar / plotcandle OHLC overlays (empty list clears this owner’s OHLC)
  if (typeof ctx.manager.syncOverlayOhlc === 'function') {
    ctx.manager.syncOverlayOhlc(ctx.paneId, ctx.overlayOhlc, overlayOwner);
  }
  if (ctx.overlayOhlc.length && !ctx.silent) {
    appendLog(
      'ok',
      `plot OHLC: ${ctx.overlayOhlc.map((o) => `${o.name}(${o.kind})`).join(', ')}`,
      'plot',
    );
  }
  // Refresh corner badges (name + settings / eye / re-run / remove)
  try {
    ctx.manager.refreshBadges?.(ctx.paneId);
    if (ctx.paneId !== 'price') ctx.manager.refreshBadges?.('price');
  } catch {
    /* badges optional */
  }

  // bgcolor → histogram underlay on the script pane (price when overlay)
  const bgBands = ctx.split.bgcolors
    .filter(({ meta }) => plotDisplayHas(meta.display, PLOT_DISPLAY.pane))
    .map(({ key, values, meta }) => ({
      name: key,
      title: meta.title || key,
      data: bgcolorSeriesToHistogramData(ctx.ohlcvTimes, values, meta.color),
    }))
    .filter((b) => b.data.length > 0);
  ctx.manager.syncBgcolorBands(bgBands, {
    ...overlayOwner,
    paneId: ctx.overlay ? 'price' : ctx.paneId,
  });
  if (bgBands.length && !ctx.silent) {
    appendLog('ok', `bgcolor: ${bgBands.length} band series`, 'plot');
  }

  // fill(plot1, plot2, color=…) → SVG band on the script pane (price when overlay)
  const fillBands = resolvePlotFillBands(ctx.seriesMap, ctx.plotMeta).filter((f) =>
    plotDisplayHas(ctx.plotMeta[f.name]?.display, PLOT_DISPLAY.pane),
  );
  try {
    const priceLayer = getActiveDrawingLayer();
    const paneLayer =
      !ctx.overlay && ctx.paneId !== 'price' ? ensureScriptPaneLayer(ctx.paneId) : undefined;
    const layer = paneLayer ?? priceLayer;
    // The non-target layer may still hold this owner's fills from a prior
    // ctx.overlay toggle — clear it so fills don't duplicate / stay stale.
    const other = paneLayer ? priceLayer : undefined;
    if (other && other !== layer) {
      try {
        other.clearPlotFills?.(ctx.indicatorId ?? EDITOR_RUN_KEY);
      } catch {
        /* optional */
      }
    }
    if (layer?.setPlotFills) {
      if (fillBands.length) {
        let keepCount = ctx.ohlcvTimes.length;
        if (isReplayActive()) {
          const visible = getVisibleBars(store.bars || []);
          const cutoff = visible.length ? Number(visible[visible.length - 1]?.time) : Number.NaN;
          if (Number.isFinite(cutoff)) {
            keepCount = 0;
            while (keepCount < ctx.ohlcvTimes.length) {
              const t = Number(ctx.ohlcvTimes[keepCount]);
              if (!Number.isFinite(t) || t > cutoff) break;
              keepCount += 1;
            }
          }
        }
        const times: number[] = new Array(keepCount);
        let tn = 0;
        for (let i = 0; i < keepCount; i++) {
          const t = ctx.ohlcvTimes[i];
          const n = typeof t === 'number' ? t : Number(t);
          if (!Number.isFinite(n)) continue;
          times[tn++] = n > 1e12 ? Math.floor(n / 1000) : Math.floor(n);
        }
        times.length = tn;
        const axisLen = times.length;
        layer.setPlotFills(
          fillBands.map((f) => {
            const upper = keepCount < f.upper.length ? f.upper.slice(0, keepCount) : f.upper;
            const lower = keepCount < f.lower.length ? f.lower.slice(0, keepCount) : f.lower;
            const colors =
              f.colors && keepCount < f.colors.length ? f.colors.slice(0, keepCount) : f.colors;
            return {
              name: f.name,
              times,
              // Keep a short band as a prefix; null the unevaluated tip. Tail-pin
              // head-pads and slides the cloud; hold-forward paints a stale tip.
              upper: extendSeriesToWindow(upper, axisLen) as (number | null)[],
              lower: extendSeriesToWindow(lower, axisLen) as (number | null)[],
              colors: colors
                ? (extendSeriesToWindow(colors, axisLen) as (string | null)[])
                : colors,
              color: f.color,
              plot1: f.plot1,
              plot2: f.plot2,
            };
          }),
          ctx.indicatorId ?? EDITOR_RUN_KEY,
        );
        if (!ctx.silent) {
          appendLog(
            'ok',
            `fill: ${fillBands.map((f) => `${f.name}(${f.plot1}↔${f.plot2})`).join(', ')}`,
            'plot',
          );
        }
      } else if (!ctx.silent) {
        // Live/silent stream frames often omit fill plot_meta; clearing here
        // erased Donchian (and other channel) bands after the first tip paint.
        // Non-silent runs still clear so a script that dropped fill() updates.
        layer.clearPlotFills?.(ctx.indicatorId ?? EDITOR_RUN_KEY);
      }
    }
  } catch {
    /* drawing layer optional in tests */
  }

  if (!ctx.skipShapeMarkers) {
    applyShapeMarkers(ctx, buildShapeMarkers(ctx));
  }

  // barcolor() → tint price candles (LWC per-bar color fields).
  // Last script with barcolor wins; runs without barcolor do not clear
  // (history reload / clearChartScriptState clears via clearBarColors).
  try {
    if (ctx.split.barcolors?.length) {
      const paneBarcolors = ctx.split.barcolors.filter(({ meta }) =>
        plotDisplayHas(meta?.display, PLOT_DISPLAY.pane),
      );
      const colorMap = barcolorSeriesToMap(ctx.ohlcvTimes, paneBarcolors);
      const n = ctx.manager.applyBarColors?.(colorMap, ctx.indicatorId ?? EDITOR_RUN_KEY) ?? 0;
      if (n > 0 && !ctx.silent) {
        appendLog('ok', `barcolor: ${n} bar(s) tinted`, 'plot');
      }
    }
  } catch {
    /* barcolor optional on older managers */
  }

  // Non-overlay scripts must not leave series on the price pane
  // (legacy unowned + this owner’s keys from a prior ctx.overlay=true run)
  if (!ctx.overlay && ctx.paneId !== 'price') {
    const owner = ctx.indicatorId ?? EDITOR_RUN_KEY;
    try {
      ctx.manager.removeOverlaysForOwner?.('price', owner, { keepMarkers: true });
      // Also drop legacy unowned keys for these plot names
      const pricePane = ctx.manager.getPane('price');
      if (pricePane) {
        for (const line of ctx.overlayLines) {
          const key = `ctx.overlay_${line.name}`;
          if (pricePane.series[key]) {
            try {
              pricePane.chart.removeSeries(pricePane.series[key]);
            } catch {
              /* ignore */
            }
            delete pricePane.series[key];
          }
        }
        for (const o of ctx.overlayOhlc) {
          const key = `ctx.overlay_ohlc_${o.name}`;
          if (pricePane.series[key]) {
            try {
              pricePane.chart.removeSeries(pricePane.series[key]);
            } catch {
              /* ignore */
            }
            delete pricePane.series[key];
          }
        }
      }
    } catch {
      /* ctx.manager optional */
    }
  }

  auditChartTimeParity(ctx.manager);
}

/**
 * Report series whose bar times diverge from the candle axis.
 *
 * The library's shared time scale is the union of every series' rows, so a
 * co-painted series that holds a bar the candles do not have makes the
 * renderer fail with `Value is null` — with no clue about which series did
 * it. The audit names it. Throttled per issue so a persistent divergence
 * cannot flood the log.
 */
const parityReported = new Map<string, number>();

function auditChartTimeParity(manager: PaneManager): void {
  let issues: string[] = [];
  try {
    issues = manager.auditTimeParity?.() ?? [];
  } catch {
    return;
  }
  if (!issues.length) return;
  const now = Date.now();
  for (const issue of issues) {
    const last = parityReported.get(issue) ?? 0;
    if (now - last < 30_000) continue;
    parityReported.set(issue, now);
    appendLog('warn', `time axis drift: ${issue}`, 'chart');
  }
}

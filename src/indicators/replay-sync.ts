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
 * Bar-replay script sync — repaint active indicators/strategies for the
 * visible replay prefix (and restore the full history on exit).
 *
 * The replay state machine only clips the OHLCV series. Applied scripts keep
 * their full-history `store.runResults` payload; this module paints a
 * **clipped copy** of that payload through the normal apply pipeline whenever
 * the replay prefix changes, without mutating the stored run result, engine
 * cache, or engine-hole guard. Exiting replay repaints the unclipped stored
 * payload so the full-history paint is restored exactly.
 *
 * @module indicators/replay-sync
 */

import { store } from '../store';
import type { Bar, Indicator } from '../store/types';
import { normalizeBarTime } from '../data/parse-bars';
import {
  type RunWindowAxis,
  WINDOW_AXIS_KEYS,
  axisStamp,
  looksLikeBarIndex,
  timeForBarIndex,
  timesFromWindowAxis,
  windowAxisFromBars,
  windowAxisFromMeta,
} from '../results/window-axis';
import { orderIndicatorsByPlotDeps } from '../results/plot-sources';
import { extractShippedEngineTimes } from './run-helpers';
import { detectScriptKind } from './script-meta';
import type { RunResult } from './runner';

type PaintMode = 'clip' | 'full';

let lastPaintSig = '';
let paintGen = 0;

/** @internal test helper — forget the last painted replay prefix. */
export function _resetReplaySyncForTests(): void {
  lastPaintSig = '';
  paintGen += 1;
}

function maxSeriesLen(result: RunResult): number {
  let n = Array.isArray(result.plots) ? result.plots.length : 0;
  const series = (result.series || {}) as Record<string, unknown>;
  for (const v of Object.values(series)) {
    if (Array.isArray(v) && v.length > n) n = v.length;
  }
  return n;
}

function sliceColumn(values: unknown, keep: number): unknown {
  return Array.isArray(values) ? values.slice(0, keep) : values;
}

function eventTime(ev: Record<string, unknown>): number | null {
  return normalizeBarTime(ev['bar_time']) ?? normalizeBarTime(ev['time']);
}

/**
 * True when an event cannot be placed at or before the replay cutoff.
 * Absolute time wins; bare `bar_index` resolves through the run's own axis.
 */
function eventIsFuture(
  ev: unknown,
  axis: RunWindowAxis | null,
  cutoff: number,
  keep: number,
  prefixLen: number,
): boolean {
  if (!ev || typeof ev !== 'object') return false;
  const rec = ev as Record<string, unknown>;
  const t = eventTime(rec);
  if (t != null) return t > cutoff;
  const rawIndex = rec['bar_index'];
  if (rawIndex == null || rawIndex === '') return false;
  const idx = Number(rawIndex);
  if (!Number.isFinite(idx)) return false;
  if (axis) {
    const at = timeForBarIndex(axis, idx);
    if (at != null) return at > cutoff;
    if (looksLikeBarIndex(idx, axis)) return idx >= keep;
    return idx >= keep;
  }
  return idx >= (keep > 0 ? keep : prefixLen);
}

function drawingIsFuture(
  item: unknown,
  axis: RunWindowAxis | null,
  cutoff: number,
  keep: number,
): boolean {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  const rawValues: unknown[] = [];
  for (const key of [
    't1',
    't2',
    't3',
    't4',
    'time',
    'x1',
    'x2',
    'left',
    'right',
    'bar',
    'bar_index',
  ]) {
    if (key in rec) rawValues.push(rec[key]);
  }
  const points = rec['points'] ?? rec['pts'];
  if (Array.isArray(points)) {
    for (const p of points) {
      if (p && typeof p === 'object') {
        const pr = p as Record<string, unknown>;
        rawValues.push(pr['time'] ?? pr['t'] ?? pr['x'] ?? pr['index']);
      }
    }
  }
  const times: number[] = [];
  let unresolvedIndexFuture = false;
  for (const raw of rawValues) {
    if (raw == null || raw === '') continue;
    if (axis && looksLikeBarIndex(raw, axis)) {
      const t = timeForBarIndex(axis, raw);
      if (t != null) times.push(t);
      else if (Number(raw) >= keep) unresolvedIndexFuture = true;
      continue;
    }
    const t = normalizeBarTime(raw);
    if (t != null) times.push(t);
  }
  if (times.length) return times.every((t) => t > cutoff);
  return unresolvedIndexFuture;
}

/**
 * Clip a full-history run result to the replay prefix (by bar time).
 *
 * Series/plots columns are sliced to the prefix axis; strategy events and
 * drawings anchored after the cursor are dropped; the result's window stamp
 * (`windowT0`/`windowSpan`/`windowCount`/`windowUniform`) and bar axis are
 * rewritten for the clipped window. The input result is never mutated.
 */
export function clipRunResultToPrefix(
  result: RunResult,
  prefixBars: readonly Bar[],
  fullBars?: readonly Bar[],
): RunResult {
  if (!prefixBars.length) return result;
  const cutoff = Number(prefixBars[prefixBars.length - 1]?.time);
  if (!Number.isFinite(cutoff)) return result;

  const metaAxis = windowAxisFromMeta(result.meta);
  const explicitTimes = extractShippedEngineTimes(result);
  const stampTimes = metaAxis ? timesFromWindowAxis(metaAxis) : null;
  let axisTimes: number[] | null = explicitTimes ?? stampTimes;
  const maxLen = maxSeriesLen(result);

  if ((!axisTimes || !axisTimes.length) && fullBars?.length && maxLen > 0) {
    // No axis: the result series is tail-aligned to the chart window.
    const start = Math.max(0, fullBars.length - maxLen);
    const times: number[] = [];
    for (let i = start; i < fullBars.length; i++) {
      const t = Number(fullBars[i]?.time);
      if (Number.isFinite(t)) times.push(t);
    }
    if (times.length) axisTimes = times;
  }

  let keep = 0;
  if (axisTimes?.length) {
    for (let i = 0; i < axisTimes.length; i++) {
      const t = Number(axisTimes[i]);
      if (!Number.isFinite(t) || t > cutoff) break;
      keep = i + 1;
    }
  } else {
    keep = Math.min(maxLen, prefixBars.length);
  }

  const newAxisTimes = axisTimes ? axisTimes.slice(0, keep) : null;
  const newSeries: Record<string, unknown> = {};
  for (const [key, column] of Object.entries((result.series || {}) as Record<string, unknown>)) {
    newSeries[key] = sliceColumn(column, keep);
  }
  const plots = Array.isArray(result.plots) ? result.plots.slice(0, keep) : result.plots;

  const axisForEvents: RunWindowAxis | null = axisTimes?.length
    ? windowAxisFromBars(axisTimes.map((time) => ({ time })))
    : metaAxis;
  const events = Array.isArray(result.events)
    ? result.events.filter(
        (ev) => !eventIsFuture(ev, axisForEvents, cutoff, keep, prefixBars.length),
      )
    : result.events;

  const rawDrawings = (result as RunResult & { drawings?: unknown[] }).drawings;
  const drawings = Array.isArray(rawDrawings)
    ? rawDrawings.filter((d) => !drawingIsFuture(d, axisForEvents, cutoff, keep))
    : rawDrawings;

  const newMeta: Record<string, unknown> = { ...(result.meta ?? {}) };
  for (const key of Object.values(WINDOW_AXIS_KEYS)) delete newMeta[key];
  const clippedAxis = newAxisTimes?.length
    ? windowAxisFromBars(newAxisTimes.map((time) => ({ time })))
    : null;
  Object.assign(newMeta, axisStamp(clippedAxis));

  const axisListKeys = ['engineTimes', 'times', 'bar_times', 'barTimes'] as const;
  for (const key of axisListKeys) {
    if (key in newMeta) newMeta[key] = newAxisTimes ?? [];
  }
  // Always stamp the clipped axis explicitly so the apply stage joins against
  // the prefix, not the stored full-history window.
  newMeta['engineTimes'] = newAxisTimes ?? [];
  if ('windowBars' in newMeta) newMeta['windowBars'] = newAxisTimes?.length ?? 0;
  if (typeof newMeta['count'] === 'number') newMeta['count'] = newAxisTimes?.length ?? 0;

  const out: RunResult & { drawings?: unknown[] } = {
    ...result,
    series: newSeries as RunResult['series'],
    plots: plots as RunResult['plots'],
    events,
    meta: newMeta,
  };
  const outRec = out as unknown as Record<string, unknown>;
  if (Array.isArray((result as { bar_times?: unknown }).bar_times)) {
    outRec['bar_times'] = newAxisTimes ?? [];
  }
  if (Array.isArray((result as { times?: unknown }).times)) {
    outRec['times'] = newAxisTimes ?? [];
  }
  if (Array.isArray((result as { barTimes?: unknown }).barTimes)) {
    outRec['barTimes'] = newAxisTimes ?? [];
  }
  if (drawings !== undefined) out.drawings = drawings;
  return out;
}

/** Visible applied scripts in plot-dependency order. */
function visibleScripts(): Indicator[] {
  const list = (store.scripts || []).filter((s) => {
    if (!s?.id || !s.visible) return false;
    if (!String(s.code || '').trim()) return false;
    if (detectScriptKind(s.code) === 'library') return false;
    return true;
  });
  return orderIndicatorsByPlotDeps(list);
}

function scriptSignature(scripts: Indicator[]): string {
  return scripts.map((s) => `${s.id}:${s.code}`).join('\u0000');
}

/** Stored full-history result for a script, or a cache-backed fallback. */
function storedResultFor(script: Indicator): RunResult | null {
  const results = (store.runResults ?? {}) as Record<string, RunResult | undefined>;
  const full = results[script.id];
  if (full && typeof full === 'object' && full.status !== 'error') return full;

  const cache = (store.indicatorSeries ?? {})[script.id];
  if (!cache || !cache.series || !Object.keys(cache.series).length) return null;
  const series = cache.series as Record<string, unknown[]>;
  const firstKey = Object.keys(series)[0]!;
  const times =
    Array.isArray(cache.times) && cache.times.length
      ? cache.times
      : (store.bars || []).map((b) => Number(b.time)).filter((t) => Number.isFinite(t));
  const kind = detectScriptKind(script.code);
  return {
    status: 'success',
    plots: (series[firstKey] as (number | null)[]) ?? [],
    series: series as RunResult['series'],
    events: [],
    ...(times.length ? { bar_times: times } : {}),
    meta: {
      overlay: script.paneId === 'price',
      script_type: kind,
      script_name: cache.name ?? script.name,
      sessionVia: 'replay-cache',
      ...(times.length ? axisStamp(windowAxisFromBars(times.map((time) => ({ time })))) : {}),
    },
  } as RunResult;
}

async function paintScripts(
  barsForPaint: Bar[],
  mode: PaintMode,
  opts?: { force?: boolean },
): Promise<number> {
  const scripts = visibleScripts();
  if (!scripts.length) {
    lastPaintSig = '';
    return 0;
  }
  if (!barsForPaint.length) return 0;

  const fullBars = (store.bars?.length ? store.bars : barsForPaint) as Bar[];
  const first = Number(barsForPaint[0]?.time);
  const last = Number(barsForPaint[barsForPaint.length - 1]?.time);
  const sig = [
    mode,
    store.symbol,
    store.interval,
    store.exchange,
    store.chartDataGen,
    barsForPaint.length,
    first,
    last,
    scriptSignature(scripts),
  ].join('|');
  if (!opts?.force && sig === lastPaintSig) return 0;
  lastPaintSig = sig;
  const gen = ++paintGen;

  let applyPrecomputedChart: typeof import('./apply-live').applyPrecomputedChart;
  try {
    ({ applyPrecomputedChart } = await import('./apply-live'));
  } catch {
    if (gen === paintGen) lastPaintSig = '';
    return 0;
  }
  if (gen !== paintGen) return 0;

  let painted = 0;
  for (const script of scripts) {
    if (gen !== paintGen) break;
    if (script.visible === false) continue;
    const fullResult = storedResultFor(script);
    if (!fullResult) continue;
    const result =
      mode === 'clip' ? clipRunResultToPrefix(fullResult, barsForPaint, fullBars) : fullResult;
    try {
      const out = applyPrecomputedChart(script.code, script.id, result, barsForPaint, {
        silent: true,
        liveTick: false,
        replayPaint: true,
      });
      if (out && out.status !== 'error') painted += 1;
    } catch {
      /* one script's paint failure must not abort replay sync */
    }
  }
  return painted;
}

/**
 * Repaint every visible indicator/strategy for the visible replay prefix.
 * Clips stored full-history results by bar time (no future plots/trades) and
 * never writes back to the store / run cache / engine-hole guard.
 */
export function paintReplayScripts(
  prefixBars: readonly Bar[],
  opts?: { force?: boolean },
): Promise<number> {
  return paintScripts(prefixBars as Bar[], 'clip', opts);
}

/**
 * Restore the full-history indicator/strategy paint after leaving replay.
 * Repaints the stored full-history results (not a replay-clipped copy).
 */
export function restoreReplayScripts(
  fullBars?: readonly Bar[],
  opts?: { force?: boolean },
): Promise<number> {
  const bars = (fullBars?.length ? fullBars : store.bars) as Bar[];
  return paintScripts(bars as Bar[], 'full', opts);
}

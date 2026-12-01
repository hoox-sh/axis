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
 * Pure helpers for the indicator run pipeline: defensive engine payload
 * parsing, user-readable transport errors, and concurrent-run epochs.
 *
 * Chart mutation stays in {@link indicators/runner}; this module never
 * touches the store or Lightweight Charts.
 *
 * @module indicators/run-helpers
 */

import type { RunResult as EngineRunResult } from '../plugins/types';
import { isAbortLike, isTimeoutLike } from '../utils/errors';
import { normalizeBarTime } from '../data/parse-bars';
import {
  type RunWindowAxis,
  timeForBarIndex,
  timesFromWindowAxis,
  windowAxisFromMeta,
} from '../results/window-axis';

/** Engine result with `series` / `plots` / `events` always present. */
export type NormalizedRunResult = EngineRunResult & {
  series: Record<string, (number | string | null)[]>;
  plots: (number | null)[];
  events: NonNullable<EngineRunResult['events']>;
  /** Pine `alert()` / `alertcondition()` firings (interpret). */
  alerts?: Array<Record<string, unknown>>;
  alert_conditions?: Array<Record<string, unknown>>;
};

/**
 * Chart bar times the engine's bar axis does **not** cover.
 *
 * The engine can evaluate a window with an internal hole (its own bar series
 * is missing minutes). `alignSeriesToTimes` then emits a Pine `na` for every
 * chart bar the axis skips, and Lightweight Charts spans those `na` rows with a
 * straight connector — a diagonal drawn through bars the script never had.
 * Returning the missing times lets the chart path break the stroke there
 * instead of inventing a segment.
 *
 * A window that misses most of the chart is a different failure (a stale or
 * foreign window the apply already skips / tail-pins), so it is not reported as
 * a per-bar gap.
 *
 * @param chartTimes candle axis (unix seconds, oldest → newest)
 * @param engineTimes the run's own bar axis, when it shipped one
 * @returns times present on the chart but absent from the engine axis
 */
export function missingChartTimes(
  chartTimes: readonly number[],
  engineTimes: readonly unknown[] | null | undefined,
): number[] {
  if (!chartTimes?.length || !engineTimes?.length) return [];
  const have = new Set<number>();
  for (const t of engineTimes) {
    const n = Number(t);
    if (Number.isFinite(n)) have.add(n);
  }
  if (!have.size) return [];
  const missing: number[] = [];
  for (const t of chartTimes) {
    const n = Number(t);
    if (!Number.isFinite(n)) continue;
    if (!have.has(n)) missing.push(n);
  }
  if (!missing.length || missing.length > chartTimes.length * 0.5) return [];
  return missing;
}

// ── Plot sample / time coercion ─────────────────────────────────────

/**
 * Coerce a single plot sample to a finite number, or null (Pine `na`).
 * Accepts numbers, numeric strings; rejects NaN / ±Infinity / "na" / objects.
 */
export function coercePlotSample(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean') return null;
  if (typeof v === 'string') {
    const s = v.trim();
    if (!s) return null;
    const lower = s.toLowerCase();
    if (lower === 'na' || lower === 'nan' || lower === 'null' || lower === 'none') {
      return null;
    }
    if (lower === 'infinity' || lower === '+infinity' || lower === '-infinity') {
      return null;
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * CSS color strings pass through untouched — Pine `bgcolor` / `barcolor`
 * series are per-bar color samples (`rgba(…)`, hex, `color.red`) not numbers.
 * Numeric coercion would turn every bar into `null` and silently drop the plot.
 * Bare `color.*` tokens also pass — consumers resolve them to CSS.
 */
const CSS_COLOR_RE = /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|color\.[a-z]+|color\()/i;

/**
 * Coerce one series sample for the chart, keeping what a line cannot express.
 *
 * Booleans become `1` / `null` so `plotshape` / `plotchar` markers survive a
 * numeric coercion, CSS and Pine color strings pass through for `bgcolor` /
 * `barcolor`, and everything else defers to {@link coercePlotSample}.
 *
 * @param v - raw per-bar sample from the engine
 */
export function coerceSeriesSample(v: unknown): number | string | null {
  // plotshape / plotchar export JSON `true` for a marker and null otherwise.
  // A boolean must stay truthy — coercePlotSample maps every boolean to null,
  // which drops fractals and cross markers.
  if (typeof v === 'boolean') return v ? 1 : null;
  if (typeof v === 'string') {
    const s = v.trim();
    if (CSS_COLOR_RE.test(s)) return s;
  }
  return coercePlotSample(v);
}

/**
 * Normalize a bar/plot time to LWC UTCTimestamp seconds.
 *
 * Re-exported from the shared normalizer so the engine, the venue parser and
 * the chart agree on what a usable time is.
 */
export { normalizeBarTime };

/**
 * Map OHLCV times + parallel series values → line points.
 * One point per valid time; non-finite samples become whitespace `{ time }`.
 * Safe with empty arrays, sparse series, NaN, string numerics, ms times.
 * Pre-sizes for large bar windows to keep apply cheap.
 */
export function seriesValuesToLineData(
  times: ReadonlyArray<unknown>,
  values: unknown,
): { time: number; value?: number }[] {
  if (!Array.isArray(times) || times.length === 0) return [];
  const arr = Array.isArray(values) ? values : [];
  const out: { time: number; value?: number }[] = new Array(times.length);
  let n = 0;
  for (let i = 0; i < times.length; i++) {
    const time = normalizeBarTime(times[i]);
    if (time == null) continue;
    const v = coercePlotSample(arr[i]);
    if (v != null) out[n++] = { time, value: v };
    else out[n++] = { time };
  }
  out.length = n;
  return out;
}

/** True when line data has at least one finite sample value. */
export function lineDataHasSample(data: ReadonlyArray<{ time: number; value?: number }>): boolean {
  return data.some((d) => d.value != null && Number.isFinite(d.value));
}

// ── Engine payload normalization ────────────────────────────────────

/** Ensure series values are `(number|null)[]`; drop non-array entries. */
export function normalizeSeriesMap(series: unknown): Record<string, (number | string | null)[]> {
  if (!series || typeof series !== 'object' || Array.isArray(series)) return {};
  const out: Record<string, (number | string | null)[]> = {};
  for (const [key, raw] of Object.entries(series as Record<string, unknown>)) {
    if (!key || key.startsWith('__') || key.startsWith('_')) continue;
    if (!Array.isArray(raw)) continue;
    // Coerce samples so cache/consumers never see NaN garbage; CSS color
    // strings (bgcolor/barcolor) pass through untouched.
    out[key] = raw.map((v) => coerceSeriesSample(v));
  }
  return out;
}

/** Ensure top-level plots is a finite-coerced array (never undefined). */
export function normalizePlotsArray(plots: unknown): (number | null)[] {
  if (!Array.isArray(plots)) return [];
  return plots.map((v) => coercePlotSample(v));
}

/**
 * Ensure events is an array of objects with numeric `time` when possible.
 *
 * Pyne / Pro API strategy payloads use **`bar_time`** (not `time`). Dropping
 * those would empty Results, strategy markers, and the tester report.
 * Accept either field; always surface a finite unix-seconds `time` for LWC.
 *
 * A payload that carries only `bar_index` (no `time` / `bar_time`) is resolved
 * through the run's window axis — the index is window-relative and the chart
 * window slides, so this is the only place where the mapping is still exact
 * (see `results/window-axis`). Without an axis such events are dropped, as
 * before: an index with no window cannot be anchored.
 */
export function normalizeEventsArray(
  events: unknown,
  axis?: RunWindowAxis | null,
): NonNullable<EngineRunResult['events']> {
  if (!Array.isArray(events)) return [];
  const out: NonNullable<EngineRunResult['events']> = [];
  for (const e of events) {
    if (!e || typeof e !== 'object') continue;
    const rec = e as Record<string, unknown>;
    // Prefer explicit `time`, then parity `bar_time` (pyne StrategyEvent).
    let time = normalizeBarTime(
      rec['time'] != null && rec['time'] !== '' ? rec['time'] : rec['bar_time'],
    );
    // Index-only event: convert at the ingestion boundary, while the run's
    // window is still known.
    if (time == null) {
      time = timeForBarIndex(axis, rec['bar_index'] ?? rec['barIndex']);
    }
    if (time == null) continue;
    const kindOrType =
      rec['type'] != null && String(rec['type']).length
        ? String(rec['type'])
        : rec['kind'] != null && String(rec['kind']).length
          ? String(rec['kind'])
          : rec['event'] != null && String(rec['event']).length
            ? String(rec['event'])
            : 'unknown';
    out.push({
      ...rec,
      time,
      // Keep bar_time aligned (ms→s) so later normalizers stay consistent
      bar_time:
        rec['bar_time'] != null && Number.isFinite(Number(rec['bar_time']))
          ? (normalizeBarTime(rec['bar_time']) ?? time)
          : time,
      type: kindOrType,
      kind: rec['kind'] != null && String(rec['kind']).length ? String(rec['kind']) : kindOrType,
    });
  }
  return out;
}

/**
 * Lift loose engine / fetch payloads into a stable {@link NormalizedRunResult}.
 * Never throws. Missing fields become empty containers; error status preserved.
 */
export function normalizeEngineResult(
  raw: unknown,
  ms?: number,
  axis?: RunWindowAxis | null,
): NormalizedRunResult {
  if (!raw || typeof raw !== 'object') {
    return {
      status: 'error',
      plots: [],
      series: {},
      events: [],
      error: 'Empty or invalid engine response',
      meta: { ms },
    };
  }
  const r = raw as Record<string, unknown>;
  // Explicit error / failed / ok:false → error. Explicit success / ok → success
  // (never downgrade a successful run just because a non-fatal warning landed in
  // `error` / `message`). Missing status infers from error/message; any other
  // status string is treated as success (we have a payload to apply).
  const explicitError = r['status'] === 'error' || r['status'] === 'failed' || r['ok'] === false;
  const explicitSuccess = r['status'] === 'success' || r['status'] === 'ok';
  const status: 'success' | 'error' = explicitError
    ? 'error'
    : explicitSuccess
      ? 'success'
      : r['status'] == null
        ? r['error'] || r['message']
          ? 'error'
          : 'success'
        : 'success';

  const series = normalizeSeriesMap(r['series']);
  const plots = normalizePlotsArray(r['plots']);
  const events = normalizeEventsArray(r['events'], axis);

  const metaRaw =
    r['meta'] && typeof r['meta'] === 'object' && !Array.isArray(r['meta'])
      ? { ...(r['meta'] as Record<string, unknown>) }
      : {};
  if (ms != null && Number.isFinite(ms)) {
    metaRaw['ms'] = typeof metaRaw['ms'] === 'number' ? metaRaw['ms'] : ms;
  }

  // Lift top-level common fields engines sometimes put outside meta
  if (r['plot_meta'] && !metaRaw['plot_meta']) metaRaw['plot_meta'] = r['plot_meta'];
  if (r['script_name'] != null && metaRaw['script_name'] == null) {
    metaRaw['script_name'] = r['script_name'];
  }
  if (r['overlay'] !== undefined && metaRaw['overlay'] === undefined) {
    metaRaw['overlay'] = r['overlay'];
  }
  if (r['transport'] != null && metaRaw['transport'] == null) {
    metaRaw['transport'] = r['transport'];
  }

  const errorMsg =
    status === 'error' ? formatRunError(r['error'] ?? r['message'] ?? 'Engine error') : undefined;

  const result: NormalizedRunResult = {
    status,
    plots,
    series,
    events,
    meta: metaRaw as EngineRunResult['meta'],
  };

  if (errorMsg) result.error = errorMsg;

  if (Array.isArray(r['drawings'])) {
    result.drawings = r['drawings'] as EngineRunResult['drawings'];
  }
  if (r['inputs'] !== undefined) result.inputs = r['inputs'];
  if (Array.isArray(r['logs'])) {
    result.logs = r['logs'] as EngineRunResult['logs'];
  } else if (Array.isArray(metaRaw['logs'])) {
    result.logs = metaRaw['logs'] as EngineRunResult['logs'];
  }
  if (r['profile'] && typeof r['profile'] === 'object') {
    result.profile = r['profile'] as Record<string, unknown>;
  } else if (metaRaw['profile'] && typeof metaRaw['profile'] === 'object') {
    result.profile = metaRaw['profile'] as Record<string, unknown>;
  }
  const alertsRaw = Array.isArray(r['alerts'])
    ? r['alerts']
    : Array.isArray(metaRaw['alerts'])
      ? metaRaw['alerts']
      : null;
  if (alertsRaw) {
    result.alerts = alertsRaw as Array<Record<string, unknown>>;
  }
  const condRaw = Array.isArray(r['alert_conditions'])
    ? r['alert_conditions']
    : Array.isArray(metaRaw['alert_conditions'])
      ? metaRaw['alert_conditions']
      : null;
  if (condRaw) {
    result.alert_conditions = condRaw as Array<Record<string, unknown>>;
  }

  return result;
}

// ── Engine bar-time axis ────────────────────────────────────────────

/** Normalize a candidate time list to unix seconds, or null when unusable. */
export function normalizeTimeList(v: unknown): number[] | null {
  if (!Array.isArray(v) || !v.length) return null;
  const out: number[] = [];
  for (const t of v) {
    const n = normalizeBarTime(t);
    if (n != null) out.push(n);
  }
  return out.length ? out : null;
}

/** Bar times from a `bars`-shaped payload field (objects or `[t, …]` tuples). */
function timesFromBars(v: unknown): number[] | null {
  if (!Array.isArray(v) || !v.length) return null;
  const raw: unknown[] = [];
  for (const b of v) {
    if (Array.isArray(b)) {
      if (b.length) raw.push(b[0]);
      continue;
    }
    if (b && typeof b === 'object') {
      const rec = b as Record<string, unknown>;
      raw.push(rec['time'] ?? rec['t'] ?? rec['timestamp']);
    }
  }
  return normalizeTimeList(raw);
}

/**
 * The run's **explicit** bar axis, normalized, or `null` when it only carries
 * the uniform `windowT0` / `windowSpan` / `windowCount` stamp.
 *
 * Only an explicit axis can reveal an internal hole: the stamp is contiguous
 * by construction, so treating it as "no hole" would clear a live hold.
 */
export function extractShippedEngineTimes(result: unknown): number[] | null {
  if (!result || typeof result !== 'object') return null;
  const rec = result as Record<string, unknown>;
  const meta =
    rec['meta'] && typeof rec['meta'] === 'object' && !Array.isArray(rec['meta'])
      ? (rec['meta'] as Record<string, unknown>)
      : null;
  const lists: unknown[] = [
    meta?.['engineTimes'],
    meta?.['times'],
    meta?.['bar_times'],
    meta?.['barTimes'],
    rec['times'],
    rec['bar_times'],
    rec['barTimes'],
  ];
  for (const c of lists) {
    const norm = normalizeTimeList(c);
    if (norm) return norm;
  }
  for (const c of [meta?.['bars'], rec['bars']]) {
    const fromBars = timesFromBars(c);
    if (fromBars) return fromBars;
  }
  return null;
}

/**
 * Engine bar-time axis for a run result, when the backend shipped one.
 *
 * Checks `meta.engineTimes` first (stamped by the engine client from the
 * payload's `times` / `bar_times` / `bars` fields or from the live-session's
 * evaluated window), then loose top-level / `meta` fields, then a uniform
 * `windowT0`/`windowSpan`/`windowCount` stamp. Times may be unix seconds or
 * Pine-ms — both normalize to chart seconds. Null when the result carries no
 * usable axis (index tail-align remains the fallback).
 */
export function extractEngineResultTimes(result: unknown): number[] | null {
  const shipped = extractShippedEngineTimes(result);
  if (shipped) return shipped;
  if (!result || typeof result !== 'object') return null;
  const rec = result as Record<string, unknown>;
  const meta =
    rec['meta'] && typeof rec['meta'] === 'object' && !Array.isArray(rec['meta'])
      ? (rec['meta'] as Record<string, unknown>)
      : null;
  // Runner-stamped uniform window (`windowT0`/`windowSpan`/`windowCount`) is
  // the axis when the engine omitted `bar_times`. Without it a live chart that
  // grew a few candles head-pads the short series and every overlay value
  // slides onto a newer bar.
  return timesFromWindowAxis(windowAxisFromMeta(meta));
}

// ── User-readable errors ────────────────────────────────────────────

/**
 * Map raw transport / AbortError / network strings to status-bar copy.
 * Script parse messages pass through mostly unchanged.
 */
export function formatRunError(err: unknown): string {
  if (err == null || err === '') return 'Engine error';
  const raw =
    err instanceof Error
      ? err.message || err.name || 'Engine error'
      : typeof err === 'string'
        ? err
        : String(err);
  const msg = raw.trim() || 'Engine error';
  const lower = msg.toLowerCase();

  // Abort / timeout (browser + AbortSignal.timeout)
  if (isAbortLike(err)) {
    return isTimeoutLike(err)
      ? 'Engine timed out — try fewer bars, or check that the backend is reachable'
      : 'Run cancelled';
  }
  if (
    /the operation was aborted due to timeout|signal timed out|timeouterror|timed?\s*out/i.test(msg)
  ) {
    return 'Engine timed out — try fewer bars, or check that the backend is reachable';
  }
  if (/aborterror|the operation was aborted|request aborted|cancelled|canceled/i.test(lower)) {
    // Prefer timeout wording when both appear
    if (/timeout/i.test(lower)) {
      return 'Engine timed out — try fewer bars, or check that the backend is reachable';
    }
    return 'Run cancelled';
  }

  // Network
  if (
    /failed to fetch|networkerror|network request failed|load failed|err_connection|econnrefused|enotfound|fetch failed/i.test(
      lower,
    )
  ) {
    return 'Cannot reach the Pine engine — is the backend running and CORS allowed?';
  }
  if (/err_connection_refused|connection refused/i.test(lower)) {
    return 'Connection refused — start the Pine engine (e.g. pyne on :5002)';
  }

  // HTTP without body
  if (/^http\s*5\d\d/i.test(msg)) {
    return `Engine server error (${msg})`;
  }
  if (/^http\s*4\d\d/i.test(msg)) {
    return `Engine request failed (${msg})`;
  }

  // Cap extremely long stack-like blobs for status bar
  if (msg.length > 280) {
    return `${msg.slice(0, 277)}…`;
  }
  return msg;
}

// ── Concurrent run epochs ───────────────────────────────────────────

/** Monotonic epoch: each {@link beginRunEpoch} invalidates prior applies. */
let runEpoch = 0;

/**
 * Which run generation owns the interactive status bar (`running`).
 * Silent live re-runs must **not** advance {@link runEpoch} while this is set
 * (slow scripts like MTF `request.security` would otherwise show "Run superseded"
 * and never apply). Another interactive Run still supersedes via beginRunEpoch.
 */
let runStatusEpoch: number | null = null;

/** Start a new run generation; previous in-flight applies should no-op. */
export function beginRunEpoch(): number {
  runEpoch += 1;
  return runEpoch;
}

/** Current epoch (latest beginRunEpoch value). */
export function currentRunEpoch(): number {
  return runEpoch;
}

/** True when `epoch` is still the latest generation. */
export function isRunEpochCurrent(epoch: number): boolean {
  return epoch === runEpoch;
}

/**
 * Whether a stale global epoch should abort this apply.
 *
 * Chart indicators (applied card, catalog add, live ticks) always paint —
 * a later live delta or a sibling add must not show "Run superseded" or
 * skip overlays. Only overlapping **editor** Runs (no `indicatorId`, no
 * `skipEditorDraft`) still cancel the previous click.
 */
export function runEpochInvalidates(
  epoch: number | undefined | null,
  opts?: {
    silent?: boolean;
    liveTick?: boolean;
    skipEditorDraft?: boolean;
    isolate?: boolean;
  },
  indicatorId?: string | null,
): boolean {
  if (epoch == null || isRunEpochCurrent(epoch)) return false;
  if (opts?.isolate) return false;
  if (indicatorId || opts?.skipEditorDraft || opts?.liveTick) return false;
  return true;
}

/** Epoch that currently owns interactive Run status, if any. */
export function getRunStatusEpoch(): number | null {
  return runStatusEpoch;
}

/**
 * True when an interactive (non-silent) Run owns the current epoch.
 * Silent live re-runs must defer instead of calling {@link beginRunEpoch}.
 */
export function isInteractiveRunInFlight(): boolean {
  return runStatusEpoch != null && runStatusEpoch === runEpoch;
}

/**
 * Mark `epoch` as owner of interactive status (`running` button).
 * Call when setting status to `running` for a non-silent run.
 */
export function claimRunStatus(epoch: number | undefined | null): void {
  if (epoch == null || !Number.isFinite(epoch)) return;
  runStatusEpoch = epoch;
}

/**
 * True when this epoch still owns the interactive Run status bar.
 * Used before setting ready/error, or to clear stuck `running` after supersede.
 */
export function ownsRunStatus(epoch: number | undefined | null): boolean {
  if (epoch == null) return runStatusEpoch == null;
  return runStatusEpoch === epoch;
}

/**
 * Release status ownership after a non-silent run finishes (ready/error) or is
 * cancelled. Only clears if `epoch` still owns the claim (or epoch is omitted).
 */
export function releaseRunStatus(epoch?: number | null): void {
  if (epoch == null || runStatusEpoch === epoch) {
    runStatusEpoch = null;
  }
}

/** @internal Test helper — reset epoch between cases. */
export function _resetRunEpochForTests(): void {
  runEpoch = 0;
  runStatusEpoch = null;
}

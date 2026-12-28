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
 * **Live multiplex** — single active chart stream wired to store + chart + indicators.
 *
 * Owns at most one `StreamPlugin.start()` lifecycle. On each bar:
 * 1. {@link appendLiveBar} — the store append + the matching chart paint
 *    (the chart window slides its head when a new bar arrives)
 * 2. Debounced silent {@link runAndApply} for visible scripts (every tick /
 *    closed bar / time advance, per `store.live.rerunOn`)
 *
 * Telemetry plane `stream` tracks connect/open/error; green status only after
 * `onStatus({ state: 'open' })`.
 *
 * Lifecycle hardening:
 * - Session epoch ignores stale callbacks after stop / restart
 * - `stopLive` is re-entrant-safe and cancels reconnect timers via stream `stop()`
 * - Stream hard errors keep error telemetry while clearing `live.active`
 *
 * ## Public API
 *
 * - {@link startLive} / {@link stopLive} / {@link syncLiveToPreference} — Topbar, Load, Settings
 * - {@link getAvailableStreams} — catalog listing for UI
 * - Re-exports: {@link listStreams}, {@link defaultStreamForSource}, {@link StreamPlugin}
 *
 * Independent of watchlist quote mux (`data/watchlist-live`) — different product
 * (OHLCV vs ticker) and lifecycle.
 *
 * @module streams/multiplex
 */

import type { Bar } from '../store/types';
import {
  chartWindowLimit,
  setBarsQuiet,
  setLive,
  store,
  setStore,
  setStatus,
  appendLog,
  noteTick,
  setTelemetryPlane,
  setTelemetryState,
  setScriptStatus,
  sliceToChartWindow,
  setLiveRerunModeReader,
} from '../store';
import { setDataToChart } from '../chart/manager-access';
import { appendLiveBar } from '../chart/live-append';
import { isReplayActive, stopReplaySession } from '../chart/bar-replay';
import { restoreReplayScripts } from '../indicators/replay-sync';
import { isInteractiveRunInFlight, runAndApply, currentRunEpoch } from '../indicators/runner';
import { groupIndicatorsByPlotDepLevel, mapWithConcurrencyLimit } from '../results/plot-sources';
import { detectScriptKind } from '../indicators/script-meta';
import { getStream, listStreams, defaultStreamForSource, type StreamPlugin } from './catalog';
import { stopSlotLiveMux, syncSlotLiveMux } from './slot-live-mux';
import { noteDataManagerLiveBar } from '../data/expand-cache';
import { intervalToSec } from '../data/bars-gaps';
import { isEngineOwnedLive } from '../engines/ownership';
import { getEngineCapabilities, liveRerunModeForEngine } from '../engines/catalog';
import { routeEngineRun } from '../engine/router';
import { isLivePaintAllowed } from '../chart/readiness';
import {
  streamEvalScript,
  streamRouteActive,
  streamStop,
  StreamFallbackError,
  mergeEngineSnapshot,
} from './stream-live';
import { tickChartDataSession, releaseChartDataSession } from '../engines/chart-data-session';
import { getDataSeriesBars } from '../engines/data-sessions';
import { engineWindowBehindChart, newestBarTime } from '../engines/series-freshness';
import { engineSeriesStale, noteStaleEngineSeries } from '../engines/series-repair';
import { refreshLiveSessionTelemetry } from '../engines/live-sessions';
import { getActiveEngineConfig } from '../plugins/active';
import { exchangeForSource } from '../data/symbol-exchange';
import { sanitizeBar } from '../data/parse-bars';
import { pluginKey } from '../plugins/types';
import { classifyTransport } from '../ui/telemetry';
import { HEAVY_BARS_THRESHOLD } from '../chart/heavy-data';
import { rerunHoldoffMs } from '../chart/live-guards';
import { noteLiveBarForAlerts } from '../alerts/tick';

export type { StreamPlugin };
export { listStreams, defaultStreamForSource };

/**
 * When history is this large, a full-window re-run (no authenticated stream
 * socket) is treated as `bar-close`. An authenticated `/ws/live` delta stays
 * on every tick. Aligns with {@link HEAVY_BARS_THRESHOLD}.
 */
export const HEAVY_LIVE_RERUN_BARS = HEAVY_BARS_THRESHOLD;

/**
 * Effective live re-run mode.
 *
 * `bar-close` is kept. `every-tick` is kept for a short history and for an
 * authenticated stream (deltas, not a full 10k POST). A heavy chart with no
 * stream key downgrades to bar close so guest and edge runs do not re-encode
 * the whole window on every price print.
 */
export function effectiveLiveRerunMode(
  mode: 'every-tick' | 'bar-close' | undefined,
  opts?: { barCount?: number; streamAuthenticated?: boolean },
): 'every-tick' | 'bar-close' {
  const resolved = mode ?? 'every-tick';
  if (resolved === 'bar-close') return 'bar-close';
  if (opts?.streamAuthenticated) return 'every-tick';
  const n = opts?.barCount ?? 0;
  if (n >= HEAVY_LIVE_RERUN_BARS) return 'bar-close';
  return 'every-tick';
}

function engineApiKey(): string {
  return String((getActiveEngineConfig() || {})['apiKey'] || '').trim();
}

/**
 * Guest charts advertise `live_stream` from `/health` but have no engine key.
 * `streamEvalScript` then throws `no-auth` every cycle and the multiplex used
 * to stop there, so plots never moved. Those scripts take the calculator path
 * (`runAndApply`: server guest `/run` or in-browser Pyodide).
 */
export function guestStreamNeedsCalculator(
  hasKey: boolean,
  err?: { reason?: string } | null,
): boolean {
  if (!hasKey) return true;
  return err?.reason === 'no-auth';
}

/** Cadence for the bar that just landed, including engine caps and guest stream auth. */
function liveRerunDecision(): 'every-tick' | 'bar-close' {
  return effectiveLiveRerunMode(liveRerunModeForEngine(store.live.rerunOn), {
    barCount: store.bars?.length ?? 0,
    streamAuthenticated: streamRouteActive() && engineApiKey().length > 0,
  });
}

setLiveRerunModeReader(() => liveRerunDecision());

/** Last bar-close re-run, so the next one cannot start in the same breath. */
let lastBarCloseRunMs = 0;
let lastBarCloseRunEndedAt = 0;

/** How the live session ended (affects telemetry wipe). */
/** Why a live session ended; `error` keeps error telemetry, `restart` stays silent. */
export type StopLiveReason = 'user' | 'error' | 'restart';

/** Options for {@link stopLive}. */
export type StopLiveOpts = {
  /** `error` keeps stream error telemetry; `restart` is silent (startLive follows). */
  reason?: StopLiveReason;
  /** When reason is `error`, optional message for status / telemetry. */
  error?: string;
};

let currentStop: (() => void) | null = null;
/** Bumped on every start/stop so late callbacks from a prior session are ignored. */
let liveEpoch = 0;
let rerunTimer: ReturnType<typeof setTimeout> | null = null;
let rerunInFlight = false;
/**
 * Serializes engine-owned chart paints (tick the engine's store, then re-read
 * its bars) so concurrent flushes never advance the store out of order.
 * Indicator re-runs must wait for this chain to settle before evaluating —
 * see the await gate in {@link scheduleRerun} and the post-paint scheduling in
 * `paintEngineOwned` — or they read the stale pre-paint window and immediately
 * re-run again next tick.
 */
let enginePaintChain: Promise<unknown> = Promise.resolve();

/**
 * Live internal-gap repair. Venue ticks only append the tip — a reconnect that
 * skips closed slots leaves a multi-bar hole fillBarsTowardNow cannot see.
 * One in-flight pass; a concurrent request sets pending and re-arms in finally.
 */
let liveGapRepairInFlight = false;
let liveGapRepairPending = false;

/**
 * REST-fill holes inside the painted window and repaint. No-op when dense,
 * offline, or the session that armed the repair has stopped.
 */
async function repairLiveInternalGaps(epoch: number): Promise<void> {
  if (liveEpoch !== epoch || !store.live.active) return;
  if (liveGapRepairInFlight) {
    liveGapRepairPending = true;
    return;
  }
  liveGapRepairInFlight = true;
  liveGapRepairPending = false;
  try {
    const bars = store.bars;
    if (!bars?.length || bars.length < 2) return;
    const iv = String(store.interval || '');

    let srcId = String(store.source || '');
    let sym = String(store.symbol || '');
    let fillIv = iv;
    try {
      const { getDataManagerSelection, DATA_MANAGER_SOURCE_ID } =
        await import('../data/data-manager-source');
      if (srcId === DATA_MANAGER_SOURCE_ID || srcId === 'data-manager') {
        const sel = getDataManagerSelection();
        if (sel?.sourceId && sel.symbol && sel.interval) {
          srcId = sel.sourceId;
          sym = sel.symbol;
          fillIv = sel.interval;
        }
      }
    } catch {
      /* keep store key */
    }
    if (!srcId || !sym) return;

    const { fillInternalGaps } = await import('../data/expand-cache');
    if (liveEpoch !== epoch || !store.live.active) return;

    const seed = store.bars.slice();
    const result = await fillInternalGaps(seed, srcId, sym, fillIv);
    if (liveEpoch !== epoch || !store.live.active) return;
    if (!result.expanded || !result.bars.length) return;

    // Filled holes as base; current store wins same-time conflicts (forming tip).
    const { mergeBars } = await import('../data/bars-cache');
    if (liveEpoch !== epoch || !store.live.active) return;
    const view = sliceToChartWindow(mergeBars(result.bars, store.bars.slice()));
    setBarsQuiet(view);
    try {
      setDataToChart(view, { fit: false, clearMarkers: false });
    } catch {
      /* chart paint best-effort */
    }
    if (!isEngineOwnedLive()) {
      try {
        const { putDatasetBars } = await import('../data/dataset-store');
        const { providerDatasetLock } = await import('../data/provider');
        void putDatasetBars(srcId, sym, fillIv, view, providerDatasetLock(store.provider));
      } catch {
        /* persist best-effort */
      }
    }
    if (liveEpoch === epoch && store.live.active) scheduleRerun();
  } catch {
    /* gap repair best-effort */
  } finally {
    liveGapRepairInFlight = false;
    if (liveGapRepairPending && store.live.active) {
      // Re-arm for the current session (may differ from the epoch that just finished).
      liveGapRepairPending = false;
      void repairLiveInternalGaps(liveEpoch);
    } else {
      liveGapRepairPending = false;
    }
  }
}

/**
 * How freshly painted engine bars differ from `store.bars`.
 * - `noop`: identical window — skip paint and re-run entirely.
 * - `tip`: same window, only the forming bar moved — O(1) tip update.
 * - `append`: same prefix plus a few new bars — per-bar `appendBar`.
 * - `full`: window reshaped (history rewrite / depth change) — full repaint.
 */
export type EngineOwnedPaintDiff =
  | { kind: 'noop' }
  | { kind: 'tip' }
  | { kind: 'append'; newBars: Bar[]; reviseTip: boolean }
  | { kind: 'full' };

/**
 * New-bar cap for the incremental paint path. A larger catch-up (deep engine
 * window vs a short venue-painted store) repaints once via `setData` instead
 * of thousands of `series.update` calls.
 */
export const ENGINE_OWNED_APPEND_CAP = 16;

/**
 * Minimum gap between engine round trips in engine-owned mode. The venue WS
 * fires every second or so on liquid symbols, but an engine tick costs ~3s
 * server-side (CCXT catch-up + full-envelope serialize) plus a bar re-read —
 * ticking per flush keeps a ~4s serialized cycle back to back with no idle
 * (the observed lag). The chart stays live between ticks by painting the
 * venue tip locally; the engine reconciles on the next tick via the diff.
 */
export const ENGINE_OWNED_TICK_MIN_MS = 10_000;

function sameEngineOhlc(a: Bar, b: Bar): boolean {
  return (
    a.open === b.open &&
    a.high === b.high &&
    a.low === b.low &&
    a.close === b.close &&
    (a.volume ?? 0) === (b.volume ?? 0)
  );
}

/**
 * Diff freshly painted engine bars against the chart's current window so
 * open-bar ticks take the O(1) tip path instead of a full `setData` repaint
 * on every venue tick. Pure (no store/chart access) — unit-tested directly.
 *
 * Engine bars are normalized upstream (sorted ascending, deduped by time), so
 * time comparison is positional: any slot mismatch means the engine rewrote
 * history and the chart needs the full repaint.
 *
 * One asymmetry is deliberate: the engine's store holds **closed bars only**,
 * while engine-owned live mode also paints the venue's forming tip locally
 * between engine ticks ({@link ENGINE_OWNED_TICK_MIN_MS}) — so the chart
 * routinely carries trailing bars the next engine read does not have. An
 * engine window that is exactly the chart's prefix therefore means "the engine
 * only lacks the local trailing bars" (newer than anything it holds), never a
 * reshape: see the `next.length < cur.length` branch.
 */
export function diffEngineOwnedBars(
  cur: readonly Bar[],
  next: readonly Bar[],
): EngineOwnedPaintDiff {
  if (!next.length) return { kind: 'noop' };
  if (!cur.length) return { kind: 'full' };
  if (next.length < cur.length) {
    // Prefix-aligned shortfall → keep the chart. Diffing this as a reshape
    // dropped the venue's forming tip on *every* engine tick: the local tip
    // painted at t=0..10s was gone by the t≈10s engine read (its store only
    // holds closed bars), then re-appended by the next venue flush — a ~10s
    // oscillation that also re-ran indicators on a window without the forming
    // bar ("the chart is always one bar behind"). `noop` skips both: the
    // prefix came from this engine, and the trailing local bars are newer.
    for (let i = 0; i < next.length; i++) {
      if (cur[i]!.time !== next[i]!.time) return { kind: 'full' };
    }
    return { kind: 'noop' };
  }
  if (next.length === cur.length) {
    for (let i = 0; i < cur.length; i++) {
      if (cur[i]!.time !== next[i]!.time) return { kind: 'full' };
    }
    // Times align — the only expected delta is the forming tip. Earlier bars
    // could theoretically be revised under identical times, but the engine
    // only advances its store per tick, so a tip match implies no visible
    // change (a full O(N) value scan per tick is not worth it).
    const tipCur = cur[cur.length - 1]!;
    const tipNext = next[next.length - 1]!;
    return sameEngineOhlc(tipCur, tipNext) ? { kind: 'noop' } : { kind: 'tip' };
  }
  const extra = next.length - cur.length;
  if (extra <= ENGINE_OWNED_APPEND_CAP) {
    for (let i = 0; i < cur.length; i++) {
      if (cur[i]!.time !== next[i]!.time) return { kind: 'full' };
    }
    const prevTip = cur[cur.length - 1]!;
    const overlapNext = next[cur.length - 1]!;
    return {
      kind: 'append',
      newBars: next.slice(cur.length),
      reviseTip: !sameEngineOhlc(prevTip, overlapNext),
    };
  }
  return { kind: 'full' };
}
/** Test-only: increments each time a debounced live re-run is attempted. */
let rerunAttemptCount = 0;

/**
 * Backoff after `streamEvalScript` throws {@link StreamFallbackError}.
 * REST full-window fallback is forbidden on the stream path; later ticks
 * retry once `retryAfter` elapses instead of leaving the script degraded forever.
 */
export const SCRIPT_STREAM_RETRY_MS = [1000, 2000, 5000, 10_000, 20_000, 30_000] as const;

/** Per-script stream-eval backoff: earliest allowed retry (epoch ms) and failure count. */
export type ScriptStreamRetryState = { retryAfter: number; attempts: number };

const scriptStreamRetries = new Map<string, ScriptStreamRetryState>();

/** Delay before the next stream-eval attempt (`attempt` is 0-based failure count). */
export function scriptStreamRetryDelay(attempt: number): number {
  const idx = Math.max(0, Math.min(Math.floor(attempt), SCRIPT_STREAM_RETRY_MS.length - 1));
  return SCRIPT_STREAM_RETRY_MS[idx] ?? 30_000;
}

/** True when no backoff is armed, or the armed `retryAfter` has elapsed. */
export function shouldAttemptScriptStream(
  id: string,
  now: number = Date.now(),
  map: Map<string, ScriptStreamRetryState> = scriptStreamRetries,
): boolean {
  const prev = map.get(id);
  return !prev || now >= prev.retryAfter;
}

/**
 * PYNE unsubscribe ack (`idle` / `released`) means the sub is gone. A prior
 * StreamFallbackError backoff must not skip the re-subscribe. Ignore a sticky
 * `message: 'released'` once status is already live/connecting.
 */
export function isScriptStreamReleased(id: string): boolean {
  const entry = store.live?.scriptStatus?.[id];
  if (!entry) return false;
  if (entry.status === 'idle') return true;
  if (
    entry.status === 'live' ||
    entry.status === 'connecting' ||
    entry.status === 'datafeed-loading'
  ) {
    return false;
  }
  return entry.message === 'released';
}

/** Attempt stream eval when backoff allows, or when the sub was released. */
export function shouldEvalScriptStream(
  id: string,
  now: number = Date.now(),
  map: Map<string, ScriptStreamRetryState> = scriptStreamRetries,
): boolean {
  if (isScriptStreamReleased(id)) return true;
  return shouldAttemptScriptStream(id, now, map);
}

/** Generic StreamFallbackError.reason codes that need the Error.message appended. */
const SCRIPT_FALLBACK_GENERIC_REASONS = new Set([
  'script-failed',
  'eval',
  'script-subscribe-failed',
]);

/** Record a stream-eval failure and return the HUD message + next retry time. */
export function noteScriptStreamFallback(
  id: string,
  reason: string,
  now: number = Date.now(),
  map: Map<string, ScriptStreamRetryState> = scriptStreamRetries,
  /** Underlying Error.message — appended when `reason` is a generic code. */
  detailMessage?: string,
): { message: string; retryAfter: number; attempts: number; delayMs: number } {
  const prev = map.get(id);
  const attempts = (prev?.attempts ?? 0) + 1;
  const delayMs = scriptStreamRetryDelay(attempts - 1);
  const retryAfter = now + delayMs;
  map.set(id, { retryAfter, attempts });
  const code = reason.trim() || 'error';
  const extra = (detailMessage ?? '').trim();
  let detail = code;
  if (SCRIPT_FALLBACK_GENERIC_REASONS.has(code) && extra && extra !== code) {
    detail = `${code} · ${extra}`;
  }
  return {
    message: detail === 'websocket' ? 'websocket' : `websocket · ${detail}`,
    retryAfter,
    attempts,
    delayMs,
  };
}

/** Clear backoff after a successful stream eval (or session stop). */
export function clearScriptStreamRetry(
  id?: string,
  map: Map<string, ScriptStreamRetryState> = scriptStreamRetries,
): void {
  if (id === undefined) map.clear();
  else map.delete(id);
}
/**
 * Live bars waiting for paint flush.
 *
 * Queue (not a single slot): `requestAnimationFrame` never fires in a hidden
 * tab, so keeping only the newest bar would silently drop whole closed slots
 * and leave gaps in aggregation. Every sanitized tick is appended here and
 * flushed in order — at most one rAF paint per frame while visible, via a
 * `setTimeout` fallback while hidden / throttled.
 */
let pendingLiveBars: Bar[] = [];
/** rAF handle for the queued flush; cancelled on stop. */
let liveBarRaf = 0;
/** Fallback timer when rAF is unavailable or the tab is hidden/throttled. */
let liveBarTimer: ReturnType<typeof setTimeout> | null = null;
/** Safety flush so a throttled hidden tab still advances (ms). */
const LIVE_BAR_FALLBACK_MS = 250;

/** @internal Test helper — live re-run attempts since last reset. */
export function _getRerunAttemptCountForTests(): number {
  return rerunAttemptCount;
}

/** @internal Test helper — current live session epoch. */
export function _getLiveEpochForTests(): number {
  return liveEpoch;
}

/**
 * @internal Test helper — resolves when all queued engine-owned paints have
 * settled. Never rejects (a failed paint still settles the chain).
 */
export function _awaitEnginePaintForTests(): Promise<void> {
  return enginePaintChain.then(
    () => {},
    () => {},
  );
}

/** @internal Test helper — queued live bars awaiting flush. */
export function _getPendingLiveBarCountForTests(): number {
  return pendingLiveBars.length;
}

/** True when the page is hidden (rAF will not fire) — best-effort. */
function isPageHidden(): boolean {
  try {
    return typeof document !== 'undefined' && document.visibilityState === 'hidden';
  } catch {
    return false;
  }
}

/** Cancel queued live-bar flush (stop / test reset). */
function cancelPendingLiveBarFlush(): void {
  pendingLiveBars = [];
  if (liveBarRaf && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(liveBarRaf);
  }
  liveBarRaf = 0;
  if (liveBarTimer) {
    clearTimeout(liveBarTimer);
    liveBarTimer = null;
  }
}

/** @internal Test helper — clear multiplex timers/gates between cases. */
export function _resetMultiplexForTests(): void {
  liveEpoch += 1;
  cancelPendingLiveBarFlush();
  liveGapRepairInFlight = false;
  liveGapRepairPending = false;
  // Drop the serialized paint chain so a prior case's in-flight paint cannot
  // settle into (or delay) the next case's re-runs.
  enginePaintChain = Promise.resolve();
  if (currentStop) {
    try {
      currentStop();
    } catch {
      /* ignore */
    }
    currentStop = null;
  }
  if (rerunTimer) {
    clearTimeout(rerunTimer);
    rerunTimer = null;
  }
  rerunInFlight = false;
  rerunAttemptCount = 0;
  clearScriptStreamRetry();
}

/** @internal Test helper — per-script stream-eval backoff entry. */
export function _getScriptStreamRetryForTests(id: string): ScriptStreamRetryState | undefined {
  return scriptStreamRetries.get(id);
}

/**
 * Bound for concurrent scripts inside one live re-run level: enough to hide
 * per-script round-trip latency, small enough not to burst the engine.
 */
export const LIVE_RERUN_MAX_CONCURRENT = 5;

/** Registered stream plugins (built-in + dynamic). */
export function getAvailableStreams(): StreamPlugin[] {
  return listStreams();
}

/**
 * Start (or restart) live updates for `symbol`/`interval` via the given stream.
 * Stops any previous stream first (including mid-reconnect). Resolves unknown
 * ids via {@link defaultStreamForSource}.
 *
 * `symbol` / `interval` default to the current store values so callers can
 * restart with a stream id only (e.g. tests, command palette).
 */
export function startLive(
  streamId: string,
  symbol: string = store.symbol,
  interval: string = store.interval,
): void {
  // Tear down prior session (cancels reconnect timers / WS) without log noise
  stopLive({ reason: 'restart' });

  const epoch = ++liveEpoch;

  // Bar replay must not run alongside live ticks — exit + restore full series
  if (isReplayActive()) {
    stopReplaySession();
    if (store.bars.length) {
      setDataToChart(store.bars, { fit: false, clearMarkers: false });
      void restoreReplayScripts(store.bars, { force: true });
    }
  }

  // Empty means this source has no socket. Do not substitute Binance.
  let id = (streamId || store.live.streamId || '').trim();
  if (!id || !getStream(id)) {
    const fallback = defaultStreamForSource(store.source);
    if (fallback && getStream(fallback)) id = fallback;
  }
  const stream = getStream(id);
  if (!stream) {
    (() => {
      setStore('live', 'streamId', '');
      setStore('activePlugins', 'stream', '');
      setLive(false);
      setStatus('ready', 'Live off — this source has no stream');
      setTelemetryState('stream', 'idle', { error: null });
      setStore('stream', 'status', 'disconnected');
    })();
    return;
  }

  const sym = symbol || store.symbol || 'BTCUSDT';
  const iv = interval || store.interval || '1m';

  const transport = classifyTransport('stream', stream.id, stream.capabilities);
  // One flush for stream id + connecting status + telemetry plane
  (() => {
    setStore('live', 'streamId', id);
    setStore('activePlugins', 'stream', id);
    setLive(true);
    // Honest connect state — green only after onStatus(open)
    setStore('stream', 'status', 'connecting');
    setTelemetryPlane('stream', {
      id: stream.id,
      name: stream.name,
      transport,
      state: 'connecting',
      detail: `${sym} ${iv}`,
      error: null,
    });
  })();
  appendLog('info', `Live start · ${stream.name} · ${sym} ${iv}`, 'stream');

  /** Wall clock when this burst entered reconnect. Recover toasts only after a long outage. */
  let outageSince = 0;
  const LONG_OUTAGE_MS = 8000;

  const lastBar = store.bars.length ? store.bars[store.bars.length - 1] : null;
  let lastSeenBarTime = lastBar?.time ?? 0;
  /** Last time an engine-owned round trip started (throttle, see ENGINE_OWNED_TICK_MIN_MS). */
  let lastEngineTickAt = 0;

  /** True only while this startLive session is still the active epoch. */
  const isCurrent = () => liveEpoch === epoch && store.live.active;

  /**
   * Apply queued live bars to store + chart in order.
   * Trade-level streams (Coinbase ticker) can fire 10–100+/s; rAF keeps UI
   * ≤1 paint/frame while visible. Hidden tabs fall back to a timer so no
   * closed slot is ever dropped — the queue (not a single slot) guarantees
   * every bar advances aggregation, even under background throttling.
   */
  const flushPendingBar = () => {
    // Whichever of rAF / timer fires first flushes; cancel the other so it cannot
    // run a second flush after the handle has been reset.
    if (liveBarRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(liveBarRaf);
    }
    liveBarRaf = 0;
    if (liveBarTimer) {
      clearTimeout(liveBarTimer);
      liveBarTimer = null;
    }
    if (!isCurrent()) {
      pendingLiveBars = [];
      return;
    }
    const queue = pendingLiveBars;
    pendingLiveBars = [];
    if (!queue.length) return;
    try {
      // Coalesce same-slot updates (open-bar ticks) but keep every distinct
      // bar time so closed slots are never skipped after background gaps.
      const ordered: Bar[] = [];
      for (const b of queue) {
        const prev = ordered[ordered.length - 1];
        if (prev && prev.time === b.time) ordered[ordered.length - 1] = b;
        else ordered.push(b);
      }
      // Venue append shared by the legacy path and the stream-path fallback
      // below. Defined before either branch: the stream branch returns early,
      // so a fallback closure must never reach past it for initialization.
      const stepSec = intervalToSec(iv);
      const appendVenueBars = (bars: Bar[]) => {
        // Chart readiness: drop foreign / pre-reveal generations (PR-C).
        if (!isLivePaintAllowed()) return;
        let shouldRerun = false;
        let jumped = false;
        for (const bar of bars) {
          if (!isCurrent()) break;
          // A rejected bar (stale, out of order, or a forming tick trying to
          // reopen a closed candle) must not reach telemetry, alerts or the
          // dataset — the store refused it for a reason.
          const verdict = appendLiveBar(bar, { via: 'venue' });
          if (verdict === 'ignored') continue;
          noteTick(bar.close, bar.time, sym);
          // F2 (cross-workstream): pass the stream's own identity so alerts
          // evaluate against the stream symbol, dropping stale-stream bars.
          // Engine series commits alerts after the live batch (concept §6.1).
          if (!streamRouteActive()) {
            noteLiveBarForAlerts(bar, { symbol: sym, interval: iv });
          }

          // Data Manager: grow the underlying bars-cache dataset with live ticks.
          // Skipped in engine-owned live mode — the engine's store owns the series,
          // so local persistence would fight the feed the chart renders from.
          if (!isEngineOwnedLive()) noteDataManagerLiveBar(bar);

          // Tip jump over closed slots — appendBar never backfills.
          if (lastSeenBarTime > 0 && stepSec > 0 && bar.time - lastSeenBarTime > stepSec * 1.5) {
            jumped = true;
          }
          const timeAdvanced = lastSeenBarTime > 0 && bar.time > lastSeenBarTime;
          lastSeenBarTime = Math.max(lastSeenBarTime, bar.time);
          // Heavy histories: throttle every-tick → bar-close to avoid full engine re-encode.
          // An engine that advertises bar close only also falls back here — the
          // stored preference itself is never rewritten.
          const mode = liveRerunDecision();
          if (mode === 'every-tick' || bar.closed || timeAdvanced) {
            shouldRerun = true;
          }
        }
        if (jumped && isCurrent()) void repairLiveInternalGaps(epoch);
        if (shouldRerun && isCurrent()) scheduleRerun();
      };
      // Stream path (F-19): venue owns candles. Paint Binance/MEXC first;
      // `appendVenueBars` already scheduleRerun → streamEvalScript for
      // indicator full/delta on PYNE. Do **not** ensureSeries / REST-drive the
      // engine OHLCV replica — that pulled full history + forming bars from
      // pynescript.online on every tick while the chart already had venue data.
      if (streamRouteActive()) {
        appendVenueBars(ordered);
        return;
      }
      // Engine-owned live mode: the venue WS is only a trigger. Advance the
      // engine's store, paint the engine's bars (so candles and indicators
      // align), then rerun indicators — each ticks its own engine session.
      // No API key → keep venue paint. `/data/series/bars` would 401.
      if (isEngineOwnedLive()) {
        const engineKey = String((getActiveEngineConfig() || {})['apiKey'] || '').trim();
        if (engineKey) {
          if (!isLivePaintAllowed()) return;
          paintEngineOwned(ordered);
          return;
        }
      }
      appendVenueBars(ordered);
    } catch {
      /* never let a single tick tear down the live session / UI */
    }
  };

  /**
   * Engine-owned live mode. Alerts still evaluate against the venue tick, but
   * the chart is painted from the engine's series: the venue stream triggers a
   * tick of the chart's engine session (advancing the engine's store), then the
   * engine's bars are re-read and painted. Indicator reruns tick their own
   * per-script engine sessions against the same store.
   *
   * Paints serialize on `enginePaintChain`, and indicator re-runs are scheduled
   * only once the paint settles (see below + the await gate in
   * {@link scheduleRerun}) so the runner evaluates the freshly painted window
   * instead of the stale pre-paint one. Unchanged windows (`noop`) skip both
   * the paint and the re-run; forming-bar ticks take the O(1) tip path instead
   * of a full `setData` repaint per venue tick.
   */
  const paintEngineOwned = (triggerBars: Bar[]) => {
    for (const b of triggerBars) {
      if (!isCurrent()) break;
      noteTick(b.close, b.time, sym);
      noteLiveBarForAlerts(b, { symbol: sym, interval: iv });
    }
    const cfg = getActiveEngineConfig() || {};
    const endpoint = String(cfg['endpoint'] || '');
    const apiKey = String(cfg['apiKey'] || '').trim();
    if (!endpoint || !apiKey) return;
    const key = { exchange: exchangeForSource(store.source), symbol: sym, interval: iv };
    const limit = chartWindowLimit();
    // Venue `closed` flags for bar-close rerun gating (engine bars carry no
    // `closed` marker of their own).
    const venueClosed = triggerBars.some((b) => b.closed);
    const newestTriggerTime = triggerBars.length
      ? Math.max(...triggerBars.map((b) => (Number.isFinite(b.time) ? b.time : -1)))
      : -1;
    /**
     * Report a stale engine series on the chart's series and ask the broker to
     * repair it in the background. Never blocks the paint: the chart keeps
     * whatever it already holds until the next snapshot carries the healed
     * window.
     */
    const reportStaleEngine = (reason: string, engineNewest: number | null): void => {
      noteStaleEngineSeries({
        exchange: exchangeForSource(store.source),
        symbol: sym,
        interval: iv,
        engineNewest,
        reason,
        repair: { endpoint, apiKey, key, historyBars: limit },
      });
    };
    // Effective re-run mode. Delta ticks make per-tick updates cheap even on
    // heavy histories, so every-tick is honored regardless of bar count.
    const rerunMode = liveRerunDecision();
    // Throttle: the engine tick alone costs ~3s server-side, so ticking per
    // venue flush never idles. Within the same forming bar and inside the
    // minimum gap, paint the venue tip locally and skip the round trip — the
    // next engine tick reconciles via the diff. A newer slot, a closed bar,
    // or an empty store always goes to the engine immediately.
    if (
      store.bars.length > 0 &&
      newestTriggerTime > 0 &&
      newestTriggerTime <= lastSeenBarTime &&
      !venueClosed &&
      Date.now() - lastEngineTickAt < ENGINE_OWNED_TICK_MIN_MS
    ) {
      const tip = triggerBars[triggerBars.length - 1]!;
      try {
        appendLiveBar(tip, { via: 'venue' });
      } catch {
        /* venue tip paint is best-effort */
      }
      // With delta ticks the engine is not re-consulted on every venue tick,
      // so indicators must still be re-run per tick when every-tick is on.
      if (rerunMode === 'every-tick') scheduleRerun();
      return;
    }
    // Record the tick time synchronously so subsequent ticks within the
    // minimum gap are coalesced instead of each chaining a new engine round
    // trip. (Setting it inside `run()` below is too late: the throttle check
    // runs before `run()` executes, so every quick tick sees the stale value.)
    lastEngineTickAt = Date.now();
    const run = async (): Promise<{ painted: string; shouldRerun: boolean }> => {
      try {
        const t = await tickChartDataSession(endpoint, apiKey, key, limit);
        if (!t.ok || !isCurrent()) return { painted: 'failed', shouldRerun: false };
        // Engine reports nothing changed and we already hold a window: skip
        // the bar re-read entirely (it costs 0.5–1.5s for 10k bars).
        if (t.unchanged === true && store.bars.length > 0) {
          // "Unchanged" against a market that has moved on means the engine's
          // series is frozen (its upstream stopped advancing): painting nothing
          // would keep the stale chart tail forever. Report the staleness and
          // repair the engine's series from AXIS' data. The engine's window *is*
          // the chart's here, so there is nothing newer to paint either way.
          const reason = engineSeriesStale({
            // The engine reported "no change", so its series is the chart's.
            chartBars: store.bars,
            engineBars: store.bars,
            interval: iv,
            marketNow: newestTriggerTime,
          });
          if (reason) reportStaleEngine(reason, newestBarTime(store.bars) || null);
          return { painted: 'noop', shouldRerun: false };
        }
        // A few appended bars: re-read only the tail and merge locally instead
        // of downloading the full window. Falls through to the full read when
        // the tail does not overlap the chart (history rewrite / resync).
        if (
          t.appended != null &&
          t.appended >= 0 &&
          t.appended <= ENGINE_OWNED_APPEND_CAP &&
          store.bars.length > 0
        ) {
          try {
            const tail = await getDataSeriesBars(endpoint, apiKey, key, t.appended + 3);
            if (isCurrent() && tail.length) {
              const curTip = store.bars[store.bars.length - 1]!;
              const at = tail.findIndex((b) => b.time === curTip.time);
              if (at >= 0) {
                if (at < tail.length - 1 || !sameEngineOhlc(curTip, tail[at]!)) {
                  appendLiveBar(tail[at]!, { via: 'worker' });
                }
                for (let i = at + 1; i < tail.length; i++) {
                  if (!isCurrent()) break;
                  appendLiveBar(tail[i]!, { via: 'worker' });
                }
                const tip = tail[tail.length - 1]!;
                const prevLastSeen = lastSeenBarTime;
                lastSeenBarTime = Math.max(lastSeenBarTime, tip.time);
                if (!isCurrent()) return { painted: 'append', shouldRerun: false };
                const mode = liveRerunDecision();
                const timeAdvanced = tip.time > prevLastSeen;
                return {
                  painted: 'append',
                  shouldRerun: mode === 'every-tick' ? true : timeAdvanced || venueClosed,
                };
              }
            }
          } catch {
            /* tail merge failed — fall through to the full read */
          }
        }
        const proBars = await getDataSeriesBars(endpoint, apiKey, key, limit);
        if (!isCurrent() || !proBars.length) {
          return { painted: 'noop', shouldRerun: false };
        }
        // Never back-date the chart from a frozen engine window: the engine's
        // series can sit behind the chart the Data Manager / venue path already
        // holds, or behind the venue trigger clock. Painting it would re-open
        // the same stale window on every tick. Keep the chart, report once and
        // repair the engine's series from AXIS' data.
        const staleReason = engineSeriesStale({
          chartBars: store.bars,
          engineBars: proBars,
          interval: iv,
          marketNow: newestTriggerTime,
        });
        if (staleReason) {
          reportStaleEngine(staleReason, newestBarTime(proBars) || null);
          // Report + repair, but only refuse a paint that would back-date a
          // fresher chart. A window that is merely behind the venue's forming
          // bar still advances the chart, and skipping it would pin the candles
          // while every other series keeps moving.
          if (engineWindowBehindChart(store.bars, proBars, iv)) {
            return { painted: 'stale', shouldRerun: false };
          }
        }
        const prevLastSeen = lastSeenBarTime;
        const diff = diffEngineOwnedBars(store.bars, proBars);
        if (diff.kind === 'noop') {
          return { painted: 'noop', shouldRerun: false };
        }
        if (diff.kind === 'tip') {
          // Forming bar moved, window unchanged: update the tip in place
          // (store path-set, no array clone) + O(1) `series.update`. The full
          // `setBarsQuiet` + `setDataToChart` repaint is unnecessary here.
          const tip = proBars[proBars.length - 1]!;
          appendLiveBar(tip, { via: 'worker' });
          lastSeenBarTime = Math.max(lastSeenBarTime, tip.time);
        } else if (diff.kind === 'append') {
          // Same prefix plus a few new bars: revise the former tip first
          // (it may have closed with final values), then extend per bar.
          const curLen = store.bars.length;
          if (diff.reviseTip && curLen > 0) {
            const revised = proBars[curLen - 1]!;
            appendLiveBar(revised, { via: 'worker' });
          }
          for (const nb of diff.newBars) {
            if (!isCurrent()) break;
            // Store first (`PaneManager.appendBar` reads it for HA mapping),
            // then the O(1) chart update.
            appendLiveBar(nb, { via: 'worker' });
          }
          const tip = proBars[proBars.length - 1]!;
          lastSeenBarTime = Math.max(lastSeenBarTime, tip.time);
        } else {
          // Engine-owned mode: merge engine bars into the venue window instead of
          // replacing the entire window. Venue's closed candles keep their OHLC;
          // only times the engine knows that the chart doesn't are appended.
          // This avoids repainting the full window on every engine tick and
          // prevents PYNE's stored/stale OHLC from overwriting venue candles
          // that are already painted correctly.
          const merged = mergeEngineSnapshot(store.bars, proBars);
          const changed =
            merged.length !== store.bars.length ||
            merged[merged.length - 1]?.time !== store.bars[store.bars.length - 1]?.time;
          if (changed) {
            setBarsQuiet(merged);
            setDataToChart(merged, { fit: false, clearMarkers: false });
          }
          const tip = merged[merged.length - 1] ?? proBars[proBars.length - 1]!;
          lastSeenBarTime = Math.max(lastSeenBarTime, tip.time);
        }
        // Introspection only: the engine's own session bookkeeping (bars / idle /
        // TTL). Throttled inside the client, so this cannot add a request per tick.
        const session = await refreshLiveSessionTelemetry();
        if (isCurrent() && session) {
          setTelemetryPlane('stream', {
            detail:
              `${sym} ${iv} · session ${session.bars ?? '?'} bars` +
              (session.idleSeconds != null ? ` · idle ${Math.round(session.idleSeconds)}s` : '') +
              (session.ttlSeconds != null ? ` · ttl ${Math.round(session.ttlSeconds)}s` : ''),
          });
        }
        if (!isCurrent()) return { painted: diff.kind, shouldRerun: false };
        // Heavy histories throttle every-tick → bar-close; an engine that
        // advertises bar close only also falls back here — the stored
        // preference itself is never rewritten.
        const mode = liveRerunDecision();
        const tipTime = proBars[proBars.length - 1]!.time;
        const timeAdvanced = tipTime > prevLastSeen;
        const shouldRerun = mode === 'every-tick' ? true : timeAdvanced || venueClosed;
        return { painted: diff.kind, shouldRerun };
      } catch {
        // Tick / bars fetch failed — keep the last good series; no new data
        // means no re-run (evaluating stale bars would just dirty `needsRerun`
        // and re-run again next tick).
        return { painted: 'failed', shouldRerun: false };
      }
    };
    const paint = enginePaintChain.then(run, run);
    enginePaintChain = paint;
    if (isCurrent()) {
      // Schedule the re-run only once this paint settles so it evaluates the
      // freshly painted bars. `scheduleRerun` coalesces bursts via its
      // debounce + `needsRerun` gate, and re-checks the chain at fire time.
      void paint.then(
        (outcome) => {
          if (isCurrent() && outcome?.shouldRerun) scheduleRerun();
        },
        () => {
          /* run() never rejects; belt-and-braces */
        },
      );
    }
  };

  /** Schedule a queue flush: rAF while visible, timer fallback while hidden. */
  const scheduleLiveBarFlush = () => {
    if (liveBarRaf || liveBarTimer) return;
    const canRaf = !isPageHidden() && typeof requestAnimationFrame === 'function';
    if (canRaf) {
      liveBarRaf = requestAnimationFrame(flushPendingBar);
      // Safety net: if rAF never fires (tab hidden mid-frame), the timer
      // still advances the queue under background throttling.
      liveBarTimer = setTimeout(flushPendingBar, LIVE_BAR_FALLBACK_MS);
      return;
    }
    liveBarTimer = setTimeout(flushPendingBar, 0);
  };

  // Per-plugin config (Topbar config row → store.pluginsConfig) — e.g. ccxt-ws exchange id
  const streamCfg =
    ((store.pluginsConfig || {})[pluginKey('stream', stream.id)] as
      Record<string, unknown> | undefined) || {};
  let stop: () => void;
  try {
    stop = stream.start({
      symbol: sym,
      interval: iv,
      lastBar,
      config: streamCfg,
      onBar: (raw: Bar) => {
        if (!isCurrent()) return;
        // Drop partial / NaN OHLCV so a bad venue tick cannot poison the chart
        const bar = sanitizeBar(raw);
        if (!bar) return;
        // Queue in order, coalescing open-bar ticks of the same slot onto the tail.
        // Only distinct slots grow the queue, so the cap below cannot evict a
        // closed slot that a hidden tab's tick burst would otherwise have pushed out.
        const tail = pendingLiveBars[pendingLiveBars.length - 1];
        if (tail && tail.time === bar.time) pendingLiveBars[pendingLiveBars.length - 1] = bar;
        else pendingLiveBars.push(bar);
        // Bound memory when a hidden tab queues hours of distinct slots.
        if (pendingLiveBars.length > 5000) {
          pendingLiveBars.splice(0, pendingLiveBars.length - 5000);
        }
        scheduleLiveBarFlush();
      },
      onStatus: (s) => {
        if (liveEpoch !== epoch) return;
        try {
          if (s.state === 'open') {
            if (!store.live.active) return;
            const since = outageSince;
            outageSince = 0;
            const recovered = since > 0 && Date.now() - since >= LONG_OUTAGE_MS;
            // Batch stream.status + telemetry so HUD/Topbar share one flush
            (() => {
              setStore('stream', 'status', 'connected');
              setTelemetryState('stream', 'open', {
                detail: s.detail || s.url || `${sym} ${iv}`,
                error: null,
              });
            })();
            // Routine opens stay in the log. Toast only after a long outage.
            // The URL stays on the stream plane (ledger). A toast with the raw
            // socket URL covers the chart; only a long outage is worth a card,
            // and that card does not repeat the endpoint.
            appendLog('ok', recovered ? 'Live data is back' : 'Stream open', 'stream', {
              toast: recovered,
            });
            if (recovered) {
              // WS was down for a while (backgrounded tab, network drop) — REST
              // backfill any slots the socket missed so aggregation stays dense.
              void import('../data/background-catchup')
                .then(({ repairChartGapsAfterBackground }) =>
                  repairChartGapsAfterBackground('reconnect'),
                )
                .catch(() => {});
            }
          } else if (s.state === 'reconnecting') {
            if (!store.live.active) return;
            if (!outageSince) outageSince = Date.now();
            (() => {
              setStore('stream', 'status', 'connecting');
              setTelemetryState('stream', 'degraded', { detail: s.detail || 'reconnecting' });
            })();
            // Log only. Identical bursts collapse to one line. No toast.
            appendLog('warn', `Stream reconnecting${s.detail ? ` · ${s.detail}` : ''}`, 'stream', {
              toast: false,
            });
          } else if (s.state === 'closed') {
            // Exhausted reconnect while Live is still armed → Offline, not a success Live chip
            if (!store.live.active) {
              (() => {
                setStore('stream', 'status', 'disconnected');
                setTelemetryState('stream', 'closed');
              })();
            } else {
              // Any unexpected close while Live is armed (reconnect exhausted, or a
              // plain socket drop from a non-reconnecting stream) → Offline, not Live.
              outageSince = 0;
              (() => {
                setStore('stream', 'status', 'disconnected');
                setTelemetryState('stream', 'closed', { detail: s.detail });
              })();
              const why =
                s.detail === 'reconnect exhausted'
                  ? 'retries exhausted'
                  : s.detail || 'connection closed';
              appendLog('error', `Stream offline · ${why}`, 'stream', { toast: true });
            }
          }
        } catch {
          /* status UI best-effort */
        }
      },
      onError: (e) => {
        if (liveEpoch !== epoch) return;
        try {
          const msg = e?.message || 'Stream error';
          appendLog('error', msg, 'stream');
          setStatus('error', `Live error: ${msg}`);
          // Preserve error telemetry/status while clearing live.active
          stopLive({ reason: 'error', error: msg });
        } catch {
          /* ignore */
        }
      },
    });
  } catch (err: unknown) {
    // Synchronous start failure: report it and disarm Live. Without this,
    // live.active stays true with no socket behind it.
    const msg = err instanceof Error && err.message ? err.message : 'Stream failed to start';
    liveEpoch += 1;
    cancelPendingLiveBarFlush();
    (() => {
      setLive(false);
      setStore('stream', 'status', 'error');
      setTelemetryState('stream', 'error', { error: msg });
      setStatus('error', `Live error: ${msg}`);
    })();
    appendLog('error', msg, 'stream');
    return;
  }

  // If a nested stop/restart happened during start (unlikely), drop this stop
  if (liveEpoch !== epoch) {
    try {
      stop();
    } catch {
      /* ignore */
    }
    return;
  }

  currentStop = stop;

  // Background-tab safety net: DSM auto-identifies + repairs holes left while
  // hidden (visibility / focus / online), so the chart always delivers correct
  // data even after rAF + timer throttling. Installed once, idempotent.
  try {
    void import('../data/background-catchup')
      .then(({ startBackgroundCatchup }) => {
        try {
          startBackgroundCatchup();
        } catch {
          /* ignore */
        }
      })
      .catch(() => {});
  } catch {
    /* catch-up is best-effort */
  }

  // Capabilities usually warm when Scripts mounts. Live can start first, and
  // getCachedEngineCapabilities() then defaults to liveStream:false → calculator
  // (REST/WS /run every tick, Degraded overlays). Probe /health here so the
  // stream route flips on as soon as PYNE advertises live_stream.
  void getEngineCapabilities()
    .then((caps) => {
      if (liveEpoch !== epoch || !store.live.active) return;
      if (routeEngineRun(caps).useStream) scheduleRerun({ immediate: true });
    })
    .catch(() => {
      /* default caps keep the calculator path until Scripts/health warms */
    });

  // Visible chart scripts start immediately — do not wait for the first venue
  // tick or a manual Run. On the stream path, flush with no debounce so every
  // overlay subscribes before the first kline debounce window.
  scheduleRerun({ immediate: streamRouteActive() });
  // Successful repair schedules its own rerun after merging filled bars.
  void repairLiveInternalGaps(epoch);

  // Inactive multi-chart slots: secondary venue sockets (A1.2.2).
  try {
    if (liveEpoch === epoch && store.live.active) syncSlotLiveMux({ streamId: id });
  } catch {
    /* mux optional */
  }
}

/**
 * Tear down the active stream, clear reconnect timers, and mark live inactive.
 * Safe to call when no stream is running; re-entrant-safe.
 */
export function stopLive(opts?: StopLiveOpts): void {
  const reason: StopLiveReason = opts?.reason ?? 'user';
  const wasActive = store.live.active;

  // Invalidate session first so in-flight callbacks no-op
  liveEpoch += 1;
  cancelPendingLiveBarFlush();

  // Mark inactive before stop() so reconnect closed callbacks don't fight UI state
  if (reason === 'error') {
    const err = opts?.error || 'Stream error';
    (() => {
      setLive(false);
      setStore('stream', 'status', 'error');
      setTelemetryState('stream', 'error', { error: err });
    })();
  } else if (reason === 'user') {
    (() => {
      setLive(false);
      setStore('stream', 'status', 'disconnected');
      setTelemetryState('stream', 'closed', { error: null });
    })();
  } else {
    setLive(false);
  }
  // reason === 'restart': startLive overwrites status/telemetry immediately after

  try {
    stopSlotLiveMux();
  } catch {
    /* mux optional */
  }

  // Release server-side evaluation sessions. The initial run creates them for
  // a live chart (one call, then deltas), so stopping live must not leave them
  // to the 15-minute server TTL. Fire-and-forget: the DELETE is best-effort.
  void import('../engines/live-sessions')
    .then((m) => m.releaseLiveSessions())
    .catch(() => {
      /* sessions are optional */
    });

  // Null before invoke so nested stopLive / onError re-entry is a no-op
  const stop = currentStop;
  currentStop = null;
  if (stop) {
    try {
      stop();
    } catch {
      /* ignore plugin stop errors */
    }
  }

  if (wasActive && reason === 'user') {
    appendLog('info', 'Live stopped', 'stream');
  }

  if (rerunTimer) {
    clearTimeout(rerunTimer);
    rerunTimer = null;
  }
  // Drop in-flight gate so the next startLive can schedule reruns
  // (a hung prior runAndApply must not block suite / restarts forever).
  rerunInFlight = false;
  clearScriptStreamRetry();
  // Engine-owned mode: drop the serialized paint chain and release the
  // chart's engine session so a symbol change / restart starts clean.
  enginePaintChain = Promise.resolve();
  releaseChartDataSession();
  // Stream path: disconnect the subscription socket and clear statuses.
  streamStop();
}

/**
 * Honour Settings “Enable live stream” (`live.preferAfterLoad`).
 * Starts the paired WebSocket when bars are loaded; stops live when off.
 */
export function syncLiveToPreference(): void {
  if (!store.live.preferAfterLoad) {
    if (store.live.active) stopLive();
    return;
  }
  if (!store.bars.length || store.live.active) return;
  const streamId = store.live.streamId || defaultStreamForSource(store.source);
  startLive(streamId, store.symbol, store.interval);
}

/** Visible applied sources that belong in the live re-run loop (not library()). */
function isLiveRerunScript(s: { visible?: boolean; code?: string }): boolean {
  return !!(s.visible && s.code?.trim() && detectScriptKind(s.code) !== 'library');
}

/**
 * Debounced re-run of all visible indicators after live bars.
 * Silent: no Results drawer spam; updates chart overlays only.
 *
 * Does **not** cancel an in-flight interactive Run (MTF / request.security).
 * Those set `live.needsRerun` and flush after the interactive epoch ends.
 *
 * `immediate` skips the adaptive debounce (used on live start when the stream
 * route is already active so overlays subscribe without waiting on venue quiet).
 */
function scheduleRerun(opts?: { immediate?: boolean }) {
  if (!store.bars?.length) return;
  if (!store.scripts.some(isLiveRerunScript)) return;
  // Interactive Run owns the engine — mark dirty and wait (do not beginRunEpoch)
  if (isInteractiveRunInFlight()) {
    if (!store.live.needsRerun) setStore('live', 'needsRerun', true);
    return;
  }
  // Timer already armed or cycle in flight: remember bars advanced, don't drop work
  if (rerunTimer || rerunInFlight) {
    if (!store.live.needsRerun) setStore('live', 'needsRerun', true);
    return;
  }
  const epochAtSchedule = liveEpoch;
  // Adaptive debounce: heavier histories need longer quiet windows. Live-start
  // on the stream path passes immediate so every visible script subscribes now.
  const barN = store.bars?.length ?? 0;
  const adaptive = opts?.immediate ? 0 : barN >= 10_000 ? 900 : barN >= 2_500 ? 600 : 400;
  const holdoff = rerunHoldoffMs(
    liveRerunDecision(),
    lastBarCloseRunMs,
    Date.now() - lastBarCloseRunEndedAt,
  );
  const debounceMs = Math.max(adaptive, holdoff);
  const cycleMode = liveRerunDecision();
  rerunTimer = setTimeout(async () => {
    rerunTimer = null;
    if (liveEpoch !== epochAtSchedule || !store.live.active) return;
    if (rerunInFlight) {
      if (!store.live.needsRerun) setStore('live', 'needsRerun', true);
      return;
    }
    // Interactive may have started during the debounce window
    if (isInteractiveRunInFlight()) {
      if (!store.live.needsRerun) setStore('live', 'needsRerun', true);
      return;
    }
    // Engine-owned live: an engine paint may still be in flight — the paint
    // chain (two engine round-trips) routinely resolves slower than this
    // debounce. Wait for it so the cycle evaluates the freshly painted
    // window instead of the stale pre-paint one (which left `needsRerun`
    // dirty and re-ran again next tick). Only paints already queued are
    // awaited — later ticks queue new links without starving this cycle.
    if (isEngineOwnedLive()) {
      try {
        await enginePaintChain;
      } catch {
        /* failed paint still leaves the last good bars for evaluation */
      }
      if (liveEpoch !== epochAtSchedule || !store.live.active) return;
      if (isInteractiveRunInFlight()) {
        if (!store.live.needsRerun) setStore('live', 'needsRerun', true);
        return;
      }
      if (rerunInFlight) {
        if (!store.live.needsRerun) setStore('live', 'needsRerun', true);
        return;
      }
    }
    // Scripts evaluate over venue `store.bars` (streamEvalScript). No PYNE
    // OHLCV series drive to await — venue multiplex owns candle paint.
    rerunInFlight = true;
    rerunAttemptCount += 1;
    const cycleStarted = performance.now();
    setStore('live', 'needsRerun', false);
    try {
      // One shared epoch for the cycle so concurrent members do not
      // supersede each other's chart apply (a newer interactive Run still
      // supersedes the whole cycle, as before). Producers of plot sources
      // run in earlier levels; independent scripts inside a level run
      // together, bounded.
      // Do not bump the global run epoch: that cancelled in-flight catalog
      // adds ("Run superseded") and skipped their first paint. Share the
      // current generation so members still apply together.
      if (isInteractiveRunInFlight()) {
        if (!store.live.needsRerun) setStore('live', 'needsRerun', true);
        return;
      }
      const batch = currentRunEpoch();
      const levels = groupIndicatorsByPlotDepLevel(store.scripts.filter(isLiveRerunScript));
      for (const level of levels) {
        if (liveEpoch !== epochAtSchedule || !store.live.active) break;
        if (isInteractiveRunInFlight()) {
          if (!store.live.needsRerun) setStore('live', 'needsRerun', true);
          break;
        }
        await mapWithConcurrencyLimit(level, LIVE_RERUN_MAX_CONCURRENT, async (ind) => {
          if (liveEpoch !== epochAtSchedule || !store.live.active) return;
          if (isInteractiveRunInFlight()) {
            if (!store.live.needsRerun) setStore('live', 'needsRerun', true);
            return;
          }
          try {
            const runCalculator = () =>
              runAndApply(ind.code, ind.id, {
                silent: true,
                openResults: false,
                inputs: ind.inputValues,
                strategyProps: ind.strategyProps,
                liveTick: true,
                epoch: batch,
              });
            if (streamRouteActive()) {
              // No engine key: /ws/live cannot evaluate. Fall through to a
              // normal re-run so guest RSI/MACD/SMA follow the candles.
              if (guestStreamNeedsCalculator(engineApiKey().length > 0, null)) {
                await runCalculator();
                return;
              }
              // Stream owns the script when the key is present.
              // After StreamFallbackError, wait out exponential backoff before
              // the next subscribe/eval so a broken script cannot hammer /ws/live.
              // idle/released (PYNE unsubscribe ack) always re-attempts: the sub
              // is gone and backoff must not leave the overlay blank.
              // `no-auth` is not a dead socket — the calculator path still runs.
              if (!shouldEvalScriptStream(ind.id)) return;
              if (isScriptStreamReleased(ind.id)) clearScriptStreamRetry(ind.id);
              try {
                await streamEvalScript(ind);
                clearScriptStreamRetry(ind.id);
              } catch (e) {
                if (!(e instanceof StreamFallbackError)) throw e;
                if (guestStreamNeedsCalculator(true, e)) {
                  await runCalculator();
                  return;
                }
                const noted = noteScriptStreamFallback(
                  ind.id,
                  e.reason || e.message,
                  Date.now(),
                  undefined,
                  e.message,
                );
                setScriptStatus(ind.id, 'degraded', noted.message);
              }
              return;
            }
            await runCalculator();
          } catch {
            // runAndApply never rejects (last-resort fence); belt-and-braces
            // so one script cannot fail the whole live cycle.
          }
        });
      }
    } finally {
      // A stale cycle (session stopped / restarted mid-run) must not clear the gate
      // that a newer session's cycle now holds — stopLive already released it.
      if (liveEpoch === epochAtSchedule) {
        if (cycleMode === 'bar-close') {
          lastBarCloseRunMs = Math.max(0, performance.now() - cycleStarted);
          lastBarCloseRunEndedAt = Date.now();
        }
        rerunInFlight = false;
        // Forming ticks no longer set needsRerun on bar-close engines, so this
        // only re-arms when a candle closed during the run — and not before
        // the run's own duration has elapsed.
        if (store.live.active && store.live.needsRerun && !isInteractiveRunInFlight()) {
          scheduleRerun();
        }
      }
    }
  }, debounceMs);
}

/**
 * Public entry for deferred live re-runs after an interactive Run finishes.
 * Safe to call when live is inactive (no-op).
 */
export function scheduleLiveRerun(): void {
  if (!store.live?.active) return;
  scheduleRerun();
}

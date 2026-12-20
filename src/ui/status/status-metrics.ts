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
 * Pure telemetry model for the expandable status deck.
 *
 * The status bar keeps its one-line scanline; the deck above it answers four
 * questions a trader actually asks during a session:
 *
 * 1. **Signal path** — where is the data, and which hop is unhealthy?
 * 2. **Latency** — how long does a run and a tick→frame take, with a window?
 * 3. **Data depth** — how much history is loaded beyond the visible window,
 *    and how fresh is the tip?
 * 4. **Last run** — what ran, how big was it, and what did a strategy make?
 *
 * Everything here is derived from real telemetry (`store.telemetry`,
 * `paintLatencyStats`, bar planes, the last run). No invented scores, no
 * "health percentage" that nothing measures. The builder takes plain inputs
 * so it can be unit-tested without a browser or a live store.
 *
 * @module ui/status/status-metrics
 */

import type { FeedSubscription, PlaneTelemetry, TelemetryState } from '../../store/types';
import type { PaintLatencyStats } from '../../chart/paint-latency';
import type { RunResult } from '../../indicators/runner';
import type { StrategyStats } from '../../results/strategy';
import type { HudSnapshot } from '../hud-model';
import { formatMoney, formatPct } from '../../results/strategy';
import { formatBarCount } from '../bar-count';
import { formatLatency, formatTickAge, latencySampleStats, transportLabel } from '../telemetry';

/** Shared tone vocabulary for the deck and the scanline health dot. */
export type SignalState = 'idle' | 'ok' | 'warn' | 'load' | 'err';

/** One station on the signal path. */
export interface SignalNode {
  id: 'source' | 'stream' | 'engine' | 'chart';
  /** Fixed uppercase role (`SOURCE`, `STREAM`, …). */
  label: string;
  /** Short dynamic name (`binance-ws`, `server`, …). */
  name: string;
  /** Transport + state, or the bar count for the chart station. */
  detail: string;
  state: SignalState;
}

/** One hop between two stations. */
export interface SignalHop {
  /** ≤14 characters — the SVG label budget. */
  label: string;
  state: SignalState;
}

/** Rolling window summary used by both latency rows. */
export interface LatencyWindow {
  n: number;
  last: number | null;
  p50: number | null;
  p95: number | null;
  max: number | null;
  /** Oldest → newest, for the sparkline. */
  samples: number[];
}

/** Strategy summary computed by the caller (it needs bars + fill prefs). */
export interface StrategySummary {
  stats: StrategyStats;
  /** Cumulative equity after each closed trade, for the sparkline. */
  equity: number[];
}

/** Identity shown in the deck header. */
export interface StatusIdentity {
  symbol: string;
  interval: string;
  exchange: string;
  venue?: string;
  market?: string;
  authMode?: string;
  engine: string;
  source: string;
  stream: string;
}

/** Data-depth figures: visible window vs everything the dataset holds. */
export interface DepthMetrics {
  windowBars: number;
  datasetBars: number;
  backfillBars: number;
  /** Visible window as a fraction of the dataset (0…1). */
  windowShare: number;
  lastBarTime: number | null;
  lastBarAgeMs: number | null;
  tickAgeMs: number | null;
}

/** Last-run facts, straight from `RunResult` + `meta`. */
export interface LastRunMetrics {
  name: string;
  status: 'success' | 'error';
  ms: number | null;
  /** Plot series count (`series` keys; falls back to one primary plot). */
  series: number;
  events: number;
  errors: number;
  bars: number;
  mode: string;
  transport: string;
}

/** Engine-owned feed facts for the active series, when one exists. */
export interface FeedMetrics {
  status: string;
  verified: string;
  have: number | null;
  need: number | null;
  ageMs: number | null;
}

/**
 * Engine compose facts cut from the scanline — deck-only detail. What the
 * old ENG / RUN / MODE / PATH / Compose chips said, in plain words.
 */
export interface ComposeFacts {
  /** Product implementing Pine (`pyne Pro API (CPython)`, `pyodide (in-tab Wasm)`). */
  product: string;
  /** Runtime class: browser | server | worker. */
  run: string;
  /** Where calculation lives: local | remote. */
  topology: string;
  /** Execution mode: interpret | compile | auto. */
  mode: string;
  /** Run hop: WS | REST, or `in tab` for browser runs. */
  hop: string;
  /** Storage plane (`local · open`). */
  storage: string;
}

/**
 * Wire card facts — the engine socket, the AXB1 binary encoding, delta
 * envelope traffic and the measured main-thread fps, in one card.
 */
export interface WireMetrics {
  /** `axb1-full` | `axb1` | `json` — negotiated encoding. */
  encoding: string;
  transport: string;
  open: boolean;
  reconnectAttempts: number;
  /** Binary AXB1 envelopes decoded. */
  axb1: number;
  /** JSON text frames decoded. */
  json: number;
  deltas: number;
  fulls: number;
  closes: number;
  seqGaps: number;
  resyncs: number;
  jsonFallbacks: number;
  malformed: number;
  lastFrameAgeMs: number | null;
  fps: number;
  fpsActive: boolean;
}

/** Everything the deck renders. */
export interface StatusMetrics {
  identity: StatusIdentity;
  path: {
    nodes: SignalNode[];
    hops: SignalHop[];
    /** One-line causal summary (`tick 2s · p95 12ms`). */
    headline: string;
  };
  runLatency: LatencyWindow;
  paintLatency: LatencyWindow & { suspended: number; budgetMs: number };
  depth: DepthMetrics;
  lastRun: LastRunMetrics | null;
  strategy: StrategySummary | null;
  feed: FeedMetrics | null;
  /** Engine compose facts, when the caller supplies a HUD snapshot. */
  compose: ComposeFacts | null;
  /** Wire / AXB1 / delta-traffic card, when a live wire exists. */
  wire: WireMetrics | null;
  health: SignalState;
}

/** Inputs for {@link buildStatusMetrics} — all plain, all optional. */
export interface StatusMetricsInput {
  identity: StatusIdentity;
  telemetry?: TelemetryState;
  /** Engine snapshot from `deriveHud` — the source of the compose facts. */
  hud?: HudSnapshot | null;
  runLatencySamples?: readonly number[];
  lastRunMs?: number | null;
  paint?: PaintLatencyStats;
  paintSamples?: readonly number[];
  windowBars?: number;
  datasetBars?: number;
  lastBarTime?: number | null;
  lastRun?: RunResult | null;
  strategy?: StrategySummary | null;
  feed?: FeedSubscription | null;
  /** Live-wire snapshot (`streamWireState()`); null keeps the card absent. */
  wire?: {
    open: boolean;
    stats?: { reconnectAttempts?: number } | null;
    wire: {
      encoding: string;
      transport: string;
      axb1: number;
      json: number;
      malformed: number;
      deltas: number;
      fulls: number;
      closes: number;
      seqGaps: number;
      resyncs: number;
      jsonFallbacks: number;
      lastFrameAt: number | null;
    };
  } | null;
  /** Measured fps from the shared sampler. */
  fps?: number;
  fpsActive?: boolean;
  /** App status (`ready` / `loading` / `running` / `error`), when known. */
  appStatus?: string;
  /** Wall-clock ms used for freshness figures. */
  now: number;
  /** Frame budget for the paint p95 gauge (default 60 fps). */
  frameBudgetMs?: number;
}

/** 60 fps frame budget (16.67 ms) — the honest threshold for tick → paint. */
export const FRAME_BUDGET_MS = 1000 / 60;

const STATE_RANK: Record<SignalState, number> = { idle: 0, ok: 1, load: 2, warn: 3, err: 4 };

/** Map a connection state onto the shared signal tone. */
export function connToSignal(state: PlaneTelemetry['state'] | undefined): SignalState {
  switch (state) {
    case 'open':
      return 'ok';
    case 'connecting':
      return 'load';
    case 'degraded':
      return 'warn';
    case 'error':
      return 'err';
    default:
      return 'idle';
  }
}

/** Map a feed subscription status onto the shared signal tone. */
export function feedToSignal(status: string | undefined): SignalState {
  switch (status) {
    case 'live':
      return 'ok';
    case 'degraded':
      return 'warn';
    case 'error':
      return 'err';
    case 'connecting':
    case 'datafeed-loading':
    case 'calculating':
      return 'load';
    default:
      return 'idle';
  }
}

/** Worst (highest-severity) state in a list. */
export function worstState(...states: Array<SignalState | undefined>): SignalState {
  let worst: SignalState = 'idle';
  for (const s of states) {
    if (s && STATE_RANK[s] > STATE_RANK[worst]) worst = s;
  }
  return worst;
}

/**
 * Scanline health dot: worst of the four planes (plus on-chain when probed)
 * and the app status. Error outranks a degraded plane, which outranks a
 * connecting one — the dot never claims "live" while something is broken.
 */
export function overallHealth(
  telemetry: TelemetryState | undefined,
  appStatus?: string,
): SignalState {
  const planes = [
    telemetry?.source,
    telemetry?.stream,
    telemetry?.engine,
    telemetry?.storage,
    telemetry?.onchain,
  ].map((p) => connToSignal(p?.state));
  const app: SignalState =
    appStatus === 'error'
      ? 'err'
      : appStatus === 'loading' || appStatus === 'running'
        ? 'load'
        : 'ok';
  return worstState(...planes, app);
}

/** Word for a tone (deck header + inspector copy). */
export function signalWord(state: SignalState): string {
  switch (state) {
    case 'ok':
      return 'live';
    case 'load':
      return 'connecting';
    case 'warn':
      return 'degraded';
    case 'err':
      return 'error';
    default:
      return 'idle';
  }
}

/** Plane state word (`open`, `connecting`, …), or `idle`. */
function connWord(state: PlaneTelemetry['state'] | undefined): string {
  return state && state !== 'closed' ? state : 'idle';
}

/** Truncate an SVG label without inventing a shorter name. */
export function clipLabel(text: string, max = 13): string {
  const s = String(text ?? '').trim();
  if (s.length <= max) return s;
  return `${s.slice(0, Math.max(1, max - 1))}…`;
}

/** Bar times may be unix seconds (store) or ms (some engine payloads). */
function timeToMs(t: number | null | undefined): number | null {
  if (t == null || !Number.isFinite(t) || t <= 0) return null;
  return t < 1e12 ? t * 1000 : t;
}

function latencyWindow(
  stats: {
    n: number;
    last: number | null;
    p50: number | null;
    p95: number | null;
    max: number | null;
  },
  samples: readonly number[],
): LatencyWindow {
  return {
    n: stats.n,
    last: stats.last,
    p50: stats.p50,
    p95: stats.p95,
    max: stats.max,
    samples: samples.filter((v) => Number.isFinite(v)),
  };
}

/** Paint p95 tone against the frame budget (1× ok, 2× warn, above err). */
function paintTone(p95: number | null, budget: number): SignalState {
  if (p95 == null) return 'idle';
  if (p95 <= budget) return 'ok';
  if (p95 <= budget * 2) return 'warn';
  return 'err';
}

/**
 * Build the deck model.
 *
 * @param input - Plain telemetry slices; every field is optional except identity/now.
 * @returns A render-ready {@link StatusMetrics} snapshot.
 */
export function buildStatusMetrics(input: StatusMetricsInput): StatusMetrics {
  const now = input.now;
  const telemetry = input.telemetry;
  const runStats = latencySampleStats(input.runLatencySamples ?? []);
  const runLast = input.lastRunMs ?? runStats.last;
  const runLatency = latencyWindow(
    {
      n: runStats.n,
      last: runLast,
      p50: runStats.p50,
      p95: runStats.p95,
      max: runStats.max,
    },
    input.runLatencySamples ?? [],
  );

  const budgetMs = input.frameBudgetMs ?? FRAME_BUDGET_MS;
  const paintStats = input.paint ?? {
    n: 0,
    last: null,
    p50: null,
    p95: null,
    max: null,
    suspended: 0,
  };
  const paintLatency = {
    ...latencyWindow(paintStats, input.paintSamples ?? []),
    suspended: paintStats.suspended,
    budgetMs,
  };

  const windowBars = Math.max(0, Math.round(input.windowBars ?? 0));
  const datasetBars = Math.max(windowBars, Math.round(input.datasetBars ?? 0));
  const backfillBars = Math.max(0, datasetBars - windowBars);
  const lastBarMs = timeToMs(input.lastBarTime);
  const tickAt = telemetry?.lastTick?.at ?? null;

  const source = telemetry?.source;
  const stream = telemetry?.stream;
  const engine = telemetry?.engine;
  const feedState = input.feed ? feedToSignal(input.feed.status) : 'idle';

  const sourceState = connToSignal(source?.state);
  const streamState = connToSignal(stream?.state);
  const engineState = connToSignal(engine?.state);
  const chartState: SignalState = windowBars > 0 ? 'ok' : 'idle';

  const nodes: SignalNode[] = [
    {
      id: 'source',
      label: 'SOURCE',
      name: clipLabel(input.identity.venue || source?.id || 'source'),
      detail: `${transportLabel(source?.transport ?? 'none')} · ${connWord(source?.state)}`,
      state: sourceState,
    },
    {
      id: 'stream',
      label: 'STREAM',
      name: clipLabel(stream?.id || input.identity.stream || 'stream'),
      detail: `${transportLabel(stream?.transport ?? 'none')} · ${connWord(stream?.state)}`,
      state: streamState,
    },
    {
      id: 'engine',
      label: 'ENGINE',
      name: clipLabel(engine?.id || input.identity.engine || 'engine'),
      detail: `${formatLatency(engine?.latencyMs)} · ${connWord(engine?.state)}`,
      state: engineState,
    },
    {
      id: 'chart',
      label: 'CHART',
      name: 'chart',
      detail: `${formatBarCount(windowBars)} bars`,
      state: chartState,
    },
  ];

  const paintHop = paintLatency.p95;
  const hops: SignalHop[] = [
    {
      label: transportLabel(stream?.transport ?? 'none'),
      state: worstState(sourceState, streamState),
    },
    {
      label:
        engine?.latencyMs != null && Number.isFinite(engine.latencyMs)
          ? formatLatency(engine.latencyMs)
          : transportLabel(engine?.transport ?? 'none'),
      state: engineState,
    },
    {
      label: paintHop != null ? `p95 ${formatLatency(paintHop)}` : 'frame',
      state: paintTone(paintHop, budgetMs),
    },
  ];

  const headline =
    paintHop != null
      ? tickAt != null
        ? `tick ${formatTickAge(tickAt, now)} · paint p95 ${formatLatency(paintHop)}`
        : `paint p95 ${formatLatency(paintHop)} · no tick yet`
      : tickAt != null
        ? `tick ${formatTickAge(tickAt, now)} · no paint samples`
        : 'waiting for a live tick';

  const r = input.lastRun;
  let lastRun: LastRunMetrics | null = null;
  if (r) {
    const seriesCount = Object.keys(r.series ?? {}).length;
    const errorLogs = (r.logs ?? []).filter((l) => l.level === 'error').length;
    lastRun = {
      name: String(r.meta?.script_name || 'run'),
      status: r.status === 'error' ? 'error' : 'success',
      ms: typeof r.meta?.ms === 'number' ? r.meta.ms : null,
      series: seriesCount || (r.plots?.length ? 1 : 0),
      events: r.events?.length ?? 0,
      errors: errorLogs + (r.status === 'error' ? 1 : 0),
      bars: Number(r.meta?.count) > 0 ? Number(r.meta?.count) : windowBars,
      mode: String(r.meta?.mode || '—'),
      transport: String(r.meta?.transport || '—'),
    };
  }

  const feed: FeedMetrics | null = input.feed
    ? {
        status: input.feed.status,
        verified: input.feed.verified || 'none',
        have: input.feed.have ?? null,
        need: input.feed.need ?? null,
        ageMs: input.feed.updatedAt ? Math.max(0, now - input.feed.updatedAt) : null,
      }
    : null;

  const wire: WireMetrics | null = input.wire
    ? {
        encoding: input.wire.wire.encoding,
        transport: input.wire.wire.transport,
        open: input.wire.open,
        reconnectAttempts: input.wire.stats?.reconnectAttempts ?? 0,
        axb1: input.wire.wire.axb1,
        json: input.wire.wire.json,
        deltas: input.wire.wire.deltas,
        fulls: input.wire.wire.fulls,
        closes: input.wire.wire.closes,
        seqGaps: input.wire.wire.seqGaps,
        resyncs: input.wire.wire.resyncs,
        jsonFallbacks: input.wire.wire.jsonFallbacks,
        malformed: input.wire.wire.malformed,
        lastFrameAgeMs:
          input.wire.wire.lastFrameAt != null
            ? Math.max(0, now - input.wire.wire.lastFrameAt)
            : null,
        fps: Math.max(0, Math.round(input.fps ?? 0)),
        fpsActive: input.fpsActive === true,
      }
    : null;

  const hud = input.hud ?? null;
  const storage = telemetry?.storage;
  const compose: ComposeFacts | null = hud
    ? {
        product: hud.product,
        run: hud.run,
        topology: hud.eng,
        mode: hud.mode,
        hop: hud.showPath ? hud.path : 'in tab',
        storage: `${storage?.name || storage?.id || '—'} · ${connWord(storage?.state)}`,
      }
    : null;

  const appState: SignalState =
    input.appStatus === 'error'
      ? 'err'
      : input.appStatus === 'loading' || input.appStatus === 'running'
        ? 'load'
        : 'idle';
  const health = worstState(sourceState, streamState, engineState, chartState, feedState, appState);

  return {
    identity: input.identity,
    path: { nodes, hops, headline },
    runLatency,
    paintLatency,
    depth: {
      windowBars,
      datasetBars,
      backfillBars,
      windowShare: datasetBars > 0 ? windowBars / datasetBars : 0,
      lastBarTime: input.lastBarTime ?? null,
      lastBarAgeMs: lastBarMs != null ? Math.max(0, now - lastBarMs) : null,
      tickAgeMs: tickAt != null ? Math.max(0, now - tickAt) : null,
    },
    lastRun,
    strategy: input.strategy ?? null,
    feed,
    wire,
    compose,
    health,
  };
}

/** `2s` / `3m` / `4h` for ages that are not tick ages (bars, feed events). */
export function formatAge(ms: number | null): string {
  if (ms == null || !Number.isFinite(ms)) return '—';
  const sec = Math.max(0, ms / 1000);
  if (sec < 1.5) return 'now';
  if (sec < 60) return `${Math.round(sec)}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  if (sec < 86_400) return `${Math.floor(sec / 3600)}h`;
  return `${Math.floor(sec / 86_400)}d`;
}

/**
 * Plain-text snapshot for the deck's copy button (bug reports, pastes).
 * Stable line order, no ANSI, no secrets — endpoint credentials never enter
 * this model.
 */
export function formatStatusSnapshot(m: StatusMetrics): string {
  const id = m.identity;
  const lines = [
    `AXIS telemetry · ${id.symbol || '—'} ${id.interval || '—'} · ${id.exchange || '—'}`,
    `path      ${m.path.nodes.map((n) => n.name).join(' → ')} · ${signalWord(m.health)}`,
    `run       last ${formatLatency(m.runLatency.last)} · p50 ${formatLatency(
      m.runLatency.p50,
    )} · p95 ${formatLatency(m.runLatency.p95)} · n=${m.runLatency.n}`,
    `paint     p50 ${formatLatency(m.paintLatency.p50)} · p95 ${formatLatency(
      m.paintLatency.p95,
    )} · worst ${formatLatency(m.paintLatency.max)} · n=${m.paintLatency.n}`,
    `data      ${formatBarCount(m.depth.windowBars)} window / ${formatBarCount(
      m.depth.datasetBars,
    )} dataset (${formatPct(m.depth.windowShare)}) · tick ${formatAge(
      m.depth.tickAgeMs,
    )} · bar ${formatAge(m.depth.lastBarAgeMs)}`,
  ];
  if (m.compose) {
    lines.push(
      `engine    ${m.compose.product} · ${m.compose.run} · ${m.compose.topology} · ${m.compose.mode} · ${m.compose.hop} · storage ${m.compose.storage}`,
    );
  }
  if (m.wire) {
    const w = m.wire;
    lines.push(
      `wire      ${w.encoding} over ${w.transport} · ${w.open ? 'socket open' : 'socket down'} · ` +
        `frames ${w.axb1} axb1 / ${w.json} json · deltas ${w.deltas} · fulls ${w.fulls} · closes ${w.closes}` +
        (w.seqGaps ? ` · seq gaps ${w.seqGaps}` : '') +
        (w.resyncs ? ` · resyncs ${w.resyncs}` : '') +
        (w.jsonFallbacks ? ` · json fallbacks ${w.jsonFallbacks}` : '') +
        (w.malformed ? ` · malformed ${w.malformed}` : '') +
        ` · last frame ${w.lastFrameAgeMs != null ? formatAge(w.lastFrameAgeMs) : 'none'}`,
    );
    lines.push(
      `fps       ${w.fpsActive ? `${w.fps} fps` : 'idle'} · paint p95 ${formatLatency(
        m.paintLatency.p95,
      )} of ${m.paintLatency.budgetMs.toFixed(1)}ms frame`,
    );
  }
  if (m.lastRun) {
    lines.push(
      `run       ${m.lastRun.name} · ${m.lastRun.status} · ${formatLatency(
        m.lastRun.ms,
      )} · ${m.lastRun.series} series · ${m.lastRun.events} events · ${m.lastRun.bars} bars`,
    );
  }
  if (m.strategy) {
    const s = m.strategy.stats;
    lines.push(
      `strategy  ${s.trades} trades · win ${formatPct(s.winRate)} · pnl ${formatMoney(
        s.totalPnl,
      )} · maxDD ${formatPct(s.maxDD)} · PF ${
        Number.isFinite(s.profitFactor) ? s.profitFactor.toFixed(2) : '—'
      }`,
    );
  }
  if (m.feed) {
    lines.push(
      `feed      ${m.feed.status} · ${m.feed.verified}${
        m.feed.have != null && m.feed.need != null ? ` · ${m.feed.have}/${m.feed.need}` : ''
      } · ${formatAge(m.feed.ageMs)}`,
    );
  }
  return lines.join('\n');
}

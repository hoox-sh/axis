// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Telemetry deck model: state ranking, path mapping, depth shares, last-run
 * facts and the copy snapshot. Pure functions only — no store, no DOM.
 */

import { describe, expect, it } from 'bun:test';
import type { FeedSubscription, PlaneTelemetry, TelemetryState } from '../src/store/types';
import type { RunResult } from '../src/indicators/runner';
import type { StrategyStats } from '../src/results/strategy';
import { deriveHud } from '../src/ui/hud-model';
import {
  buildStatusMetrics,
  clipLabel,
  connToSignal,
  feedToSignal,
  formatAge,
  formatStatusSnapshot,
  overallHealth,
  signalWord,
  worstState,
  type StatusMetricsInput,
} from '../src/ui/status/status-metrics';

const NOW = 1_700_000_000_000;

function plane(
  id: string,
  state: PlaneTelemetry['state'],
  transport: PlaneTelemetry['transport'] = 'ws',
  latencyMs: number | null = null,
): PlaneTelemetry {
  return { id, name: id, transport, state, latencyMs, lastEventAt: null, error: null };
}

function telemetry(overrides: Partial<TelemetryState> = {}): TelemetryState {
  return {
    source: plane('binance-rest', 'open', 'rest'),
    stream: plane('binance-ws', 'open', 'ws'),
    engine: plane('server', 'open', 'ws', 42),
    storage: plane('local', 'open', 'local'),
    runLatencySamples: [10, 20, 30],
    lastTick: { time: 0, price: 1, dir: 'up', at: NOW - 2000 },
    shareOnError: false,
    ...overrides,
  };
}

const STATS: StrategyStats = {
  totalPnl: 123.4,
  winRate: 0.5833,
  profitFactor: 1.8,
  avgTrade: 4.1,
  avgWin: 12,
  avgLoss: -6,
  maxDD: 0.125,
  wins: 7,
  losses: 5,
  trades: 12,
};

const LAST_RUN = {
  status: 'success',
  plots: [1, 2, 3],
  series: { plot: [1, 2, 3], signal: [3, 2, 1] },
  events: [
    { time: 1, type: 'entry' },
    { time: 2, type: 'exit' },
  ],
  logs: [{ level: 'error', message: 'boom' }],
  meta: { script_name: 'Demo', ms: 42, count: 500, mode: 'interpret', transport: 'ws' },
} as unknown as RunResult;

const FEED: FeedSubscription = {
  key: 'binance:BTCUSDT:1h',
  status: 'live',
  verified: 'venue',
  have: 500,
  need: 500,
  updatedAt: NOW - 1000,
};

function input(overrides: Partial<StatusMetricsInput> = {}): StatusMetricsInput {
  return {
    identity: {
      symbol: 'BTCUSDT',
      interval: '1h',
      exchange: 'binance',
      venue: 'binance',
      engine: 'server',
      source: 'binance-rest',
      stream: 'binance-ws',
    },
    telemetry: telemetry(),
    runLatencySamples: [10, 20, 30],
    lastRunMs: 30,
    paint: { n: 3, last: 8, p50: 7, p95: 10, max: 12, suspended: 0 },
    paintSamples: [6, 7, 10],
    windowBars: 10_000,
    datasetBars: 20_000,
    lastBarTime: NOW / 1000 - 3600,
    lastRun: LAST_RUN,
    strategy: { stats: STATS, equity: [0, 5, 3] },
    feed: FEED,
    now: NOW,
    ...overrides,
  };
}

describe('signal state vocabulary', () => {
  it('maps connection states onto tones', () => {
    expect(connToSignal('open')).toBe('ok');
    expect(connToSignal('connecting')).toBe('load');
    expect(connToSignal('degraded')).toBe('warn');
    expect(connToSignal('error')).toBe('err');
    expect(connToSignal('closed')).toBe('idle');
    expect(connToSignal(undefined)).toBe('idle');
  });

  it('maps feed statuses onto tones', () => {
    expect(feedToSignal('live')).toBe('ok');
    expect(feedToSignal('degraded')).toBe('warn');
    expect(feedToSignal('error')).toBe('err');
    expect(feedToSignal('datafeed-loading')).toBe('load');
    expect(feedToSignal('idle')).toBe('idle');
  });

  it('ranks error above degraded above loading above ok', () => {
    expect(worstState('ok', 'idle')).toBe('ok');
    expect(worstState('ok', 'load')).toBe('load');
    expect(worstState('load', 'warn')).toBe('warn');
    expect(worstState('warn', 'err')).toBe('err');
    expect(worstState()).toBe('idle');
  });

  it('the scanline dot never claims live while a plane is broken', () => {
    const tel = telemetry({ storage: plane('local', 'error', 'local') });
    expect(overallHealth(tel, 'ready')).toBe('err');
    expect(overallHealth(telemetry({ stream: plane('ws', 'connecting') }), 'ready')).toBe('load');
    expect(overallHealth(telemetry(), 'ready')).toBe('ok');
    expect(overallHealth(telemetry(), 'error')).toBe('err');
    expect(signalWord('warn')).toBe('degraded');
  });
});

describe('buildStatusMetrics', () => {
  it('draws four stations and three hops from real plane telemetry', () => {
    const m = buildStatusMetrics(input());
    expect(m.path.nodes.map((n) => n.id)).toEqual(['source', 'stream', 'engine', 'chart']);
    expect(m.path.nodes.map((n) => n.state)).toEqual(['ok', 'ok', 'ok', 'ok']);
    expect(m.path.nodes[2]?.detail).toBe('42ms · open');
    expect(m.path.nodes[3]?.detail).toBe('10.0k bars');
    expect(m.path.hops).toHaveLength(3);
    expect(m.path.hops[0]?.label).toBe('WS');
    expect(m.path.hops[1]?.label).toBe('42ms');
    expect(m.path.hops[2]?.label).toBe('p95 10ms');
    expect(m.path.headline).toContain('tick 2s');
  });

  it('tones the paint hop against the frame budget', () => {
    const ok = buildStatusMetrics(
      input({ paint: { n: 1, last: 8, p50: 8, p95: 10, max: 10, suspended: 0 } }),
    );
    expect(ok.path.hops[2]?.state).toBe('ok');
    const warn = buildStatusMetrics(
      input({ paint: { n: 1, last: 20, p50: 20, p95: 20, max: 20, suspended: 0 } }),
    );
    expect(warn.path.hops[2]?.state).toBe('warn');
    const err = buildStatusMetrics(
      input({ paint: { n: 1, last: 40, p50: 40, p95: 40, max: 40, suspended: 0 } }),
    );
    expect(err.path.hops[2]?.state).toBe('err');
  });

  it('splits the dataset into visible window and backfill', () => {
    const m = buildStatusMetrics(input());
    expect(m.depth.windowBars).toBe(10_000);
    expect(m.depth.datasetBars).toBe(20_000);
    expect(m.depth.backfillBars).toBe(10_000);
    expect(m.depth.windowShare).toBe(0.5);
    expect(m.depth.tickAgeMs).toBe(2000);
    expect(m.depth.lastBarAgeMs).toBe(3_600_000);
  });

  it('never reports a dataset smaller than the visible window', () => {
    const m = buildStatusMetrics(input({ datasetBars: 0, windowBars: 10_000 }));
    expect(m.depth.datasetBars).toBe(10_000);
    expect(m.depth.backfillBars).toBe(0);
    expect(m.depth.windowShare).toBe(1);
  });

  it('summarizes the last run without inventing values', () => {
    const m = buildStatusMetrics(input());
    expect(m.lastRun).toMatchObject({
      name: 'Demo',
      status: 'success',
      ms: 42,
      series: 2,
      events: 2,
      errors: 1,
      bars: 500,
      mode: 'interpret',
      transport: 'ws',
    });
    expect(buildStatusMetrics(input({ lastRun: null })).lastRun).toBeNull();
  });

  it('carries the feed tier and progress', () => {
    const m = buildStatusMetrics(input());
    expect(m.feed).toEqual({
      status: 'live',
      verified: 'venue',
      have: 500,
      need: 500,
      ageMs: 1000,
    });
    expect(buildStatusMetrics(input({ feed: null })).feed).toBeNull();
  });

  it('keeps a failed script out of connection health', () => {
    const failed = { ...LAST_RUN, status: 'error' } as unknown as RunResult;
    const m = buildStatusMetrics(input({ lastRun: failed }));
    expect(m.lastRun?.status).toBe('error');
    expect(m.health).toBe('ok');
  });

  it('folds the app status into deck health', () => {
    expect(buildStatusMetrics(input({ appStatus: 'loading' })).health).toBe('load');
    expect(buildStatusMetrics(input({ appStatus: 'error' })).health).toBe('err');
  });
});

describe('compose facts — engine detail cut from the scanline', () => {
  const HUD = deriveHud({
    engineId: 'server',
    endpoint: 'http://127.0.0.1:5002',
    modeRaw: 'compile',
    preferWs: true,
    engineTransport: 'ws',
  });

  it('carries product, runtime, topology, execution, hop and storage', () => {
    const m = buildStatusMetrics(input({ hud: HUD }));
    expect(m.compose).toEqual({
      product: 'pyne Pro API (CPython)',
      run: 'server',
      topology: 'local',
      mode: 'compile',
      hop: 'WS',
      storage: 'local · open',
    });
  });

  it('is null without a hud snapshot', () => {
    expect(buildStatusMetrics(input()).compose).toBeNull();
  });

  it('names in-tab runs honestly instead of a network hop', () => {
    const m = buildStatusMetrics(
      input({ hud: deriveHud({ engineId: 'pyodide', endpoint: '', modeRaw: 'interpret' }) }),
    );
    expect(m.compose?.run).toBe('browser');
    expect(m.compose?.hop).toBe('in tab');
  });

  it('enters the copy snapshot as one engine line', () => {
    const text = formatStatusSnapshot(buildStatusMetrics(input({ hud: HUD })));
    expect(text).toContain(
      'engine    pyne Pro API (CPython) · server · local · compile · WS · storage local · open',
    );
  });
});

describe('formatting', () => {
  it('clips SVG labels instead of renaming the source', () => {
    expect(clipLabel('server')).toBe('server');
    expect(clipLabel('a-very-long-source-id')).toBe('a-very-long-…');
  });

  it('formats ages across seconds, minutes, hours and days', () => {
    expect(formatAge(null)).toBe('—');
    expect(formatAge(500)).toBe('now');
    expect(formatAge(12_000)).toBe('12s');
    expect(formatAge(120_000)).toBe('2m');
    expect(formatAge(7_200_000)).toBe('2h');
    expect(formatAge(172_800_000)).toBe('2d');
  });

  it('copies a stable plain-text snapshot', () => {
    const text = formatStatusSnapshot(buildStatusMetrics(input()));
    expect(text).toContain('AXIS telemetry · BTCUSDT 1h · binance');
    expect(text).toContain('path      binance → binance-ws → server → chart · live');
    expect(text).toContain('run       last 30ms · p50 20ms · p95 30ms · n=3');
    expect(text).toContain('paint     p50 7ms · p95 10ms · worst 12ms · n=3');
    expect(text).toContain('data      10.0k window / 20.0k dataset (50.00%)');
    expect(text).toContain('run       Demo · success · 42ms · 2 series · 2 events · 500 bars');
    expect(text).toContain(
      'strategy  12 trades · win 58.33% · pnl +123.40 · maxDD 12.50% · PF 1.80',
    );
    expect(text).toContain('feed      live · venue · 500/500 · now');
  });

  it('omits optional blocks when a session has no run, strategy, feed or hud', () => {
    const text = formatStatusSnapshot(
      buildStatusMetrics(input({ lastRun: null, strategy: null, feed: null })),
    );
    expect(text).not.toContain('strategy');
    expect(text).not.toContain('feed');
    expect(text).not.toContain('storage');
  });
});

// ── wire card (AXIS ↔ PYNE /ws/live + AXB1) ─────────────────────────────────

describe('wire metrics — binary encoding, socket, delta envelope', () => {
  const WIRE = {
    open: true,
    stats: { reconnectAttempts: 2 },
    wire: {
      encoding: 'axb1-full',
      transport: 'worker',
      axb1: 40,
      json: 3,
      malformed: 0,
      unknownOpcodes: 0,
      deltas: 30,
      fulls: 2,
      closes: 5,
      seqGaps: 1,
      resyncs: 1,
      jsonFallbacks: 0,
      lastFrameAt: NOW - 10_000,
    },
  };

  it('maps the wire snapshot onto the deck card and the fps reading', () => {
    const m = buildStatusMetrics(input({ wire: WIRE, fps: 57, fpsActive: true }));
    expect(m.wire).toEqual({
      encoding: 'axb1-full',
      transport: 'worker',
      open: true,
      reconnectAttempts: 2,
      axb1: 40,
      json: 3,
      deltas: 30,
      fulls: 2,
      closes: 5,
      seqGaps: 1,
      resyncs: 1,
      jsonFallbacks: 0,
      malformed: 0,
      lastFrameAgeMs: 10_000, // now is fixed at 100_000 in the input helper
      fps: 57,
      fpsActive: true,
    });
  });

  it('stays null without a wire and carries an idle fps reading', () => {
    const m = buildStatusMetrics(input({ fps: 0, fpsActive: false }));
    expect(m.wire).toBeNull();
  });

  it('renders the wire + fps lines in the plain-text snapshot', () => {
    const m = buildStatusMetrics(input({ wire: WIRE, fps: 44, fpsActive: true }));
    const text = formatStatusSnapshot(m);
    expect(text).toContain('wire      axb1-full over worker · socket open');
    expect(text).toContain('frames 40 axb1 / 3 json · deltas 30 · fulls 2 · closes 5');
    expect(text).toContain('seq gaps 1');
    expect(text).toContain('fps       44 fps');
  });
});

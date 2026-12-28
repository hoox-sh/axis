/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  HIDDEN_WAKE_MS,
  StreamFallbackError,
  StreamLiveWire,
  fitColumnToChartWindow,
  isEngineDepthChunkHeadroom,
  scriptCacheTipValueBlank,
  type WireClient,
  type WireFrame,
  type WireHandlers,
} from '../../src/engine/live-wire';
import type { RunResult } from '../../src/plugins/types';
import type { Bar } from '../../src/store/types';
import { _resetV1Metrics, v1MetricsSnapshot } from '../../src/engine/v1/metrics';
import { setStore, store } from '../../src/store';
import { resetEngineTransport, setEngineTransport } from '../../src/engine/v1/transport';

function makeHarness(opts?: { delayDelta?: boolean; syncApply?: boolean }) {
  const sent: Array<{ kind: string; id: string; opts?: Record<string, unknown> }> = [];
  const statuses: Array<{ sub: string; status: string }> = [];
  const unsubscribed: string[] = [];
  const seriesFull: Bar[][] = [];
  const seriesDelta: Array<{ bars: Bar[]; append: boolean }> = [];
  const closes: Array<{ time: number; ohlcv?: Record<string, number> }> = [];
  const resumes: Array<{
    id: string;
    count: number;
    lastTime: number;
    extra?: Record<string, unknown>;
  }> = [];
  const counters = { disconnects: 0, connects: 0, reconnects: 0 };
  let open = true;
  let stopped = false;
  let reconnect: (() => void) | undefined;
  const client: WireClient = {
    get isOpen() {
      return open;
    },
    onFrame: undefined,
    onFrames: undefined,
    async connect() {
      stopped = false;
      counters.connects += 1;
      open = true;
    },
    disconnect() {
      stopped = true;
      open = false;
      counters.disconnects += 1;
    },
    subscribe(id, kind, _meta, opts) {
      sent.push({ kind: `subscribe:${kind}`, id, opts });
    },
    resumeSubscription(id, count, lastTime, extra) {
      resumes.push({ id, count, lastTime, extra });
    },
    unsubscribe(id) {
      unsubscribed.push(id);
    },
    awaitFrame() {
      return new Promise(() => {});
    },
    addReconnectHandler(fn) {
      reconnect = fn;
      return () => {
        reconnect = undefined;
      };
    },
    stats() {
      return { open, openedOnce: true, reconnectAttempts: 3, stopped };
    },
  };
  const handlers: WireHandlers = {
    onStatus: (sub, status) => statuses.push({ sub, status }),
    onSeriesFull: (bars) => seriesFull.push(bars),
    onSeriesDelta: (bars, append) => seriesDelta.push({ bars, append }),
    onCloseVerified: (time, _result, ohlcv) => closes.push({ time, ohlcv }),
  };
  const applied: Array<{ via: string }> = [];
  const appliedCounts: number[] = [];
  /** Last cell of series.a / Upper when present — pins tip-overlay realign. */
  const appliedTips: Array<number | null> = [];
  /** Full series.a column when present — pins grow/realign prefix stability. */
  const appliedCols: unknown[][] = [];
  const applyOrder: string[] = [];
  const applyFn = (
    _script: string,
    _id: string | undefined,
    _full: Record<string, unknown>,
    via: 'stream-full' | 'stream-delta',
  ): RunResult | Promise<RunResult> => {
    const done = (): RunResult => {
      applyOrder.push(`plots:${via}`);
      applied.push({ via });
      appliedCounts.push(Number(_full.count));
      const series = _full['series'] as Record<string, unknown> | undefined;
      const col = series?.['a'] ?? series?.['Upper'];
      if (Array.isArray(col)) appliedCols.push(col.slice());
      const last = Array.isArray(col) && col.length > 0 ? Number(col[col.length - 1]) : Number.NaN;
      appliedTips.push(Number.isFinite(last) ? last : null);
      return { status: 'success', plots: [], series: {}, events: [], meta: {} };
    };
    if (opts?.syncApply) return done();
    return (async () => {
      if (opts?.delayDelta && via === 'stream-delta') await tick();
      return done();
    })();
  };
  handlers.onSeriesDelta = (bars, append) => {
    applyOrder.push('price');
    seriesDelta.push({ bars, append });
  };
  const wire = new StreamLiveWire(client, handlers, applyFn);
  const emit = (frame: WireFrame) => client.onFrame!(frame);
  const emitBatch = (frames: WireFrame[]) => {
    if (client.onFrames) client.onFrames(frames);
    else for (const frame of frames) client.onFrame!(frame);
  };
  return {
    wire,
    client,
    sent,
    statuses,
    applied,
    appliedCounts,
    appliedTips,
    appliedCols,
    applyOrder,
    emit,
    emitBatch,
    unsubscribed,
    counters,
    seriesFull,
    seriesDelta,
    closes,
    resumes,
    fireReconnect: () => reconnect?.(),
    pumpReconnect: () => {
      if (stopped) return;
      counters.reconnects += 1;
      void client.connect();
    },
    dropSocket: () => {
      open = false;
    },
  };
}

const BARS: Bar[] = [{ time: 100, open: 1, high: 1, low: 1, close: 1, volume: 1 }];

/** Engine session column longer than the chart window, tip value at the end. */
function longColumn(len: number, tip: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < len - 1; i++) out.push(i);
  out.push(tip);
  return out;
}

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

describe('redesign2 live-wire (F-19)', () => {
  beforeEach(() => {
    // Peer suites (stream-live-wire) leave chart bars that trip tip-lag resubscribe.
    setStore('bars', []);
  });
  afterEach(() => {
    resetEngineTransport();
  });

  test('ensureSeries resolves snapshot bars and goes live', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', { symbol: 'BTC/USDT' });
    await tick();
    await tick();
    h.emit({ type: 'status', id: 'series-1', payload: { code: 'datafeed-loading' } });
    h.emit({
      type: 'full',
      id: 'series-1',
      seq: 1,
      payload: { seriesKey: 'k', count: 1, closed_upto: 0, bars: BARS },
    });
    const bars = await p;
    expect(bars).toEqual(BARS);
    expect(h.statuses.map((s) => s.status)).toContain('live');
  });

  test('back-to-back status+full never loses the snapshot', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'status', id: 'series-1', payload: { code: 'datafeed-ready' } });
    h.emit({ type: 'status', id: 'series-1', payload: { code: 'calculating' } });
    h.emit({
      type: 'full',
      id: 'series-1',
      seq: 3,
      payload: { seriesKey: 'k', count: 1, closed_upto: 0, bars: BARS },
    });
    expect(await p).toEqual(BARS);
    expect(h.statuses.map((s) => s.status)).toContain('datafeed-ready');
  });

  test('ensureSeries falls back on empty snapshot', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'full', id: 'series-1', seq: 1, payload: { count: 0 } });
    await expect(p).rejects.toBeInstanceOf(StreamFallbackError);
    expect(h.wire.cooledDown).toBe(true);
    expect(h.wire.snapshotState().lastFail?.reason).toBe('empty-snapshot');
    expect(h.client.isOpen).toBe(true);
    expect(h.counters.disconnects).toBe(0);
    expect(h.wire.snapshotState().stats).toMatchObject({ stopped: false, open: true });
  });

  test('script subscribe error does not cool down the series wire', async () => {
    const h = makeHarness();
    const scriptP = h.wire.evalScript({
      subId: 'id_keltner',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({ type: 'error', id: 'id_keltner', payload: { code: 'x', message: 'boom' } });
    await expect(scriptP).rejects.toMatchObject({ reason: 'script-subscribe-failed' });
    expect(h.wire.cooledDown).toBe(false);
    expect(h.client.isOpen).toBe(true);

    const seriesP = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'full', id: 'series-1', seq: 1, payload: { count: 1, bars: BARS } });
    expect(await seriesP).toEqual(BARS);
    expect(h.wire.cooledDown).toBe(false);
    expect(h.wire.isSubscribed('series-1')).toBe(true);
  });

  test('script subscribe error releases the applier so the next eval can retry', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 'id_keltner',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({ type: 'error', id: 'id_keltner', payload: { code: 'x', message: 'boom' } });
    await expect(first).rejects.toMatchObject({ reason: 'script-subscribe-failed' });
    expect(h.unsubscribed).toEqual(['id_keltner']);
    expect(h.wire.snapshotState().subs).toEqual([]);
    expect(h.wire.cooledDown).toBe(false);

    const second = h.wire.evalScript({
      subId: 'id_keltner',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(2);
    h.emit({
      type: 'full',
      id: 'id_keltner',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await expect(second).resolves.toMatchObject({ status: 'success' });
    expect(h.wire.snapshotState().subs).toEqual([
      { subId: 'id_keltner', kind: 'script', seq: 1, merged: true },
    ]);
  });

  test('unknown Error during script subscribe keeps the underlying message', async () => {
    const h = makeHarness();
    const orig = h.client.subscribe;
    h.client.subscribe = (id, kind, meta, opts) => {
      if (kind === 'script') throw new Error('donchian underlying fail');
      return orig.call(h.client, id, kind, meta, opts);
    };
    const p = h.wire.evalScript({
      subId: 's-boom',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
      indicatorId: 'ind-boom',
    });
    await expect(p).rejects.toBeInstanceOf(StreamFallbackError);
    await expect(p).rejects.toMatchObject({
      reason: 'script-failed',
      message: 'donchian underlying fail',
    });
    expect(h.wire.cooledDown).toBe(false);
    expect(h.unsubscribed).toEqual(['s-boom']);
  });

  test('empty script full payload becomes script-subscribe-failed', async () => {
    const h = makeHarness();
    const p = h.wire.evalScript({
      subId: 's-empty',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({ type: 'full', id: 's-empty', seq: 1, payload: undefined });
    await expect(p).rejects.toMatchObject({
      reason: 'script-subscribe-failed',
      message: 'empty full payload',
    });
    expect(h.wire.cooledDown).toBe(false);
  });

  test('UNAUTHORIZED series subscribe retries once then succeeds without cooldown', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    expect(h.sent.filter((s) => s.kind === 'subscribe:series')).toHaveLength(1);
    h.emit({
      type: 'error',
      id: 'series-1',
      payload: { code: 'UNAUTHORIZED', message: 'Authenticate first' },
    });
    await new Promise<void>((r) => setTimeout(r, 180));
    await tick();
    expect(h.sent.filter((s) => s.kind === 'subscribe:series')).toHaveLength(2);
    h.emit({ type: 'full', id: 'series-1', seq: 1, payload: { count: 1, bars: BARS } });
    expect(await p).toEqual(BARS);
    expect(h.wire.cooledDown).toBe(false);
    expect(h.wire.snapshotState().failures).toBe(0);
  });

  test('UNAUTHORIZED series subscribe that fails twice cools down', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({
      type: 'error',
      id: 'series-1',
      payload: { code: 'UNAUTHORIZED', message: 'Authenticate first' },
    });
    await new Promise<void>((r) => setTimeout(r, 180));
    await tick();
    expect(h.sent.filter((s) => s.kind === 'subscribe:series')).toHaveLength(2);
    h.emit({
      type: 'error',
      id: 'series-1',
      payload: { code: 'UNAUTHORIZED', message: 'Authenticate first' },
    });
    await expect(p).rejects.toMatchObject({ reason: 'subscribe-error' });
    expect(h.wire.cooledDown).toBe(true);
    expect(h.wire.snapshotState().failures).toBe(1);
  });

  test('Authenticate-first script subscribe retries once then succeeds', async () => {
    const h = makeHarness();
    const p = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'error',
      id: 's-1',
      payload: { code: 'x', message: 'Authenticate first' },
    });
    await new Promise<void>((r) => setTimeout(r, 180));
    await tick();
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(2);
    h.emit({
      type: 'full',
      id: 's-1',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await expect(p).resolves.toMatchObject({ status: 'success' });
    expect(h.wire.cooledDown).toBe(false);
    expect(h.unsubscribed).toEqual([]);
  });

  test('reconnect resumeAll clears failure cooldown so ensureSeries can retry', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'error', id: 'series-1', payload: { code: 'x', message: 'boom' } });
    await expect(p).rejects.toBeInstanceOf(StreamFallbackError);
    expect(h.wire.cooledDown).toBe(true);
    await expect(h.wire.ensureSeries('series-2', {})).rejects.toMatchObject({ reason: 'cooldown' });

    h.fireReconnect();
    expect(h.wire.cooledDown).toBe(false);

    const p2 = h.wire.ensureSeries('series-2', {});
    await tick();
    await tick();
    h.emit({ type: 'full', id: 'series-2', seq: 1, payload: { count: 1, bars: BARS } });
    expect(await p2).toEqual(BARS);
    expect(h.wire.cooledDown).toBe(false);
  });

  test('evalScript re-subscribes when history_bars grows and does not cool the wire', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: { history_bars: 3 },
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    const second = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: { history_bars: 50 },
      bars: BARS,
    });
    await tick();
    await tick();
    expect(h.unsubscribed).toEqual(['s-1']);
    h.emit({
      type: 'full',
      id: 's-1',
      seq: 2,
      payload: { count: 1, plots: [[2]], series: { a: [2] } },
    });
    await second;
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(2);
    expect(h.wire.cooledDown).toBe(false);
    await h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: { history_bars: 50 },
      bars: BARS,
    });
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(2);
    expect(h.wire.cooledDown).toBe(false);
  });

  test('script subscribe carries resolved libraries and keeps them across resubscribe', async () => {
    const h = makeHarness();
    const lib = {
      namespace: 'axis',
      name: 'AxisMa',
      version: 1,
      source: '//@version=6\nlibrary("AxisMa")\nexport f() => 1\n',
    };
    const script = 'import axis/AxisMa/1 as ma\nplot(close)';
    const first = h.wire.evalScript({
      subId: 's-lib',
      script,
      meta: {},
      bars: BARS,
      libraries: [lib],
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-lib',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    const subs1 = h.sent.filter((s) => s.kind === 'subscribe:script');
    expect(subs1).toHaveLength(1);
    expect(subs1[0]?.opts?.libraries).toEqual([lib]);

    // History growth resubscribes — libraries must travel again (the live
    // session is recreated from this subscribe frame).
    const second = h.wire.evalScript({
      subId: 's-lib',
      script,
      meta: { history_bars: 50 },
      bars: BARS,
      libraries: [lib],
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-lib',
      seq: 2,
      payload: { count: 1, plots: [[2]], series: { a: [2] } },
    });
    await second;
    const subs2 = h.sent.filter((s) => s.kind === 'subscribe:script');
    expect(subs2).toHaveLength(2);
    expect(subs2[1]?.opts?.libraries).toEqual([lib]);

    // A changed library source re-subscribes with the new source.
    const lib2 = { ...lib, source: `${lib.source}// v2\n` };
    const third = h.wire.evalScript({
      subId: 's-lib',
      script,
      meta: { history_bars: 50 },
      bars: BARS,
      libraries: [lib2],
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-lib',
      seq: 3,
      payload: { count: 1, plots: [[3]], series: { a: [3] } },
    });
    await third;
    const subs3 = h.sent.filter((s) => s.kind === 'subscribe:script');
    expect(subs3).toHaveLength(3);
    expect(subs3[2]?.opts?.libraries).toEqual([lib2]);
  });

  test('tip-lag resubscribe keeps the resolved libraries from script context', async () => {
    setStore('interval', '1m');
    const h = makeHarness();
    const t0 = 1_700_000_000;
    const lib = {
      namespace: 'axis',
      name: 'AxisMa',
      version: 1,
      source: '//@version=6\nlibrary("AxisMa")\nexport f() => 1\n',
    };
    const script = 'import axis/AxisMa/1 as ma\nplot(close)';
    const snapBars: Bar[] = [{ time: t0, open: 1, high: 1, low: 1, close: 1, volume: 1 }];
    const first = h.wire.evalScript({
      subId: 's-lib-lag',
      script,
      meta: {},
      bars: snapBars,
      libraries: [lib],
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-lib-lag',
      seq: 1,
      payload: { count: 1, plots: [[10]], series: { EMA: [10] }, bar_times: [t0] },
    });
    await first;
    const ahead: Bar[] = Array.from({ length: 8 }, (_, i) => ({
      time: t0 + i * 60,
      open: 1,
      high: 1,
      low: 1,
      close: 1,
      volume: 1,
    }));
    setStore('bars', ahead);
    const r2 = (await h.wire.evalScript({
      subId: 's-lib-lag',
      script,
      meta: {},
      bars: ahead,
      libraries: [lib],
    })) as RunResult;
    expect(r2.status).toBe('success');
    const subs = h.sent.filter((s) => s.kind === 'subscribe:script');
    expect(subs.length).toBeGreaterThanOrEqual(2);
    expect(subs[subs.length - 1]?.opts?.libraries).toEqual([lib]);
    setStore('bars', []);
  });

  test('evalScript subscribes once; healthy re-eval leaves tip paints to deltas', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    const r1 = (await first) as RunResult;
    expect(r1.status).toBe('success');
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    const r2 = (await h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    })) as RunResult;
    expect(r2.status).toBe('success');
    // Aligned tip with a value: venue re-eval must not re-push the shallow
    // cache (that raced mergeDelta array replaces and froze tips at open).
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script').length).toBe(1);
  });

  test('evalScript after a tip delta does not overwrite the newer tip', async () => {
    const h = makeHarness({ syncApply: true });
    const t0 = 1_700_000_000;
    const bars: Bar[] = [{ time: t0, open: 1, high: 1, low: 1, close: 1, volume: 1 }];
    setStore('interval', '1m');
    setStore('bars', bars);
    const first = h.wire.evalScript({
      subId: 's-tip',
      script: 'indicator() {}',
      meta: {},
      bars,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-tip',
      seq: 1,
      payload: {
        count: 1,
        plots: [[10]],
        series: { a: [10] },
        bar_times: [t0],
      },
    });
    await first;
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    expect(h.appliedTips.at(-1)).toBe(10);
    h.emit({
      type: 'delta',
      id: 's-tip',
      seq: 2,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        forming: true,
        plots: [[20]],
        series: { a: [20] },
        times: [t0],
      },
    });
    expect(h.applied.at(-1)).toEqual({ via: 'stream-delta' });
    expect(h.appliedTips.at(-1)).toBe(20);
    const paintsAfterDelta = h.applied.length;
    await h.wire.evalScript({
      subId: 's-tip',
      script: 'indicator() {}',
      meta: {},
      bars,
    });
    // Venue re-eval must not push a stale shallow copy over the delta tip.
    expect(h.applied).toHaveLength(paintsAfterDelta);
    expect(h.appliedTips.at(-1)).toBe(20);
  });

  test('a delta from another interval is refused and resubscribed', async () => {
    // pyne names the frame's timeframe since 0.6.35. A pooled engine session
    // left on 15m would otherwise be spliced onto a 1m chart by index and paint
    // values from the wrong bars.
    const h = makeHarness({ syncApply: true });
    const t0 = 1_700_000_000;
    const bars: Bar[] = [{ time: t0, open: 1, high: 1, low: 1, close: 1, volume: 1 }];
    setStore('interval', '1m');
    setStore('bars', bars);
    const first = h.wire.evalScript({
      subId: 's-tf',
      script: 'indicator() {}',
      meta: { interval: '1m' },
      bars,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-tf',
      seq: 1,
      payload: { count: 1, plots: [10], series: { a: [10] }, bar_times: [t0], interval: '1m' },
    });
    await first;
    const paintsBefore = h.applied.length;

    h.emit({
      type: 'delta',
      id: 's-tf',
      seq: 2,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        forming: true,
        plots: [99],
        series: { a: [99] },
        times: [t0],
        interval: '15m',
      },
    });

    // No paint from the wrong timeframe, and the sub is re-subscribed instead.
    expect(h.applied).toHaveLength(paintsBefore);
    expect(h.appliedTips.at(-1)).toBe(10);
    expect(h.unsubscribed).toContain('s-tf');
    expect(h.statuses.some((s) => s.status === 'degraded')).toBe(true);
    const frames = h.wire.snapshotState().frames;
    expect(frames.at(-1)?.interval).toBe('15m');
  });

  test('a delta without an interval still applies (older backends)', async () => {
    const h = makeHarness({ syncApply: true });
    const t0 = 1_700_000_000;
    const bars: Bar[] = [{ time: t0, open: 1, high: 1, low: 1, close: 1, volume: 1 }];
    setStore('interval', '1m');
    setStore('bars', bars);
    const first = h.wire.evalScript({
      subId: 's-no-tf',
      script: 'indicator() {}',
      meta: { interval: '1m' },
      bars,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-no-tf',
      seq: 1,
      payload: { count: 1, plots: [10], series: { a: [10] }, bar_times: [t0] },
    });
    await first;
    h.emit({
      type: 'delta',
      id: 's-no-tf',
      seq: 2,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        forming: true,
        plots: [20],
        series: { a: [20] },
        times: [t0],
      },
    });
    expect(h.appliedTips.at(-1)).toBe(20);
    expect(h.unsubscribed).toEqual([]);
  });

  test('snapshotState keeps a bounded header ring of inbound frames', async () => {
    // MCP `stream.get` → `wire.frames`: count vs seriesLen vs axisLen is how a
    // pyne `full.count` mismatch (session window vs evaluated prefix) shows up.
    const h = makeHarness({ syncApply: true });
    const t0 = 1_700_000_000;
    const bars: Bar[] = [{ time: t0, open: 1, high: 1, low: 1, close: 1, volume: 1 }];
    setStore('interval', '1m');
    setStore('bars', bars);
    const first = h.wire.evalScript({
      subId: 's-ring',
      script: 'indicator() {}',
      meta: {},
      bars,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-ring',
      seq: 1,
      payload: {
        count: 1,
        plots: [10],
        series: { a: [10] },
        bar_times: [t0],
      },
    });
    await first;
    h.emit({
      type: 'delta',
      id: 's-ring',
      seq: 2,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        forming: true,
        plots: [20],
        series: { a: [20] },
        times: [t0],
      },
    });

    const frames = h.wire.snapshotState().frames;
    expect(frames.length).toBeGreaterThanOrEqual(2);
    const delta = frames[frames.length - 1];
    expect(delta.type).toBe('delta');
    expect(delta.seq).toBe(2);
    expect(delta.count).toBe(1);
    expect(delta.seriesLen).toBe(1);
    expect(delta.axisLen).toBe(1);
    expect(delta.baseIndex).toBe(0);
    expect(delta.tailLen).toBe(1);
    expect(delta.forming).toBe(true);
    expect(delta.axisLast).toBe(t0);
    expect(delta.keys).toEqual(['a']);
    expect(delta.tip).toEqual({ a: 20 });
  });

  test('evalScript with a longer engine cache does not fit-paint over delta tips', async () => {
    // Donchian-style: engine session 3 bars, chart window 2. The tip delta is
    // mergeable, so the applier keeps the longer axis (no window realign) and
    // every venue tick used to fitFullToChartWindow a shallow copy and paint
    // it, overwriting the tip a newer delta had just merged. Deltas own the
    // tip: a re-eval on a longer cache must not paint at all.
    const h = makeHarness({ syncApply: true });
    const t0 = 1_700_000_000;
    const chartBars: Bar[] = [
      { time: t0 - 60, open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { time: t0, open: 1, high: 1, low: 1, close: 1, volume: 1 },
    ];
    setStore('interval', '1m');
    setStore('bars', chartBars);
    const first = h.wire.evalScript({
      subId: 's-long',
      script: 'indicator() {}',
      meta: {},
      bars: chartBars,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-long',
      seq: 1,
      payload: {
        count: 3,
        plots: [1, 2, 10],
        series: { a: [1, 2, 10] },
        bar_times: [t0 - 120, t0 - 60, t0],
      },
    });
    await first;
    h.emit({
      type: 'delta',
      id: 's-long',
      seq: 2,
      payload: {
        base_index: 2,
        count: 3,
        tail_len: 1,
        forming: true,
        plots: [25],
        series: { a: [25] },
        times: [t0],
      },
    });
    // Mergeable delta: the cache keeps its 3-bar axis, still longer than the
    // 2-bar chart window.
    expect(h.appliedTips.at(-1)).toBe(25);
    const paintsAfterDelta = h.applied.length;
    await h.wire.evalScript({
      subId: 's-long',
      script: 'indicator() {}',
      meta: {},
      bars: chartBars,
    });
    expect(h.applied).toHaveLength(paintsAfterDelta);
    expect(h.appliedTips.at(-1)).toBe(25);
  });

  test('evalScript resubscribes when the script cache tip lags the chart', async () => {
    setStore('interval', '1m');
    const h = makeHarness();
    const t0 = 1_700_000_000;
    const snapBars: Bar[] = [{ time: t0, open: 1, high: 1, low: 1, close: 1, volume: 1 }];
    const first = h.wire.evalScript({
      subId: 's-lag',
      script: 'indicator() {}',
      meta: {},
      bars: snapBars,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-lag',
      seq: 1,
      payload: {
        count: 1,
        plots: [[10]],
        series: { RSI: [10] },
        bar_times: [t0],
      },
    });
    await first;
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(1);

    // Chart advanced 7 closed minutes; cache still ends at t0 → tip lag > 5 bars.
    const ahead: Bar[] = Array.from({ length: 8 }, (_, i) => ({
      time: t0 + i * 60,
      open: 1,
      high: 1,
      low: 1,
      close: 1,
      volume: 1,
    }));
    setStore('bars', ahead);
    const r2 = (await h.wire.evalScript({
      subId: 's-lag',
      script: 'indicator() {}',
      meta: {},
      bars: ahead,
    })) as RunResult;
    expect(r2.status).toBe('success');
    expect(h.unsubscribed).toContain('s-lag');
    expect(h.sent.filter((s) => s.kind === 'subscribe:script').length).toBeGreaterThanOrEqual(2);
    // Soft tip-lag recovery uses connecting — not degraded (second script chip).
    expect(h.statuses.some((s) => s.sub === 's-lag' && s.status === 'connecting')).toBe(true);
    expect(h.statuses.some((s) => s.sub === 's-lag' && s.status === 'degraded')).toBe(false);
    expect(h.applied.at(-1)).toEqual({ via: 'stream-delta' });
    setStore('bars', []);
  });

  test('cooldown forces fallback after a failure', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'error', id: 'series-1', payload: { code: 'x', message: 'boom' } });
    await expect(p).rejects.toBeInstanceOf(StreamFallbackError);
    await expect(h.wire.ensureSeries('series-2', {})).rejects.toMatchObject({ reason: 'cooldown' });
  });

  test('cooldown throw does not increment failures or re-arm', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'error', id: 'series-1', payload: { code: 'x', message: 'boom' } });
    await expect(p).rejects.toBeInstanceOf(StreamFallbackError);
    expect(h.wire.snapshotState().failures).toBe(1);
    await expect(h.wire.ensureSeries('series-2', {})).rejects.toMatchObject({ reason: 'cooldown' });
    expect(h.wire.snapshotState().failures).toBe(1);
    await expect(h.wire.ensureSeries('series-3', {})).rejects.toMatchObject({ reason: 'cooldown' });
    expect(h.wire.snapshotState().failures).toBe(1);
    expect(h.wire.cooledDown).toBe(true);
  });

  test('fail() keeps the socket connectable during cooldown', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'error', id: 'series-1', payload: { code: 'x', message: 'boom' } });
    await expect(p).rejects.toBeInstanceOf(StreamFallbackError);
    expect(h.counters.disconnects).toBe(0);
    expect(h.client.isOpen).toBe(true);
    expect(h.wire.cooledDown).toBe(true);
    expect(h.wire.snapshotState().stats).toMatchObject({ stopped: false, open: true });
    h.pumpReconnect();
    expect(h.counters.reconnects).toBe(1);
    h.dropSocket();
    const connects = h.counters.connects;
    await h.wire.ensureConnected();
    expect(h.client.isOpen).toBe(true);
    expect(h.counters.connects).toBe(connects + 1);
    expect(h.counters.disconnects).toBe(0);
    await expect(h.wire.ensureSeries('series-2', {})).rejects.toMatchObject({ reason: 'cooldown' });
    expect(h.sent.filter((s) => s.kind === 'subscribe:series').length).toBe(1);
  });

  test('series snapshot-timeout does not disconnect; later ensureSeries can subscribe on the same client', async () => {
    _resetV1Metrics();
    resetEngineTransport();
    const realSetTimeout = globalThis.setTimeout;
    const origNow = Date.now;
    const t0 = origNow();
    let now = t0;
    Date.now = () => now;
    globalThis.setTimeout = ((fn: TimerHandler, ms?: number, ...args: unknown[]) => {
      if (typeof ms === 'number' && ms > 1_000) {
        now += ms;
        return realSetTimeout(fn as () => void, 0);
      }
      return realSetTimeout(fn as () => void, ms as number, ...args);
    }) as typeof setTimeout;
    const h = makeHarness();
    try {
      const p = h.wire.ensureSeries('series:binance|spot|BTC/USDT|5m', {});
      await expect(p).rejects.toMatchObject({ reason: 'snapshot-timeout' });
      expect(h.counters.disconnects).toBe(0);
      expect(h.client.isOpen).toBe(true);
      expect(h.wire.snapshotState().stats).toMatchObject({ stopped: false, open: true });
      expect(h.wire.isSubscribed('series:binance|spot|BTC/USDT|5m')).toBe(false);
      expect(h.wire.snapshotState().lastFail?.reason).toBe('snapshot-timeout');
      const seriesSubs = h.sent.filter((s) => s.kind === 'subscribe:series');
      expect(seriesSubs).toHaveLength(4);
      expect(seriesSubs[3]?.opts).toBeUndefined();
      expect(v1MetricsSnapshot().counts.jsonFallback).toBe(1);
    } finally {
      Date.now = origNow;
      globalThis.setTimeout = realSetTimeout;
    }

    expect(h.wire.cooledDown).toBe(true);
    // Four snapshot deadlines plus the cooldown, on the fake clock.
    Date.now = () => origNow() + 700_000;
    try {
      expect(h.wire.cooledDown).toBe(false);
      const p2 = h.wire.ensureSeries('series:binance|spot|BTC/USDT|5m', {});
      await tick();
      await tick();
      h.emit({
        type: 'full',
        id: 'series:binance|spot|BTC/USDT|5m',
        seq: 1,
        payload: { count: 1, bars: BARS },
      });
      expect(await p2).toEqual(BARS);
      expect(h.client.isOpen).toBe(true);
      expect(h.counters.disconnects).toBe(0);
      expect(h.wire.snapshotState().stats).toMatchObject({ stopped: false, open: true });
      expect(h.sent.filter((s) => s.kind === 'subscribe:series').length).toBe(5);
    } finally {
      Date.now = origNow;
    }
  });

  test('after cooldown a later ensureSeries can open again', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'error', id: 'series-1', payload: { code: 'x', message: 'boom' } });
    await expect(p).rejects.toBeInstanceOf(StreamFallbackError);
    expect(h.wire.cooledDown).toBe(true);

    const origNow = Date.now;
    Date.now = () => origNow() + 120_000;
    try {
      expect(h.wire.cooledDown).toBe(false);
      const p2 = h.wire.ensureSeries('series-2', {});
      await tick();
      await tick();
      h.emit({ type: 'full', id: 'series-2', seq: 1, payload: { count: 1, bars: BARS } });
      expect(await p2).toEqual(BARS);
      expect(h.client.isOpen).toBe(true);
      expect(h.wire.snapshotState().stats).toMatchObject({ stopped: false, open: true });
    } finally {
      Date.now = origNow;
    }
  });

  test('a new wire can open after another wire failed', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'error', id: 'series-1', payload: { code: 'x', message: 'boom' } });
    await expect(p).rejects.toBeInstanceOf(StreamFallbackError);

    const h2 = makeHarness();
    const p2 = h2.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h2.emit({ type: 'full', id: 'series-1', seq: 1, payload: { count: 1, bars: BARS } });
    expect(await p2).toEqual(BARS);
    expect(h2.client.isOpen).toBe(true);
  });

  test('ensureSeries subscribes once and returns cached bars', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'full', id: 'series-1', seq: 1, payload: { count: 1, bars: BARS } });
    expect(await p).toEqual(BARS);
    expect(h.wire.isSubscribed('series-1')).toBe(true);
    const again = await h.wire.ensureSeries('series-1', { symbol: 'ignored' });
    expect(again).toEqual(BARS);
    expect(h.sent.filter((s) => s.kind === 'subscribe:series').length).toBe(1);
  });

  test('concurrent ensureSeries join one in-flight snapshot', async () => {
    const h = makeHarness();
    const p1 = h.wire.ensureSeries('series-1', {});
    const p2 = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'full', id: 'series-1', seq: 1, payload: { count: 1, bars: BARS } });
    expect(await p1).toEqual(BARS);
    expect(await p2).toEqual(BARS);
    expect(h.sent.filter((s) => s.kind === 'subscribe:series').length).toBe(1);
  });

  test('datafeed-loading extends the snapshot wait to the 120s cap', async () => {
    const delays: number[] = [];
    const realSetTimeout = globalThis.setTimeout;
    globalThis.setTimeout = ((fn: TimerHandler, ms?: number, ...args: unknown[]) => {
      if (typeof ms === 'number' && ms > 1_000) delays.push(ms);
      return realSetTimeout(fn as () => void, ms as number, ...args);
    }) as typeof setTimeout;
    try {
      const h = makeHarness();
      const p = h.wire.ensureSeries('series-1', {});
      await tick();
      await tick();
      h.emit({ type: 'status', id: 'series-1', payload: { code: 'datafeed-loading' } });
      await tick();
      expect(delays.some((d) => d >= 100_000)).toBe(true);
      h.emit({
        type: 'full',
        id: 'series-1',
        seq: 1,
        payload: { count: 1, bars: BARS },
      });
      expect(await p).toEqual(BARS);
    } finally {
      globalThis.setTimeout = realSetTimeout;
    }
  });

  test('awaitFull ignores leftover delta and waits for full', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'delta', id: 'series-1', seq: 2, payload: { bars: [] } });
    h.emit({
      type: 'full',
      id: 'series-1',
      seq: 3,
      payload: { seriesKey: 'k', count: 1, closed_upto: 0, bars: BARS },
    });
    expect(await p).toEqual(BARS);
    expect(h.wire.isSubscribed('series-1')).toBe(true);
  });

  test('routeFrame applies remote deltas and degrades on rejection', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({ subId: 's-1', script: 'x', meta: {}, bars: BARS });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      seq: 1,
      payload: { count: 2, plots: [[1], [2]], series: { a: [1, 2] } },
    });
    await first;
    h.wire.routeFrame({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 99,
      payload: { base_index: 0, count: 1, tail_len: 1 },
    });
    expect(h.statuses.map((s) => s.status)).toContain('degraded');
  });
});

describe('live-wire diagnostics (MCP stream.get / stream.reset)', () => {
  test('snapshotState lists subscriptions with seq — never frame payloads', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series:binance|spot|BTCUSDT|1m', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:binance|spot|BTCUSDT|1m',
      seq: 7,
      payload: { count: 1, bars: BARS },
    });
    await p;

    const state = h.wire.snapshotState();
    expect(state.open).toBe(true);
    expect(state.cooledDown).toBe(false);
    expect(state.failures).toBe(0);
    expect(state.lastFail).toBeNull();
    expect(state.stats).toMatchObject({ reconnectAttempts: 3, stopped: false });
    expect(state.subs).toEqual([
      { subId: 'series:binance|spot|BTCUSDT|1m', kind: 'series', seq: 7, merged: true },
    ]);
    const json = JSON.stringify(state);
    expect(json).not.toContain('"bars"');
    // OHLCV payload keys must never ride the snapshot. Quoted so the wire
    // counter `closes` and the socket `open` flag do not trip the invariant.
    expect(json).not.toContain('"close"');
    expect(json).not.toContain('"volume"');
  });

  test('script subscriptions report kind script + merged applier', async () => {
    const h = makeHarness();
    const p = h.wire.evalScript({ subId: 's-1', script: 'x', meta: {}, bars: BARS });
    await tick();
    await tick();
    h.emit({ type: 'full', id: 's-1', seq: 2, payload: { count: 1, plots: [[1]], series: {} } });
    await p;
    const state = h.wire.snapshotState();
    expect(state.subs).toEqual([{ subId: 's-1', kind: 'script', seq: 2, merged: true }]);
  });

  test('reset unsubscribes every sub, disconnects once and clears state', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series:binance|spot|BTCUSDT|1m', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:binance|spot|BTCUSDT|1m',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await p;

    const out = h.wire.reset();
    expect(out).toMatchObject({ unsubscribed: 1, wasOpen: true });
    expect(h.unsubscribed).toEqual(['series:binance|spot|BTCUSDT|1m']);
    expect(h.counters.disconnects).toBe(1);
    const after = h.wire.snapshotState();
    expect(after.subs).toEqual([]);
    expect(after.failures).toBe(0);
    expect(after.cooledDown).toBe(false);
  });

  test('reset clears a failure cooldown so the caller can start over', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series-1', {});
    await tick();
    await tick();
    h.emit({ type: 'error', id: 'series-1', payload: { code: 'x', message: 'boom' } });
    await expect(p).rejects.toBeInstanceOf(StreamFallbackError);
    expect(h.wire.cooledDown).toBe(true);

    h.wire.reset();
    expect(h.wire.cooledDown).toBe(false);
    expect(h.wire.snapshotState().failures).toBe(0);
    expect(h.counters.disconnects).toBe(1);
    expect(h.wire.snapshotState().stats).toMatchObject({ stopped: true, open: false });
  });
});

describe('live-wire P1 series + study push', () => {
  test('the inbox keeps one forming tip for the snapshot waiter', async () => {
    const h = makeHarness();
    _resetV1Metrics();
    const p = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    for (let i = 0; i < 40; i++) {
      h.emit({
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: i + 1,
        payload: {
          forming: true,
          bars: [{ time: 100, open: 1, high: 1, low: 1, close: i, volume: 1 }],
          base_index: 0,
          count: 1,
          tail_len: 1,
        },
      });
    }
    h.emit({
      type: 'close',
      id: 'series:k',
      sessionId: 'ses',
      seq: 90,
      payload: { index: 0, time: 100, ohlcv: { open: 1, high: 1, low: 1, close: 1, volume: 1 } },
    });
    // Latest forming tip + close; tips coalesce to one slot (not counted as drops).
    expect(h.wire.inboxDepth('series:k')).toBe(2);
    expect(v1MetricsSnapshot().counts.droppedTip).toBe(0);
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 100,
      payload: { count: 1, bars: BARS },
    });
    const bars = await p;
    expect(bars.length).toBeGreaterThan(0);
    expect(h.wire.inboxDepth('series:k')).toBe(0);
  });

  test('live forming tips skip the inbox and do not inflate droppedTip', async () => {
    const h = makeHarness();
    _resetV1Metrics();
    const p = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({ type: 'full', id: 'series:k', seq: 1, payload: { count: 1, bars: BARS } });
    await p;
    expect(h.wire.inboxDepth('series:k')).toBe(0);
    for (let i = 0; i < 50; i++) {
      h.emit({
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: i + 2,
        payload: {
          forming: true,
          bars: [{ time: 100, open: 1, high: 1, low: 1, close: i + 1, volume: 1 }],
          base_index: 0,
          count: 1,
          tail_len: 1,
        },
      });
    }
    // Already applied via routeFrame — no waiter inbox churn.
    expect(h.wire.inboxDepth('series:k')).toBe(0);
    expect(v1MetricsSnapshot().counts.droppedTip).toBe(0);
    expect(h.seriesDelta.length).toBe(50);
  });

  test('live closes skip the inbox and do not resume', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({ type: 'full', id: 'series:k', seq: 1, payload: { count: 1, bars: BARS } });
    await p;
    h.resumes.length = 0;
    for (let i = 0; i < 40; i++) {
      h.emit({
        type: 'close',
        id: 'series:k',
        seq: i + 2,
        payload: { index: 0, time: 100, ohlcv: { open: 1, high: 1, low: 1, close: 1, volume: 1 } },
      });
    }
    expect(h.wire.inboxDepth('series:k')).toBe(0);
    expect(h.resumes).toEqual([]);
    expect(h.closes).toHaveLength(40);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(1);
  });

  test('a waiter drops extra closes under the cap and still delivers the snapshot', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    for (let i = 0; i < 40; i++) {
      h.emit({
        type: 'close',
        id: 'series:k',
        seq: i + 1,
        payload: { index: 0, time: 100, ohlcv: { open: 1, high: 1, low: 1, close: 1, volume: 1 } },
      });
    }
    expect(h.wire.inboxDepth('series:k')).toBeLessThanOrEqual(32);
    expect(h.resumes).toEqual([]);
    h.emit({ type: 'full', id: 'series:k', seq: 50, payload: { count: 1, bars: BARS } });
    const bars = await p;
    expect(bars.length).toBeGreaterThan(0);
    expect(h.wire.inboxDepth('series:k')).toBe(0);
    expect(h.resumes).toEqual([]);
  });

  test('snapshot, ticks, close, gap, then replay paint as one generation each', async () => {
    _resetV1Metrics();
    const h = makeHarness();
    const sub = 'series:k';
    const p = h.wire.ensureSeries(sub, {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: sub,
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await p;
    expect(h.seriesFull).toEqual([BARS]);
    expect(h.seriesDelta).toEqual([]);

    const tip: Bar = { time: 100, open: 1, high: 2, low: 1, close: 2, volume: 1 };
    h.emit({
      type: 'delta',
      id: sub,
      sessionId: 'ses',
      seq: 2,
      payload: { bars: [tip], forming: true, base_index: 0, count: 1, tail_len: 1 },
    });
    expect(h.seriesDelta).toEqual([{ bars: [tip], append: true }]);

    const closed: Bar = { ...tip, high: 3, close: 3, closed: true };
    h.emit({
      type: 'delta',
      id: sub,
      sessionId: 'ses',
      seq: 3,
      payload: { bars: [closed], forming: false, base_index: 0, count: 1, tail_len: 1 },
    });
    h.emit({
      type: 'close',
      id: sub,
      sessionId: 'ses',
      seq: 3,
      payload: { time: 100, ohlcv: { open: 1, high: 2, low: 1, close: 3, volume: 1 } },
    });
    expect(h.seriesDelta).toEqual([
      { bars: [tip], append: true },
      { bars: [closed], append: true },
    ]);
    expect(h.closes).toEqual([
      { time: 100, ohlcv: { open: 1, high: 2, low: 1, close: 3, volume: 1 } },
    ]);

    h.resumes.length = 0;
    h.unsubscribed.length = 0;
    const subsBeforeGap = h.sent.filter((s) => s.kind === 'subscribe:series').length;
    const skipped: Bar = { time: 160, open: 3, high: 4, low: 3, close: 4, volume: 1 };
    h.emit({
      type: 'delta',
      id: sub,
      sessionId: 'ses',
      seq: 6,
      payload: { bars: [skipped], forming: true, base_index: 1, count: 2, tail_len: 1 },
    });
    expect(h.seriesDelta).toHaveLength(2);
    // Series gaps resume (no unsubscribe+subscribe storm — that was ~6 fulls/s).
    expect(h.resumes).toHaveLength(1);
    expect(h.unsubscribed).toHaveLength(0);
    expect(h.sent.filter((s) => s.kind === 'subscribe:series')).toHaveLength(subsBeforeGap);
    expect(h.statuses.map((s) => s.status)).toContain('degraded');
    expect(v1MetricsSnapshot().counts.seqGap).toBe(1);

    h.emit({
      type: 'delta',
      id: sub,
      sessionId: 'ses',
      seq: 7,
      payload: { bars: [skipped], forming: true, base_index: 1, count: 2, tail_len: 1 },
    });
    expect(h.seriesDelta).toHaveLength(2);
    // Backoff: second gap does not fire another resume immediately.
    expect(h.resumes).toHaveLength(1);

    const replay: Bar[] = [closed, skipped];
    h.emit({
      type: 'full',
      id: sub,
      sessionId: 'ses',
      seq: 6,
      payload: { count: 2, bars: replay },
    });
    expect(h.seriesFull).toEqual([BARS, replay]);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(6);

    const next: Bar = { time: 160, open: 3, high: 5, low: 3, close: 5, volume: 1 };
    h.emit({
      type: 'delta',
      id: sub,
      sessionId: 'ses',
      seq: 7,
      payload: { bars: [next], forming: true, base_index: 1, count: 2, tail_len: 1 },
    });
    expect(h.seriesDelta.at(-1)).toEqual({ bars: [next], append: true });
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(7);
    expect(h.statuses.at(-1)?.status).toBe('live');
  });

  test('an AXB1 subscribe still paints JSON when the server ignores encoding', async () => {
    _resetV1Metrics();
    setEngineTransport('worker');
    const h = makeHarness();
    const p = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    expect(h.sent[0]?.opts).toEqual({ encoding: 'axb1-full' });
    h.emit({
      type: 'full',
      id: 'series:k',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await p;
    const tip: Bar = { time: 100, open: 1, high: 2, low: 1, close: 2, volume: 1 };
    h.emit({
      type: 'delta',
      id: 'series:k',
      seq: 2,
      payload: { bars: [tip], forming: true, base_index: 0, count: 1, tail_len: 1 },
    });
    expect(h.seriesFull).toEqual([BARS]);
    expect(h.seriesDelta).toEqual([{ bars: [tip], append: true }]);
    expect(v1MetricsSnapshot().counts.jsonFallback).toBe(0);
  });

  test('series delta paints without an applier and advances seq', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series:binance|spot|BTC/USDT|1m', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:binance|spot|BTC/USDT|1m',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await p;
    const tip: Bar = { time: 160, open: 2, high: 2, low: 2, close: 2, volume: 2 };
    h.emit({
      type: 'delta',
      id: 'series:binance|spot|BTC/USDT|1m',
      sessionId: 'ses',
      seq: 2,
      payload: { bars: [tip], base_index: 1, count: 2, tail_len: 1 },
    });
    expect(h.seriesDelta).toEqual([{ bars: [tip], append: true }]);
    expect(h.wire.snapshotState().subs).toEqual([
      { subId: 'series:binance|spot|BTC/USDT|1m', kind: 'series', seq: 2, merged: true },
    ]);
  });

  test('a stale full does not paint over a newer series seq', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 4,
      payload: { count: 1, bars: BARS },
    });
    await p;
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 2,
      payload: { count: 1, bars: [{ time: 1, open: 9, high: 9, low: 9, close: 9, volume: 9 }] },
    });
    expect(h.seriesFull).toHaveLength(1);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(4);
  });

  test('a resume full that restarts seq paints instead of dropping', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 11211,
      payload: { count: 1, bars: BARS },
    });
    await p;
    h.fireReconnect();
    expect(h.resumes).toHaveLength(1);
    const restarted: Bar[] = [{ time: 200, open: 2, high: 2, low: 2, close: 2, volume: 2 }];
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, bars: restarted },
    });
    expect(h.seriesFull).toEqual([BARS, restarted]);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(1);
    expect(h.statuses.at(-1)).toMatchObject({ sub: 'series:k', status: 'live' });
  });

  test('a live script sliding full paints as a tip delta', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 6,
      payload: { count: 1, plots: [[2]], series: { a: [2] } },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }, { via: 'stream-delta' }]);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(6);
  });

  test('script delta applies through the bridge without a re-subscribe', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'old',
      seq: 3,
      payload: { count: 1, plots: [[9]], series: { a: [9] } },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(5);
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 6,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }, { via: 'stream-delta' }]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script').length).toBe(1);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(6);
  });

  test('a script full whose columns outrun its declared count still merges the next delta', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    // A pooled engine session is longer than the requested history_bars:
    // declared count 2, three plot columns.
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 2, series: { a: [1, 2, 3] }, bar_times: [1, 2, 3] },
    });
    await first;
    const subsBefore = h.sent.filter((s) => s.kind === 'subscribe:script').length;
    // The worker cursor follows the columns, so the tip is numbered 3 not 1.
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 6,
      payload: { base_index: 2, count: 3, tail_len: 1, series: { a: [9] } },
    });
    await tick();
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }, { via: 'stream-delta' }]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(subsBefore);
    expect(h.resumes).toEqual([]);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(6);
  });

  test('declared count 10100 with 10022 evaluated columns splices at 10022 without resubscribing', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: { history_bars: 10100 },
      bars: BARS,
    });
    await tick();
    await tick();
    const columns = 10022;
    const values = Array.from({ length: columns }, (_, i) => i);
    const times = Array.from({ length: columns }, (_, i) => 1000 + i * 60);
    // Captured `/ws/live` shape: the session window is 10100, the evaluated
    // plot columns and bar_times are 10022.
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'live_6',
      seq: 1,
      payload: {
        seriesKey: 'binance|spot|BTC/USDT|1m',
        count: 10100,
        closed_upto: times[times.length - 1],
        series: { RSI: values, Overbought: values, Oversold: values },
        bar_times: times,
      },
    });
    await first;
    // The applier caches the evaluated column count, not the declared count.
    expect(h.appliedCounts).toEqual([columns]);
    const subsBefore = h.sent.filter((s) => s.kind === 'subscribe:script').length;
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'live_6',
      seq: 2,
      payload: {
        base_index: columns - 1,
        count: columns,
        tail_len: 1,
        forming: true,
        series: { RSI: [42], Overbought: [70], Oversold: [30] },
      },
    });
    await tick();
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }, { via: 'stream-delta' }]);
    expect(h.appliedCounts).toEqual([columns, columns]);
    expect(h.resumes).toEqual([]);
    expect(h.unsubscribed).toEqual([]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(subsBefore);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(2);
  });

  test('a delta without a seq applies positionally and does not loop on fulls', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    const subsBefore = h.sent.filter((s) => s.kind === 'subscribe:script').length;
    // A relay stripped seq: the positional block still matches the cache.
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
    });
    await tick();
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }, { via: 'stream-delta' }]);
    expect(h.resumes).toEqual([]);
    expect(h.unsubscribed).toEqual([]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(subsBefore);
    // The next sequenced frame may look like a gap; the positional chain was
    // validated, so it must paint rather than resubscribe.
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 9,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[3]], series: { a: [3] } },
    });
    await tick();
    await tick();
    expect(h.applied).toEqual([
      { via: 'stream-full' },
      { via: 'stream-delta' },
      { via: 'stream-delta' },
    ]);
    expect(h.resumes).toEqual([]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(subsBefore);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(9);
  });

  test('repeated unmergeable continuous deltas realign to the chart window without resume', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] }, bar_times: [100] },
    });
    await first;
    const subsBefore = h.sent.filter((s) => s.kind === 'subscribe:script').length;
    // Continuous seq, but base_index 5 cannot splice onto a 1-bar cache.
    const badDelta = (seq: number, tip: number) => ({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq,
      payload: {
        base_index: 5,
        count: 6,
        tail_len: 1,
        plots: [[tip]],
        series: { a: [tip] },
      },
    });
    h.emit(badDelta(6, 9));
    await tick();
    expect(h.resumes).toHaveLength(0);
    expect(h.applied).toEqual([{ via: 'stream-full' }, { via: 'stream-delta' }]);
    h.emit(badDelta(7, 10));
    await tick();
    h.emit(badDelta(8, 11));
    await tick();
    // Still no resume / resubscribe storm — chart-window realign paints.
    // Later tips must overlay the last cell (aligned fast path) without a
    // resume storm — regression guard for the tip-path perf fix.
    expect(h.resumes).toHaveLength(0);
    expect(h.unsubscribed).toEqual([]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(subsBefore);
    expect(h.applied.filter((a) => a.via === 'stream-delta')).toHaveLength(3);
    expect(h.appliedTips.slice(-3)).toEqual([9, 10, 11]);
    expect(h.statuses.at(-1)?.status).toBe('live');
  });

  test('a mid-stream snapshot replaces a pending forming tip as one generation', async () => {
    const h = makeHarness({ delayDelta: true });
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 6,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        forming: true,
        plots: [[6]],
        series: { a: [6] },
      },
    });
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 10,
      payload: { count: 1, plots: [[10]], series: { a: [10] } },
    });
    await tick();
    expect(h.applied.filter((a) => a.via === 'stream-full')).toHaveLength(1);
    expect(h.applied.at(-1)).toEqual({ via: 'stream-delta' });
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(10);
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 11,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[11]], series: { a: [11] } },
    });
    await tick();
    await tick();
    expect(h.applied.at(-1)).toEqual({ via: 'stream-delta' });
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(11);
  });

  test('a hidden tab applies one tip when no bar closed', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] }, closed_upto: 10 },
    });
    await first;
    h.wire.notePageVisibility(true);
    for (let seq = 6; seq <= 9; seq++) {
      h.emit({
        type: 'delta',
        id: 's-1',
        sessionId: 'ses',
        seq,
        payload: {
          base_index: 0,
          count: 1,
          tail_len: 1,
          plots: [[seq]],
          series: { a: [seq] },
          closed_upto: 10,
          forming: true,
        },
      });
    }
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    expect(h.counters.disconnects).toBe(0);
    h.wire.notePageVisibility(false);
    await new Promise((r) => setTimeout(r, HIDDEN_WAKE_MS + 20));
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }, { via: 'stream-delta' }]);
    expect(h.resumes).toEqual([]);
    expect(h.wire.snapshotState().subs[0]?.seq).toBe(9);
    h.wire.reset();
  });

  test('a hidden tab resumes once when a bar closed', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] }, closed_upto: 10 },
    });
    await first;
    h.wire.notePageVisibility(true);
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 6,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        plots: [[6]],
        series: { a: [6] },
        closed_upto: 12,
        forming: true,
      },
    });
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 8,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        plots: [[8]],
        series: { a: [8] },
        closed_upto: 12,
        forming: true,
      },
    });
    h.wire.notePageVisibility(false);
    await new Promise((r) => setTimeout(r, HIDDEN_WAKE_MS + 20));
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    expect(h.resumes).toHaveLength(1);
    expect(h.resumes[0]).toMatchObject({ id: 's-1', extra: { seq: 5, closed_upto: 10 } });
    expect(h.counters.disconnects).toBe(0);
    h.wire.reset();
  });

  test('an unknown opcode resumes that sub in JSON and leaves the socket up', async () => {
    _resetV1Metrics();
    resetEngineTransport();
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] }, closed_upto: 10 },
    });
    await first;
    h.client.onUnknownOpcode?.({ id: 's-1', opcode: 127, seq: 9 });
    h.client.onUnknownOpcode?.({ id: 's-1', opcode: 127, seq: 10 });
    expect(h.resumes).toHaveLength(1);
    expect(h.resumes[0]?.extra).toEqual({ seq: 5, closed_upto: 10 });
    expect(h.counters.disconnects).toBe(0);
    expect(v1MetricsSnapshot().counts.jsonFallback).toBe(1);
    h.wire.reset();
    _resetV1Metrics();
  });

  test('a thrown paint aborts the batch and resumes once', async () => {
    let paints = 0;
    const sent: string[] = [];
    const statuses: string[] = [];
    const client: WireClient = {
      get isOpen() {
        return true;
      },
      onFrame: undefined,
      async connect() {},
      disconnect() {},
      subscribe() {},
      resumeSubscription(id) {
        sent.push(id);
      },
      unsubscribe() {},
      awaitFrame() {
        return new Promise(() => {});
      },
      addReconnectHandler() {
        return () => {};
      },
    };
    const wire = new StreamLiveWire(
      client,
      {
        onStatus: (_sub, _status, extra) => statuses.push(extra?.message ?? ''),
        onSeriesFull: () => {},
        onSeriesDelta: () => {},
        onCloseVerified: () => {},
      },
      (() => {
        paints += 1;
        if (paints > 1) throw new Error('paint failed');
        return Promise.resolve({ status: 'success', plots: [], series: {}, events: [], meta: {} });
      }) as never,
    );
    const first = wire.evalScript({ subId: 's-1', script: 'indicator() {}', meta: {}, bars: BARS });
    await tick();
    await tick();
    client.onFrame?.({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    client.onFrame?.({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 2,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
    });
    client.onFrame?.({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 3,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[3]], series: { a: [3] } },
    });
    expect(sent).toEqual(['s-1']);
    expect(statuses.some((m) => m.startsWith('apply aborted'))).toBe(true);
    wire.reset();
  });

  test('forming: true script delta applies as executionContext tip', async () => {
    const seen: Array<{ via: string; executionContext: unknown }> = [];
    const client: WireClient = {
      get isOpen() {
        return true;
      },
      onFrame: undefined,
      async connect() {},
      disconnect() {},
      subscribe() {},
      resumeSubscription() {},
      unsubscribe() {},
      awaitFrame() {
        return new Promise(() => {});
      },
      addReconnectHandler() {
        return () => {};
      },
    };
    const wire = new StreamLiveWire(
      client,
      {
        onStatus: () => {},
        onSeriesFull: () => {},
        onSeriesDelta: () => {},
        onCloseVerified: () => {},
      },
      (async (_script, _id, full, via) => {
        seen.push({
          via,
          executionContext: (full as { executionContext?: string }).executionContext,
        });
        return { status: 'success', plots: [], series: {}, events: [], meta: {} };
      }) as never,
    );
    const first = wire.evalScript({
      subId: 's-tip',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    client.onFrame?.({
      type: 'full',
      id: 's-tip',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    client.onFrame?.({
      type: 'delta',
      id: 's-tip',
      sessionId: 'ses',
      seq: 2,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        forming: true,
        plots: [[2]],
        series: { a: [2] },
      },
    });
    await tick();
    expect(seen).toEqual([
      { via: 'stream-full', executionContext: 'snapshot' },
      { via: 'stream-delta', executionContext: 'tip' },
    ]);
  });

  test('a snapshot counted shorter than its plots still accepts the session delta', async () => {
    const h = makeHarness();
    const bars = [100, 160, 220, 280].map((time) => ({
      time,
      open: 1,
      high: 1,
      low: 1,
      close: 1,
      volume: 1,
    }));
    const first = h.wire.evalScript({ subId: 's-1', script: 'indicator() {}', meta: {}, bars });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: {
        // Subscribe asked for 2 bars. The shared session already has 4,
        // and the next candle's delta is numbered from 4.
        count: 2,
        plots: [1, 2, 3, 4],
        series: { upper: [1, 2, 3, 4], lower: [0, 0, 0, 0] },
        bar_times: [100, 160, 220, 280],
      },
    });
    await first;
    h.resumes.length = 0;
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 2,
      payload: {
        base_index: 4,
        count: 5,
        tail_len: 1,
        plots: [5],
        series: { upper: [5], lower: [0] },
      },
    });
    await tick();
    expect(h.applied.map((a) => a.via)).toEqual(['stream-full', 'stream-delta']);
    expect(h.resumes).toEqual([]);
    expect(h.statuses.some((s) => s.status === 'degraded')).toBe(false);
  });

  test('a snapshot whose bar times do not match the plots still accepts the next delta', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: {
        count: 1,
        plots: [[1]],
        series: { upper: [1] },
        // Engine series is longer than the script window. Keeping these
        // stamps used to reject every delta and freeze Donchian at this bar.
        bar_times: [100, 160],
      },
    });
    await first;
    h.resumes.length = 0;
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 2,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { upper: [2] } },
    });
    await tick();
    expect(h.applied.map((a) => a.via)).toEqual(['stream-full', 'stream-delta']);
    expect(h.resumes).toEqual([]);
    expect(h.statuses.some((s) => s.status === 'degraded')).toBe(false);
  });

  test('a replay refusal resumes once in JSON and then stops painting', async () => {
    resetEngineTransport();
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 8,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
    });
    await tick();
    // Gap asks for a fresh subscribe; resume is only the JSON fallback.
    expect(h.unsubscribed).toContain('s-1');
    expect(h.resumes).toHaveLength(0);
    h.emit({
      type: 'error',
      id: 's-1',
      payload: { code: 'replay-unavailable', message: 'no replay' },
    });
    expect(h.resumes).toHaveLength(1);
    expect(h.resumes[0]?.extra).toEqual({ seq: 0 });
    expect(h.statuses.map((s) => s.status)).toContain('degraded');
    h.emit({
      type: 'error',
      id: 's-1',
      payload: { code: 'replay-unavailable', message: 'no replay' },
    });
    expect(h.resumes).toHaveLength(1);
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 9,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[3]], series: { a: [3] } },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
  });

  test('a script delta with a seq gap resubscribes instead of painting', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    const subsBefore = h.sent.filter((s) => s.kind === 'subscribe:script').length;
    // Frames 6..7 were missed while the tab was idle: force-merging delta 8
    // would silently drop bars. Prefer unsubscribe+subscribe over resume thrash.
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 8,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    expect(h.statuses.map((s) => s.status)).toContain('degraded');
    expect(h.resumes).toHaveLength(0);
    expect(h.unsubscribed).toEqual(['s-1']);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(subsBefore + 1);
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 9,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[3]], series: { a: [3] } },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    expect(h.unsubscribed).toHaveLength(1);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(subsBefore + 1);
  });

  test('a seqAckFrom hole is continuous and does not fresh-resubscribe', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    const subsBefore = h.sent.filter((s) => s.kind === 'subscribe:script').length;
    // Coalescer dropped 6..7; ackFrom=5 makes 8 continuous.
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 8,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        plots: [[2]],
        series: { a: [2] },
        seqAckFrom: 5,
      },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }, { via: 'stream-delta' }]);
    expect(h.unsubscribed).toEqual([]);
    expect(h.resumes).toEqual([]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(subsBefore);
    expect(h.statuses.some((s) => s.status === 'degraded')).toBe(false);
  });

  test('a forming tip with a stale seq cursor realigns and paints (no freeze)', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    // Pooled session longer than the chart window and no bar_times: the
    // applier cannot splice the tail, so every delta is a realign candidate.
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 5114, plots: [], series: { a: longColumn(5114, 0) }, forming: false },
    });
    await first;
    h.applied.length = 0;
    h.appliedTips.length = 0;

    // The engine's per-sub seq kept counting while the client's cursor stayed
    // at the full. A forming tip must still land on the chart tip.
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 276,
      payload: { base_index: 5113, count: 5114, tail_len: 1, series: { a: [276] }, forming: true },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-delta' }]);
    expect(h.appliedTips).toEqual([276]);
    // A stale cursor is not a history gap: no resubscribe, no degraded chip.
    expect(h.unsubscribed).toEqual([]);
    expect(h.statuses.some((s) => s.status === 'degraded')).toBe(false);

    h.applied.length = 0;
    h.appliedTips.length = 0;
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 277,
      payload: { base_index: 5113, count: 5114, tail_len: 1, series: { a: [277] }, forming: true },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-delta' }]);
    expect(h.appliedTips).toEqual([277]);
  });

  test('a forming tip is not dropped while a recovery full is pending', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    // A non-forming gap arms holdUntilFull and asks for a fresh full.
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 8,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
    });
    await tick();
    expect(h.unsubscribed).toEqual(['s-1']);
    h.applied.length = 0;
    h.appliedTips.length = 0;
    // The recovery full never lands. The next forming tip must not be held
    // forever: it paints the mutable tip cell and clears the hold.
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 9,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        plots: [[3]],
        series: { a: [3] },
        forming: true,
      },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-delta' }]);
    expect(h.appliedTips).toEqual([3]);
    // The hold is gone: the following delta paints without another resubscribe.
    const subsAfterTip = h.sent.filter((s) => s.kind === 'subscribe:script').length;
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 10,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        plots: [[4]],
        series: { a: [4] },
        forming: true,
      },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-delta' }, { via: 'stream-delta' }]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(subsAfterTip);
  });

  test('a gap fresh-full paints and clears holdUntilFull', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 8,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    h.applied.length = 0;
    // Fresh snapshot after gap must paint even when seq restarts below the old cursor.
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[9]], series: { a: [9] } },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }]);
    expect(h.statuses.at(-1)?.status).toBe('live');
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 2,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[10]], series: { a: [10] } },
    });
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-full' }, { via: 'stream-delta' }]);
  });

  test('gap resync backs off before another fresh subscribe', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 4,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
    });
    await tick();
    expect(h.unsubscribed).toEqual(['s-1']);
    const subsAfterGap = h.sent.filter((s) => s.kind === 'subscribe:script').length;
    // Still holding (no full yet). A live re-eval retries under backoff — the
    // immediate retry must not unsubscribe+subscribe again (500ms floor).
    await h.wire.evalScript({ subId: 's-1', script: 'indicator() {}', meta: {}, bars: BARS });
    expect(h.unsubscribed).toHaveLength(1);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(subsAfterGap);
  });

  test('history_bars shrink does not bounce the script subscription', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: { history_bars: 50 },
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    await h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: { history_bars: 49 },
      bars: BARS,
    });
    expect(h.unsubscribed).toEqual([]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(1);
  });

  test('fitting a shorter cache to a grown chart window tail-pads (no shift)', () => {
    // First live close grows 5000→5001. Head-padding used to slide every
    // overlay value one bar right — fully displaced + frozen after reload.
    const col = [10, 20, 30];
    expect(fitColumnToChartWindow(col, 4)).toEqual([10, 20, 30, null]);
    expect(fitColumnToChartWindow(col, 2)).toEqual([20, 30]);
    expect(fitColumnToChartWindow(col, 3)).toBe(col);
  });

  test('scriptCacheTipValueBlank detects a null tip cell', () => {
    expect(scriptCacheTipValueBlank({ count: 2, series: { a: [1, null] } })).toBe(true);
    expect(scriptCacheTipValueBlank({ count: 2, series: { a: [1, 2] } })).toBe(false);
    expect(scriptCacheTipValueBlank({ count: 2, plots: [[1, null]] })).toBe(true);
  });

  test('chunk-rounded history_bars growth on a tip does not bounce the script', async () => {
    // Production: 5k load subscribes at 5000; first live minute yields
    // chartWindowEngineBars 5100. That must not unsubscribe + full-snapshot.
    expect(isEngineDepthChunkHeadroom(5000, 5100, 5001)).toBe(true);
    expect(isEngineDepthChunkHeadroom(3, 50, 1)).toBe(false);

    const h = makeHarness();
    const loadBars: Bar[] = Array.from({ length: 5000 }, (_, i) => ({
      time: 1_700_000_000 + i * 60,
      open: 1,
      high: 1,
      low: 1,
      close: 1,
      volume: 1,
    }));
    const first = h.wire.evalScript({
      subId: 's-chunk',
      script: 'indicator() {}',
      meta: { history_bars: 5000 },
      bars: loadBars,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-chunk',
      seq: 1,
      payload: {
        count: 5000,
        plots: [loadBars.map(() => 1)],
        series: { a: loadBars.map(() => 1) },
        bar_times: loadBars.map((b) => b.time),
      },
    });
    await first;
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(1);

    const tipBars = loadBars.concat({
      time: loadBars[loadBars.length - 1]!.time + 60,
      open: 1,
      high: 1,
      low: 1,
      close: 1,
      volume: 1,
    });
    await h.wire.evalScript({
      subId: 's-chunk',
      script: 'indicator() {}',
      meta: { history_bars: 5100 },
      bars: tipBars,
    });
    expect(h.unsubscribed).toEqual([]);
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(1);
  });

  test('idle/released status drops local script state so the next eval can rejoin', async () => {
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    expect(h.wire.snapshotState().subs.some((s) => s.subId === 's-1')).toBe(true);
    h.emit({
      type: 'status',
      id: 's-1',
      payload: { code: 'idle', message: 'released' },
    });
    expect(h.wire.snapshotState().subs.some((s) => s.subId === 's-1')).toBe(false);
    const again = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(2);
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[2]], series: { a: [2] } },
    });
    await again;
    expect(h.wire.snapshotState().subs.some((s) => s.subId === 's-1')).toBe(true);
  });

  test('a duplicate idle/released ack after local drop does not re-signal status', async () => {
    // Failed subscribe calls release(); the PYNE ack must not fire onStatus again
    // or multiplex overwrites degraded backoff with idle/released and loops.
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 'sma',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'sma',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await first;
    const statusesBefore = h.statuses.length;
    h.emit({
      type: 'status',
      id: 'sma',
      payload: { code: 'idle', message: 'released' },
    });
    expect(h.wire.snapshotState().subs.some((s) => s.subId === 'sma')).toBe(false);
    expect(h.statuses.length).toBeGreaterThan(statusesBefore);
    const afterDrop = h.statuses.length;
    h.emit({
      type: 'status',
      id: 'sma',
      payload: { code: 'idle', message: 'released' },
    });
    expect(h.statuses.length).toBe(afterDrop);
  });

  test('input-change resubscribe ignores a late idle/released ack and stays live', async () => {
    // Repro: Momentum Length 10→100 unsubscribed then re-subscribed; the PYNE
    // release ack arrived during awaitSnapshot and dropScriptLocal wiped the
    // new applier, so the next eval re-subscribed forever and stayed released.
    const h = makeHarness();
    const first = h.wire.evalScript({
      subId: 'mom',
      script: 'plot(ta.mom(close, len))',
      meta: { history_bars: 500 },
      bars: BARS,
      inputs: { Length: 10 },
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'mom',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { Mom: [1] } },
    });
    await first;
    expect(h.wire.snapshotState().subs.some((s) => s.subId === 'mom')).toBe(true);

    const second = h.wire.evalScript({
      subId: 'mom',
      script: 'plot(ta.mom(close, len))',
      meta: { history_bars: 500 },
      bars: BARS,
      inputs: { Length: 100 },
    });
    await tick();
    await tick();
    expect(h.unsubscribed).toContain('mom');
    expect(h.sent.filter((s) => s.kind === 'subscribe:script').length).toBeGreaterThanOrEqual(2);

    // Late unsubscribe ack for the old identity — must not blank the new sub.
    h.emit({
      type: 'status',
      id: 'mom',
      payload: { code: 'idle', message: 'released' },
    });
    h.emit({
      type: 'full',
      id: 'mom',
      sessionId: 'ses-2',
      seq: 1,
      payload: { count: 1, plots: [[2]], series: { Mom: [2] } },
    });
    await second;
    expect(h.wire.snapshotState().subs.some((s) => s.subId === 'mom')).toBe(true);

    // Subscribe-once: same inputs keep the applier (no third subscribe).
    const before = h.sent.filter((s) => s.kind === 'subscribe:script').length;
    const third = h.wire.evalScript({
      subId: 'mom',
      script: 'plot(ta.mom(close, len))',
      meta: { history_bars: 500 },
      bars: BARS,
      inputs: { Length: 100 },
    });
    await third;
    expect(h.sent.filter((s) => s.kind === 'subscribe:script')).toHaveLength(before);
    expect(h.wire.snapshotState().subs.some((s) => s.subId === 'mom')).toBe(true);
  });

  test('an unmergeable continuous delta realigns to the chart window and paints', async () => {
    // Hermetic window: the tail extrapolator reads the live store, so pin
    // it to the subscribe window (another file may have left bars behind;
    // bun shares module state across test files).
    const prevBars = store.bars;
    setStore(
      'bars',
      BARS.map((b) => ({ ...b })),
    );
    try {
      const h = makeHarness();
      const first = h.wire.evalScript({
        subId: 's-1',
        script: 'indicator() {}',
        meta: {},
        bars: BARS,
      });
      await tick();
      await tick();
      h.emit({
        type: 'full',
        id: 's-1',
        sessionId: 'ses',
        seq: 1,
        payload: {
          count: 1,
          plots: [[1]],
          series: { a: [1] },
          bar_times: [100],
        },
      });
      await first;
      expect(h.applied).toEqual([{ via: 'stream-full' }]);
      // Continuous seq but base_index cannot splice — fit to the chart window,
      // stamp bar_times, overlay the tip, and paint (no axis-strip storm).
      h.emit({
        type: 'delta',
        id: 's-1',
        sessionId: 'ses',
        seq: 2,
        payload: { base_index: 1, count: 2, tail_len: 1, plots: [[2]], series: { a: [2] } },
      });
      await tick();
      expect(h.applied).toEqual([{ via: 'stream-full' }, { via: 'stream-delta' }]);
      expect(h.resumes).toHaveLength(0);
      expect(h.statuses.map((st) => st.status)).toContain('live');
      // Another unmergeable tip still paints without resubscribe.
      h.emit({
        type: 'delta',
        id: 's-1',
        sessionId: 'ses',
        seq: 3,
        payload: { base_index: 1, count: 2, tail_len: 1, plots: [[3]], series: { a: [3] } },
      });
      await tick();
      expect(h.applied).toEqual([
        { via: 'stream-full' },
        { via: 'stream-delta' },
        { via: 'stream-delta' },
      ]);
      expect(h.resumes).toHaveLength(0);
    } finally {
      setStore('bars', prevBars as Bar[]);
    }
  });

  test('realign after the chart grows one bar keeps values on the same times', async () => {
    // Repro: reload paints OK; first live close grows the window; head-pad
    // realign shifted the whole EMA/Donchian right and froze the tip.
    const prevBars = store.bars;
    const t0 = 1_700_000_000;
    const loadBars: Bar[] = [
      { time: t0, open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { time: t0 + 60, open: 2, high: 2, low: 2, close: 2, volume: 1 },
      { time: t0 + 120, open: 3, high: 3, low: 3, close: 3, volume: 1 },
    ];
    setStore(
      'bars',
      loadBars.map((b) => ({ ...b })),
    );
    try {
      const h = makeHarness();
      const first = h.wire.evalScript({
        subId: 's-grow',
        script: 'indicator() {}',
        meta: { history_bars: 3 },
        bars: loadBars,
      });
      await tick();
      await tick();
      h.emit({
        type: 'full',
        id: 's-grow',
        sessionId: 'ses',
        seq: 1,
        payload: {
          count: 3,
          plots: [[10, 20, 30]],
          series: { a: [10, 20, 30] },
          bar_times: loadBars.map((b) => b.time),
        },
      });
      await first;
      expect(h.appliedCounts[0]).toBe(3);
      expect(h.appliedCols[0]).toEqual([10, 20, 30]);

      const grown = loadBars.concat({
        time: t0 + 180,
        open: 4,
        high: 4,
        low: 4,
        close: 4,
        volume: 1,
      });
      setStore(
        'bars',
        grown.map((b) => ({ ...b })),
      );
      // Refresh scriptCtx to the grown window (venue tick → evalScript), then
      // an unmergeable continuous delta (first live close splice miss). Keep
      // history_bars stable so we exercise realign, not a depthGrew resub.
      await h.wire.evalScript({
        subId: 's-grow',
        script: 'indicator() {}',
        meta: { history_bars: 3 },
        bars: grown,
      });
      h.emit({
        type: 'delta',
        id: 's-grow',
        sessionId: 'ses',
        seq: 2,
        payload: {
          base_index: 99,
          count: 100,
          tail_len: 1,
          plots: [[40]],
          series: { a: [40] },
        },
      });
      await tick();
      // Chart window is now 4 bars; realign must tail-pad then tip-overlay —
      // prefix 10,20,30 stays put; tip becomes 40. Head-pad would be null,10,20,40.
      expect(h.appliedCounts.at(-1)).toBe(4);
      expect(h.appliedTips.at(-1)).toBe(40);
      expect(h.appliedCols.at(-1)).toEqual([10, 20, 30, 40]);
      // Small grow resumes the engine tip (no unsubscribe).
      expect(h.resumes).toHaveLength(1);
      expect(h.unsubscribed).toEqual([]);
    } finally {
      setStore('bars', prevBars as Bar[]);
    }
  });

  test('a full send buffer marks the sub and resumes when it drains', async () => {
    const h = makeHarness();
    const p = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({ type: 'full', id: 'series:k', seq: 4, payload: { count: 1, bars: BARS } });
    await p;
    h.client.onBackpressure?.(true);
    expect(h.statuses.at(-1)).toMatchObject({
      sub: 'series:k',
      status: 'degraded',
    });
    h.resumes.length = 0;
    h.client.onBackpressure?.(false);
    expect(h.resumes.map((r) => r.id)).toEqual(['series:k']);
  });

  test('reconnect resumes every live subscription', async () => {
    resetEngineTransport();
    const h = makeHarness();
    const p = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({ type: 'full', id: 'series:k', seq: 4, payload: { count: 1, bars: BARS } });
    await p;
    h.fireReconnect();
    expect(h.resumes).toEqual([
      { id: 'series:k', count: 1, lastTime: 100, extra: { seq: 4, encoding: 'axb1-full' } },
    ]);
  });

  test('json omits encoding; the worker transport negotiates axb1-full', async () => {
    setEngineTransport('json');

    const plain = makeHarness();
    const series = plain.wire.ensureSeries('series:json', {});
    await tick();
    await tick();
    expect(plain.sent[0]).toMatchObject({ kind: 'subscribe:series', id: 'series:json' });
    expect(plain.sent[0]?.opts).toBeUndefined();
    plain.emit({ type: 'full', id: 'series:json', seq: 1, payload: { count: 1, bars: BARS } });
    await series;
    const script = plain.wire.evalScript({
      subId: 's-json',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    expect(plain.sent.find((s) => s.kind === 'subscribe:script')?.opts).toEqual({
      script: 'indicator() {}',
    });
    plain.emit({
      type: 'full',
      id: 's-json',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await script;
    plain.emit({
      type: 'delta',
      id: 's-json',
      sessionId: 'ses',
      seq: 4,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
    });
    await tick();
    // Gap fresh-subscribe stays on JSON (no encoding) — not a resume.
    const jsonResub = plain.sent.filter((s) => s.kind === 'subscribe:script').at(-1);
    expect(jsonResub?.opts).toEqual({ script: 'indicator() {}' });
    expect(plain.resumes).toEqual([]);

    setEngineTransport('worker');
    const worker = makeHarness();
    const wSeries = worker.wire.ensureSeries('series:w', {});
    await tick();
    await tick();
    expect(worker.sent[0]?.opts).toEqual({ encoding: 'axb1-full' });
    worker.emit({ type: 'full', id: 'series:w', seq: 1, payload: { count: 1, bars: BARS } });
    await wSeries;
    worker.fireReconnect();
    expect(worker.resumes).toEqual([
      { id: 'series:w', count: 1, lastTime: 100, extra: { seq: 1, encoding: 'axb1-full' } },
    ]);
    const wScript = worker.wire.evalScript({
      subId: 's-w',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    expect(worker.sent.find((s) => s.kind === 'subscribe:script')?.opts).toEqual({
      script: 'indicator() {}',
      encoding: 'axb1-full',
    });
    worker.emit({
      type: 'full',
      id: 's-w',
      sessionId: 'ses',
      seq: 5,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await wScript;
    worker.resumes.length = 0;
    worker.emit({
      type: 'delta',
      id: 's-w',
      sessionId: 'ses',
      seq: 8,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
    });
    await tick();
    const workerResub = worker.sent.filter((s) => s.kind === 'subscribe:script').at(-1);
    expect(workerResub?.opts).toEqual({
      script: 'indicator() {}',
      encoding: 'axb1-full',
    });
    expect(worker.resumes).toEqual([]);
  });
});

/** Drain the series→script kick (microtask) and any nested thenables. */
const flushKick = () =>
  new Promise<void>((resolve) => {
    queueMicrotask(() => resolve());
  });

describe('live-wire mixed delta batch', () => {
  test('series+script deltas in one batch paint price then plots without yielding', async () => {
    const h = makeHarness({ syncApply: true });
    const seriesP = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await seriesP;

    const scriptP = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await scriptP;
    h.applyOrder.length = 0;
    h.applied.length = 0;
    h.seriesDelta.length = 0;

    const tip: Bar = { time: 100, open: 1, high: 2, low: 1, close: 2, volume: 1 };
    h.emitBatch([
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 2,
        payload: { bars: [tip], forming: true, base_index: 0, count: 1, tail_len: 1 },
      },
      {
        type: 'delta',
        id: 's-1',
        sessionId: 'ses',
        seq: 2,
        payload: { base_index: 0, count: 1, tail_len: 1, plots: [[2]], series: { a: [2] } },
      },
    ]);
    expect(h.applyOrder).toEqual(['price', 'plots:stream-delta']);
    expect(h.seriesDelta).toEqual([{ bars: [tip], append: true }]);
    expect(h.applied).toEqual([{ via: 'stream-delta' }]);
  });

  test('a new tip time paints one cached script; same-slot forming only closes metrics', async () => {
    _resetV1Metrics();
    const h = makeHarness({ syncApply: true });
    const seriesP = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await seriesP;

    const scriptP = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await scriptP;
    h.applyOrder.length = 0;
    h.applied.length = 0;

    const tip: Bar = { time: 100, open: 1, high: 2, low: 1, close: 2, volume: 1 };
    h.emitBatch([
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 2,
        payload: { bars: [tip], forming: true, base_index: 0, count: 1, tail_len: 1 },
      },
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 3,
        payload: {
          bars: [{ ...tip, close: 3 }],
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
        },
      },
    ]);
    expect(h.applyOrder).toEqual(['price', 'price']);
    expect(h.applied).toEqual([]);
    await flushKick();
    // First new tip time paints one cached script.
    expect(h.applied).toEqual([{ via: 'stream-delta' }]);
    expect(h.applyOrder).toEqual(['price', 'price', 'plots:stream-delta']);

    h.applied.length = 0;
    h.applyOrder.length = 0;
    _resetV1Metrics();
    // Same-slot forming tips must not reapply scripts (the p50 regression).
    h.emitBatch([
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 4,
        payload: {
          bars: [{ ...tip, close: 4 }],
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
        },
      },
    ]);
    // Same-slot forming tips must not reapply scripts (the p50 regression).
    expect(h.applied).toEqual([]);
    h.emitBatch([
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 5,
        payload: {
          bars: [{ ...tip, close: 5 }],
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
        },
      },
    ]);
    expect(h.applied).toEqual([]);
    await flushKick();
    expect(h.applied).toEqual([]);
    expect(h.applyOrder).toEqual(['price', 'price']);

    h.applied.length = 0;
    h.applyOrder.length = 0;
    // A new tip time paints again.
    h.emitBatch([
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 6,
        payload: {
          bars: [{ time: 160, open: 3, high: 4, low: 3, close: 4, volume: 1 }],
          forming: true,
          base_index: 1,
          count: 2,
          tail_len: 1,
        },
      },
    ]);
    await flushKick();
    expect(h.applied).toEqual([{ via: 'stream-delta' }]);
  });

  test('series script kick paints at most one script sub', async () => {
    const h = makeHarness({ syncApply: true });
    const seriesP = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await seriesP;

    for (const subId of ['s-a', 's-b']) {
      const scriptP = h.wire.evalScript({
        subId,
        script: 'indicator() {}',
        meta: {},
        bars: BARS,
      });
      await tick();
      await tick();
      h.emit({
        type: 'full',
        id: subId,
        sessionId: 'ses',
        seq: 1,
        payload: { count: 1, plots: [[1]], series: { a: [1] } },
      });
      await scriptP;
    }
    h.applied.length = 0;
    h.applyOrder.length = 0;

    h.emitBatch([
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 2,
        payload: {
          bars: [{ time: 100, open: 1, high: 2, low: 1, close: 2, volume: 1 }],
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
        },
      },
    ]);
    await flushKick();
    // One paint closes the burst; the other sub waits for its wire frame.
    expect(h.applied).toEqual([{ via: 'stream-delta' }]);
    await tick();
    expect(h.applied).toEqual([{ via: 'stream-delta' }]);
  });

  test('holdUntilFull skips the series script kick for that sub', async () => {
    _resetV1Metrics();
    const h = makeHarness({ syncApply: true });
    const seriesP = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await seriesP;

    const scriptP = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await scriptP;

    // Seq gap holds deltas until the next full.
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 99,
      payload: { base_index: 0, count: 1, tail_len: 1, plots: [[9]], series: { a: [9] } },
    });
    h.applied.length = 0;
    h.applyOrder.length = 0;
    h.emitBatch([
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 2,
        payload: {
          bars: [{ time: 100, open: 1, high: 2, low: 1, close: 2, volume: 1 }],
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
        },
      },
    ]);
    await flushKick();
    await tick();
    expect(h.applied).toEqual([]);
    // No eligible script to paint; light close still ends queueWait.
  });

  test('a real script paint cancels the pending series kick', async () => {
    const h = makeHarness({ syncApply: true });
    const seriesP = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await seriesP;

    const scriptP = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await scriptP;
    h.applied.length = 0;
    h.applyOrder.length = 0;

    // Series-only schedules a kick, then a script delta lands before it runs.
    h.emitBatch([
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 2,
        payload: {
          bars: [{ time: 100, open: 1, high: 2, low: 1, close: 2, volume: 1 }],
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
        },
      },
    ]);
    h.emit({
      type: 'delta',
      id: 's-1',
      sessionId: 'ses',
      seq: 2,
      payload: {
        base_index: 0,
        count: 1,
        tail_len: 1,
        plots: [[2]],
        series: { a: [2] },
        forming: true,
      },
    });
    expect(h.applied).toEqual([{ via: 'stream-delta' }]);
    h.applied.length = 0;
    await flushKick();
    // Pending kick must not re-paint after the wire already closed the burst.
    expect(h.applied).toEqual([]);
  });

  test('same-slot series tip closes queueWait synchronously without rAF or microtask', async () => {
    _resetV1Metrics();
    const h = makeHarness({ syncApply: true });
    const seriesP = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await seriesP;

    // Prime painted tip time so the next forming tip is same-slot metrics-only.
    h.emitBatch([
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 2,
        payload: {
          bars: [{ time: 100, open: 1, high: 2, low: 1, close: 2, volume: 1 }],
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
        },
      },
    ]);
    await flushKick();

    const held: FrameRequestCallback[] = [];
    const prevRaf = globalThis.requestAnimationFrame;
    let microtaskRan = false;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      held.push(cb);
      return held.length;
    }) as typeof requestAnimationFrame;
    try {
      _resetV1Metrics();
      h.emitBatch([
        {
          type: 'delta',
          id: 'series:k',
          sessionId: 'ses',
          seq: 3,
          payload: {
            bars: [{ time: 100, open: 1, high: 2, low: 1, close: 3, volume: 1 }],
            forming: true,
            base_index: 0,
            count: 1,
            tail_len: 1,
          },
        },
      ]);
      // Sync close — no kick microtask.
      queueMicrotask(() => {
        microtaskRan = true;
      });
      expect(microtaskRan).toBe(false);
      // paint:raf from apply:end may be queued; the kick itself did not wait on it.
      for (const cb of held) cb(0);
    } finally {
      globalThis.requestAnimationFrame = prevRaf;
    }
  });

  test('new tip-time kick still paints on microtask so a script frame can cancel', async () => {
    const h = makeHarness({ syncApply: true });
    const seriesP = h.wire.ensureSeries('series:k', {});
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 'series:k',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, bars: BARS },
    });
    await seriesP;

    const scriptP = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await scriptP;
    h.applied.length = 0;

    h.emitBatch([
      {
        type: 'delta',
        id: 'series:k',
        sessionId: 'ses',
        seq: 2,
        payload: {
          bars: [{ time: 100, open: 1, high: 2, low: 1, close: 2, volume: 1 }],
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
        },
      },
    ]);
    // New tip time defers paint — not yet applied before the microtask.
    expect(h.applied).toEqual([]);
    await flushKick();
    expect(h.applied).toEqual([{ via: 'stream-delta' }]);
  });

  test('release() drops tipBlankResumeAt entries for the torn-down sub', () => {
    const h = makeHarness();
    const internals = h.wire as unknown as { tipBlankResumeAt: Map<string, number> };
    internals.tipBlankResumeAt.set('s-1', Date.now());
    internals.tipBlankResumeAt.set('s-2', Date.now());
    h.wire.release('s-1');
    expect(internals.tipBlankResumeAt.has('s-1')).toBe(false);
    expect(internals.tipBlankResumeAt.has('s-2')).toBe(true);
  });

  test('server release ack (dropScriptLocal) drops tipBlankResumeAt entries', async () => {
    const h = makeHarness();
    const p = h.wire.evalScript({
      subId: 's-1',
      script: 'indicator() {}',
      meta: {},
      bars: BARS,
    });
    await tick();
    await tick();
    h.emit({
      type: 'full',
      id: 's-1',
      sessionId: 'ses',
      seq: 1,
      payload: { count: 1, plots: [[1]], series: { a: [1] } },
    });
    await p;
    const internals = h.wire as unknown as { tipBlankResumeAt: Map<string, number> };
    internals.tipBlankResumeAt.set('s-1', Date.now());
    h.emit({
      type: 'status',
      id: 's-1',
      payload: { code: 'idle', message: 'released' },
    });
    expect(internals.tipBlankResumeAt.has('s-1')).toBe(false);
  });
});

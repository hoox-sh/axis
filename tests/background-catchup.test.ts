/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Background-tab gap repair: trailing-gap detection + DSM catch-up wiring.
 *
 * Regression: hidden tabs pause rAF and throttle timers, so live aggregation
 * dropped closed slots and the chart showed gaps until manual Reload. DSM must
 * auto-identify and fix them; the chart must always deliver correct data. A
 * tab return (wake) only refetches when the series actually shows a gap — a
 * fresh tail wakes silently.
 */
import '../tests/setup';
import { describe, expect, it, beforeEach, afterEach } from 'bun:test';
import {
  detectTrailingGap,
  repairChartGapsAfterBackground,
  shouldReloadOnWake,
  shouldReloadOnWakeGap,
  wakeChartReloadIfStale,
  startBackgroundCatchup,
  WAKE_RELOAD_MIN_HIDDEN_MS,
  _resetBackgroundCatchupForTests,
  _resetBackgroundCatchupListenersForTests,
  _setBackgroundCatchupLastRepairForTests,
} from '../src/data/background-catchup';
import {
  _chartReloadCountForTests,
  _lastChartReloadReasonForTests,
  _resetChartReloadForTests,
  _setChartReloadRunnerForTests,
} from '../src/chart/reload';
import { _resetMultiplexForTests, _getPendingLiveBarCountForTests } from '../src/streams/multiplex';

function bar(time: number, close = 100): any {
  return { time, open: 99, high: 101, low: 98, close, volume: 10 };
}

beforeEach(() => {
  _resetBackgroundCatchupForTests();
  _resetBackgroundCatchupListenersForTests();
  _resetMultiplexForTests();
  _resetChartReloadForTests();
});

afterEach(() => {
  _resetBackgroundCatchupListenersForTests();
  _resetMultiplexForTests();
  _setChartReloadRunnerForTests(null);
  _resetChartReloadForTests();
});

describe('detectTrailingGap', () => {
  it('fresh tail is not stale (live forming candle tolerance)', () => {
    const now = 1_700_000_000;
    const bars = [bar(now - 120), bar(now - 60), bar(now - 10)];
    const gap = detectTrailingGap(bars, '1m', now);
    expect(gap.stale).toBe(false);
    expect(gap.missingBars).toBe(0);
  });

  it('stale tail after hidden tab reports missing bars', () => {
    const now = 1_700_000_000;
    // newest is 10 minutes old on a 1m chart → 10 missed slots
    const bars = [bar(now - 780), bar(now - 720), bar(now - 600)];
    const gap = detectTrailingGap(bars, '1m', now);
    expect(gap.stale).toBe(true);
    expect(gap.newestSec).toBe(now - 600);
    expect(gap.gapFromSec).toBe(now - 600 + 60);
    expect(gap.missingBars).toBeGreaterThanOrEqual(9);
  });

  it('internal hole is stale even when the tail looks fresh', () => {
    const now = 1_700_000_000;
    // missing now-120 slot between two bars, tail fresh
    const bars = [bar(now - 300), bar(now - 240), bar(now - 60), bar(now - 10)];
    const gap = detectTrailingGap(bars, '1m', now);
    expect(gap.stale).toBe(true);
    expect(gap.fillableGaps).toBeGreaterThanOrEqual(1);
  });

  it('empty series never claims staleness (nothing to repair)', () => {
    const gap = detectTrailingGap([], '1m', 1_700_000_000);
    expect(gap.stale).toBe(false);
    expect(gap.newestSec).toBeNull();
  });

  it('reads the newest bar from the repaired series', () => {
    // The repair can drop or re-time the last row, so the raw tail may be a
    // row that no longer exists — the staleness has to be judged on the
    // repaired series.
    const now = 1_700_000_000;
    const bars = [bar(now - 780), bar(now - 720), bar(now - 660)];
    const gap = detectTrailingGap(bars, '1m', now);
    expect(gap.newestSec).toBe(now - 660);
    expect(gap.stale).toBe(true);
  });
});

describe('shouldReloadOnWake', () => {
  it('reloads only after a real hidden period', () => {
    expect(shouldReloadOnWake(-1)).toBe(false);
    expect(shouldReloadOnWake(400)).toBe(false);
    expect(shouldReloadOnWake(WAKE_RELOAD_MIN_HIDDEN_MS - 1)).toBe(false);
    expect(shouldReloadOnWake(WAKE_RELOAD_MIN_HIDDEN_MS)).toBe(true);
    expect(shouldReloadOnWake(60_000)).toBe(true);
  });
});

describe('shouldReloadOnWakeGap', () => {
  it('reloads only when the series shows a possible data gap', () => {
    const now = 1_700_000_000;
    // Fresh tail: the live path kept up while hidden — no refetch.
    expect(
      shouldReloadOnWakeGap(detectTrailingGap([bar(now - 60), bar(now - 10)], '1m', now)),
    ).toBe(false);
    // Stale tail: whole slots were missed while hidden.
    expect(
      shouldReloadOnWakeGap(detectTrailingGap([bar(now - 720), bar(now - 600)], '1m', now)),
    ).toBe(true);
    // Internal hole even with a fresh tail.
    expect(
      shouldReloadOnWakeGap(
        detectTrailingGap([bar(now - 300), bar(now - 60), bar(now - 10)], '1m', now),
      ),
    ).toBe(true);
    // Empty series has no gap to reload over.
    expect(shouldReloadOnWakeGap(detectTrailingGap([], '1m', now))).toBe(false);
  });
});

describe('wakeChartReloadIfStale (wake reload is gap-gated)', () => {
  it('does not reload a fresh chart on tab return', async () => {
    const { setStore } = await import('../src/store');
    const now = Math.floor(Date.now() / 1000);
    setStore('bars', [bar(now - 120), bar(now - 60), bar(now - 10)]);
    setStore('interval', '1m');
    setStore('symbol', 'BTCUSDT');
    setStore('source', 'mock-walk');
    let reloads = 0;
    _setChartReloadRunnerForTests(async () => {
      reloads += 1;
      return true;
    });

    expect(await wakeChartReloadIfStale('wake')).toBe(false);
    expect(reloads).toBe(0);
    expect(_chartReloadCountForTests()).toBe(0);
  });

  it('reloads with reason wake when the tail went stale while hidden', async () => {
    const { setStore } = await import('../src/store');
    const now = Math.floor(Date.now() / 1000);
    // Newest bar is 10 minutes old on a 1m chart.
    setStore('bars', [bar(now - 780), bar(now - 720), bar(now - 600)]);
    setStore('interval', '1m');
    setStore('symbol', 'BTCUSDT');
    setStore('source', 'mock-walk');
    let reloads = 0;
    _setChartReloadRunnerForTests(async () => {
      reloads += 1;
      return true;
    });

    expect(await wakeChartReloadIfStale('wake')).toBe(true);
    expect(reloads).toBe(1);
    expect(_lastChartReloadReasonForTests()).toBe('wake');
  });

  it('skips without a series (nothing to check, nothing to reload)', async () => {
    const { setStore } = await import('../src/store');
    setStore('bars', []);
    _setChartReloadRunnerForTests(async () => true);

    expect(await wakeChartReloadIfStale('wake')).toBe(false);
    expect(_chartReloadCountForTests()).toBe(0);
  });
});

describe('repairChartGapsAfterBackground guards', () => {
  it('throttled repair skips without work', async () => {
    _setBackgroundCatchupLastRepairForTests(Date.now());
    const ok = await repairChartGapsAfterBackground('visible');
    expect(ok).toBe(false);
  });

  it('skips without work when the chart has no series', async () => {
    const { setStore } = await import('../src/store');
    setStore('bars', []);
    const ok = await repairChartGapsAfterBackground('visible');
    expect(ok).toBe(false);
  });

  it('runs one repair at a time (the gate is armed before the first await)', async () => {
    // `focus` and `visibilitychange` fire together when the user tabs back:
    // with the gate armed late, both handlers ran a repair.
    const { setStore } = await import('../src/store');
    const now = 1_700_000_000;
    setStore('bars', [bar(now - 3600)]);
    setStore('symbol', 'BTCUSDT');
    setStore('interval', '1m');
    setStore('source', 'mock-walk');
    const [a, b] = await Promise.all([
      repairChartGapsAfterBackground('visible'),
      repairChartGapsAfterBackground('visible'),
    ]);
    // At most one of them did the work.
    expect([a, b].filter(Boolean).length).toBeLessThanOrEqual(1);
  });

  it('startBackgroundCatchup is idempotent and stoppable', () => {
    const stop1 = startBackgroundCatchup();
    const stop2 = startBackgroundCatchup();
    expect(typeof stop1).toBe('function');
    expect(stop1).toBe(stop2);
    stop1();
  });
});

describe('multiplex live queue (background-tab regression)', () => {
  it('queue starts empty after reset', () => {
    expect(_getPendingLiveBarCountForTests()).toBe(0);
  });

  it('hidden tab keeps every closed slot (no rAF single-slot loss)', async () => {
    const { loadBars, store } = await import('../src/store');
    const {
      startLive,
      stopLive,
      _getPendingLiveBarCountForTests: pendingCount,
    } = await import('../src/streams/multiplex');
    const { registerDynamicStream, unregisterDynamicStream } =
      await import('../src/streams/catalog');
    const base = 1_700_000_000;
    loadBars([bar(base - 120), bar(base - 60)], 'BTCUSDT', '1m', 'mock');

    // Simulate a hidden tab: rAF never fires (browser pauses it).
    const prevRaf = (globalThis as any).requestAnimationFrame;
    const prevCancel = (globalThis as any).cancelAnimationFrame;
    (globalThis as any).requestAnimationFrame = () => 1;
    (globalThis as any).cancelAnimationFrame = () => {};
    let docPatched = false;
    let prevVis: unknown;
    try {
      const doc = (globalThis as any).document;
      if (doc) {
        prevVis = (doc as any).visibilityState;
        try {
          Object.defineProperty(doc, 'visibilityState', {
            value: 'hidden',
            configurable: true,
          });
          docPatched = true;
        } catch {
          /* stub forbids redefine — hidden timer path still covered below */
        }
      }

      let emit: ((b: any) => void) | null = null;
      registerDynamicStream({
        id: 'test-hidden-queue',
        name: 'Test Hidden Queue',
        kind: 'stream',
        builtIn: false,
        description: 'test',
        capabilities: {},
        configSchema: {},
        start: ({ onBar, onStatus }: any) => {
          emit = onBar;
          try {
            onStatus?.({ state: 'open' });
          } catch {}
          return () => {};
        },
      } as any);

      try {
        startLive('test-hidden-queue', 'BTCUSDT', '1m');
        expect(emit).not.toBeNull();
        // Three ticks arrive while the tab is hidden — distinct closed slots.
        emit!({ ...bar(base), closed: true });
        emit!({ ...bar(base + 60), closed: true });
        emit!({ ...bar(base + 120), closed: false });
        // Queue holds all three until the fallback timer flushes.
        expect(pendingCount()).toBe(3);
        await new Promise((r) => setTimeout(r, 50));
        const times = store.bars.map((b: any) => b.time);
        expect(times).toContain(base);
        expect(times).toContain(base + 60);
        expect(times).toContain(base + 120);
        // Order preserved — aggregation never reorders closed slots.
        expect(times.slice(-3)).toEqual([base, base + 60, base + 120]);
      } finally {
        try {
          stopLive();
        } catch {}
        try {
          unregisterDynamicStream('test-hidden-queue');
        } catch {}
      }
    } finally {
      if (prevRaf === undefined) delete (globalThis as any).requestAnimationFrame;
      else (globalThis as any).requestAnimationFrame = prevRaf;
      if (prevCancel === undefined) delete (globalThis as any).cancelAnimationFrame;
      else (globalThis as any).cancelAnimationFrame = prevCancel;
      if (docPatched) {
        try {
          Object.defineProperty((globalThis as any).document, 'visibilityState', {
            value: prevVis ?? 'visible',
            configurable: true,
          });
        } catch {}
      }
    }
  });
});

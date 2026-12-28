/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Bar replay script sync: active indicators/strategies paint only the visible
 * replay prefix (no future plots/trades/drawings), repaint in sync with cursor
 * moves, and restore the full-history paint on exit — without overwriting the
 * stored full run result or the live engine state.
 */

import './setup';
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { _resetCommitStoreForTests } from '../src/chart/commit-store';
import { setDrawingLayer, setManager } from '../src/chart/manager-access';
import {
  clipRunResultToPrefix,
  paintReplayScripts,
  restoreReplayScripts,
  _resetReplaySyncForTests,
} from '../src/indicators/replay-sync';
import { applyPrecomputedChart, _clearLiveTipCachesForTests } from '../src/indicators/apply-live';
import { clipScriptDrawingsToMaxTime, normalizeScriptDrawings } from '../src/chart/pyne-drawings';
import { axisStamp, windowAxisFromBars } from '../src/results/window-axis';
import { addIndicator, setStore, store } from '../src/store';
import type { Bar } from '../src/store/types';
import type { RunResult } from '../src/indicators/runner';
import {
  getVisibleBars,
  setCursor,
  startReplaySession,
  stopReplaySession,
  updateReplaySession,
} from '../src/chart/bar-replay';

const T0 = 1_700_000_000;
const STEP = 60;
const times = [0, 1, 2, 3, 4].map((i) => T0 + i * STEP);
const bars: Bar[] = times.map((time, i) => ({
  time,
  open: 100 + i,
  high: 102 + i,
  low: 99 + i,
  close: 101 + i,
  volume: 10 + i,
}));

function fullStrategyResult(): RunResult {
  const axis = windowAxisFromBars(times.map((time) => ({ time })));
  return {
    status: 'success',
    plots: [1, 2, 3, 4, 5],
    series: {
      sig: [1, 2, 3, 4, 5],
    },
    events: [
      {
        time: times[1]!,
        bar_time: times[1]!,
        kind: 'entry',
        id: 'L',
        direction: 'long',
        qty: 1,
        bar_index: 1,
      },
      {
        time: times[4]!,
        bar_time: times[4]!,
        kind: 'exit',
        id: 'L',
        direction: 'long',
        qty: 1,
        bar_index: 4,
      },
    ],
    drawings: [
      { type: 'line', t1: times[0], p1: 1, t2: times[1], p2: 2 },
      { type: 'label', t1: times[4], p1: 5, text: 'future' },
    ],
    bar_times: times,
    meta: {
      overlay: true,
      script_type: 'strategy',
      script_name: 'Strat',
      plot_meta: { sig: { title: 'Sig', kind: 'plot', color: '#939fff' } },
      ...axisStamp(axis),
    },
  } as RunResult;
}

interface Captures {
  overlayLines: Array<{ name: string; data: Array<{ time: number; value?: number }> }>;
  tradeMarkers: Array<{ time: number; text?: string }>;
  shapeMarkers: Array<{ time: number }>;
  drawings: unknown[];
  drawingClears: number;
}

function makeStubManager(cap: Captures) {
  return {
    getPane: () => ({}),
    createPane: () => null,
    setVisible: () => {},
    setLabel: () => {},
    syncTimeScales: () => {},
    syncOverlayLines: (_pane: string, lines: Captures['overlayLines']) => {
      cap.overlayLines = lines.map((l) => ({
        name: l.name,
        data: l.data.map((p) => ({ ...p })),
      }));
    },
    syncOverlayOhlc: () => {},
    syncBgcolorBands: () => {},
    setShapeMarkers: (markers: Array<{ time: number }>) => {
      cap.shapeMarkers = markers.map((m) => ({ time: m.time }));
    },
    setTradeMarkers: (markers: Array<{ time: number; text?: string }>) => {
      cap.tradeMarkers = markers.map((m) => ({ time: m.time, text: m.text }));
    },
    hideEquityPane: () => {},
    refreshBadges: () => {},
    auditTimeParity: () => [],
  } as never;
}

function makeStubDrawingLayer(cap: Captures) {
  return {
    setScriptDrawings: (raw: unknown[]) => {
      cap.drawings = raw.slice();
      return raw.length;
    },
    clearScriptDrawings: () => {
      cap.drawingClears += 1;
    },
    clearPlotFills: () => {},
    setPlotFills: () => {},
  } as never;
}

let cap: Captures;

beforeEach(() => {
  _resetCommitStoreForTests();
  _clearLiveTipCachesForTests();
  _resetReplaySyncForTests();
  stopReplaySession();
  setStore('scripts', []);
  setStore('runResults', {});
  setStore('lastRun', null);
  setStore(
    'bars',
    bars.map((b) => ({ ...b })),
  );
  setStore('symbol', 'BTCUSDT');
  setStore('interval', '1m');
  setStore('exchange', 'binance');
  setStore('source', 'binance-rest');
  setStore('debugPinsEnabled', false);
  cap = {
    overlayLines: [],
    tradeMarkers: [],
    shapeMarkers: [],
    drawings: [],
    drawingClears: 0,
  };
  setManager(makeStubManager(cap));
  setDrawingLayer(makeStubDrawingLayer(cap));
});

afterEach(() => {
  stopReplaySession();
  _resetReplaySyncForTests();
  setManager(undefined);
  setDrawingLayer(undefined);
  setStore('scripts', []);
  setStore('runResults', {});
  setStore('bars', []);
});

describe('clipRunResultToPrefix', () => {
  it('clips series, plots, events, drawings and window stamp to the prefix', () => {
    const result = fullStrategyResult();
    const originalSeries = result.series.sig!.slice();
    const originalMeta = { ...result.meta };
    const prefix = bars.slice(0, 3);
    const clipped = clipRunResultToPrefix(result, prefix);

    expect(clipped.series.sig).toEqual([1, 2, 3]);
    expect(clipped.plots).toEqual([1, 2, 3]);
    expect(clipped.events).toHaveLength(1);
    expect(clipped.events[0]?.time).toBe(times[1]);
    expect((clipped as RunResult & { drawings?: unknown[] }).drawings).toHaveLength(1);
    expect(clipped.meta?.windowT0).toBe(T0);
    expect(clipped.meta?.windowSpan).toBe(STEP);
    expect(clipped.meta?.windowCount).toBe(3);
    expect(clipped.meta?.windowUniform).toBe(true);
    expect((clipped as unknown as { bar_times: number[] }).bar_times).toEqual(times.slice(0, 3));
    expect(clipped.meta?.engineTimes).toEqual(times.slice(0, 3));

    // The stored full result is never mutated.
    expect(result.series.sig).toEqual(originalSeries);
    expect(result.events).toHaveLength(2);
    expect(result.meta).toEqual(originalMeta);
    expect(result.meta?.windowCount).toBe(5);
  });

  it('drops future events anchored only by bar_index through the run axis', () => {
    const result = fullStrategyResult();
    result.events = [
      { time: 0, bar_time: 0, kind: 'entry', bar_index: 1 },
      { time: 0, bar_time: 0, kind: 'exit', bar_index: 4 },
    ] as never;
    const clipped = clipRunResultToPrefix(result, bars.slice(0, 3));
    expect(clipped.events).toHaveLength(1);
    expect((clipped.events[0] as { bar_index?: number }).bar_index).toBe(1);
  });
});

describe('clipScriptDrawingsToMaxTime', () => {
  it('drops future drawings and clamps future endpoints to the cursor', () => {
    const normalized = normalizeScriptDrawings(
      [
        { type: 'line', t1: times[0], p1: 1, t2: times[4], p2: 2 },
        { type: 'label', t1: times[4], p1: 5, text: 'future' },
        {
          type: 'polyline',
          points: [
            { time: times[0], price: 1 },
            { time: times[2], price: 2 },
            { time: times[4], price: 3 },
          ],
        },
      ],
      times[4],
    );
    const clipped = clipScriptDrawingsToMaxTime(normalized, times[2]!);
    expect(clipped).toHaveLength(2);
    const line = clipped.find((d) => d.type === 'line');
    expect(line?.t2).toBe(times[2]);
    expect(clipped.some((d) => d.text === 'future')).toBe(false);
    const poly = clipped.find((d) => d.type === 'polyline');
    expect(poly?.points?.map((p) => p.time)).toEqual([times[0], times[2]]);
  });
});

describe('replay script paint', () => {
  it('paints only the visible prefix, stays in sync on cursor moves, and restores full on exit', async () => {
    const id = addIndicator('Strat', 'strategy("Strat")', 'price', {});
    const full = fullStrategyResult();
    setStore('runResults', id, full);

    startReplaySession(bars.length, { cursorIndex: 2 });
    await paintReplayScripts(getVisibleBars(store.bars), { force: true });

    expect(cap.overlayLines).toHaveLength(1);
    expect(cap.overlayLines[0]!.data.map((p) => p.time)).toEqual(times.slice(0, 3));
    expect([...new Set(cap.tradeMarkers.map((m) => m.time))]).toEqual([times[1]]);
    expect(cap.drawings).toHaveLength(1);
    // Stored full result untouched (no replay-clipped cache written back).
    expect((store.runResults[id] as RunResult).series.sig).toHaveLength(5);
    expect(store.runResults[id]).toBe(full);
    expect(store.lastRun).toBeNull();

    // Step forward: repaint grows to the new prefix and restores the exit mark.
    updateReplaySession((st) => setCursor(st, 4, bars.length));
    await paintReplayScripts(getVisibleBars(store.bars), { force: true });
    expect(cap.overlayLines[0]!.data.map((p) => p.time)).toEqual(times);
    expect([...new Set(cap.tradeMarkers.map((m) => m.time))]).toEqual([times[1], times[4]]);

    // Step back: no future plot / trade / drawing remains.
    updateReplaySession((st) => setCursor(st, 1, bars.length));
    await paintReplayScripts(getVisibleBars(store.bars), { force: true });
    expect(cap.overlayLines[0]!.data.map((p) => p.time)).toEqual(times.slice(0, 2));
    expect([...new Set(cap.tradeMarkers.map((m) => m.time))]).toEqual([times[1]]);
    expect(cap.drawings).toHaveLength(1);

    // Exit replay restores the full-history paint.
    stopReplaySession();
    await restoreReplayScripts(store.bars, { force: true });
    expect(cap.overlayLines[0]!.data.map((p) => p.time)).toEqual(times);
    expect([...new Set(cap.tradeMarkers.map((m) => m.time))]).toEqual([times[1], times[4]]);
    expect(cap.drawings).toHaveLength(2);
    expect((store.runResults[id] as RunResult).series.sig).toHaveLength(5);
  });

  it('falls back to the aligned indicatorSeries cache when no runResult is stored', async () => {
    const id = addIndicator('EMA', 'indicator("EMA", overlay=true)\nplot(close)', 'price', {});
    setStore('indicatorSeries', id, {
      name: 'EMA',
      series: { ema: [1, 2, 3, 4, 5] },
      titles: { ema: 'EMA' },
      times: times.slice(),
    });
    startReplaySession(bars.length, { cursorIndex: 2 });
    await paintReplayScripts(getVisibleBars(store.bars), { force: true });
    expect(cap.overlayLines[0]!.data.map((p) => p.time)).toEqual(times.slice(0, 3));
    expect(store.runResults[id]).toBeUndefined();
  });
});

describe('applyPrecomputedChart replayPaint', () => {
  it('skips store / run-result / alert-side-effect writes while painting', () => {
    const id = addIndicator('Strat', 'strategy("Strat")', 'price', {});
    const full = fullStrategyResult();
    setStore('runResults', id, full);
    let setLastRunCalls = 0;
    let updateStoreCalls = 0;
    const clipped = clipRunResultToPrefix(full, bars.slice(0, 3));

    applyPrecomputedChart(
      'strategy("Strat")',
      id,
      clipped,
      bars.slice(0, 3),
      { silent: true, liveTick: false, replayPaint: true },
      {
        setLastRun: (() => {
          setLastRunCalls += 1;
          return null;
        }) as never,
        updateIndicatorStore: (() => {
          updateStoreCalls += 1;
          return true;
        }) as never,
        getManager: () => makeStubManager(cap),
      },
    );

    expect(setLastRunCalls).toBe(0);
    expect(updateStoreCalls).toBe(0);
    expect(store.runResults[id]).toBe(full);
    expect(cap.overlayLines[0]!.data.map((p) => p.time)).toEqual(times.slice(0, 3));
    expect([...new Set(cap.tradeMarkers.map((m) => m.time))]).toEqual([times[1]]);
  });
});

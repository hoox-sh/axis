// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import {
  _resetHydrateSlotsForTests,
  hydrateEmptyChartSlots,
  hydrateSiblingSlots,
} from '../src/chart/hydrate-slots.ts';
import { getSlotBars, removeSlotRuntime, setSlotBars } from '../src/chart/chart-registry.ts';
import { normalizeChartLayout } from '../src/chart/layout.ts';
import { setStore, store } from '../src/store/index.ts';
import { ensureSourcesRegistered } from '../src/sources/catalog.ts';
import {
  registerTestOfflineSource,
  TEST_OFFLINE_SOURCE_ID,
  testOfflineSource,
} from './helpers/offline-source.ts';

function bar(t: number) {
  return { time: t, open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 };
}

/** Count historical fetches so a no-op hydrate is provable, not inferred. */
let fetches = 0;
const originalFetch = testOfflineSource.fetchHistorical!;

beforeEach(() => {
  fetches = 0;
  testOfflineSource.fetchHistorical = async (args) => {
    fetches += 1;
    return originalFetch(args);
  };
  ensureSourcesRegistered();
  registerTestOfflineSource();
  setStore('source', TEST_OFFLINE_SOURCE_ID);
});

afterEach(() => {
  testOfflineSource.fetchHistorical = originalFetch;
  _resetHydrateSlotsForTests();
  const slots = store.chartLayout?.slots || [];
  for (const s of slots) removeSlotRuntime(s.id);
});

describe('hydrateEmptyChartSlots', () => {
  it('fills empty non-active slots without writing store.bars', async () => {
    const layout = normalizeChartLayout({ mode: '4' });
    setStore('chartLayout', layout);
    ensureSourcesRegistered();
    registerTestOfflineSource();
    setStore('source', TEST_OFFLINE_SOURCE_ID);
    setStore('bars', [bar(1), bar(2)]);

    const active = layout.activeId;
    const siblings = layout.slots.filter((s) => s.id !== active);
    expect(siblings.length).toBe(3);
    for (const s of siblings) expect(getSlotBars(s.id)).toHaveLength(0);

    const beforeBars = store.bars.slice();
    const result = await hydrateEmptyChartSlots({ sourceId: TEST_OFFLINE_SOURCE_ID });
    expect(result.attempted).toBe(3);
    expect(result.filled).toBe(3);
    expect(store.bars).toEqual(beforeBars);
    expect(getSlotBars(active)).toHaveLength(0);
    for (const s of siblings) {
      expect(getSlotBars(s.id).length).toBeGreaterThan(0);
    }
  });

  it('skips slots that already have bars', async () => {
    const layout = normalizeChartLayout({ mode: '2h' });
    setStore('chartLayout', layout);
    const other = layout.slots.find((s) => s.id !== layout.activeId)!;
    setSlotBars(other.id, [bar(9), bar(10)], true);

    const result = await hydrateEmptyChartSlots({ sourceId: TEST_OFFLINE_SOURCE_ID });
    expect(result.attempted).toBe(0);
    expect(result.filled).toBe(0);
    expect(getSlotBars(other.id)).toHaveLength(2);
  });

  it('replaces a lone live tip with real history', async () => {
    const layout = normalizeChartLayout({ mode: '2h' });
    setStore('chartLayout', layout);
    const other = layout.slots.find((s) => s.id !== layout.activeId)!;
    // The secondary stream can tick before hydration: one forming bar only.
    setSlotBars(other.id, [bar(9)], true);

    const result = await hydrateEmptyChartSlots({ sourceId: TEST_OFFLINE_SOURCE_ID });
    expect(result.filled).toBe(1);
    expect(getSlotBars(other.id).length).toBeGreaterThan(1);
  });
});

describe('hydrateSiblingSlots (workspace mount)', () => {
  it('is a no-op for a single-chart layout', async () => {
    setStore('chartLayout', normalizeChartLayout({ mode: '1' }));
    const result = await hydrateSiblingSlots();
    expect(result).toEqual({ attempted: 0, filled: 0 });
    expect(fetches).toBe(0);
  });

  it('loads every sibling of a persisted 4-grid without focusing a cell', async () => {
    const layout = normalizeChartLayout({ mode: '4' });
    setStore('chartLayout', layout);
    const result = await hydrateSiblingSlots();
    expect(result.attempted).toBe(3);
    expect(result.filled).toBe(3);
    for (const slot of layout.slots.filter((s) => s.id !== layout.activeId)) {
      expect(getSlotBars(slot.id).length).toBeGreaterThan(0);
    }
  });

  it('refetches a cell whose market changed in place (layout recipe)', async () => {
    const layout = normalizeChartLayout({ mode: '2h' });
    setStore('chartLayout', layout);
    await hydrateSiblingSlots();
    const other = layout.slots.find((s) => s.id !== layout.activeId)!;
    const before = getSlotBars(other.id);
    expect(before.length).toBeGreaterThan(0);

    const idx = store.chartLayout.slots.findIndex((s) => s.id === other.id);
    setStore('chartLayout', 'slots', idx, 'symbol', 'SOLUSDT');

    const result = await hydrateSiblingSlots();
    expect(result.filled).toBe(1);
    expect(getSlotBars(other.id)).not.toBe(before);
    expect(getSlotBars(other.id).length).toBeGreaterThan(0);
  });
});

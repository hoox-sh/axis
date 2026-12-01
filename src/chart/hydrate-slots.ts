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
 * Prefetch history into empty multi-chart slots without touching the active
 * OHLCV / live plane (`loadSymbolData` would overwrite the focused chart).
 *
 * @module chart/hydrate-slots
 */

import { getSlotBars, setSlotBars } from './chart-registry';
import { chartWindowLimit, store } from '../store';
import { getSource, sourcePageLimit } from '../sources/catalog';
import { normalizeHistoricalBars } from '../data/parse-bars';
import { pluginKey } from '../plugins/types';
import type { ChartSlot } from './layout';

/** Max concurrent inactive-slot fetches (keep venue polite under 6/8 grids). */
const HYDRATE_CONCURRENCY = 2;

/**
 * A slot with fewer bars than this holds a live tip, not history.
 *
 * The secondary live mux can start before hydration and append a forming bar
 * to an empty slot; treating that one row as "the slot has data" would leave
 * the cell showing a single candle forever.
 */
const HYDRATE_MIN_BARS = 2;

let hydrateEpoch = 0;

/**
 * Market (`SYMBOL|interval`) a slot's bars were hydrated for.
 *
 * A slot that already has bars is not necessarily current: a layout recipe
 * changes the cell's symbol *after* the grid exists, and the old market's
 * candles must be replaced (not kept because "the slot has bars").
 */
const hydratedMarket = new Map<string, string>();

function slotMarketKey(slot: ChartSlot): string {
  return `${String(slot.symbol || '').toUpperCase()}|${String(slot.interval || '')}`;
}

function sourceConfig(srcId: string): Record<string, unknown> {
  const configs = store.pluginsConfig || {};
  const raw = configs[pluginKey('source', srcId)] || configs[srcId] || {};
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

async function fetchSlotBars(
  slot: ChartSlot,
  srcId: string,
  signal?: AbortSignal,
): Promise<ReturnType<typeof normalizeHistoricalBars>> {
  const source = getSource(srcId);
  if (!source?.fetchHistorical) return [];
  const limit = Math.min(chartWindowLimit(), Math.max(1, sourcePageLimit(srcId)));
  const raw = await source.fetchHistorical({
    symbol: slot.symbol,
    interval: slot.interval,
    config: { ...sourceConfig(srcId), limit },
    signal,
  });
  return normalizeHistoricalBars(raw);
}

/**
 * Fill non-active slots with a single history page each.
 *
 * Skips the focused slot (caller already owns that plane via Load / live).
 * Fetches a slot when it has no bars **or** when its `symbol|interval` changed
 * since the last hydrate (a layout recipe rewrites cell markets in place).
 * Safe to call after grid grow (`setChartGridMode` → 6/8), at workspace mount,
 * and after a layout restore.
 */
export async function hydrateEmptyChartSlots(opts?: {
  sourceId?: string;
  signal?: AbortSignal;
}): Promise<{ attempted: number; filled: number }> {
  const epoch = ++hydrateEpoch;
  const layout = store.chartLayout;
  if (!layout?.slots?.length) return { attempted: 0, filled: 0 };

  // Forget markets for slots the layout no longer has (grid shrink).
  const liveIds = new Set(layout.slots.map((s) => s?.id).filter(Boolean));
  for (const id of [...hydratedMarket.keys()]) {
    if (!liveIds.has(id)) hydratedMarket.delete(id);
  }

  const srcId = opts?.sourceId || store.source || 'binance-rest';
  const activeId = layout.activeId;
  const targets = layout.slots.filter((s) => {
    if (!s || s.id === activeId) return false;
    const bars = getSlotBars(s.id);
    const recorded = hydratedMarket.get(s.id);
    if (recorded == null) {
      // Never hydrated: an empty slot or a lone live tip needs history.
      return bars.length < HYDRATE_MIN_BARS;
    }
    // A layout recipe rewrote the cell in place, or the runtime was reset.
    return recorded !== slotMarketKey(s) || bars.length === 0;
  });
  if (!targets.length) return { attempted: 0, filled: 0 };

  let filled = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < targets.length) {
      if (epoch !== hydrateEpoch) return;
      if (opts?.signal?.aborted) return;
      const idx = cursor++;
      const slot = targets[idx];
      if (!slot) continue;
      const marketKey = slotMarketKey(slot);
      try {
        const bars = await fetchSlotBars(slot, srcId, opts?.signal);
        if (epoch !== hydrateEpoch) return;
        if (opts?.signal?.aborted) return;
        if (!bars.length) continue;
        // The slot may have been focused, refilled, or re-pointed while we
        // awaited: drop the fetch unless it still wants this exact market.
        if (store.chartLayout?.activeId === slot.id) continue;
        const current = store.chartLayout?.slots?.find((s) => s.id === slot.id);
        if (!current || slotMarketKey(current) !== marketKey) continue;
        if (getSlotBars(slot.id).length >= HYDRATE_MIN_BARS) {
          const recorded = hydratedMarket.get(slot.id);
          // Same market already filled (by us or a focus load) → keep it.
          if (recorded == null || recorded === marketKey) continue;
        }
        setSlotBars(slot.id, bars, true);
        hydratedMarket.set(slot.id, marketKey);
        filled += 1;
      } catch {
        /* best effort — empty hint remains until focus/load */
      }
    }
  };

  const n = Math.min(HYDRATE_CONCURRENCY, targets.length);
  await Promise.all(Array.from({ length: n }, () => worker()));
  return { attempted: targets.length, filled };
}

/** @internal Test helper — bump epoch so in-flight hydrates abort. */
export function _resetHydrateSlotsForTests(): void {
  hydrateEpoch += 1;
  hydratedMarket.clear();
}

/**
 * Workspace-mount entry point: fill every empty **sibling** slot.
 *
 * A persisted multi-chart layout restores its symbols/intervals but not the
 * in-memory slot bars, so without this every non-focused cell shows
 * "Focus this chart to load it" until the user clicks it. No-op for a
 * single-chart layout (the active load owns the only cell).
 *
 * @returns the hydrate summary; never rejects (best effort)
 */
export async function hydrateSiblingSlots(): Promise<{ attempted: number; filled: number }> {
  const slots = store.chartLayout?.slots;
  if (!Array.isArray(slots) || slots.length < 2) return { attempted: 0, filled: 0 };
  try {
    return await hydrateEmptyChartSlots();
  } catch {
    return { attempted: 0, filled: 0 };
  }
}

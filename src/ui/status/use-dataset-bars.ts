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
 * Reactive bar count of the active Data Source Manager dataset (memory mirror).
 *
 * The chart holds only the rolling window (Settings → Rolling window) while
 * the DSM dataset can grow up to Settings → Historical bars via deep backfill
 * (`DSM_MAX_BARS_PER_JOB` is 50k), so `{store.bars.length}` alone understates
 * how much data actually exists. Falls back to 0 whenever the mirror is cold,
 * so callers can `Math.max(dataset, barPlane.length)` and never show a blank.
 *
 * @module ui/status/use-dataset-bars
 */

import { createMemo, createSignal, onCleanup } from 'solid-js';
import { store } from '../../store';
import { peekDataset, subscribeDatasets } from '../../data/dataset-store';
import { providerDatasetLock } from '../../data/provider';

/** Bars in the active dataset mirror; `0` until the mirror warms. */
export function useDatasetBarCount(): () => number {
  const [count, setCount] = createSignal(0);
  const read = () => {
    const mirrored = peekDataset(
      store.source,
      store.symbol,
      store.interval,
      providerDatasetLock(store.provider),
    );
    const next = mirrored?.length ?? 0;
    setCount((prev) => (prev === next ? prev : next));
  };
  const off = subscribeDatasets(read);
  // Store-driven changes (symbol / interval / source switch) also matter.
  createMemo(() => {
    store.source;
    store.symbol;
    store.interval;
    store.provider?.market;
    store.provider?.authMode;
    read();
  });
  onCleanup(off);
  return count;
}

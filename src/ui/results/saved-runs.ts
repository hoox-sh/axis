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
 * Saved-run list state for the Results overlay.
 *
 * Solid 2.0 async memo: the first read returns `undefined` (`loadingValue`),
 * a source change keeps the previous rows visible while the next list is in
 * flight (`isPending`), and a rejection becomes an inline `error` instead of
 * throwing into the app-level `<Errored>` boundary. `reload()` is the 2.0
 * re-ask: `affects` declares the in-flight change, `refresh` re-runs the memo,
 * and the returned promise settles when the new list lands.
 *
 * @module ui/results/saved-runs
 */

import { action, affects, createMemo, isPending, refresh } from 'solid-js';

import { listRunResults, type ResultMeta } from '../../storage/service';

/** Reactive inputs that decide which list to ask for. */
export interface SavedRunsSource {
  /** Focused script id, or `null` when nothing is focused. */
  scriptId: string | null;
  /** Whether the active storage plugin implements `saveResult`. */
  supports: boolean;
  /** Whether the Results overlay is open. */
  open: boolean;
  /** Active storage engine id — read for its subscription. */
  storageId: string;
  /** Last completed run timestamp — read for its subscription. */
  lastRunMs: number | null;
}

/** Settled answer for one source snapshot. */
export interface SavedRunsState {
  rows: ResultMeta[];
  /** Inline message; never throws into a boundary. */
  error: string | null;
}

/** Saved-run accessors consumed by {@link ResultsModal}. */
export interface SavedRuns {
  /** Rows, empty while loading or errored. */
  rows: () => ResultMeta[];
  /** Inline error message, or `null`. */
  error: () => string | null;
  /** True until the first answer lands (commit #0). */
  firstLoad: () => boolean;
  /** True while a refetch is in flight (source change or {@link reload}). */
  refreshing: () => boolean;
  /** First load or refetch — the old `.loading` contract. */
  loading: () => boolean;
  /** Re-ask the active backend; settles when the new list lands. */
  reload: () => Promise<void>;
}

/**
 * Create the saved-runs list for one reactive source.
 *
 * @param source - Reactive script/support/open/storage/run inputs.
 * @param list - Backend list call; injectable for tests.
 */
export function createSavedRuns(
  source: () => SavedRunsSource,
  list: (scriptId: string) => Promise<ResultMeta[]> = listRunResults,
): SavedRuns {
  const state = createMemo<SavedRunsState | undefined>(
    async () => {
      const s = source();
      // Read for their subscriptions: a storage-engine switch or a completed
      // run must re-ask the new backend even when the script id is unchanged.
      void s.storageId;
      void s.lastRunMs;
      if (!s.supports || !s.open || !s.scriptId) return { rows: [], error: null };
      try {
        const rows = await list(s.scriptId);
        return { rows: Array.isArray(rows) ? rows : [], error: null };
      } catch (err) {
        return { rows: [], error: err instanceof Error ? err.message : String(err) };
      }
    },
    { loadingValue: undefined },
  );

  const rows = createMemo<ResultMeta[]>(() => state()?.rows ?? []);
  const error = createMemo<string | null>(() => state()?.error ?? null);
  const firstLoad = () => state() === undefined;
  const refreshing = createMemo(() => isPending(state));
  const loading = () => firstLoad() || refreshing();

  const reload = action(async function* () {
    affects(state);
    yield refresh(state);
  });

  return { rows, error, firstLoad, refreshing, loading, reload };
}

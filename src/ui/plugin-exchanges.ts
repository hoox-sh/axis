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
 * Reactive gateway exchange list for {@link PluginConfigRow}.
 *
 * Kept out of `plugin-config.ts` so that module stays Solid-free: it is also
 * imported by non-UI callers (`venue-picker`, settings panels) that should not
 * pull the reactivity runtime into their chunk.
 *
 * @module ui/plugin-exchanges
 */

import { createMemo, isPending } from 'solid-js';

import { fetchGatewayExchanges, type GatewayMode } from './plugin-config';

/** Settled answer for one gateway-mode snapshot. */
export interface ExchangeListState {
  rows: string[];
  /** Inline message; never throws into a boundary. */
  error: string | null;
}

/** Exchange-list accessors consumed by {@link PluginConfigRow}. */
export interface ExchangeList {
  /** Venue ids, empty while loading or errored. */
  rows: () => string[];
  /** Inline error message, or `null`. */
  error: () => string | null;
  /** True until the first answer lands (commit #0). */
  firstLoad: () => boolean;
  /** True while a refetch is in flight (gateway-mode change). */
  refreshing: () => boolean;
}

/**
 * Solid 2.0 async memo over {@link fetchGatewayExchanges}.
 *
 * `loadingValue: undefined` keeps the old `undefined`-while-first-load read,
 * a mode change keeps the previous rows visible while the next list is in
 * flight, and a rejection becomes an inline `error` instead of throwing into
 * the nearest `<Errored>` boundary.
 *
 * @param mode - Reactive gateway mode; `undefined` when no exchange field exists.
 * @param fetchList - List call; injectable for tests.
 */
export function createExchangeList(
  mode: () => GatewayMode | undefined,
  fetchList: (mode: GatewayMode) => Promise<string[]> = fetchGatewayExchanges,
): ExchangeList {
  const state = createMemo<ExchangeListState | undefined>(
    async () => {
      const m = mode();
      if (!m) return { rows: [], error: null };
      try {
        const rows = await fetchList(m);
        return { rows: Array.isArray(rows) ? rows : [], error: null };
      } catch (err) {
        return { rows: [], error: err instanceof Error ? err.message : String(err) };
      }
    },
    { loadingValue: undefined },
  );

  return {
    rows: () => state()?.rows ?? [],
    error: () => state()?.error ?? null,
    firstLoad: () => state() === undefined,
    refreshing: createMemo(() => isPending(state)),
  };
}

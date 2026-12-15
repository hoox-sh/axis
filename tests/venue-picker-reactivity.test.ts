// Copyright (c) 2026 HOOX · AXIS · hoox-sh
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
 * Venue picker reactive seam — regression guard for the user-reported
 * "checker outcomes never applied" defect (live 00df3c6c).
 *
 * The write path itself (persist → publish → tracked memos in Topbar and
 * MobileShell) is proven here on the client Solid build: an `unavailable`
 * outcome must disappear from a tracked `listVenueOptions` memo once the
 * Solid 2 graph settles. The e2e layer (e2e/venue-defects.spec.ts) covers
 * the DOM half — the native `<select>` re-asserting its value when the
 * manager filter mutates the option list.
 *
 * mock-solid-client puts solid-js on the client build (live graph) before
 * the venue modules load; Solid 2 propagation is microtask-batched, so
 * every write is followed by a two-tick settle.
 */

import './setup';
import './helpers/mock-solid-client';
import { beforeEach, describe, expect, it } from 'bun:test';

const { createMemo, createRoot } = await import('solid-js');
const { _resetVenueStateForTests } = await import('../src/data/venue-state');
const { _resetVenueManagerSignalsForTests, applyVenueOutcomesAndNotify, disabledVenueKeys } =
  await import('../src/ui/venue-manager-signals');
const { listVenueOptions } = await import('../src/data/venue-picker');

/** Two task turns: one for the memo continuation, one for the effect flush. */
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
async function settle(): Promise<void> {
  await tick();
  await tick();
}

beforeEach(() => {
  _resetVenueStateForTests();
  _resetVenueManagerSignalsForTests();
});

describe('venue picker reactive seam (apply → filter)', () => {
  it('unavailable outcomes propagate to a tracked listVenueOptions memo', async () => {
    createRoot(async (dispose) => {
      // Same shape as the Topbar / MobileShell venueOptions memos.
      const opts = createMemo(() =>
        listVenueOptions([], 'bitget', {
          disabled: disabledVenueKeys(),
          activeToken: 'binance-rest',
        }),
      );
      const before = opts().map((o) => o.value);
      expect(before).toContain('ccxt:kucoin');
      expect(before).toContain('okx-rest');

      applyVenueOutcomesAndNotify([
        { key: 'ccxt:kucoin', status: 'unavailable' },
        { key: 'okx-rest', status: 'unavailable' },
      ]);
      await settle();

      const after = opts().map((o) => o.value);
      // Disabled non-active rows are gone from the picker list…
      expect(after).not.toContain('ccxt:kucoin');
      // …and the active token stays selectable (relabeled) even though
      // it is disabled, so the select value keeps round-tripping.
      expect(after).toContain('okx-rest');
      dispose();
    });
  });

  it('available outcomes re-enable a previously disabled venue', async () => {
    createRoot(async (dispose) => {
      applyVenueOutcomesAndNotify([{ key: 'ccxt:kucoin', status: 'unavailable' }]);
      await settle();
      const opts = createMemo(() =>
        listVenueOptions([], '', {
          disabled: disabledVenueKeys(),
          activeToken: 'binance-rest',
        }),
      );
      expect(opts().map((o) => o.value)).not.toContain('ccxt:kucoin');

      applyVenueOutcomesAndNotify([{ key: 'ccxt:kucoin', status: 'available' }]);
      await settle();
      expect(opts().map((o) => o.value)).toContain('ccxt:kucoin');
      dispose();
    });
  });

  it('unknown outcomes write nothing — gateway-down never bulk-disables', async () => {
    createRoot(async (dispose) => {
      const opts = createMemo(() =>
        listVenueOptions([], '', {
          disabled: disabledVenueKeys(),
          activeToken: 'binance-rest',
        }),
      );
      const before = opts().map((o) => o.value);

      applyVenueOutcomesAndNotify([
        { key: 'ccxt:kucoin', status: 'unknown' },
        { key: 'okx-rest', status: 'unknown' },
      ]);
      await settle();

      expect(opts().map((o) => o.value)).toEqual(before);
      expect(disabledVenueKeys()).toEqual([]);
      dispose();
    });
  });
});

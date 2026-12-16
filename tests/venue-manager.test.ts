/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Venue Manager — first-run auto-open (once, ever), persisted enable-state
 * SSOT, checker-outcome writes (unknown never disables), recheck re-enable,
 * manual-disable provenance (a hand-disabled venue survives `available`
 * probes), legacy-document migration, scope persistence, and Venue picker
 * filtering with active-token round-trip (a stored source may point at a
 * now-disabled venue).
 */

import './setup';
import { beforeEach, describe, expect, it } from 'bun:test';

import {
  DEFAULT_VENUE_CHECK_SCOPE,
  VENUE_MANAGER_STATE_KEY,
  _resetVenueStateForTests,
  applyVenueOutcomes,
  consumeVenueManagerFirstRun,
  isVenueDisabled,
  isVenueManagerSeen,
  markVenueManagerSeen,
  persistVenueOutcomes,
  readVenueState,
  setVenueEnabled,
  writeVenueCheckScope,
} from '../src/data/venue-state';
import {
  _resetVenueManagerSignalsForTests,
  applyVenueOutcomesAndNotify,
  closeVenueManager,
  disabledVenueKeys,
  isVenueManagerOpen,
  maybeAutoOpenVenueManager,
  setVenueEnabledAndNotify,
  venueManagerScope,
  writeVenueCheckScopeAndNotify,
} from '../src/ui/venue-manager-signals';
import {
  filterVenueOptions,
  listVenueOptions,
  parseVenueToken,
  venueTokenFromState,
} from '../src/data/venue-picker';
import {
  FIRST_RUN_HINT_KEY,
  dismissFirstRunHint,
  isFirstRunHintDismissed,
} from '../src/ui/first-run';
import { removeItem, setItem } from '../src/utils/storage';

beforeEach(() => {
  _resetVenueStateForTests();
  _resetVenueManagerSignalsForTests();
  removeItem(FIRST_RUN_HINT_KEY);
});

describe('first-run auto-open (once, ever)', () => {
  it('consumes the first run exactly once and marks the flag at decision time', () => {
    expect(isVenueManagerSeen()).toBe(false);
    expect(consumeVenueManagerFirstRun()).toBe(true);
    // Flag is set when the open decision is made — a crash after this
    // point cannot loop the modal on the next boot.
    expect(isVenueManagerSeen()).toBe(true);
    expect(consumeVenueManagerFirstRun()).toBe(false);
  });

  it('maybeAutoOpenVenueManager opens on first run and never again', () => {
    expect(isVenueManagerOpen()).toBe(false);
    expect(maybeAutoOpenVenueManager()).toBe(true);
    expect(isVenueManagerOpen()).toBe(true);

    // "Second boot": fresh signal state, same persisted profile.
    closeVenueManager();
    _resetVenueManagerSignalsForTests();
    expect(isVenueManagerOpen()).toBe(false);
    expect(maybeAutoOpenVenueManager()).toBe(false);
    expect(isVenueManagerOpen()).toBe(false);
  });

  it('never auto-opens in the e2e build and leaves the first-run flag untouched', () => {
    const env = import.meta.env as unknown as Record<string, string | undefined>;
    const prev = env.VITE_E2E;
    env.VITE_E2E = '1';
    try {
      expect(maybeAutoOpenVenueManager()).toBe(false);
      expect(isVenueManagerOpen()).toBe(false);
      // Suppressed means suppressed: the flag is NOT consumed by the
      // e2e attempt, so nothing downstream misreads a "seen" profile.
      expect(isVenueManagerSeen()).toBe(false);
    } finally {
      if (prev === undefined) delete env.VITE_E2E;
      else env.VITE_E2E = prev;
    }
    // Same profile, e2e flag off: the real-user path still opens exactly once.
    expect(maybeAutoOpenVenueManager()).toBe(true);
    expect(isVenueManagerOpen()).toBe(true);
    expect(isVenueManagerSeen()).toBe(true);
    expect(maybeAutoOpenVenueManager()).toBe(false);
  });

  it('is independent from the first-run run-hint flag (both directions)', () => {
    // Dismissing the empty-chart Run hint does not satisfy the venue flag.
    dismissFirstRunHint();
    expect(isFirstRunHintDismissed()).toBe(true);
    expect(isVenueManagerSeen()).toBe(false);
    expect(maybeAutoOpenVenueManager()).toBe(true);

    // And seeing the Venue Manager does not dismiss the chart hint.
    _resetVenueStateForTests();
    _resetVenueManagerSignalsForTests();
    removeItem(FIRST_RUN_HINT_KEY);
    markVenueManagerSeen();
    expect(isVenueManagerSeen()).toBe(true);
    expect(isFirstRunHintDismissed()).toBe(false);
  });
});

describe('venue enable state (persisted SSOT)', () => {
  it('defaults to all venues enabled and the default scope', () => {
    const st = readVenueState();
    expect(st.disabled).toEqual([]);
    expect(st.scope).toBe(DEFAULT_VENUE_CHECK_SCOPE);
    expect(DEFAULT_VENUE_CHECK_SCOPE).toBe('native+pinned');
    expect(isVenueDisabled('binance-rest')).toBe(false);
  });

  it('round-trips manual enable/disable writes', () => {
    setVenueEnabled('binance-rest', false);
    expect(isVenueDisabled('binance-rest')).toBe(true);
    expect(readVenueState().disabled).toEqual(['binance-rest']);
    setVenueEnabled('ccxt:bitget', false);
    expect(readVenueState().disabled).toEqual(['binance-rest', 'ccxt:bitget']);
    setVenueEnabled('binance-rest', true);
    expect(readVenueState().disabled).toEqual(['ccxt:bitget']);
    // Enabling an already-enabled venue is a no-op, not a crash.
    setVenueEnabled('ccxt:bitget', true);
    expect(readVenueState().disabled).toEqual([]);
  });

  it('falls back to defaults on a corrupt document', () => {
    setItem(VENUE_MANAGER_STATE_KEY, '{not json');
    const st = readVenueState();
    expect(st.disabled).toEqual([]);
    expect(st.scope).toBe(DEFAULT_VENUE_CHECK_SCOPE);
  });

  it('persists the chosen checker scope without touching disabled venues', () => {
    setVenueEnabled('mexc-rest', false);
    writeVenueCheckScope('native+all');
    const st = readVenueState();
    expect(st.scope).toBe('native+all');
    expect(st.disabled).toEqual(['mexc-rest']);
  });
});

describe('checker outcome writes', () => {
  it('available enables, unavailable disables, unknown never writes', () => {
    setVenueEnabled('bybit-rest', true);
    persistVenueOutcomes([
      { key: 'binance-rest', status: 'available' },
      { key: 'bybit-rest', status: 'unavailable' },
      { key: 'ccxt:phemex', status: 'unknown' },
    ]);
    expect(readVenueState().disabled).toEqual(['bybit-rest']);

    // Unknown leaves both prior states untouched.
    persistVenueOutcomes([{ key: 'bybit-rest', status: 'unknown' }]);
    expect(isVenueDisabled('bybit-rest')).toBe(true);
    persistVenueOutcomes([{ key: 'ccxt:phemex', status: 'unknown' }]);
    expect(isVenueDisabled('ccxt:phemex')).toBe(false);
  });

  it('a successful recheck re-enables a disabled venue', () => {
    // Auto-disabled (checker), not manually — manual disables survive probes.
    persistVenueOutcomes([{ key: 'bybit-rest', status: 'unavailable' }]);
    expect(isVenueDisabled('bybit-rest')).toBe(true);
    persistVenueOutcomes([{ key: 'bybit-rest', status: 'available' }]);
    expect(isVenueDisabled('bybit-rest')).toBe(false);
    expect(readVenueState().disabled).toEqual([]);
  });

  it('applyVenueOutcomes is pure (does not persist by itself)', () => {
    // Auto-disabled via the checker path, so `available` re-enables.
    persistVenueOutcomes([{ key: 'okx-rest', status: 'unavailable' }]);
    const next = applyVenueOutcomes(readVenueState(), [{ key: 'okx-rest', status: 'available' }]);
    expect(next.disabled).toEqual([]);
    // The document is untouched until the caller persists.
    expect(readVenueState().disabled).toEqual(['okx-rest']);
  });

  it('signal helpers publish new state to reactive consumers', () => {
    expect(disabledVenueKeys()).toEqual([]);
    applyVenueOutcomesAndNotify([{ key: 'kraken-rest', status: 'unavailable' }]);
    expect(disabledVenueKeys()).toEqual(['kraken-rest']);
    setVenueEnabledAndNotify('kraken-rest', true);
    expect(disabledVenueKeys()).toEqual([]);
    writeVenueCheckScopeAndNotify('native');
    expect(venueManagerScope()).toBe('native');
    expect(readVenueState().scope).toBe('native');
  });
});

describe('manual-disable provenance (manual wins over probes)', () => {
  it('a manual disable survives an available outcome', () => {
    setVenueEnabled('binance-rest', false);
    persistVenueOutcomes([{ key: 'binance-rest', status: 'available' }]);
    const st = readVenueState();
    expect(st.disabled).toEqual(['binance-rest']);
    expect(st.manualDisabled).toEqual(['binance-rest']);
    expect(isVenueDisabled('binance-rest')).toBe(true);
  });

  it('an auto-disabled venue re-enables on an available outcome', () => {
    persistVenueOutcomes([{ key: 'bybit-rest', status: 'unavailable' }]);
    expect(isVenueDisabled('bybit-rest')).toBe(true);
    expect(readVenueState().manualDisabled).toEqual([]);
    persistVenueOutcomes([{ key: 'bybit-rest', status: 'available' }]);
    expect(isVenueDisabled('bybit-rest')).toBe(false);
    expect(readVenueState().disabled).toEqual([]);
  });

  it('a manual enable clears provenance, so later outcomes apply normally', () => {
    setVenueEnabled('mexc-rest', false);
    setVenueEnabled('mexc-rest', true);
    expect(readVenueState().manualDisabled).toEqual([]);
    persistVenueOutcomes([{ key: 'mexc-rest', status: 'unavailable' }]);
    expect(isVenueDisabled('mexc-rest')).toBe(true);
    // That disable came from the checker, so a later available re-enables.
    expect(readVenueState().manualDisabled).toEqual([]);
    persistVenueOutcomes([{ key: 'mexc-rest', status: 'available' }]);
    expect(isVenueDisabled('mexc-rest')).toBe(false);
  });

  it('an unavailable outcome disables without setting manual provenance', () => {
    persistVenueOutcomes([{ key: 'okx-rest', status: 'unavailable' }]);
    const st = readVenueState();
    expect(st.disabled).toEqual(['okx-rest']);
    expect(st.manualDisabled).toEqual([]);
  });

  it('a legacy document without manualDisabled treats its disabled set as manual', () => {
    setItem(
      VENUE_MANAGER_STATE_KEY,
      JSON.stringify({ disabled: ['bybit-rest', 'ccxt:bitget'], scope: 'native+all' }),
    );
    const st = readVenueState();
    expect(st.disabled).toEqual(['bybit-rest', 'ccxt:bitget']);
    expect(st.manualDisabled).toEqual(['bybit-rest', 'ccxt:bitget']);
    expect(st.scope).toBe('native+all');
    persistVenueOutcomes([{ key: 'bybit-rest', status: 'available' }]);
    expect(isVenueDisabled('bybit-rest')).toBe(true);
    expect(isVenueDisabled('ccxt:bitget')).toBe(true);
    // An unrelated venue still auto-disables and re-enables normally.
    persistVenueOutcomes([{ key: 'okx-rest', status: 'unavailable' }]);
    expect(isVenueDisabled('okx-rest')).toBe(true);
    persistVenueOutcomes([{ key: 'okx-rest', status: 'available' }]);
    expect(isVenueDisabled('okx-rest')).toBe(false);
  });

  it('a present manualDisabled key (even empty) is honored over the legacy rule', () => {
    setItem(
      VENUE_MANAGER_STATE_KEY,
      JSON.stringify({ disabled: ['bybit-rest'], manualDisabled: [], scope: 'native+pinned' }),
    );
    const st = readVenueState();
    expect(st.manualDisabled).toEqual([]);
    persistVenueOutcomes([{ key: 'bybit-rest', status: 'available' }]);
    expect(isVenueDisabled('bybit-rest')).toBe(false);
  });

  it('unknown outcomes still write nothing, including manualDisabled', () => {
    setVenueEnabled('bybit-rest', false);
    const before = readVenueState();
    persistVenueOutcomes([
      { key: 'bybit-rest', status: 'unknown' },
      { key: 'ccxt:phemex', status: 'unknown' },
    ]);
    expect(readVenueState()).toEqual(before);
  });
});

describe('Venue picker filtering (drives Topbar + MobileShell)', () => {
  it('hides disabled native and CCXT rows, keeps other groups and the ccxt: catch-all', () => {
    const opts = listVenueOptions([], '', {
      disabled: ['bybit-rest', 'ccxt:kucoin', 'geckoterminal-ohlcv'],
    });
    const values = opts.map((o) => o.value);
    expect(values).not.toContain('bybit-rest');
    expect(values).not.toContain('ccxt:kucoin');
    // Out of checker scope: catch-all row, other sources (a disabled
    // "other" id is ignored — that group is never filtered).
    expect(values).toContain('ccxt:');
    expect(values).toContain('geckoterminal-ohlcv');
    expect(values).toContain('csv-upload');
    expect(values).toContain('data-manager');
    expect(values).toContain('binance-rest');
    expect(values).toContain('ccxt:bitget');
  });

  it('keeps the active token visible (round-trip) and visibly warns when it is disabled', () => {
    const opts = listVenueOptions([], '', {
      disabled: ['mexc-rest', 'ccxt:kucoin'],
      activeToken: 'mexc-rest',
    });
    const active = opts.find((o) => o.value === 'mexc-rest');
    expect(active).toBeDefined();
    expect(active?.label).toBe('MEXC — unavailable');
    // Non-active disabled rows are still hidden.
    expect(opts.some((o) => o.value === 'ccxt:kucoin')).toBe(false);
    // venueTokenFromState must keep round-tripping a stored source that
    // points at a now-disabled venue, and parseVenueToken stays untouched.
    expect(venueTokenFromState('mexc-rest', '')).toBe('mexc-rest');
    expect(parseVenueToken('mexc-rest')).toEqual({ sourceId: 'mexc-rest' });
  });

  it('keeps the active token unmodified when it is enabled', () => {
    const opts = listVenueOptions([], '', {
      disabled: ['bybit-rest'],
      activeToken: 'binance-rest',
    });
    expect(opts.find((o) => o.value === 'binance-rest')?.label).toBe('Binance');
    expect(opts.some((o) => o.value === 'bybit-rest')).toBe(false);
  });

  it('filterVenueOptions accepts Set and array inputs identically and no-filter passes through', () => {
    const all = listVenueOptions();
    const viaSet = filterVenueOptions(all, {
      disabled: new Set(['bybit-rest']),
      activeToken: '',
    });
    const viaArray = filterVenueOptions(all, {
      disabled: ['bybit-rest'],
      activeToken: '',
    });
    expect(viaSet.map((o) => o.value)).toEqual(viaArray.map((o) => o.value));
    expect(viaSet).toHaveLength(all.length - 1);
    // No filter → full list, unchanged.
    expect(filterVenueOptions(all).map((o) => o.value)).toEqual(all.map((o) => o.value));
    // Empty disabled set → full list.
    expect(filterVenueOptions(all, { disabled: [] })).toHaveLength(all.length);
  });
});

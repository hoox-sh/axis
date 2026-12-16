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
 * Venue Manager persisted state — the single source of truth for venue
 * enable/disable and the checker scope.
 *
 * Keys are picker tokens (`binance-rest`, `ccxt:bitget`), so
 * {@link "src/data/venue-picker".listVenueOptions} can filter rows with a
 * plain set lookup. Absence from `disabled` means enabled — every venue
 * starts enabled, and a checker that could not decide (unknown) never
 * writes.
 *
 * Provenance: `manualDisabled` records which of the `disabled` keys the
 * user switched off by hand. A manual disable wins over later checker
 * probes — an `available` outcome never re-enables a manually disabled
 * venue. Absent from / not in `manualDisabled`, `disabled` is read as
 * auto-disabled and behaves as before.
 *
 * @module data/venue-state
 */

import { getFlag, getJson, setFlag, setJson } from '../utils/storage';

/** localStorage key holding the `{ disabled, manualDisabled, scope }` JSON document. */
export const VENUE_MANAGER_STATE_KEY = 'axis.venueManager.state';

/** localStorage flag: the Venue Manager has auto-opened once already. */
export const VENUE_MANAGER_FIRST_RUN_KEY = 'axis.firstUse.venueManagerSeen';

/** Which venue sets a checker run probes. */
export type VenueCheckScope = 'native' | 'native+pinned' | 'native+all';

/**
 * Default scope. `native+pinned` probes everything the Venue picker can
 * show (6 native CEX + 6 pinned CCXT ≈ 12 calls) so the first visit stays
 * fast; `native+all` (the gateway's full CCXT list) is one click away.
 */
export const DEFAULT_VENUE_CHECK_SCOPE: VenueCheckScope = 'native+pinned';

const SCOPES: readonly VenueCheckScope[] = ['native', 'native+pinned', 'native+all'];

/** Persisted Venue Manager document. */
export interface VenueManagerState {
  /** Venue keys disabled by the checker or by hand (sorted, deduped). */
  disabled: string[];
  /**
   * Subset of `disabled` the user switched off by hand (sorted, deduped).
   * An `available` checker outcome never re-enables these; only a manual
   * re-enable clears them.
   */
  manualDisabled: string[];
  /** Last-chosen checker scope. */
  scope: VenueCheckScope;
}

/** Outcome of one venue probe as far as state writes are concerned. */
export type VenueOutcomeStatus = 'available' | 'unavailable' | 'unknown';

/** One checker outcome to fold into the persisted state. */
export interface VenueOutcome {
  /** Picker token (`binance-rest`, `ccxt:bitget`). */
  key: string;
  status: VenueOutcomeStatus;
}

function sanitizeScope(raw: unknown): VenueCheckScope {
  return SCOPES.includes(raw as VenueCheckScope)
    ? (raw as VenueCheckScope)
    : DEFAULT_VENUE_CHECK_SCOPE;
}

function sanitizeDisabled(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<string>();
  for (const v of raw) {
    const k = String(v ?? '').trim();
    if (k) out.add(k);
  }
  return [...out].sort();
}

/**
 * Parse the persisted state. Corrupt / missing / partial documents fall
 * back to defaults (all venues enabled, default scope) — storage is never
 * allowed to brick the picker.
 *
 * Legacy migration: a document without a `manualDisabled` key entirely
 * predates provenance tracking, so its whole `disabled` set is treated as
 * manual — a pre-upgrade user's hidden venues are never silently
 * re-enabled by an automatic probe. A present `manualDisabled` key (even
 * an empty array) is honored as-is.
 */
export function readVenueState(): VenueManagerState {
  const raw = getJson<Record<string, unknown>>(VENUE_MANAGER_STATE_KEY);
  if (!raw || typeof raw !== 'object') {
    return { disabled: [], manualDisabled: [], scope: DEFAULT_VENUE_CHECK_SCOPE };
  }
  const disabled = sanitizeDisabled(raw['disabled']);
  const manualDisabled =
    'manualDisabled' in raw ? sanitizeDisabled(raw['manualDisabled']) : disabled;
  return {
    disabled,
    manualDisabled,
    scope: sanitizeScope(raw['scope']),
  };
}

/** Write the state document (sorted for stable diffs). Never throws. */
export function writeVenueState(state: VenueManagerState): void {
  setJson(VENUE_MANAGER_STATE_KEY, {
    disabled: sanitizeDisabled(state.disabled),
    manualDisabled: sanitizeDisabled(state.manualDisabled),
    scope: sanitizeScope(state.scope),
  });
}

/** True when the venue key is disabled (absent = enabled). */
export function isVenueDisabled(key: string): boolean {
  return readVenueState().disabled.includes(key);
}

function toggleKey(list: string[], k: string, enabled: boolean): string[] {
  return enabled ? list.filter((d) => d !== k) : [...new Set([...list, k])].sort();
}

/**
 * Enable or disable one venue by key and persist. Returns the new state.
 *
 * A manual disable marks the key in `manualDisabled` so later checker
 * probes cannot re-enable it; a manual enable clears both.
 */
export function setVenueEnabled(key: string, enabled: boolean): VenueManagerState {
  const k = String(key || '').trim();
  const cur = readVenueState();
  if (!k) return cur;
  const state = {
    disabled: toggleKey(cur.disabled, k, enabled),
    manualDisabled: toggleKey(cur.manualDisabled, k, enabled),
    scope: cur.scope,
  };
  writeVenueState(state);
  return state;
}

/** Persist the chosen checker scope, keeping the disabled set untouched. */
export function writeVenueCheckScope(scope: VenueCheckScope): VenueManagerState {
  const cur = readVenueState();
  const state = {
    disabled: cur.disabled,
    manualDisabled: cur.manualDisabled,
    scope: sanitizeScope(scope),
  };
  writeVenueState(state);
  return state;
}

/**
 * Fold checker outcomes into the state document.
 *
 * `available` re-enables, but never a venue the user disabled by hand —
 * `manualDisabled` wins over the probe. `unavailable` disables without
 * touching manual provenance. `unknown` writes nothing — a middle tier
 * (datafeed gateway) being down must never bulk-disable the long tail.
 * Pure: callers persist the result.
 */
export function applyVenueOutcomes(
  state: VenueManagerState,
  outcomes: readonly VenueOutcome[],
): VenueManagerState {
  const disabled = new Set(state.disabled);
  const manualDisabled = new Set(state.manualDisabled);
  for (const o of outcomes) {
    const k = String(o?.key ?? '').trim();
    if (!k) continue;
    if (o.status === 'available') {
      if (!manualDisabled.has(k)) disabled.delete(k);
    } else if (o.status === 'unavailable') disabled.add(k);
    // 'unknown' — leave the current state untouched.
  }
  return {
    disabled: [...disabled].sort(),
    manualDisabled: [...manualDisabled].sort(),
    scope: state.scope,
  };
}

/**
 * Read → apply → persist checker outcomes in one step.
 * Returns the new persisted state.
 */
export function persistVenueOutcomes(outcomes: readonly VenueOutcome[]): VenueManagerState {
  const next = applyVenueOutcomes(readVenueState(), outcomes);
  writeVenueState(next);
  return next;
}

// ---------------------------------------------------------------------------
// First-run flag — auto-open the Venue Manager exactly once, ever
// ---------------------------------------------------------------------------

/** True when the Venue Manager has already auto-opened on this profile. */
export function isVenueManagerSeen(): boolean {
  return getFlag(VENUE_MANAGER_FIRST_RUN_KEY);
}

/** Persist that the first run has happened. Never throws. */
export function markVenueManagerSeen(): void {
  setFlag(VENUE_MANAGER_FIRST_RUN_KEY, true);
}

/**
 * Consume the first-run moment: returns `true` exactly once per profile and
 * marks the flag immediately, so a crash after this call cannot re-open
 * the modal in a loop. The caller opens the modal when this returns `true`.
 */
export function consumeVenueManagerFirstRun(): boolean {
  if (isVenueManagerSeen()) return false;
  markVenueManagerSeen();
  return true;
}

/** Tests only — clear both persisted documents. */
export function _resetVenueStateForTests(): void {
  setJson(VENUE_MANAGER_STATE_KEY, {
    disabled: [],
    manualDisabled: [],
    scope: DEFAULT_VENUE_CHECK_SCOPE,
  });
  setFlag(VENUE_MANAGER_FIRST_RUN_KEY, false);
}

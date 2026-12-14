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
 * Reactive bridge over the Venue Manager state — the eagerly-imported
 * seam between the persisted document (`data/venue-state`) and the UI.
 *
 * Kept separate from `VenueManagerPanel.tsx` so Topbar, MobileShell, and
 * Settings can read the disabled set and open the modal without pulling
 * the checker + sources-catalog chunk into the boot path (the panel itself
 * is lazy-loaded like `AboutModal`).
 *
 * @module ui/venue-manager-signals
 */

import { createSignal } from 'solid-js';

import {
  consumeVenueManagerFirstRun,
  DEFAULT_VENUE_CHECK_SCOPE,
  persistVenueOutcomes,
  readVenueState,
  setVenueEnabled,
  type VenueCheckScope,
  type VenueManagerState,
  type VenueOutcome,
  writeVenueCheckScope,
} from '../data/venue-state';

const [vmOpen, setVmOpen] = createSignal(false);
const [vmDisabled, setVmDisabled] = createSignal<readonly string[]>(readVenueState().disabled);
const [vmScope, setVmScope] = createSignal<VenueCheckScope>(readVenueState().scope);

/** Open the Venue Manager modal (Topbar button, Settings → Data, tests). */
export function openVenueManager(): void {
  setVmOpen(true);
}

/** Close the Venue Manager modal (also aborts an in-flight check). */
export function closeVenueManager(): void {
  setVmOpen(false);
}

/** Whether the Venue Manager modal is currently open. */
export function isVenueManagerOpen(): boolean {
  return vmOpen();
}

/** Disabled venue keys (reactive) — feed `listVenueOptions` filter. */
export function disabledVenueKeys(): readonly string[] {
  return vmDisabled();
}

/** Last-chosen checker scope (reactive) — binds the scope selector. */
export function venueManagerScope(): VenueCheckScope {
  return vmScope();
}

function publish(state: VenueManagerState): void {
  setVmDisabled(state.disabled);
  setVmScope(state.scope);
}

/** Manually enable/disable one venue and persist (manager row toggle). */
export function setVenueEnabledAndNotify(key: string, enabled: boolean): void {
  publish(setVenueEnabled(key, enabled));
}

/**
 * Fold checker outcomes into the persisted state and publish the new
 * disabled set (available → enable, unavailable → disable, unknown → no
 * write).
 */
export function applyVenueOutcomesAndNotify(outcomes: readonly VenueOutcome[]): void {
  publish(persistVenueOutcomes(outcomes));
}

/** Persist a newly chosen checker scope and publish it. */
export function writeVenueCheckScopeAndNotify(scope: VenueCheckScope): void {
  publish(writeVenueCheckScope(scope));
}

/**
 * First-run auto-open: true exactly once per profile. The flag is marked
 * at decision time so a crash after this point cannot loop the modal.
 *
 * E2E builds (`VITE_E2E=1`, set by the Playwright webServer) never
 * auto-open: every fresh browser profile is a "first visit", so the modal
 * would ambush the first pointer event of every test. The first-run flag
 * is left untouched — real users keep the one-time open. Same guard
 * pattern as the extras/PriceTicker Playwright-only quote injection.
 */
export function maybeAutoOpenVenueManager(): boolean {
  if (import.meta.env?.VITE_E2E === '1') return false;
  if (consumeVenueManagerFirstRun()) {
    setVmOpen(true);
    return true;
  }
  return false;
}

/** Re-read the persisted document (multi-tab sync, tests). */
export function refreshVenueManagerSignals(): void {
  publish(readVenueState());
}

/** Tests only — reset signals to a clean default state. */
export function _resetVenueManagerSignalsForTests(): void {
  setVmOpen(false);
  setVmDisabled([]);
  setVmScope(DEFAULT_VENUE_CHECK_SCOPE);
}

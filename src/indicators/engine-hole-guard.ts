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
 * Chart guard: never deliver a series computed over a holed engine window.
 *
 * The engine evaluates its own bar window. When that window is missing minutes
 * **in the middle** (its stored series lost a stretch), every plot it returns
 * has a Pine `na` for the chart bars it never saw. Painting that run puts a
 * break — or, worse, a connector — in the user's indicator for data the engine
 * simply did not have.
 *
 * The guard holds the **last good plots** for a bounded window instead
 * ({@link ENGINE_HOLE_HOLD_MS} / {@link ENGINE_HOLE_HOLD_MAX}) while the repair
 * runs, so the chart never shows a hole the engine is already fixing. A hole
 * that outlives the hold is painted with a break (the renderer path), so a
 * permanently unfixable window can never freeze an indicator forever.
 *
 * A hold is only valid for the plots it protects. The guard therefore:
 *
 * - keys the hold on the **identity** of the apply (market + script source +
 *   saved inputs), so a symbol switch or an input edit never holds another
 *   run's values;
 * - only holds when a good paint for that identity is actually on the chart —
 *   the first add, and a script shown again after being hidden, paint with
 *   breaks instead of leaving an empty pane;
 * - treats a run with **no explicit bar axis** as unknown (`null`): it neither
 *   opens nor clears a hold, so an axis-less frame cannot renew a hold forever.
 *
 * A *shorter* engine window (a free-tier `windowBars` clamp, a head-padded
 * history) is **not** a hole: only chart bars the axis skipped *between its own
 * first and last bar* count.
 *
 * Hold state lives in {@link ./engine-hole-state} (shared with `store`, which
 * resets it when the plots stop belonging to the next run).
 *
 * @module indicators/engine-hole-guard
 */

import { onCommitStoreReset } from '../chart/commit-store';
import { appendLog, store } from '../store';
import {
  ENGINE_HOLE_HOLD_MAX,
  ENGINE_HOLE_HOLD_MS,
  ENGINE_HOLE_WARN_MS,
  _resetEngineHoleGuardForTests,
  engineHoleIdentity,
  engineHoleOwner,
  engineHolePaintedIdentity,
  engineHoleTimes,
  isEngineHoleHolding,
  markEngineHolePainted,
  noteEngineHole,
  resetAllEngineHoleHolds,
  resetEngineHoleHold,
  takeEngineHoleWarn,
} from './engine-hole-state';

export {
  ENGINE_HOLE_HOLD_MAX,
  ENGINE_HOLE_HOLD_MS,
  ENGINE_HOLE_WARN_MS,
  _resetEngineHoleGuardForTests,
  engineHoleIdentity,
  engineHoleTimes,
  isEngineHoleHolding,
  markEngineHolePainted,
  noteEngineHole,
  resetAllEngineHoleHolds,
  resetEngineHoleHold,
};

/** Options for {@link holdForEngineHole}. */
export type EngineHoleHoldContext = {
  /** Identity of this apply — see {@link engineHoleIdentity}. */
  identity?: string;
  /** Script label for the log line (optional). */
  label?: string;
  /** Clock override for tests. */
  now?: number;
};

/**
 * Identity of an applied script's current run shape.
 *
 * Reads the **saved** inputs / strategy props (not the run's resolved bag) so
 * the runner and the live apply path always derive the same identity for the
 * same script.
 *
 * @param indicatorId applied script id; omit for the editor document
 * @param script the Pine source being evaluated
 */
export function engineHoleIdentityFor(indicatorId: string | undefined, script: string): string {
  const rec = indicatorId ? store.scripts.find((s) => s.id === indicatorId) : undefined;
  return engineHoleIdentity({
    symbol: String(store.symbol || ''),
    interval: String(store.interval || ''),
    code: script,
    inputs: (indicatorId ? rec?.inputValues : store.editorInputValues) ?? {},
    strategyProps: (indicatorId ? rec?.strategyProps : store.editorStrategyProps) ?? {},
  });
}

/**
 * Log the hold once per script per {@link ENGINE_HOLE_WARN_MS}.
 *
 * Warns through the normal log path (so it also raises a flood-controlled
 * toast): a user who changes an input and sees no change must be told why.
 *
 * @param key script id (or the editor key)
 * @param holes internal hole size in bars
 * @param now clock override for tests
 * @param label script name for the message (optional)
 * @returns whether this call emitted the line
 */
export function warnEngineHole(
  key: string,
  holes: number,
  now = Date.now(),
  label?: string,
): boolean {
  if (!takeEngineHoleWarn(key, now)) return false;
  const who = label ? `${label}: ` : '';
  appendLog(
    'warn',
    `${who}engine series has an internal hole of ${holes} bar(s) — holding the last good plots while it repairs`,
    'engine',
  );
  return true;
}

/**
 * Chart-guard entry point: should this run be withheld?
 *
 * @param key script id (or the editor key); `undefined` = the editor run
 * @param holeTimes internal hole times from {@link engineHoleTimes}; `null`
 *   when the run shipped no explicit bar axis (hole cannot be verified)
 * @param ctx identity / label / clock override
 * @returns `true` when the caller must keep the last good plots and skip the
 *   apply (the repair has already been triggered by the caller)
 */
export function holdForEngineHole(
  key: string | undefined,
  holeTimes: readonly number[] | null,
  ctx: EngineHoleHoldContext | number = {},
): boolean {
  const opts = typeof ctx === 'number' ? { now: ctx } : ctx;
  const now = opts.now ?? Date.now();
  const identity = opts.identity ?? '';

  // No explicit axis: a hole can be neither ruled in nor out. Leave the hold
  // exactly as it is — clearing here would let an axis-less frame renew a
  // hold forever, and holding would freeze the chart on a guess.
  if (holeTimes == null) return false;

  if (!holeTimes.length) {
    noteEngineHole(engineHoleOwner(key), 0, now);
    return false;
  }

  // Nothing good is on the chart for this identity (first add, show after
  // hide, symbol / input / code change): there is nothing to hold. Paint with
  // breaks — an honest gap beats an indicator that never appears.
  if (!identity || engineHolePaintedIdentity(key) !== identity) return false;

  const owner = engineHoleOwner(key);
  if (noteEngineHole(owner, holeTimes.length, now, identity) !== 'hold') return false;
  warnEngineHole(owner, holeTimes.length, now, opts.label);
  return true;
}

// A new dataset (symbol / interval / source load) replaces every painted
// series: nothing on the chart is worth holding across it.
onCommitStoreReset(() => resetAllEngineHoleHolds());

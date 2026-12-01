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
 * Hold state for the engine-hole chart guard.
 *
 * Kept free of a `store` import on purpose: the store resets a hold whenever a
 * script's code, inputs, visibility, or the dataset changes, while
 * {@link ./engine-hole-guard} logs through `store`. Sharing the maps here keeps
 * one source of truth without a `store → guard → store` cycle.
 *
 * Two things are tracked per owner (script id, or the editor slot):
 *
 * - **holds** — a bounded window in which a holed run is withheld.
 * - **painted** — the identity of the last run that actually reached the chart.
 *   A hold is only meaningful when this matches: with nothing on screen (first
 *   add, show after hide, new symbol) there are no "last good plots" to keep,
 *   so the guard paints with breaks instead of freezing a blank pane.
 *
 * @module indicators/engine-hole-state
 */

import { fingerprintValue, hashString } from './run-cache';

/** How long one hole may hold the last good plots (ms). */
export const ENGINE_HOLE_HOLD_MS = 120_000;
/** How many applies one hole may hold before the guard gives up. */
export const ENGINE_HOLE_HOLD_MAX = 4;
/** One warning per script per this window (ms). */
export const ENGINE_HOLE_WARN_MS = 60_000;

/** What makes two applies "the same run" for hold purposes. */
export type EngineHoleIdentityInput = {
  symbol?: string;
  interval?: string;
  code?: string;
  inputs?: Record<string, unknown> | undefined;
  strategyProps?: Record<string, unknown> | undefined;
};

type Hold = {
  firstAt: number;
  count: number;
  /** Identity the hold was opened for. */
  identity: string;
};

const holds = new Map<string, Hold>();
/** Identity of the last successful chart paint, per owner. */
const painted = new Map<string, string>();
const warnedAt = new Map<string, number>();

/** Owner key: the script id, or the editor slot. */
export function engineHoleOwner(key: string | undefined): string {
  return key || '__editor__';
}

/**
 * Identity of one apply: market + script source + saved inputs/strategy props.
 *
 * Held plots are only valid for the exact run shape that painted them. A
 * symbol switch, a code edit, or a new saved input makes what is on screen
 * belong to a *different* run, so the guard must not hold it. The source is
 * hashed only to keep the identity compact — an explicit reset also fires on
 * every code / input / strategy change.
 */
export function engineHoleIdentity(input: EngineHoleIdentityInput): string {
  return [
    String(input.symbol ?? ''),
    String(input.interval ?? ''),
    hashString(String(input.code ?? '')).toString(36),
    fingerprintValue(input.inputs ?? {}),
    fingerprintValue(input.strategyProps ?? {}),
  ].join('|');
}

/**
 * Chart bar times the engine axis skipped **inside its own span**.
 *
 * Missing head/tail bars are a shorter window (normal, head-padded); only an
 * internal skip means the engine's series is holed.
 *
 * @param chartTimes candle axis (oldest → newest)
 * @param engineTimes the run's own bar axis (ascending), when it shipped one
 * @returns the skipped times that sit between the axis' first and last bar
 */
export function engineHoleTimes(
  chartTimes: readonly number[],
  engineTimes: readonly number[] | null | undefined,
): number[] {
  if (!chartTimes?.length || !engineTimes?.length) return [];
  const first = Number(engineTimes[0]);
  const last = Number(engineTimes[engineTimes.length - 1]);
  if (!Number.isFinite(first) || !Number.isFinite(last) || last <= first) return [];
  const have = new Set<number>();
  for (const t of engineTimes) {
    const n = Number(t);
    if (Number.isFinite(n)) have.add(n);
  }
  const holes: number[] = [];
  for (const t of chartTimes) {
    const n = Number(t);
    if (!Number.isFinite(n) || n <= first || n >= last) continue;
    if (!have.has(n)) holes.push(n);
  }
  return holes;
}

/**
 * Decide what to do with a run whose engine axis is holed.
 *
 * @param key script id (or the editor key)
 * @param holes internal hole size in bars; `0` clears the guard
 * @param now clock override for tests
 * @param identity identity of this apply; a different one restarts the budget
 * @returns `hold` (keep the last good plots), `paint` (render with breaks) or
 *   `clear` (no hole — the guard forgot this script)
 */
export function noteEngineHole(
  key: string,
  holes: number,
  now = Date.now(),
  identity = '',
): 'hold' | 'paint' | 'clear' {
  const id = engineHoleOwner(key);
  if (!Number.isFinite(holes) || holes <= 0) {
    holds.delete(id);
    return 'clear';
  }
  const prev = holds.get(id);
  // A different market / source / saved inputs: the plots this hold was
  // protecting belong to another run, so the budget starts over.
  if (prev && identity && prev.identity !== identity) holds.delete(id);
  const base = holds.get(id);
  if (!base) {
    holds.set(id, { firstAt: now, count: 1, identity });
    return 'hold';
  }
  const next: Hold = { firstAt: base.firstAt, count: base.count + 1, identity: base.identity };
  holds.set(id, next);
  if (next.count > ENGINE_HOLE_HOLD_MAX) return 'paint';
  if (now - next.firstAt > ENGINE_HOLE_HOLD_MS) return 'paint';
  return 'hold';
}

/** True while this script is inside a hold window (not expired / not exhausted). */
export function isEngineHoleHolding(key: string | undefined, now = Date.now()): boolean {
  const id = engineHoleOwner(key);
  const hold = holds.get(id);
  if (!hold) return false;
  if (hold.count > ENGINE_HOLE_HOLD_MAX) return false;
  if (now - hold.firstAt > ENGINE_HOLE_HOLD_MS) return false;
  return true;
}

/**
 * Record the identity of a run that reached the chart.
 *
 * Only this identity may be held later — a hold never protects plots painted
 * for a different symbol, script source, or saved inputs.
 */
export function markEngineHolePainted(key: string | undefined, identity: string): void {
  painted.set(engineHoleOwner(key), identity);
}

/** Identity of the last chart paint for this owner (`undefined` = nothing yet). */
export function engineHolePaintedIdentity(key: string | undefined): string | undefined {
  return painted.get(engineHoleOwner(key));
}

/**
 * Rate-limit the "engine series has an internal hole" warning per owner.
 *
 * @returns `true` when this call should emit the line
 */
export function takeEngineHoleWarn(key: string, now = Date.now()): boolean {
  const id = engineHoleOwner(key);
  const last = warnedAt.get(id) ?? 0;
  if (now - last < ENGINE_HOLE_WARN_MS) return false;
  warnedAt.set(id, now);
  return true;
}

/**
 * Forget everything about one owner: the hold, the good-paint mark, and the
 * warning rate limit. Call whenever the plots on screen stop belonging to the
 * next run (hide, input / strategy / code change, detach).
 */
export function resetEngineHoleHold(key: string): void {
  const id = engineHoleOwner(key);
  holds.delete(id);
  painted.delete(id);
  warnedAt.delete(id);
}

/** Forget every owner — a new dataset / chart manager replaces all plots. */
export function resetAllEngineHoleHolds(): void {
  holds.clear();
  painted.clear();
  warnedAt.clear();
}

/** @internal test helper — forget every hold / paint / warn entry. */
export function _resetEngineHoleGuardForTests(): void {
  resetAllEngineHoleHolds();
}

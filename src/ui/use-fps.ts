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
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with axis. If not, see <https://www.gnu.org/licenses/>.
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Shared main-thread FPS sampler.
 *
 * One `requestAnimationFrame` loop for the whole app (ref-counted): the
 * status-bar chip and the telemetry deck subscribe without each mounting its
 * own rAF chain. Frames are timestamped, a ~1s window computes the rate, and
 * a bounded ring keeps recent per-second samples for a sparkline. A hidden tab
 * throttles rAF to ~0 — the honest reading is `fps 0`, not a stale number.
 *
 * @module ui/use-fps
 */

import { onCleanup } from 'solid-js';

/** Window over which one fps reading is computed. */
const WINDOW_MS = 1000;
/** Bounded ring of recent readings (seconds of history for the sparkline). */
const RING_MAX = 60;
/** Flush cadence of the public signal. */
const EMIT_MS = 500;

export interface FpsSample {
  /** Frames in the last window, extrapolated to a per-second rate. */
  fps: number;
  /** 0 when the sampler is idle (no subscribers) or rAF is throttled. */
  active: boolean;
  /** Newest-first per-window readings for a sparkline (bounded). */
  ring: number[];
}

let refs = 0;
let rafId = 0;
let emitTimer: ReturnType<typeof setInterval> | null = null;
const stamps: number[] = [];
const ring: number[] = [];
let lastEmit = 0;
let active = false;

function computeFps(now: number): number {
  const cutoff = now - WINDOW_MS;
  while (stamps.length && (stamps[0] ?? now) < cutoff) stamps.shift();
  const first = stamps[0];
  const span = stamps.length > 1 && first != null ? (now - first) / 1000 : 0;
  if (!stamps.length || span <= 0) return 0;
  return Math.round(stamps.length / span);
}

function tick(now: number): void {
  stamps.push(now);
  if (stamps.length > 240) stamps.splice(0, stamps.length - 240);
  rafId = requestAnimationFrame(tick);
}

function emit(): void {
  const fps = computeFps(performance.now());
  const now = performance.now();
  if (now - lastEmit >= WINDOW_MS) {
    lastEmit = now;
    if (ring.unshift(fps) > RING_MAX) ring.length = RING_MAX;
  }
  active = fps > 0;
  for (const listener of listeners) listener({ fps, active, ring: ring.slice() });
}

const listeners = new Set<(s: FpsSample) => void>();

function acquire(): void {
  refs += 1;
  if (refs > 1) return;
  rafId = requestAnimationFrame(tick);
  emitTimer = setInterval(emit, EMIT_MS);
}

function release(): void {
  refs = Math.max(0, refs - 1);
  if (refs > 0) return;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  if (emitTimer) clearInterval(emitTimer);
  emitTimer = null;
  stamps.length = 0;
  active = false;
}

/** Tests: reset shared state between cases. */
export function _resetFpsSampler(): void {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  if (emitTimer) clearInterval(emitTimer);
  emitTimer = null;
  refs = 0;
  stamps.length = 0;
  ring.length = 0;
  lastEmit = 0;
  active = false;
  listeners.clear();
}

/** Snapshot without subscribing (deck polls this alongside its 500ms paints). */
export function fpsSnapshot(): FpsSample {
  return { fps: active ? computeFps(performance.now()) : 0, active, ring: ring.slice() };
}

/**
 * Subscribe to fps readings while the calling component is mounted.
 * One shared rAF loop backs every subscriber.
 */
export function useFps(onSample: (s: FpsSample) => void): void {
  listeners.add(onSample);
  acquire();
  onCleanup(() => {
    listeners.delete(onSample);
    release();
  });
}

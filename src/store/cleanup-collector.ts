/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Cleanup collector for `onSettled` callbacks.
 *
 * Solid 2 runs an owned `onSettled` callback inside a tracked effect, where
 * `onCleanup` throws in development and is dropped in production. Collect the
 * disposers here and return `dispose` from the callback instead.
 */

export interface CleanupCollector {
  add(fn: () => void): void;
  dispose(): void;
}

export function cleanupCollector(): CleanupCollector {
  let pending: Array<() => void> = [];
  return {
    add(fn) {
      pending.push(fn);
    },
    dispose() {
      if (pending.length === 0) return;
      const draining = pending;
      pending = [];
      for (const fn of draining) fn();
    },
  };
}

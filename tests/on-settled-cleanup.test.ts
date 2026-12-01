/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * `onSettled` runs inside a tracked effect, where Solid 2 forbids `onCleanup`.
 * The collector returns one disposer from the callback instead; this suite
 * proves the listener is removed on disposal and that an early return still
 * returns the disposer.
 */

import './setup';
import { describe, expect, it } from 'bun:test';

import './helpers/mock-solid-client';

const { createRoot, flush, onSettled } = await import('solid-js');
const { cleanupCollector } = await import('../src/store/cleanup-collector');

type Listener = () => void;

function listenerTarget() {
  const listeners = new Set<Listener>();
  return {
    listeners,
    addEventListener(fn: Listener) {
      listeners.add(fn);
    },
    removeEventListener(fn: Listener) {
      listeners.delete(fn);
    },
  };
}

describe('onSettled cleanup collector', () => {
  it('removes a listener registered through the collector on disposal', () => {
    const el = listenerTarget();
    const dispose = createRoot((disposeRoot) => {
      onSettled(() => {
        const cleanups = cleanupCollector();
        const onKey: Listener = () => {};
        el.addEventListener(onKey);
        cleanups.add(() => el.removeEventListener(onKey));
        return () => cleanups.dispose();
      });
      return disposeRoot;
    });

    flush();
    expect(el.listeners.size).toBe(1);
    dispose();
    expect(el.listeners.size).toBe(0);
  });

  it('returns the disposer when the callback exits early', () => {
    const el = listenerTarget();
    const dispose = createRoot((disposeRoot) => {
      onSettled(() => {
        const cleanups = cleanupCollector();
        const onKey: Listener = () => {};
        el.addEventListener(onKey);
        cleanups.add(() => el.removeEventListener(onKey));
        if (el.listeners.size > 0) return () => cleanups.dispose();
        return () => cleanups.dispose();
      });
      return disposeRoot;
    });

    flush();
    expect(el.listeners.size).toBe(1);
    dispose();
    expect(el.listeners.size).toBe(0);
  });

  it('drains the collected cleanups once', () => {
    const cleanups = cleanupCollector();
    let calls = 0;
    cleanups.add(() => {
      calls++;
    });

    cleanups.dispose();
    cleanups.dispose();
    expect(calls).toBe(1);
  });
});

describe('legacy setter flush guard', () => {
  it('rethrows an effect error instead of swallowing it', async () => {
    const { createEffect, createStore } = await import('solid-js');
    const { legacyStoreSetter } = await import('../src/store/legacy-setter');

    const [state, raw] = createStore({ n: 0 });
    const set = legacyStoreSetter(raw);
    createRoot(() => {
      createEffect(
        () => state.n,
        (n) => {
          if (n === 1) throw new Error('boom-from-effect');
        },
      );
    });

    expect(() => set('n', 1)).toThrow('boom-from-effect');
  });
});

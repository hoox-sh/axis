/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Solid 1.x `createResource` bridge.
 *
 * Solid 2.0 replaces resources with async memos plus `<Loading>` / `isPending`.
 * Three AXIS call sites still read the 1.x surface (`.state`, `.loading`,
 * `.error`), so this adapter keeps them working on the 2.0 runtime.
 *
 * New code should use an async `createMemo` under a `<Loading>` boundary.
 */

import { type Accessor, createEffect, createSignal } from 'solid-js';

export type LegacyResourceState = 'unresolved' | 'pending' | 'ready' | 'refreshing' | 'errored';

interface ResourceSnapshot<T> {
  status: LegacyResourceState;
  value?: T;
  error?: unknown;
}

export interface LegacyResource<T, S> {
  (): T | undefined;
  readonly state: LegacyResourceState;
  readonly loading: boolean;
  readonly error: unknown;
  refetch: (source?: S) => void;
  mutate: (value: T) => void;
}

function isAccessor<T>(value: T | Accessor<T>): value is Accessor<T> {
  return typeof value === 'function';
}

export function createResource<T, S = unknown>(
  source: S | Accessor<S>,
  fetcher: (source: S) => Promise<T> | T,
): LegacyResource<T, S> {
  const [snapshot, setSnapshot] = createSignal<ResourceSnapshot<T>>({ status: 'unresolved' });
  let version = 0;

  const load = (input: S) => {
    const current = ++version;
    setSnapshot((prev) => ({
      status: prev.status === 'ready' || prev.status === 'refreshing' ? 'refreshing' : 'pending',
      value: prev.value,
    }));
    Promise.resolve()
      .then(() => fetcher(input))
      .then(
        (value) => {
          if (current !== version) return;
          setSnapshot({ status: 'ready', value });
        },
        (error: unknown) => {
          if (current !== version) return;
          setSnapshot({ status: 'errored', error });
        },
      );
  };

  createEffect(
    () => (isAccessor(source) ? source() : source),
    (input) => {
      if (input === undefined) return;
      load(input);
    },
  );

  const read = (() => {
    const current = snapshot();
    if (current.status === 'errored') throw current.error;
    return current.value;
  }) as LegacyResource<T, S>;

  Object.defineProperties(read, {
    state: { get: () => snapshot().status, enumerable: true },
    loading: {
      get: () => {
        const status = snapshot().status;
        return status === 'unresolved' || status === 'pending' || status === 'refreshing';
      },
      enumerable: true,
    },
    error: { get: () => snapshot().error, enumerable: true },
    refetch: {
      value: (next?: S) => load(next ?? (isAccessor(source) ? source() : source)),
      enumerable: true,
    },
    mutate: {
      value: (value: T) => setSnapshot({ status: 'ready', value }),
      enumerable: true,
    },
  });

  return read;
}

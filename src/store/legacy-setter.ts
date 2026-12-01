/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Solid 1.x-compatible store setter.
 *
 * Solid 2.0 store setters are draft-first: `setStore(draft => { ... })`. The
 * 1.x path form (`setStore("user", "name", value)`) is gone from the public
 * API. AXIS still has a few hundred of those calls, so this adapter keeps
 * their semantics while the app moves to the 2.0 runtime:
 *
 * - literal and computed path segments, including array indices
 * - function updater as the final value (`setStore("list", prev => ...)`)
 * - `undefined` deletes the key
 * - plain objects merge into the existing node, arrays replace it
 * - array filters (`item => item.done`) and range objects (`{ from, to, by }`)
 *
 * The intent is to delete this file once call sites are written as drafts.
 * New code should use the native setter directly.
 */

import { flush, type StoreSetter } from 'solid-js';

/** One level of a store path, including array indices. */
type At<T, K> = K extends keyof T
  ? T[K]
  : T extends readonly (infer U)[]
    ? K extends number
      ? U
      : never
    : never;

type At2<T, K1, K2> = At<At<T, K1>, K2>;
type At3<T, K1, K2, K3> = At<At2<T, K1, K2>, K3>;
type At4<T, K1, K2, K3, K4> = At<At3<T, K1, K2, K3>, K4>;
type At5<T, K1, K2, K3, K4, K5> = At<At4<T, K1, K2, K3, K4>, K5>;

/** A value or an updater for that value. */
type SetValue<V> = V | ((prev: V) => V) | undefined;

/**
 * Solid 1.x path-setter surface, typed deeply enough to infer updater
 * parameters at existing call sites.
 */
export interface LegacyStoreSetter<T> {
  (fn: (state: T) => T | void): void;
  <K extends keyof T>(key: K, value: SetValue<T[K]>): void;
  <K1 extends keyof T, K2 extends keyof At<T, K1>>(
    key1: K1,
    key2: K2,
    value: SetValue<At2<T, K1, K2>>,
  ): void;
  <K1 extends keyof T, K2 extends keyof At<T, K1>, K3 extends keyof At2<T, K1, K2>>(
    key1: K1,
    key2: K2,
    key3: K3,
    value: SetValue<At3<T, K1, K2, K3>>,
  ): void;
  <
    K1 extends keyof T,
    K2 extends keyof At<T, K1>,
    K3 extends keyof At2<T, K1, K2>,
    K4 extends keyof At3<T, K1, K2, K3>,
  >(
    key1: K1,
    key2: K2,
    key3: K3,
    key4: K4,
    value: SetValue<At4<T, K1, K2, K3, K4>>,
  ): void;
  <
    K1 extends keyof T,
    K2 extends keyof At<T, K1>,
    K3 extends keyof At2<T, K1, K2>,
    K4 extends keyof At3<T, K1, K2, K3>,
    K5 extends keyof At4<T, K1, K2, K3, K4>,
  >(
    key1: K1,
    key2: K2,
    key3: K3,
    key4: K4,
    key5: K5,
    value: SetValue<At5<T, K1, K2, K3, K4, K5>>,
  ): void;
  (...path: unknown[]): void;
}

type PathSegment =
  | string
  | number
  | ((item: unknown, index?: number) => boolean)
  | { from?: number; to?: number; by?: number }
  | readonly (string | number)[];

type UnknownRecord = Record<string | number, unknown>;

function isPlainObject(value: unknown): value is UnknownRecord {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * 1.x `mergeStoreNode`: merge one level. Nested objects are replaced, not
 * recursed into — that is what lets `setStore("bag", { row: { mode } })`
 * drop a stale `row.apiKey`.
 */
function mergeInto(target: UnknownRecord, source: UnknownRecord): void {
  for (const key of Object.keys(source)) {
    const next = source[key];
    if (next === undefined) {
      delete target[key];
    } else {
      target[key] = next;
    }
  }
}

function assign(target: UnknownRecord, key: string | number, value: unknown): void {
  if (value === undefined) {
    delete target[key];
    return;
  }
  if (typeof value === 'function') {
    const result = (value as (prev: unknown) => unknown)(target[key]);
    // 1.x deleted the key when an updater returned undefined; 2.0-style
    // in-place mutators mutate the draft and return nothing. AXIS has
    // in-place mutators that depend on this branch, so the delete form stays
    // unsupported (latent: no call site relies on it).
    if (result === undefined) return;
    assign(target, key, result);
    return;
  }
  const prev = target[key];
  if (isPlainObject(value) && isPlainObject(prev)) {
    mergeInto(prev, value);
  } else {
    target[key] = value;
  }
}

function applyPath(current: unknown, path: readonly PathSegment[], value: unknown): void {
  if (current === null || typeof current !== 'object' || path.length === 0) return;

  const [part, ...rest] = path;
  const isArray = Array.isArray(current);
  const target = current as UnknownRecord;

  if (Array.isArray(part)) {
    for (const key of part) applyPath(current, [key, ...rest], value);
    return;
  }
  if (isArray && typeof part === 'function') {
    const items = current as unknown[];
    for (let i = 0; i < items.length; i++) {
      if ((part as (item: unknown, index?: number) => boolean)(items[i], i)) {
        applyPath(current, [i, ...rest], value);
      }
    }
    return;
  }
  if (isArray && isPlainObject(part)) {
    const from = part.from ?? 0;
    const to = part.to ?? current.length - 1;
    const by = part.by ?? 1;
    for (let i = from; i <= to; i += by) applyPath(current, [i, ...rest], value);
    return;
  }
  if (typeof part !== 'string' && typeof part !== 'number') return;

  if (rest.length === 0) {
    assign(target, part, value);
  } else {
    applyPath(target[part], rest, value);
  }
}

/**
 * Wrap a Solid 2.0 store setter so 1.x path calls keep working.
 */
/**
 * Commit the write before returning, like 1.x did. AXIS has loops that patch
 * one row and immediately read the store again (`patchDrawing` over
 * `store.drawings`); with 2.0's microtask batching the second read would still
 * see the old array and undo the first patch. `flush()` is non-reentrant
 * inside an action, `onSettled` and `createTrackedEffect`; those guards are
 * the only errors swallowed here. A throwing effect must still surface.
 */
function isFlushReentry(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message;
  return (
    message.startsWith('[FLUSH_IN_ACTION]') ||
    message.includes('FLUSH_IN_EFFECT_CALLBACK') ||
    message.startsWith('Cannot call flush() from inside onSettled or createTrackedEffect')
  );
}

function commit(): void {
  try {
    flush();
  } catch (error) {
    if (!isFlushReentry(error)) throw error;
  }
}

export function legacyStoreSetter<T extends object>(set: StoreSetter<T>): LegacyStoreSetter<T> {
  const setter = (...args: unknown[]) => {
    if (args.length === 0) return;
    if (args.length === 1) {
      const [value] = args;
      if (typeof value === 'function') {
        let replacement: unknown;
        set((state) => {
          const result = (value as (state: T) => T | void)(state);
          if (result !== undefined && result !== state) replacement = result;
        });
        // 1.x merged a returned root object one level; 2.0 would adopt it as a
        // replacement and drop every other key.
        if (isPlainObject(replacement)) {
          set((state) => {
            mergeInto(state as UnknownRecord, replacement as UnknownRecord);
          });
        }
        commit();
        return;
      }
      if (isPlainObject(value)) {
        set((state) => {
          mergeInto(state as UnknownRecord, value);
        });
        commit();
      }
      return;
    }
    const value = args[args.length - 1];
    const path = args.slice(0, -1) as PathSegment[];
    set((state) => {
      applyPath(state, path, value);
    });
    commit();
  };
  return setter as LegacyStoreSetter<T>;
}

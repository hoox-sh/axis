/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * The 1.x path-setter adapter is what keeps ~500 existing store writes working
 * on the 2.0 draft-first setter. These tests pin the semantics it emulates:
 * literal and nested paths, updaters, deletes, shallow merges, array indices,
 * and filter segments.
 */

import { describe, expect, it } from 'bun:test';
import { createStore } from 'solid-js';
import { legacyStoreSetter } from '../src/store/legacy-setter';

type Row = { id: number; done: boolean; label: string };

interface State {
  user: { name: string; city: string; tags: string[] };
  list: Row[];
  bag: Record<string, unknown>;
  count: number;
}

function setup() {
  const [state, native] = createStore<State>({
    user: { name: 'Ada', city: 'London', tags: ['a'] },
    list: [
      { id: 1, done: false, label: 'one' },
      { id: 2, done: true, label: 'two' },
    ],
    bag: { keep: 1 },
    count: 0,
  });
  return { state, set: legacyStoreSetter(native) };
}

describe('legacyStoreSetter', () => {
  it('sets a literal path', () => {
    const { state, set } = setup();
    set('count', 3);
    expect(state.count).toBe(3);
  });

  it('sets a nested path', () => {
    const { state, set } = setup();
    set('user', 'city', 'Paris');
    expect(state.user.city).toBe('Paris');
    expect(state.user.name).toBe('Ada');
  });

  it('applies a value updater', () => {
    const { state, set } = setup();
    set('count', (prev: number) => prev + 2);
    expect(state.count).toBe(2);
  });

  it('deletes a key when the value is undefined', () => {
    const { state, set } = setup();
    set('bag', 'keep', undefined);
    expect('keep' in state.bag).toBe(false);
  });

  it('merges one level, replacing nested objects', () => {
    const { state, set } = setup();
    set('bag', { keep: 2, added: true });
    expect(state.bag['keep']).toBe(2);
    expect(state.bag['added']).toBe(true);
  });

  it('writes through an array index', () => {
    const { state, set } = setup();
    set('list', 0, 'label', 'first');
    expect(state.list[0]?.label).toBe('first');
  });

  it('applies filter segments to matching array rows', () => {
    const { state, set } = setup();
    set('list', (row: Row) => row.done, 'label', 'archived');
    expect(state.list[0]?.label).toBe('one');
    expect(state.list[1]?.label).toBe('archived');
  });

  it('applies a produce-style mutator in place', () => {
    const { state, set } = setup();
    set('list', (rows: Row[]) => {
      rows.push({ id: 3, done: false, label: 'three' });
    });
    expect(state.list.map((row) => row.id)).toEqual([1, 2, 3]);
  });

  it('merges an object at the root', () => {
    const { state, set } = setup();
    set({ count: 9 });
    expect(state.count).toBe(9);
    expect(state.user.name).toBe('Ada');
  });

  it('merges a root object returned from a function', () => {
    const { state, set } = setup();
    set(() => ({ count: 9 }));
    expect(state.count).toBe(9);
    expect(state.user.name).toBe('Ada');
    expect(state.list).toHaveLength(2);
  });
});

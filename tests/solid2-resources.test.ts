// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Solid 2.0 async-memo migration regressions.
 *
 * The three former `createResource` sites now share one shape: an async memo
 * with `loadingValue: undefined`, a tagged `{ rows, error }` answer (so a
 * rejection never reaches an app-level `<Errored>`), and `isPending` for the
 * in-flight half. These tests drive loading → ready → error → refresh against
 * the real hooks on the client build, and lock the 1.x bridge out of `src/`.
 */

import './setup';
import { describe, expect, it } from 'bun:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import './helpers/mock-solid-client';

import type { EngineCapabilities } from '../src/plugins/types';
import type { ResultMeta } from '../src/storage/service';
import type { GatewayMode } from '../src/ui/plugin-config';
import type { SavedRunsSource } from '../src/ui/results/saved-runs';

const { createRoot, createSignal } = await import('solid-js');
const { createSavedRuns } = await import('../src/ui/results/saved-runs');
const { createExchangeList } = await import('../src/ui/plugin-exchanges');
const { createLiveCaps } = await import('../src/engines/live-caps');

const ROOT = join(import.meta.dir, '..');

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Two task turns: one for the memo continuation, one for the effect flush. */
async function settle(): Promise<void> {
  await tick();
  await tick();
}

function runMeta(runId: string, scriptId = 'script-a'): ResultMeta {
  return { scriptId, runId, startedAt: 1, durationMs: 1, schemaVersion: 1 };
}

function caps(liveModes: EngineCapabilities['liveModes']): EngineCapabilities {
  return { liveModes, ownsData: false };
}

function mountSaved(initial: SavedRunsSource) {
  const gates: Deferred<ResultMeta[]>[] = [];
  const calls: string[] = [];
  const view = createRoot((dispose) => {
    const [source, setSource] = createSignal(initial);
    const saved = createSavedRuns(source, (scriptId) => {
      calls.push(scriptId);
      const gate = deferred<ResultMeta[]>();
      gates.push(gate);
      return gate.promise;
    });
    return { saved, setSource, calls, gates, dispose };
  });
  return view;
}

const savedSource = (over: Partial<SavedRunsSource> = {}): SavedRunsSource => ({
  scriptId: 'script-a',
  supports: true,
  open: true,
  storageId: 'local',
  lastRunMs: null,
  ...over,
});

function mountExchanges(initial: GatewayMode | undefined) {
  const gates: Deferred<string[]>[] = [];
  const modes: GatewayMode[] = [];
  const view = createRoot((dispose) => {
    const [mode, setMode] = createSignal<GatewayMode | undefined>(initial);
    const list = createExchangeList(mode, (m) => {
      modes.push(m);
      const gate = deferred<string[]>();
      gates.push(gate);
      return gate.promise;
    });
    return { list, setMode, modes, gates, dispose };
  });
  return view;
}

function mountCaps(initial: string) {
  const gates: Deferred<EngineCapabilities>[] = [];
  const ids: (string | undefined)[] = [];
  const view = createRoot((dispose) => {
    const [engineId, setEngineId] = createSignal(initial);
    const live = createLiveCaps(engineId, (id) => {
      ids.push(id);
      const gate = deferred<EngineCapabilities>();
      gates.push(gate);
      return gate.promise;
    });
    return { live, setEngineId, ids, gates, dispose };
  });
  return view;
}

describe('saved runs async memo', () => {
  it('reads undefined on first load, then the list', async () => {
    const view = mountSaved(savedSource());
    expect(view.saved.firstLoad()).toBe(true);
    expect(view.saved.rows()).toEqual([]);
    expect(view.saved.error()).toBeNull();
    expect(view.saved.refreshing()).toBe(false);
    expect(view.calls).toEqual(['script-a']);

    view.gates[0]?.resolve([runMeta('run-1')]);
    await settle();

    expect(view.saved.firstLoad()).toBe(false);
    expect(view.saved.rows()).toEqual([runMeta('run-1')]);
    expect(view.saved.error()).toBeNull();
    view.dispose();
  });

  it('turns a rejection into an inline error and keeps rows empty', async () => {
    const view = mountSaved(savedSource());
    view.gates[0]?.reject(new Error('disk offline'));
    await settle();

    expect(view.saved.firstLoad()).toBe(false);
    expect(view.saved.rows()).toEqual([]);
    expect(view.saved.error()).toBe('disk offline');
    view.dispose();
  });

  it('refresh re-fetches once, keeps the old rows visible, then updates', async () => {
    const view = mountSaved(savedSource());
    view.gates[0]?.resolve([runMeta('run-1')]);
    await settle();

    const pending = view.saved.reload();
    await settle();
    expect(view.calls).toEqual(['script-a', 'script-a']);
    expect(view.saved.refreshing()).toBe(true);
    expect(view.saved.rows()).toEqual([runMeta('run-1')]);

    view.gates[1]?.resolve([runMeta('run-2'), runMeta('run-1')]);
    await pending;
    await settle();

    expect(view.saved.refreshing()).toBe(false);
    expect(view.saved.rows()).toEqual([runMeta('run-2'), runMeta('run-1')]);
    expect(view.calls).toEqual(['script-a', 'script-a']);
    view.dispose();
  });

  it('a script change refetches while the old list stays readable', async () => {
    const view = mountSaved(savedSource());
    view.gates[0]?.resolve([runMeta('run-1')]);
    await settle();

    view.setSource(savedSource({ scriptId: 'script-b' }));
    await settle();
    expect(view.calls).toEqual(['script-a', 'script-b']);
    expect(view.saved.refreshing()).toBe(true);
    expect(view.saved.rows()).toEqual([runMeta('run-1')]);

    view.gates[1]?.resolve([runMeta('run-9', 'script-b')]);
    await settle();
    expect(view.saved.refreshing()).toBe(false);
    expect(view.saved.rows()).toEqual([runMeta('run-9', 'script-b')]);
    view.dispose();
  });

  it('settles to an empty list when the tab is closed or unsupported', async () => {
    const view = mountSaved(savedSource({ supports: false }));
    await settle();
    expect(view.calls).toEqual([]);
    expect(view.saved.firstLoad()).toBe(false);
    expect(view.saved.rows()).toEqual([]);
    expect(view.saved.error()).toBeNull();
    view.dispose();
  });
});

describe('gateway exchange list async memo', () => {
  it('reads undefined on first load, then the venues', async () => {
    const view = mountExchanges('auto');
    expect(view.list.firstLoad()).toBe(true);
    expect(view.list.rows()).toEqual([]);
    expect(view.list.error()).toBeNull();
    expect(view.list.refreshing()).toBe(false);
    expect(view.modes).toEqual(['auto']);

    view.gates[0]?.resolve(['binance', 'bybit']);
    await settle();
    expect(view.list.firstLoad()).toBe(false);
    expect(view.list.rows()).toEqual(['binance', 'bybit']);
    view.dispose();
  });

  it('turns a gateway failure into an inline error', async () => {
    const view = mountExchanges('auto');
    view.gates[0]?.reject(new Error('gateway health 503'));
    await settle();
    expect(view.list.firstLoad()).toBe(false);
    expect(view.list.error()).toBe('gateway health 503');
    expect(view.list.rows()).toEqual([]);
    view.dispose();
  });

  it('a gateway change refetches while the old venues stay readable', async () => {
    const view = mountExchanges('auto');
    view.gates[0]?.resolve(['binance']);
    await settle();

    view.setMode('pyne');
    await settle();
    expect(view.modes).toEqual(['auto', 'pyne']);
    expect(view.list.refreshing()).toBe(true);
    expect(view.list.rows()).toEqual(['binance']);

    view.gates[1]?.resolve(['kraken']);
    await settle();
    expect(view.list.refreshing()).toBe(false);
    expect(view.list.rows()).toEqual(['kraken']);
    view.dispose();
  });

  it('does not ask when no exchange field exists', async () => {
    const view = mountExchanges(undefined);
    await settle();
    expect(view.modes).toEqual([]);
    expect(view.list.firstLoad()).toBe(false);
    expect(view.list.rows()).toEqual([]);
    view.dispose();
  });
});

describe('engine capabilities async memo', () => {
  it('reads undefined on first probe, then the capabilities', async () => {
    const view = mountCaps('pyne');
    expect(view.live.caps()).toBeUndefined();
    expect(view.live.pending()).toBe(false);
    expect(view.ids).toEqual(['pyne']);

    view.gates[0]?.resolve(caps(['every-tick']));
    await settle();
    expect(view.live.caps()).toEqual(caps(['every-tick']));
    expect(view.live.pending()).toBe(false);
    view.dispose();
  });

  it('an engine switch pends while the old capabilities stay readable', async () => {
    const view = mountCaps('pyne');
    view.gates[0]?.resolve(caps(['every-tick']));
    await settle();

    view.setEngineId('pyodide');
    await settle();
    expect(view.ids).toEqual(['pyne', 'pyodide']);
    expect(view.live.pending()).toBe(true);
    expect(view.live.caps()).toEqual(caps(['every-tick']));

    view.gates[1]?.resolve(caps(['bar-close']));
    await settle();
    expect(view.live.pending()).toBe(false);
    expect(view.live.caps()).toEqual(caps(['bar-close']));
    view.dispose();
  });
});

describe('1.x resource bridge is retired', () => {
  it('has no legacy-resource module or imports left in src/', () => {
    expect(existsSync(join(ROOT, 'src/store/legacy-resource.ts'))).toBe(false);
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (/\.(ts|tsx)$/.test(entry.name)) {
          if (readFileSync(path, 'utf-8').includes('legacy-resource')) offenders.push(path);
        }
      }
    };
    walk(join(ROOT, 'src'));
    expect(offenders).toEqual([]);
  });
});

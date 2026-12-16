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
 * Venue Manager — probe venue availability, then enable the reachable and
 * disable the unreachable.
 *
 * Auto-opens exactly once on the very first visit (flag consumed at open
 * time so a crash cannot loop it) and stays reachable from the Topbar next
 * to the Venue picker and from Settings → Data. Every open starts a check
 * with the selected scope (Native only · Native + pinned CCXT · Native +
 * all CCXT); closing the modal aborts every in-flight probe. A checker that
 * cannot decide (gateway down, timeout behind the gateway) reports
 * “unknown” and never disables.
 *
 * @module ui/VenueManagerPanel
 */

import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
  untrack,
} from 'solid-js';

import { Modal } from './Modal';
import { Icons } from './icons';
import { HooxLoader } from './HooxLoader';
import {
  enumerateCheckTargets,
  runVenueCheck,
  type VenueCheckResult,
  type VenueCheckStatus,
  type VenueCheckTarget,
} from '../data/venue-checker';
import type { VenueCheckScope } from '../data/venue-state';
import { activeCcxtExchange, activeCcxtGateway } from '../data/credentials';
import { venueTokenFromState } from '../data/venue-picker';
import { store } from '../store';
import {
  applyVenueOutcomesAndNotify,
  closeVenueManager,
  disabledVenueKeys,
  isVenueManagerOpen,
  maybeAutoOpenVenueManager,
  setVenueEnabledAndNotify,
  venueManagerScope,
  writeVenueCheckScopeAndNotify,
} from './venue-manager-signals';

const SCOPE_CHOICES: Array<{ id: VenueCheckScope; label: string; hint: string }> = [
  { id: 'native', label: 'Native only', hint: 'Probe the 6 native CEX sources only.' },
  {
    id: 'native+pinned',
    label: 'Native + pinned CCXT',
    hint: 'Native sources plus the 6 pinned CCXT rows.',
  },
  {
    id: 'native+all',
    label: 'Native + all CCXT',
    hint: 'Native sources plus every exchange the datafeed gateway lists.',
  },
];

type RowState = 'checking' | VenueCheckStatus | 'unchecked';

function stateWord(st: RowState): string {
  switch (st) {
    case 'checking':
      return 'Checking…';
    case 'available':
      return 'Available';
    case 'unavailable':
      return 'Unavailable';
    case 'unknown':
      return 'Unknown';
    default:
      return 'Not checked';
  }
}

/**
 * The Venue Manager modal. Mounted once by the app shell; open state lives
 * in `venue-manager-signals` so Topbar / Settings / the first-run hook all
 * share one instance.
 */
export const VenueManagerPanel = (): JSX.Element => {
  // First visit → open once, ever (the flag is consumed at decision time).
  onSettled(() => {
    maybeAutoOpenVenueManager();
  });

  const [targets, setTargets] = createSignal<VenueCheckTarget[]>([]);
  const [results, setResults] = createSignal<ReadonlyMap<string, VenueCheckResult>>(new Map());
  const [checking, setChecking] = createSignal<ReadonlySet<string>>(new Set());
  const [running, setRunning] = createSignal(false);
  let abortCtrl: AbortController | undefined;
  // Monotonic run id — every startCheck claims the next value. Async steps
  // (enumeration, probes) only write shared state while their run is still
  // current; a superseded run (scope switch, reopen, close) is fully inert.
  let runSeq = 0;

  onCleanup(() => {
    abortCtrl?.abort();
  });

  const applyOutcome = (r: VenueCheckResult): void => {
    setResults((prev) => {
      const next = new Map(prev);
      next.set(r.key, r);
      return next;
    });
    setChecking((prev) => {
      if (!prev.has(r.key)) return prev;
      const next = new Set(prev);
      next.delete(r.key);
      return next;
    });
    applyVenueOutcomesAndNotify([{ key: r.key, status: r.status }]);
  };

  const startCheck = async (
    only?: readonly VenueCheckTarget[],
    scopeOverride?: VenueCheckScope,
  ): Promise<void> => {
    abortCtrl?.abort();
    const seq = ++runSeq;
    const ctrl = new AbortController();
    abortCtrl = ctrl;
    const scope = scopeOverride ?? venueManagerScope();
    setRunning(true);
    try {
      let list: VenueCheckTarget[];
      if (only) {
        // Per-venue recheck: merge into the existing rows, keep other rows.
        list = [...only];
      } else {
        // Full run: drop the previous scope's rows up front so a newly
        // selected scope never shows stale rows while the gateway list
        // resolves. Repopulated atomically once enumeration settles.
        setTargets([]);
        setResults(new Map());
        setChecking(new Set<string>());
        const enumerated = await enumerateCheckTargets(scope, {
          gatewayMode: activeCcxtGateway(),
        });
        if (seq !== runSeq || ctrl.signal.aborted) return;
        list = enumerated;
        setTargets(list);
        setResults(new Map());
      }
      setChecking((prev) => {
        const next = new Set(prev);
        for (const t of list) next.add(t.key);
        return next;
      });
      await runVenueCheck({
        scope,
        gatewayMode: activeCcxtGateway(),
        signal: ctrl.signal,
        targets: list,
        onResult: (r) => {
          // A superseded run's late probes must not touch the current
          // run's rows or the persisted disabled set.
          if (seq !== runSeq) return;
          applyOutcome(r);
        },
      });
    } finally {
      if (seq === runSeq) {
        setRunning(false);
        setChecking(new Set<string>());
        if (abortCtrl === ctrl) abortCtrl = undefined;
      }
    }
  };

  // Auto-run on every open; abort everything when the modal closes.
  createEffect(
    () => isVenueManagerOpen(),
    (open) => {
      if (open) {
        void untrack(() => startCheck());
      } else {
        // Invalidate any in-flight run: late probes from it must not
        // re-pollute the closed modal or a future reopen, and `running`
        // must not stay stuck true.
        runSeq += 1;
        abortCtrl?.abort();
        abortCtrl = undefined;
        setRunning(false);
        setChecking(new Set<string>());
      }
    },
  );

  const rows = createMemo(() => {
    const res = results();
    const chk = checking();
    const dis = new Set(disabledVenueKeys());
    return targets().map((t) => {
      const r = res.get(t.key);
      const status: RowState = chk.has(t.key)
        ? 'checking'
        : (r?.status ?? (dis.has(t.key) ? 'unavailable' : 'unchecked'));
      return {
        target: t,
        result: r,
        status,
        disabled: dis.has(t.key),
        detail:
          r?.detail ??
          (chk.has(t.key)
            ? 'probing the real load path…'
            : status === 'unavailable'
              ? 'disabled by a previous check'
              : 'run a check to probe this venue'),
      };
    });
  });

  const summary = createMemo(() => {
    let available = 0;
    let unavailable = 0;
    let unknown = 0;
    for (const row of rows()) {
      if (row.status === 'available') available++;
      else if (row.status === 'unavailable') unavailable++;
      else if (row.status === 'unknown') unknown++;
    }
    return { available, unavailable, unknown };
  });

  const activeToken = createMemo(() => venueTokenFromState(store.source, activeCcxtExchange()));
  const activeStranded = createMemo(() => {
    const t = activeToken();
    return t !== 'ccxt:' && disabledVenueKeys().includes(t);
  });
  const activeLabel = createMemo(() => {
    const t = activeToken();
    const hit = rows().find((r) => r.target.key === t);
    return hit?.target.label || t;
  });

  const selectScope = (scope: VenueCheckScope): void => {
    if (scope === venueManagerScope()) return;
    writeVenueCheckScopeAndNotify(scope);
    // Solid reads in the same tick as the write see the previous value,
    // so pass the freshly written scope explicitly instead of re-reading.
    if (isVenueManagerOpen()) void untrack(() => startCheck(undefined, scope));
  };

  const recheckOne = (t: VenueCheckTarget): void => {
    void startCheck([t]);
  };

  const renderRow = (row: ReturnType<typeof rows>[number]): JSX.Element => (
    <li
      class={`axis-vm-row${row.disabled ? ' is-disabled' : ''}`}
      data-status={row.status}
      data-kind={row.target.kind}
      data-testid={`axis-vm-row-${row.target.key}`}
    >
      <span class="axis-vm-dot" aria-hidden="true" data-status={row.status} />
      <div class="axis-vm-row-main">
        <span class="axis-vm-label">{row.target.label}</span>
        <span class="axis-vm-word" data-status={row.status}>
          {stateWord(row.status)}
        </span>
        <span class="axis-vm-detail" title={row.detail}>
          {row.status === 'available' && row.result?.latencyMs != null
            ? `${row.result.latencyMs}ms · ${row.detail}`
            : row.detail}
        </span>
      </div>
      <div class="axis-vm-row-actions">
        <button
          type="button"
          class="sc-btn sc-btn-ghost px-2 text-[0.85em]"
          onClick={() => recheckOne(row.target)}
          disabled={row.status === 'checking' || running()}
          data-testid={`axis-vm-recheck-${row.target.key}`}
          title={`Recheck ${row.target.label}`}
        >
          Recheck
        </button>
        <Show
          when={!row.disabled}
          fallback={
            <button
              type="button"
              class="sc-btn sc-btn-ghost px-2 text-[0.85em]"
              onClick={() => setVenueEnabledAndNotify(row.target.key, true)}
              data-testid={`axis-vm-enable-${row.target.key}`}
              title={`Show ${row.target.label} in the Venue picker`}
            >
              Enable
            </button>
          }
        >
          <button
            type="button"
            class="sc-btn sc-btn-ghost px-2 text-[0.85em]"
            onClick={() => setVenueEnabledAndNotify(row.target.key, false)}
            data-testid={`axis-vm-disable-${row.target.key}`}
            title={`Hide ${row.target.label} from the Venue picker`}
          >
            Disable
          </button>
        </Show>
      </div>
    </li>
  );

  const nativeRows = createMemo(() => rows().filter((r) => r.target.kind === 'native'));
  const ccxtRows = createMemo(() => rows().filter((r) => r.target.kind === 'ccxt'));

  return (
    <Modal
      open={isVenueManagerOpen()}
      onClose={closeVenueManager}
      title="Venue Manager"
      titleId="axis-vm-title"
      hint="Probe venue availability — reachable venues stay in the picker, unreachable ones are hidden until they recover."
      class="w-[min(680px,calc(100vw-2*var(--ui-dialog-margin)))]"
      testId="axis-vm-modal"
      backdropTestId="axis-vm-backdrop"
      closeTestId="axis-vm-close"
      aboveBody={
        <div class="axis-vm-scope-wrap">
          <fieldset class="axis-vm-scope" data-testid="axis-vm-scope">
            <legend class="sr-only">Checker scope</legend>
            <For each={SCOPE_CHOICES}>
              {(c) => (
                <button
                  type="button"
                  class={`axis-vm-scope-btn${venueManagerScope() === c.id ? ' is-active' : ''}`}
                  aria-pressed={venueManagerScope() === c.id ? 'true' : 'false'}
                  title={c.hint}
                  onClick={() => selectScope(c.id)}
                  data-testid={`axis-vm-scope-${c.id}`}
                >
                  {c.label}
                </button>
              )}
            </For>
          </fieldset>
          <Show when={activeStranded()}>
            <p class="ax-hint axis-vm-stranded" data-testid="axis-vm-stranded">
              Current venue “{activeLabel()}” is disabled — loading from it may fail. Recheck it or
              pick another venue.
            </p>
          </Show>
        </div>
      }
      footer={
        <div class="flex flex-1 min-w-0 items-center gap-2 flex-wrap">
          <button
            type="button"
            class="sc-btn sc-btn-primary px-3"
            onClick={() => void startCheck()}
            disabled={running()}
            data-testid="axis-vm-recheck-all"
            title="Probe every venue in the current scope again"
          >
            <Show when={running()} fallback={<Icons.refresh />}>
              <HooxLoader size="xs" />
            </Show>
            {running() ? 'Checking…' : 'Recheck all'}
          </button>
          <p class="ax-hint axis-vm-summary m-0" role="status" data-testid="axis-vm-summary">
            {summary().available} available · {summary().unavailable} unavailable ·{' '}
            {summary().unknown} unknown
            <Show when={running()}> · checking…</Show>
          </p>
          <span class="flex-1" />
          <button
            type="button"
            class="sc-btn px-3"
            onClick={closeVenueManager}
            data-testid="axis-vm-done"
          >
            Close
          </button>
        </div>
      }
    >
      <section>
        <h4 class="sc-section-title">Native CEX</h4>
        <ul class="axis-vm-list">
          <For each={nativeRows()}>{(row) => renderRow(row)}</For>
        </ul>
      </section>
      <Show when={ccxtRows().length > 0}>
        <section>
          <h4 class="sc-section-title">CCXT (datafeed gateway)</h4>
          <ul class="axis-vm-list">
            <For each={ccxtRows()}>{(row) => renderRow(row)}</For>
          </ul>
        </section>
      </Show>
    </Modal>
  );
};

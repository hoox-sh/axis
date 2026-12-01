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
 * Script Settings modal — edit Pine `input.*` values and Strategy Properties.
 *
 * Target is either an applied indicator (`scriptSettings.indicatorId`) or the
 * docked editor document. Field defs from `resolveScriptInputs`; Strategy
 * Properties tab appears when `strategy()` is declared. Apply writes overrides
 * via store helpers and calls `runAndApply`.
 *
 * **Focus / value stability:** fields are seeded only when the modal opens or
 * the target indicator changes — not on every `lastRun` / live tick. Number
 * fields keep a local string draft so mid-edit re-renders do not reset focus.
 */

import { type Component, For, Show, createMemo, createSignal, onCleanup, untrack, createTrackedEffect } from 'solid-js';
import {
  store,
  closeScriptSettings,
  setEditorInputValues,
  setIndicatorInputValues,
  setEditorStrategyProps,
  setIndicatorStrategyProps,
  loadEditorDoc,
  EDITOR_RUN_KEY,
} from '../store';
import { Modal } from './Modal';
import {
  resolveScriptInputs,
  applyInputOverrides,
  overridesFromDefs,
  layoutInputRows,
  isInputActive,
  sameInputValue,
  type InputFormRow,
  type ScriptInputDef,
} from '../results/script-inputs';
import {
  resolveStrategyProps,
  strategyOverridesFromDefs,
  hasStrategyDeclaration,
  type StrategyPropDef,
} from '../results/strategy-props';
import { detectScriptKind } from '../indicators/script-meta';
import { sourceOptionsWithPlots } from '../results/plot-sources';
import { parseLibraryImports } from '../storage/library-publish';
import { readCachedLibrarySource } from '../storage/library-publish-io';
import { runAndApply } from '../indicators/runner';
import type { RunResult } from '../indicators/runner';
import { Icons } from './icons';
import { Spinner } from './Spinner';
import { useEventListener } from './use-event-listener';
import { StudioInput } from './studio';
import { copyToClipboard } from './clipboard';
import { readCollapsedGroups, toggleCollapsedGroup } from './script-settings/prefs';

/** Extra Pine sources that may declare `enum`s imported by the target script. */
function extraEnumSources(code: string, skipId?: string | null): string[] {
  const extra: string[] = [];
  const seen = new Set<string>();
  const add = (src: string | null | undefined) => {
    const s = String(src || '').trim();
    if (!s || s === code || seen.has(s)) return;
    seen.add(s);
    extra.push(s);
  };
  for (const s of store.scripts || []) {
    if (skipId && s.id === skipId) continue;
    add(s.code);
  }
  const editor = loadEditorDoc();
  if (editor && editor !== code) add(editor);
  try {
    for (const spec of parseLibraryImports(code)) {
      add(readCachedLibrarySource(spec));
    }
  } catch {
    /* cache optional */
  }
  return extra;
}

function runResultForTarget(kind: 'indicator' | 'editor', id: string): RunResult | null {
  const key = kind === 'indicator' && id ? id : EDITOR_RUN_KEY;
  const bag = store.runResults as Record<string, RunResult | undefined> | undefined;
  return bag?.[key] ?? null;
}

type SettingsTab = 'inputs' | 'strategy';

/** Modal form for Pine inputs + strategy properties (editor doc or applied). */
export const ScriptSettingsModal: Component = () : JSX.Element => {
  const open = () => store.scriptSettings.open;
  const indicatorId = () => store.scriptSettings.indicatorId;

  const [fields, setFields] = createSignal<ScriptInputDef[]>([]);
  const [strategyFields, setStrategyFields] = createSignal<StrategyPropDef[]>([]);
  const [showStrategyTab, setShowStrategyTab] = createSignal(false);
  const [tab, setTab] = createSignal<SettingsTab>('inputs');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');
  /** Labels for cross-indicator plot options (value → display). */
  const [sourceLabels, setSourceLabels] = createSignal<Record<string, string>>({});
  /** Search across input labels / ids / types (`/` focuses, `Esc` clears). */
  const [query, setQuery] = createSignal('');
  /** Collapsed Pine `group=` sections (persisted via `axis.settings.collapsed`). */
  const [collapsedGroups, setCollapsedGroups] = createSignal<string[]>(readCollapsedGroups());
  const [copied, setCopied] = createSignal(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  onCleanup(() => {
    if (copyTimer) clearTimeout(copyTimer);
  });

  // `/` focuses the search while the modal is open (skips field inputs).
  const onSlash = (e: KeyboardEvent) => {
    if (!open()) return;
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
    ) {
      return;
    }
    e.preventDefault();
    const el = document.querySelector<HTMLInputElement>(
      '[data-testid="axis-script-settings-search"]',
    );
    el?.focus();
  };
  // Lifetime-of-component listener; `onSlash` guards on the open state, and
  // Escape stays owned by the shared Modal shell.
  useEventListener<KeyboardEvent>(window, 'keydown', onSlash);

  /**
   * Seed key for the open session: only re-build field list when the modal
   * opens or the target script changes — never on lastRun / live series ticks.
   */
  let seededKey = '';
  /** Strategy fields the user edited this session (not auto-mirrored siblings). */
  let strategyUserEdited = new Set<string>();

  const targetMeta = createMemo(() => {
    const id = indicatorId();
    if (id) {
      const ind = store.scripts.find((s) => s.id === id);
      if (!ind) return null;
      return {
        kind: 'indicator' as const,
        id,
        name: ind.name,
        code: ind.code,
        values: ind.inputValues || {},
        strategyProps: ind.strategyProps || {},
      };
    }
    return {
      kind: 'editor' as const,
      id: 'editor',
      name: 'Editor script',
      code: loadEditorDoc() || '',
      values: store.editorInputValues || {},
      strategyProps: store.editorStrategyProps || {},
    };
  });

  const seedFields = () => {
    const t = untrack(() => targetMeta());
    if (!t) {
      strategyUserEdited = new Set();
      setFields([]);
      setStrategyFields([]);
      setShowStrategyTab(false);
      setSourceLabels({});
      return;
    }
    // Snapshot this script's engine inputs / plot series once at seed.
    // Do not use global lastRun — that may belong to a different indicator.
    // Re-read the editor buffer here: `targetMeta` cannot track localStorage.
    const code = t.kind === 'editor' ? untrack(() => loadEditorDoc() || t.code) : t.code;
    const r = untrack(() => runResultForTarget(t.kind, t.id));
    const engineInputs = r?.meta?.inputs ?? (r as { inputs?: unknown } | null)?.inputs;
    const extraSources = untrack(() =>
      extraEnumSources(code, t.kind === 'indicator' ? t.id : null),
    );
    const defs = resolveScriptInputs(code, engineInputs, extraSources);
    const seriesSnap = untrack(() => store.indicatorSeries);
    const { options: plotOpts, labels } = sourceOptionsWithPlots(seriesSnap, indicatorId());
    setSourceLabels({ ...labels });
    const withPlots = defs.map((d) => {
      if (d.type !== 'source') return d;
      const opts = [...plotOpts];
      const cur = t.values[d.title] ?? t.values[d.id] ?? d.value;
      if (typeof cur === 'string' && cur && !opts.includes(cur)) {
        opts.push(cur);
        labels[cur] = labels[cur] || cur;
      }
      return { ...d, options: opts };
    });
    setSourceLabels({ ...labels });
    setFields(applyInputOverrides(withPlots, t.values));

    strategyUserEdited = new Set();
    const isStrategy = detectScriptKind(t.code) === 'strategy' || hasStrategyDeclaration(t.code);
    setShowStrategyTab(isStrategy);
    if (isStrategy) {
      setStrategyFields(resolveStrategyProps(t.code, t.strategyProps));
      // Prefer Inputs when they exist; otherwise open Properties
      if (withPlots.length === 0) setTab('strategy');
      else setTab('inputs');
    } else {
      setStrategyFields([]);
      setTab('inputs');
    }
    setError('');
    setQuery('');
  };

  // Seed only on open / target change (not on every store tick)
  createTrackedEffect(() => {
    if (!open()) {
      seededKey = '';
      return;
    }
    const key = indicatorId() ?? 'editor';
    if (seededKey === key) return;
    seededKey = key;
    seedFields();
  });

  /** Pine `group` + `inline` layout (declaration order). */
  const inputLayout = createMemo(() => layoutInputRows(fields()));

  /** Field ids whose value differs from the Pine declaration default. */
  const changedIds = createMemo(() => {
    const set = new Set<string>();
    for (const f of fields()) {
      if (!sameInputValue(f.value ?? f.default, f.default)) set.add(f.id);
    }
    return set;
  });

  const changedCount = () => changedIds().size;

  const inputCount = () => fields().length;

  const matchesQuery = (f: ScriptInputDef, q: string) => {
    const hay = `${f.title} ${f.id} ${f.type}`.toLowerCase();
    return hay.includes(q);
  };

  /** Layout filtered by the search (an inline row stays when any field matches). */
  const visibleLayout = createMemo(() => {
    const q = query().trim().toLowerCase();
    if (!q) return inputLayout();
    return inputLayout()
      .map((section) => {
        const rows = section.rows.filter((row) =>
          row.kind === 'inline'
            ? row.fields.some((f) => matchesQuery(f, q))
            : matchesQuery(row.field, q),
        );
        return { ...section, rows };
      })
      .filter((section) => section.rows.length > 0);
  });

  /** Copy every input as `Label = value` lines (a shareable snapshot). */
  const onCopyInputs = () => {
    const lines = fields().map((f) => `${f.title || f.id} = ${String(f.value ?? f.default ?? '')}`);
    if (!lines.length) return;
    void copyToClipboard(lines.join('\n')).then((ok) => {
      if (!ok) return;
      setCopied(true);
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => setCopied(false), 1200);
    });
  };

  const strategyGroups = createMemo(() => {
    const map = new Map<string, StrategyPropDef[]>();
    for (const f of strategyFields()) {
      const g = f.group || 'Properties';
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(f);
    }
    return [...map.entries()];
  });

  const setFieldValue = (id: string, value: unknown) => {
    setFields((list) => list.map((f) => (f.id === id ? { ...f, value } : f)));
  };

  const setStrategyFieldValue = (id: string, value: unknown) => {
    strategyUserEdited.add(id);
    if (id === 'margin_long' || id === 'margin_short') {
      // PYNE honors per-side % only when leverage is not re-persisted.
      strategyUserEdited.delete('leverage');
    }
    setStrategyFields((list) => {
      const next = list.map((f) => (f.id === id ? { ...f, value } : f));
      if (id === 'leverage') {
        const lev = Number(value);
        if (Number.isFinite(lev) && lev >= 1) {
          const margin = 100 / lev;
          return next.map((f) =>
            (f.id === 'margin_long' || f.id === 'margin_short') && !strategyUserEdited.has(f.id)
              ? { ...f, value: margin }
              : f,
          );
        }
      }
      if (id === 'margin_long' || id === 'margin_short') {
        const n = Number(value);
        if (Number.isFinite(n) && n > 0) {
          const lev = Math.max(1, 100 / n);
          return next.map((f) => (f.id === 'leverage' ? { ...f, value: lev } : f));
        }
      }
      return next;
    });
  };

  const onApply = async (andRun: boolean) => {
    const t = untrack(() => targetMeta());
    if (!t) return;
    const overrides = overridesFromDefs(fields());
    const stratOverrides = showStrategyTab()
      ? dirtyStrategyOverrides(strategyFields(), strategyUserEdited)
      : {};
    if (t.kind === 'indicator' && t.id) {
      setIndicatorInputValues(t.id, overrides);
      if (showStrategyTab()) setIndicatorStrategyProps(t.id, stratOverrides);
    } else {
      setEditorInputValues(overrides);
      if (showStrategyTab()) setEditorStrategyProps(stratOverrides);
    }
    const hasBars = Array.isArray(store.bars) && store.bars.length > 0;
    const applied = t.kind === 'indicator' && !!t.id;
    const live = !!store.live?.active;
    const silentSave = !andRun && hasBars && (applied || live) && !!String(t.code || '').trim();
    if (!andRun && !silentSave) {
      closeScriptSettings();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const id = t.kind === 'indicator' ? t.id : undefined;
      const code = t.kind === 'editor' ? untrack(() => loadEditorDoc() || t.code) : t.code;
      await runAndApply(code, id, {
        inputs: overrides,
        strategyProps: stratOverrides,
        ...(andRun ? {} : { silent: true, openResults: false }),
      });
      closeScriptSettings();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const onReset = () => {
    if (tab() === 'strategy') {
      strategyUserEdited = new Set();
      setStrategyFields((list) => list.map((f) => ({ ...f, value: f.default })));
    } else {
      setFields((list) => list.map((f) => ({ ...f, value: f.default })));
    }
  };

  const canReset = () => (tab() === 'strategy' ? strategyFields().length > 0 : fields().length > 0);

  return (
    <Modal
      open={open()}
      onClose={() => closeScriptSettings()}
      title="Script settings"
      titleId="axis-script-settings-title"
      hintClass="sc-hint truncate"
      hint={
        <>
          {targetMeta()?.name || 'Script'}
          {showStrategyTab() ? ' · inputs & strategy properties' : ' · input parameters'}
        </>
      }
      class="w-[min(520px,calc(100vw-2*var(--ui-dialog-margin)))]"
      testId="axis-script-settings"
      footer={
        <>
          <button
            type="button"
            class="sc-btn sc-btn-ghost"
            onClick={onReset}
            disabled={!canReset() || busy()}
          >
            Reset
          </button>
          <div class="flex-1" />
          <button
            type="button"
            class="sc-btn sc-btn-ghost"
            onClick={() => closeScriptSettings()}
            disabled={busy()}
          >
            Cancel
          </button>
          <button
            type="button"
            class="sc-btn"
            onClick={() => void onApply(false)}
            disabled={busy()}
          >
            Save
          </button>
          <button
            type="button"
            class="sc-btn sc-btn-primary"
            onClick={() => void onApply(true)}
            disabled={busy() || !targetMeta()?.code?.trim()}
            data-testid="axis-script-settings-apply"
          >
            <Show when={busy()} fallback={<Icons.play />}>
              <Spinner />
            </Show>
            Apply &amp; run
          </button>
        </>
      }
      aboveBody={
        <div class="ss-top px-4 pt-2" data-testid="axis-script-settings-top">
          <div class="flex items-center gap-1.5">
            <StudioInput
              class="ss-search flex-1"
              icon={<Icons.search size={12} />}
              kbd="/"
              placeholder="Filter inputs"
              ariaLabel="Filter script inputs"
              value={query()}
              onInput={(v) => setQuery(v)}
              onEscape={() => {
                setQuery('');
                document
                  .querySelector<HTMLInputElement>('[data-testid="axis-script-settings-search"]')
                  ?.blur();
              }}
              testId="axis-script-settings-search"
            />
            <button
              type="button"
              class={`sc-btn sc-btn-ghost ${copied() ? 'ss-copied' : ''}`}
              title="Copy all input values"
              aria-label="Copy all input values"
              onClick={onCopyInputs}
              disabled={fields().length === 0 || busy()}
            >
              <Show when={copied()} fallback={<Icons.copy size={12} />}>
                <Icons.check size={12} />
              </Show>
            </button>
          </div>
          <Show when={inputCount() > 0}>
            <div class="text-[10px] text-text-faint" data-testid="axis-script-settings-summary">
              {inputCount()} input{inputCount() === 1 ? '' : 's'}
              <Show when={changedCount() > 0}>
                {' '}
                · <span class="text-[color:var(--color-warning)]">{changedCount()} changed</span>
              </Show>
            </div>
          </Show>
          <Show when={showStrategyTab()}>
            <div class="sc-chip-row" role="tablist" aria-label="Script settings tabs">
              <button
                type="button"
                role="tab"
                aria-selected={(tab() === 'inputs') ? 'true' : 'false'}
                class={`sc-chip ${tab() === 'inputs' ? 'is-active' : ''}`}
                onClick={() => setTab('inputs')}
                data-testid="axis-script-settings-tab-inputs"
              >
                Inputs
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={(tab() === 'strategy') ? 'true' : 'false'}
                class={`sc-chip ${tab() === 'strategy' ? 'is-active' : ''}`}
                onClick={() => setTab('strategy')}
                data-testid="axis-script-settings-tab-strategy"
              >
                Properties
              </button>
            </div>
          </Show>
        </div>
      }
    >
      <Show when={tab() === 'inputs' || !showStrategyTab()}>
        <Show
          when={fields().length > 0}
          fallback={
            <div class="text-[12px] text-text-dim leading-relaxed">
              No <code class="text-accent">input.*</code> declarations found in this script. Add
              e.g. <code class="text-text-faint">length = input.int(14, "Length")</code>.
              <Show when={showStrategyTab()}>
                <span>
                  {' '}
                  Strategy broker settings are under the{' '}
                  <strong class="text-text">Properties</strong> tab.
                </span>
              </Show>
            </div>
          }
        >
          <Show
            when={visibleLayout().length > 0}
            fallback={
              <div class="ss-nomatch" data-testid="axis-script-settings-nomatch">
                <Icons.search size={14} />
                <span>
                  No inputs match <strong class="text-text">“{query()}”</strong>
                </span>
                <button type="button" class="sc-btn sc-btn-ghost" onClick={() => setQuery('')}>
                  Clear filter
                </button>
              </div>
            }
          >
            <For each={visibleLayout()}>
              {(section) => (
                <GroupSection
                  group={section.group}
                  rows={section.rows}
                  allFields={fields()}
                  optionLabels={sourceLabels()}
                  changedIds={changedIds()}
                  collapsed={collapsedGroups().includes(section.group)}
                  onToggle={() =>
                    setCollapsedGroups(toggleCollapsedGroup(section.group, collapsedGroups()))
                  }
                  onChange={setFieldValue}
                />
              )}
            </For>
          </Show>
        </Show>
      </Show>

      <Show when={tab() === 'strategy' && showStrategyTab()}>
        <div
          role="tabpanel"
          aria-label="Strategy properties"
          class="flex flex-col gap-3"
          data-testid="axis-script-settings-strategy"
        >
          <p class="text-[11px] text-text-dim leading-relaxed m-0">
            Broker settings for this <code class="text-accent">strategy()</code> — capital, order
            size, commission, and leverage / margin. Applied on run without rewriting your editor
            buffer. Execution checkboxes are kept for TV-shaped scripts; PYNE does not implement
            calc_on_order_fills / calc_on_every_tick.
          </p>
          <For each={strategyGroups()}>
            {([group, items]) => (
              <div class="flex flex-col gap-2">
                <div class="text-[10px] uppercase tracking-wider text-text-dim font-semibold">
                  {group}
                </div>
                <For each={items}>
                  {(field) => (
                    <StrategyField
                      field={field}
                      onChange={(v) => setStrategyFieldValue(field.id, v)}
                    />
                  )}
                </For>
              </div>
            )}
          </For>
        </div>
      </Show>

      <Show when={error()}>
        <div class="text-[11px] text-red border border-red/40 bg-red/10 px-2 py-1.5">{error()}</div>
      </Show>
    </Modal>
  );
};

/** One collapsible Pine `group=` section with live counts and a changed rail. */
const GroupSection: Component<{
  group: string;
  rows: InputFormRow[];
  allFields: ScriptInputDef[];
  optionLabels: Record<string, string>;
  changedIds: ReadonlySet<string>;
  collapsed: boolean;
  onToggle: () => void;
  onChange: (id: string, v: unknown) => void;
}> = (props) => {
  const changed = () =>
    props.rows.reduce(
      (n, row) =>
        n +
        (row.kind === 'inline'
          ? row.fields.filter((f) => props.changedIds.has(f.id)).length
          : props.changedIds.has(row.field.id)
            ? 1
            : 0),
      0,
    );
  const count = () =>
    props.rows.reduce((n, row) => n + (row.kind === 'inline' ? row.fields.length : 1), 0);
  return (
    <section
      class="ss-group"
      data-input-group={props.group}
      data-collapsed={props.collapsed ? 'true' : undefined}
      data-modified={changed() > 0 ? 'true' : undefined}
    >
      <button
        type="button"
        class="ss-group-head"
        aria-expanded={(!props.collapsed) ? 'true' : 'false'}
        onClick={() => props.onToggle()}
        data-testid={`axis-script-settings-group-${props.group}`}
      >
        <span class="ss-group-chevron">
          <Icons.chevronDown size={11} />
        </span>
        <span class="ss-group-title">{props.group}</span>
        <span class="ss-group-count">
          <Show when={changed() > 0}>
            <span class="ss-group-changed">{changed()} changed</span>
          </Show>
          <span>{count()}</span>
        </span>
      </button>
      <Show when={!props.collapsed}>
        <div class="ss-group-body">
          <For each={props.rows}>
            {(row) => (
              <InputFormRowView
                row={row}
                allFields={props.allFields}
                optionLabels={props.optionLabels}
                changedIds={props.changedIds}
                onChange={props.onChange}
              />
            )}
          </For>
        </div>
      </Show>
    </section>
  );
};

/** Renders one layout row (single field or Pine `inline=` cluster). */
const InputFormRowView: Component<{
  row: InputFormRow;
  allFields: ScriptInputDef[];
  optionLabels: Record<string, string>;
  changedIds: ReadonlySet<string>;
  onChange: (id: string, v: unknown) => void;
}> = (props) => {
  const changed = (f: ScriptInputDef) => props.changedIds.has(f.id);
  const reset = (f: ScriptInputDef) => props.onChange(f.id, f.default);
  return (
    <Show
      when={props.row.kind === 'inline' ? props.row : false}
      fallback={
        <Show when={props.row.kind === 'single' ? props.row.field : false}>
          {(field) => (
            <InputField
              field={field()}
              allFields={props.allFields}
              optionLabels={props.optionLabels}
              modified={changed(field())}
              onReset={() => reset(field())}
              onChange={(v) => props.onChange(field().id, v)}
            />
          )}
        </Show>
      }
    >
      {(row) => (
        <div class="sc-input-inline-row" data-inline={row().key}>
          <For each={row().fields}>
            {(field) => (
              <InputField
                field={field}
                allFields={props.allFields}
                compact
                optionLabels={props.optionLabels}
                modified={changed(field)}
                onReset={() => reset(field)}
                onChange={(v) => props.onChange(field.id, v)}
              />
            )}
          </For>
        </div>
      )}
    </Show>
  );
};

const InputField: Component<{
  field: ScriptInputDef;
  onChange: (v: unknown) => void;
  /** Full form list — resolves Pine `active=<ident>`. */
  allFields?: ScriptInputDef[];
  /** Tighter layout inside an `inline` row. */
  compact?: boolean;
  /** Optional display labels for option values (cross-indicator sources). */
  optionLabels?: Record<string, string>;
  /** Value differs from the Pine default (amber dot + reset affordance). */
  modified?: boolean;
  /** Restore the Pine declaration default. */
  onReset?: () => void;
}> = (props) => {
  const id = () => `axis-in-${props.field.id}`;
  const t = () => props.field.type;
  const val = () => props.field.value ?? props.field.default;
  const optLabel = (opt: string) => {
    const fromField = props.field.optionLabels?.[opt];
    if (fromField) return fromField;
    const fromPlot = props.optionLabels?.[opt];
    if (fromPlot) return fromPlot;
    if (t() === 'enum') {
      const bits = String(opt).split('.');
      return bits[bits.length - 1] || opt;
    }
    return opt;
  };
  const enabled = () => isInputActive(props.field, props.allFields || [props.field]);
  const tip = () => props.field.tooltip || undefined;
  const showTitle = () => Boolean(props.field.title?.trim());

  // Local drafts so parent re-renders do not clobber caret while focused
  const [, setNumDraft] = createSignal<string | null>(null);
  const [textDraft, setTextDraft] = createSignal<string | null>(null);
  const [numFocused, setNumFocused] = createSignal(false);
  const [textFocused, setTextFocused] = createSignal(false);

  // When not focused, sync display from parent (reset / external update)
  createTrackedEffect(() => {
    void props.field.value;
    void props.field.default;
    if (!numFocused()) setNumDraft(null);
    if (!textFocused()) setTextDraft(null);
  });

  const textDisplay = () => {
    if (textFocused() && textDraft() != null) return textDraft()!;
    return String(val() ?? '');
  };

  const commitNumber = (raw: string) => {
    if (raw.trim() === '') {
      props.onChange(props.field.default);
      return;
    }
    const n = t() === 'int' ? parseInt(raw, 10) : parseFloat(raw);
    props.onChange(Number.isFinite(n) ? n : props.field.default);
  };

  return (
    <div
      class={`sc-field ${props.compact ? 'sc-field-inline' : ''} ${enabled() ? '' : 'is-disabled'}`}
      data-input-id={props.field.id}
      data-inline={props.field.inline ? 'true' : undefined}
      aria-disabled={(!enabled() || undefined) ? 'true' : 'false'}
    >
      <Show when={showTitle() || tip()}>
        <div class="ss-field-row">
          <Show when={props.modified}>
            <span
              class="ss-field-modified"
              title="Changed from the Pine default"
              data-testid={`axis-in-modified-${props.field.id}`}
            />
          </Show>
          <label class="sc-field-label text-[11px] text-text-dim" for={id()}>
            <span class="sc-field-title">{props.field.title || '\u00a0'}</span>
            <Show when={tip()}>
              <span class="sc-field-tooltip" title={tip()} data-tooltip={tip()}>
                ?
              </span>
            </Show>
          </label>
          <Show when={props.modified && props.onReset}>
            <button
              type="button"
              class="ss-field-reset"
              title={`Reset ${props.field.title || 'input'} to Pine default`}
              aria-label={`Reset ${props.field.title || props.field.id} to Pine default`}
              onClick={() => props.onReset?.()}
            >
              <Icons.refresh size={11} />
            </button>
          </Show>
        </div>
      </Show>
      <Show when={t() === 'bool'}>
        <label
          class={`inline-flex items-center gap-2 text-[12px] text-text ${enabled() ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
        >
          <input
            id={id()}
            type="checkbox"
            class="accent-[var(--color-accent)]"
            checked={!!val()}
            disabled={!enabled()}
            onChange={(e) => props.onChange(e.currentTarget.checked)}
          />
          {val() ? 'On' : 'Off'}
        </label>
      </Show>
      <Show when={t() === 'int' || t() === 'float' || t() === 'price'}>
        <StudioInput
          id={id()}
          type="number"
          mono
          compact={props.compact}
          value={val() == null ? '' : String(val())}
          min={props.field.min ?? undefined}
          max={props.field.max ?? undefined}
          step={props.field.step ?? (t() === 'int' ? 1 : 'any')}
          disabled={!enabled()}
          ariaLabel={props.field.title || undefined}
          onChange={(v) => enabled() && commitNumber(v)}
          onBlur={(v) => {
            if (enabled()) commitNumber(v);
            setNumFocused(false);
            setNumDraft(null);
          }}
          onEnter={(v) => enabled() && commitNumber(v)}
        />
      </Show>
      <Show when={t() === 'color'}>
        <div class="flex gap-2 items-center">
          <input
            id={id()}
            type="color"
            class="h-8 w-10 border border-border bg-bg-elev cursor-pointer p-0 rounded-[var(--radius-input)]"
            value={toHexColor(val())}
            disabled={!enabled()}
            onInput={(e) => {
              if (enabled()) props.onChange(e.currentTarget.value);
            }}
          />
          <StudioInput
            class="flex-1"
            mono
            value={textDisplay()}
            disabled={!enabled()}
            clearable={false}
            ariaLabel={`${props.field.title || 'Color'} hex value`}
            onInput={(v) => {
              if (!enabled()) return;
              setTextDraft(v);
              props.onChange(v);
            }}
            onFocus={() => setTextFocused(true)}
            onBlur={() => {
              setTextFocused(false);
              setTextDraft(null);
            }}
          />
        </div>
      </Show>
      <Show
        when={
          (t() === 'string' || t() === 'enum' || t() === 'source' || t() === 'timeframe') &&
          props.field.options?.length
        }
      >
        <select
          id={id()}
          class="sc-input w-full"
          value={String(val() ?? '')}
          disabled={!enabled()}
          onChange={(e) => {
            if (enabled()) props.onChange(e.currentTarget.value);
          }}
        >
          <For each={props.field.options}>
            {(opt) => <option value={opt}>{optLabel(opt)}</option>}
          </For>
        </select>
      </Show>
      <Show
        when={
          (t() === 'string' ||
            t() === 'symbol' ||
            t() === 'session' ||
            t() === 'text' ||
            t() === 'unknown' ||
            t() === 'source' ||
            t() === 'timeframe' ||
            t() === 'enum') &&
          !props.field.options?.length
        }
      >
        <Show
          when={t() === 'text'}
          fallback={
            <StudioInput
              id={id()}
              mono={t() !== 'string'}
              compact={props.compact}
              value={String(val() ?? '')}
              placeholder={t() === 'timeframe' ? 'e.g. 1D / 240' : undefined}
              disabled={!enabled()}
              ariaLabel={props.field.title || undefined}
              onInput={(v) => {
                if (!enabled()) return;
                setTextDraft(v);
                props.onChange(v);
              }}
              onFocus={() => setTextFocused(true)}
              onBlur={() => {
                setTextFocused(false);
                setTextDraft(null);
              }}
            />
          }
        >
          <textarea
            id={id()}
            class="sc-input w-full min-h-[4.5rem] resize-y font-mono text-[11px]"
            value={textDisplay()}
            disabled={!enabled()}
            rows={3}
            onFocus={(e) => {
              setTextFocused(true);
              setTextDraft(e.currentTarget.value);
            }}
            onInput={(e) => {
              if (!enabled()) return;
              setTextDraft(e.currentTarget.value);
              props.onChange(e.currentTarget.value);
            }}
            onBlur={() => {
              setTextFocused(false);
              setTextDraft(null);
            }}
          />
        </Show>
      </Show>
    </div>
  );
};

const StrategyField: Component<{
  field: StrategyPropDef;
  onChange: (v: unknown) => void;
}> = (props) => {
  const id = () => `axis-sp-${props.field.id}`;
  const t = () => props.field.type;
  const val = () => props.field.value ?? props.field.default;

  /** Unit lives in the suffix, not the label (Storybook guidance). */
  const suffix = () => {
    switch (props.field.id) {
      case 'margin_long':
      case 'margin_short':
        return '%';
      case 'leverage':
        return '×';
      case 'slippage':
        return 'ticks';
      default:
        return undefined;
    }
  };

  const [numDraft, setNumDraft] = createSignal<string | null>(null);
  const [textDraft, setTextDraft] = createSignal<string | null>(null);
  const [numFocused, setNumFocused] = createSignal(false);
  const [textFocused, setTextFocused] = createSignal(false);

  createTrackedEffect(() => {
    void props.field.value;
    void props.field.default;
    if (!numFocused()) setNumDraft(null);
    if (!textFocused()) setTextDraft(null);
  });

  const numDisplay = () => {
    if (numFocused() && numDraft() != null) return numDraft()!;
    const v = val();
    return v == null ? '' : String(v);
  };

  const textDisplay = () => {
    if (textFocused() && textDraft() != null) return textDraft()!;
    return String(val() ?? '');
  };

  const commitNumber = (raw: string) => {
    if (raw.trim() === '') {
      props.onChange(props.field.default);
      return;
    }
    const n = t() === 'int' ? parseInt(raw, 10) : parseFloat(raw);
    props.onChange(Number.isFinite(n) ? n : props.field.default);
  };

  const enumLabel = (opt: string) => {
    // strategy.percent_of_equity → percent of equity
    const bare = opt.replace(/^strategy\.(commission\.)?/, '');
    return bare.replace(/_/g, ' ');
  };

  return (
    <div class="sc-field" data-strategy-prop={props.field.id}>
      <label class="text-[11px] text-text-dim" for={id()} title={props.field.tooltip || undefined}>
        {props.field.title}
        <Show when={props.field.tooltip}>
          <span class="text-text-faint ml-1" title={props.field.tooltip!}>
            ⓘ
          </span>
        </Show>
      </label>
      <Show when={t() === 'bool'}>
        <label class="inline-flex items-center gap-2 text-[12px] text-text cursor-pointer">
          <input
            id={id()}
            type="checkbox"
            class="accent-[var(--color-accent)]"
            checked={!!val()}
            onChange={(e) => props.onChange(e.currentTarget.checked)}
          />
          {val() ? 'On' : 'Off'}
        </label>
      </Show>
      <Show when={t() === 'int' || t() === 'float'}>
        <StudioInput
          id={id()}
          type="number"
          mono
          value={numDisplay()}
          min={props.field.min ?? undefined}
          max={props.field.max ?? undefined}
          step={props.field.step ?? (t() === 'int' ? 1 : 'any')}
          suffix={suffix()}
          ariaLabel={props.field.title || undefined}
          onInput={(v) => {
            setNumDraft(v);
            const n = t() === 'int' ? parseInt(v, 10) : parseFloat(v);
            if (v.trim() !== '' && Number.isFinite(n)) props.onChange(n);
          }}
          onChange={(v) => commitNumber(v)}
          onBlur={(v) => {
            commitNumber(v);
            setNumFocused(false);
            setNumDraft(null);
          }}
          onEnter={(v) => commitNumber(v)}
        />
      </Show>
      <Show when={t() === 'enum' && props.field.options?.length}>
        <select
          id={id()}
          class="sc-input w-full"
          value={String(val() ?? '')}
          onChange={(e) => props.onChange(e.currentTarget.value)}
        >
          <For each={props.field.options}>
            {(opt) => <option value={opt}>{enumLabel(opt)}</option>}
          </For>
        </select>
      </Show>
      <Show when={t() === 'string'}>
        <StudioInput
          id={id()}
          value={textDisplay()}
          ariaLabel={props.field.title || undefined}
          onInput={(v) => {
            setTextDraft(v);
            props.onChange(v);
          }}
          onFocus={() => setTextFocused(true)}
          onBlur={() => {
            setTextFocused(false);
            setTextDraft(null);
          }}
        />
      </Show>
    </div>
  );
};

/**
 * Persist only values that differ from declaration defaults, minus
 * auto-mirrored leverage↔margin siblings the user did not edit.
 */
function dirtyStrategyOverrides(
  fields: StrategyPropDef[],
  edited: ReadonlySet<string>,
): Record<string, unknown> {
  const fromDefs = strategyOverridesFromDefs(fields);
  if (!edited.size) return fromDefs;
  const bag: Record<string, unknown> = {};
  const dropLeverage = edited.has('margin_long') || edited.has('margin_short');
  const keys = new Set([...Object.keys(fromDefs), ...edited]);
  for (const k of keys) {
    if (dropLeverage && k === 'leverage') continue;
    if (edited.has('leverage') && (k === 'margin_long' || k === 'margin_short') && !edited.has(k)) {
      continue;
    }
    if (Object.hasOwn(fromDefs, k)) bag[k] = fromDefs[k];
  }
  return bag;
}

function toHexColor(v: unknown): string {
  // Fallback is the void accent (#8B9CFF, index.css @theme), not a legacy indigo.
  const s = String(v ?? '#8B9CFF');
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s;
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    const r = s[1];
    const g = s[2];
    const b = s[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return '#8B9CFF';
}

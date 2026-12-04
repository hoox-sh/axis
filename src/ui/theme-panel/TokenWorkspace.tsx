// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Token workspace — group navigator, search, and typed token editors.
 *
 * All catalog fields stay mounted so search can reveal any group without
 * remounting its controls; only the active / matching panels are visible.
 *
 * @module ui/theme-panel/TokenWorkspace
 */

import { For, Show, createMemo, createSignal } from 'solid-js';
import { resetChartThemeGroup, store } from '../../store';
import { THEME_GROUPS, tokensForGroup, type ThemeGroupId, type ThemeTokenDef } from '../../theme';
import { Icons } from '../icons';
import { AppButton, StudioEmpty, StudioInput } from '../studio';
import { TokenField } from './TokenField';
import { GROUP_ICONS } from './theme-meta';

const GROUPS = THEME_GROUPS.map((group) => ({
  ...group,
  defs: tokensForGroup(group.id),
})).filter((group) => group.defs.length > 0);

function groupLead(id: ThemeGroupId, description?: string): string {
  if (id === 'bar') {
    return 'Body, border, wick, fill, and thickness. Bar palettes can also be saved on their own.';
  }
  if (id === 'chart') {
    return 'Canvas surfaces. Pine aliases: chart.color_background / chart.color_foreground.';
  }
  if (id === 'ui') {
    return 'Accent and signal colors bridged into the product chrome.';
  }
  return description ?? '';
}

function matches(def: ThemeTokenDef, query: string): boolean {
  const haystack = [def.key, def.label, def.description ?? '', def.pine ?? '']
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
}

export function TokenWorkspace(): JSX.Element {
  const [activeGroup, setActiveGroup] = createSignal<ThemeGroupId>('chart');
  const [query, setQuery] = createSignal('');
  const overrides = createMemo(() => store.chartTheme?.overrides ?? {});

  const overrideCount = (group: ThemeGroupId) => {
    const bag = overrides();
    return (
      GROUPS.find((item) => item.id === group)?.defs.reduce(
        (count, def) => count + (def.key in bag ? 1 : 0),
        0,
      ) ?? 0
    );
  };

  const searchHits = createMemo(() => {
    const q = query().trim().toLowerCase();
    if (!q) return null;
    const hits = new Set<string>();
    for (const group of GROUPS) {
      for (const def of group.defs) {
        if (matches(def, q)) hits.add(def.key);
      }
    }
    return hits;
  });

  const panelVisible = (group: ThemeGroupId) => {
    const hits = searchHits();
    if (hits)
      return GROUPS.find((item) => item.id === group)?.defs.some((def) => hits.has(def.key));
    return activeGroup() === group;
  };

  const fieldVisible = (key: string) => {
    const hits = searchHits();
    return !hits || hits.has(key);
  };

  const selectGroup = (id: ThemeGroupId, focus = false) => {
    setQuery('');
    setActiveGroup(id);
    if (!focus) return;
    queueMicrotask(() => {
      document.getElementById(`axis-theme-group-tab-${id}`)?.focus();
    });
  };

  const onGroupKeyDown = (e: KeyboardEvent) => {
    const ids = GROUPS.map((group) => group.id);
    const current = ids.indexOf(activeGroup());
    if (current < 0) return;
    let next = current;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (current + 1) % ids.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft')
      next = (current - 1 + ids.length) % ids.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = ids.length - 1;
    else return;
    e.preventDefault();
    const id = ids[next];
    if (id) selectGroup(id, true);
  };

  const totalOverrides = () => Object.keys(overrides()).length;
  const emptySearch = () => searchHits()?.size === 0;

  return (
    <section class="ax-theme-card ax-theme-tokens" data-testid="axis-theme-tokens">
      <header class="ax-theme-card-head">
        <div class="ax-theme-card-copy">
          <p class="ax-theme-eyebrow">
            <Icons.inputs size={12} /> Fine tune
          </p>
          <h3 class="ax-theme-card-title">Chart tokens</h3>
          <p class="ax-theme-card-lead">
            Every editable chart and chrome token, grouped by surface. Overrides stay local to this
            theme.
          </p>
        </div>
        <div class="ax-theme-token-head-actions">
          <span class="ax-theme-count-chip">
            {totalOverrides()} override{totalOverrides() === 1 ? '' : 's'}
          </span>
          <StudioInput
            type="search"
            value={query()}
            placeholder="Search tokens…"
            ariaLabel="Search theme tokens"
            icon={<Icons.search size={12} />}
            testId="axis-theme-token-search"
            clearable
            onInput={setQuery}
          />
        </div>
      </header>

      <div class="ax-theme-token-layout">
        <div
          class="ax-theme-group-rail"
          role="tablist"
          aria-label="Theme token groups"
          onKeyDown={onGroupKeyDown}
        >
          <For each={GROUPS}>
            {(group) => {
              const Icon = GROUP_ICONS[group.id];
              const count = () => overrideCount(group.id);
              return (
                <button
                  type="button"
                  role="tab"
                  id={`axis-theme-group-tab-${group.id}`}
                  aria-selected={activeGroup() === group.id && !searchHits() ? 'true' : 'false'}
                  aria-controls={`axis-theme-group-panel-${group.id}`}
                  tabindex={activeGroup() === group.id && !searchHits() ? 0 : -1}
                  class={[
                    'ax-theme-group-tab',
                    { 'is-active': activeGroup() === group.id && !searchHits() },
                  ]}
                  data-testid={`axis-theme-group-tab-${group.id}`}
                  onClick={() => {
                    selectGroup(group.id);
                  }}
                >
                  <Icon size={14} />
                  <span class="ax-theme-group-label">{group.label}</span>
                  <span class="ax-theme-group-count">{group.defs.length}</span>
                  <Show when={count() > 0}>
                    <span class="ax-theme-group-overrides" title={`${count()} overrides`}>
                      {count()}
                    </span>
                  </Show>
                </button>
              );
            }}
          </For>
        </div>

        <div class="ax-theme-token-panels">
          <Show when={emptySearch()}>
            <StudioEmpty>
              No tokens match “{query().trim()}”. Try a color, group, or Pine key.
            </StudioEmpty>
          </Show>
          <For each={GROUPS}>
            {(group) => (
              <section
                class="ax-theme-token-panel"
                id={`axis-theme-group-panel-${group.id}`}
                role="tabpanel"
                aria-labelledby={`axis-theme-group-tab-${group.id}`}
                hidden={!panelVisible(group.id)}
              >
                <header class="ax-theme-token-panel-head">
                  <div>
                    <h4 class="ax-theme-token-panel-title">{group.label}</h4>
                    <p class="ax-theme-token-panel-lead">
                      {groupLead(group.id, group.description)}
                    </p>
                  </div>
                  <AppButton
                    design="soft"
                    tone="ghost"
                    size="sm"
                    testId={`axis-theme-reset-group-${group.id}`}
                    title={`Reset ${group.label} overrides to the preset`}
                    disabled={overrideCount(group.id) === 0}
                    onClick={() => resetChartThemeGroup(group.id)}
                  >
                    <Icons.reset size={12} /> Reset group
                  </AppButton>
                </header>
                <div class="ax-theme-token-grid">
                  <For each={group.defs}>
                    {(def) => <TokenField def={def} hidden={!fieldVisible(def.key)} />}
                  </For>
                </div>
              </section>
            )}
          </For>
        </div>
      </div>
    </section>
  );
}

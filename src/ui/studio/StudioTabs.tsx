// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Segmented tabs for in-page sections (Settings, Plugins, Data, Results).
 *
 * Composed from the solid-ui-style Tabs parts in `./kit/solid/tabs` over the
 * UI SDK tabs primitive: roving focus, Arrow/Home/End and selection come from
 * the primitive; the segmented `.axis-engine-switch` grammar keeps 28px cells,
 * inner hairlines and a footprint-stable accent active state (no underline).
 *
 * @module ui/studio/StudioTabs
 */

import { For, Show, createMemo } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Tabs, TabsList, TabsTrigger } from '../kit/solid/tabs';

/**
 * Segmented tab strip for in-page sections with roving focus: Arrow/Home/End
 * move selection and focus the newly selected tab.
 *
 * @param props - Tab list, selected id, change handler, a11y label, and DOM id prefix.
 * @returns A `role="tablist"` element with one `role="tab"` button per entry.
 */
export function StudioTabs<T extends string>(props: {
  tabs: Array<{ id: T; label: string; hint?: string; group?: string }>;
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  idPrefix: string;
  testId?: string;
}): JSX.Element {
  const activeHint = createMemo(() => props.tabs.find((t) => t.id === props.value)?.hint);
  const clusters = createMemo(() => {
    const out: Array<{ group?: string; tabs: Array<{ id: T; label: string; hint?: string }> }> = [];
    for (const tab of props.tabs) {
      const last = out[out.length - 1];
      if (last && last.group === tab.group) last.tabs.push(tab);
      else out.push({ group: tab.group, tabs: [tab] });
    }
    return out;
  });

  return (
    <div class="ax-tabs-bar">
      <Tabs
        id={props.idPrefix}
        value={props.value}
        onValueChange={(next) => {
          if (next != null && next !== props.value) props.onChange(next as T);
        }}
      >
        <div class="flex items-center px-[var(--ax-canvas-pad)] py-[var(--ui-space-8)]">
          <TabsList
            class="axis-engine-switch"
            aria-label={props.ariaLabel}
            data-testid={props.testId}
          >
            <For each={clusters()}>
              {(cluster, index) => (
                <>
                  <Show when={index() > 0}>
                    <span
                      class="w-px self-stretch my-[var(--ui-space-4)] bg-[var(--color-border)] shrink-0"
                      aria-hidden="true"
                    />
                  </Show>
                  <For each={cluster.tabs}>
                    {(t) => {
                      const selected = () => props.value === t.id;
                      return (
                        <TabsTrigger
                          value={t.id}
                          id={`${props.idPrefix}-tab-${t.id}`}
                          aria-controls={`${props.idPrefix}-panel-${t.id}`}
                          data-testid={`${props.idPrefix}-tab-${t.id}`}
                          data-state={selected() ? 'active' : 'inactive'}
                          class={selected() ? 'is-active' : undefined}
                          title={t.hint}
                        >
                          <span class="ax-tab-label">{t.label}</span>
                        </TabsTrigger>
                      );
                    }}
                  </For>
                </>
              )}
            </For>
          </TabsList>
        </div>
      </Tabs>
      <Show when={activeHint()}>
        <p class="ax-tabs-caption" data-testid={`${props.idPrefix}-tab-caption`}>
          {activeHint()}
        </p>
      </Show>
    </div>
  );
}

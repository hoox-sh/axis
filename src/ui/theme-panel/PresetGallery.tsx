// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Visual preset gallery — brand, boutique, and community packs.
 *
 * Cards paint a real miniature of the preset's token bag, so the picker reads
 * as a theme shelf rather than a row of text chips.
 *
 * @module ui/theme-panel/PresetGallery
 */

import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { setChartThemePreset, store } from '../../store';
import { resolveTokens } from '../../theme';
import { Icons } from '../icons';
import { StudioHint } from '../studio';
import { ThemeChartPreview } from './ThemePreview';
import {
  PRESETS,
  PRESET_BAND_LABEL,
  activePresetName,
  presetBand,
  presetDescription,
  type PresetBand,
} from './theme-meta';

type PresetFilter = 'all' | PresetBand;

const FILTERS: { id: PresetFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'brand', label: 'Brand' },
  { id: 'boutique', label: 'Boutique' },
  { id: 'community', label: 'Community' },
];

const BAND_COUNTS = PRESETS.reduce<Record<PresetBand, number>>(
  (counts, preset) => {
    counts[presetBand(preset)] += 1;
    return counts;
  },
  { brand: 0, boutique: 0, community: 0 },
);

export function PresetGallery(): JSX.Element {
  const [filter, setFilter] = createSignal<PresetFilter>('all');
  const presetId = () => store.chartTheme?.presetId ?? 'void-dark';
  const custom = () => presetId() === 'custom';
  const visible = createMemo(() =>
    filter() === 'all' ? PRESETS : PRESETS.filter((preset) => presetBand(preset) === filter()),
  );
  const customTokens = createMemo(() => resolveTokens(store.chartTheme));
  const activeLabel = () => activePresetName(presetId());
  let shelfEl: HTMLDivElement | undefined;

  // When the custom card appears at the head of the shelf, make sure the
  // previous scroll position does not hide the active state.
  createEffect(
    () => custom(),
    (isCustom) => {
      if (isCustom) shelfEl?.scrollTo?.({ left: 0, behavior: 'auto' });
    },
  );

  const focusFilter = (id: PresetFilter) => {
    setFilter(id);
    queueMicrotask(() => {
      const el = document.querySelector(`[data-theme-filter="${id}"]`) as HTMLButtonElement | null;
      el?.focus();
    });
  };

  const onFilterKeyDown = (e: KeyboardEvent) => {
    const ids = FILTERS.map((item) => item.id);
    const current = ids.indexOf(filter());
    if (current < 0) return;
    let next = current;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (current + 1) % ids.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      next = (current - 1 + ids.length) % ids.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = ids.length - 1;
    else return;
    e.preventDefault();
    const id = ids[next];
    if (id) focusFilter(id);
  };

  return (
    <section class="ax-theme-card ax-theme-presets" data-testid="axis-theme-presets">
      <header class="ax-theme-card-head">
        <div class="ax-theme-card-copy">
          <p class="ax-theme-eyebrow">
            <Icons.palette size={12} /> Start from a palette
          </p>
          <h3 class="ax-theme-card-title">Presets</h3>
          <p class="ax-theme-card-lead">
            A preset paints the whole chart. Edits after a pick become a custom mix on top of{' '}
            {activeLabel()}.
          </p>
        </div>
        <div
          class="ax-theme-filterbar"
          role="tablist"
          aria-label="Preset collections"
          onKeyDown={onFilterKeyDown}
        >
          <For each={FILTERS}>
            {(item) => {
              const count = item.id === 'all' ? PRESETS.length : BAND_COUNTS[item.id as PresetBand];
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter() === item.id ? 'true' : 'false'}
                  tabindex={filter() === item.id ? 0 : -1}
                  data-theme-filter={item.id}
                  class={['ax-theme-filter', { 'is-active': filter() === item.id }]}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                  <span class="ax-theme-filter-count">{count}</span>
                </button>
              );
            }}
          </For>
        </div>
      </header>

      {/* biome-ignore lint/a11y/useSemanticElements: fieldset would inject UA border/padding styles into the shelf */}
      <div class="ax-theme-preset-grid" role="group" aria-label="Chart theme presets" ref={shelfEl}>
        <Show when={custom() && filter() === 'all'}>
          <button
            type="button"
            class="ax-theme-preset-card is-custom is-selected"
            aria-pressed="true"
            data-testid="axis-theme-preset-custom"
            title="Custom overrides on the shell palette"
            onClick={() => undefined}
          >
            <span class="ax-theme-preset-thumb">
              <ThemeChartPreview tokens={customTokens()} compact />
            </span>
            <span class="ax-theme-preset-body">
              <span class="ax-theme-preset-name">Custom</span>
              <span class="ax-theme-preset-desc">Overrides on the active void palette</span>
              <span class="ax-theme-preset-meta">
                <span>Edited</span>
                <span>Live mix</span>
              </span>
            </span>
            <span class="ax-theme-preset-check" aria-hidden="true">
              <Icons.check size={12} />
            </span>
          </button>
        </Show>

        <For each={visible()}>
          {(preset) => {
            const selected = () => presetId() === preset.id;
            return (
              <button
                type="button"
                class={['ax-theme-preset-card', { 'is-selected': selected() }]}
                aria-pressed={selected() ? 'true' : 'false'}
                data-testid={`axis-theme-preset-${preset.id}`}
                title={presetDescription(preset)}
                onClick={() => setChartThemePreset(preset.id)}
              >
                <span class="ax-theme-preset-thumb">
                  <ThemeChartPreview tokens={preset.tokens} compact />
                </span>
                <span class="ax-theme-preset-body">
                  <span class="ax-theme-preset-name">{preset.name}</span>
                  <span class="ax-theme-preset-desc">{presetDescription(preset)}</span>
                  <span class="ax-theme-preset-meta">
                    <span class="ax-theme-preset-base">
                      {preset.base === 'light' ? <Icons.sun size={10} /> : <Icons.moon size={10} />}
                      {preset.base === 'light' ? 'Light' : 'Dark'}
                    </span>
                    <span>{PRESET_BAND_LABEL[presetBand(preset)]}</span>
                  </span>
                </span>
                <Show when={selected()}>
                  <span class="ax-theme-preset-check" aria-hidden="true">
                    <Icons.check size={12} />
                  </span>
                </Show>
              </button>
            );
          }}
        </For>
      </div>

      <StudioHint>
        Presets replace token overrides. Use Reset in the token editor to go back to the preset
        baseline without changing the preset.
      </StudioHint>
    </section>
  );
}

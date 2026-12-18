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
 * Chart layout menu — grid mode (1 / 2H / 2V / 4 / 6 / 8), one-click recipes, named save/load.
 *
 * @module ui/ChartLayoutMenu
 */

import { type Component, For, Show, createSignal, onSettled } from 'solid-js';
import {
  store,
  setChartGridMode,
  saveChartLayout,
  loadChartLayout,
  deleteChartLayout,
  applyShellLayout,
  isPanelOpen,
} from '../store';
import { CHART_GRID_MODES, type ChartGridMode } from '../chart/layout';
import { layoutCells, matchingSavedLayoutName } from '../chart/layout-glyph';
import { LAYOUT_RECIPES, applyLayoutRecipe, type LayoutRecipe } from '../chart/layout-recipes';
import { Icons } from './icons';
import { Button } from './kit';
import { Popover } from './Popover';
import { loadSymbolData } from '../data/load-symbol';
import { getSlotBars } from '../chart/chart-registry';
import { getDisplay } from './shortcuts/registry';
import type { ShortcutId } from './shortcuts/types';
import { cleanupCollector } from '../store/cleanup-collector';

const GRID_SHORTCUT_ID: Record<ChartGridMode, ShortcutId> = {
  '1': 'chart.layout-1',
  '2h': 'chart.layout-2h',
  '2v': 'chart.layout-2v',
  '4': 'chart.layout-4',
  '6': 'chart.layout-6',
  '8': 'chart.layout-8',
};

/** Compact topbar control for multi-chart layouts and named snapshots. */
export const ChartLayoutMenu: Component = (): JSX.Element => {
  const [open, setOpen] = createSignal(false);
  const [saveName, setSaveName] = createSignal('');
  let btnEl: HTMLButtonElement | undefined;

  const close = () => setOpen(false);

  onSettled(() => {
    const cleanups = cleanupCollector();
    // Auto-load when a slot is focused and has no bars yet
    const onSlot = (e: Event) => {
      const slotId = (e as CustomEvent).detail?.slotId as string | undefined;
      if (!slotId) return;
      if (getSlotBars(slotId).length) return;
      const slot = store.chartLayout?.slots?.find((s) => s.id === slotId);
      if (!slot) return;
      void loadSymbolData(slot.symbol, slot.interval, store.source);
    };
    window.addEventListener('axis-slot-activate', onSlot);
    cleanups.add(() => {
      window.removeEventListener('axis-slot-activate', onSlot);
    });
    return () => cleanups.dispose();
  });

  const mode = () => store.chartLayout?.mode || '1';
  const shellKind = () => {
    const watch = isPanelOpen('watchlist');
    const editor = isPanelOpen('editor');
    const logs = isPanelOpen('logs');
    if (!watch && !editor && !logs) return 'trader';
    if (watch && editor && logs) return 'operator';
    return 'custom';
  };
  const saved = () => store.savedLayouts || [];
  const matchedName = () => matchingSavedLayoutName(saved(), store.chartLayout);
  const gridTitle = (id: ChartGridMode, hint: string) => {
    const display = getDisplay(GRID_SHORTCUT_ID[id], store.shortcuts.overrides);
    return display ? `${hint} · ${display}` : hint;
  };

  const pickMode = (m: ChartGridMode) => {
    setChartGridMode(m);
    setOpen(false);
  };

  const pickRecipe = (recipe: LayoutRecipe) => {
    applyLayoutRecipe(recipe, {
      symbol: store.symbol,
      interval: store.interval,
      exchange: store.exchange,
      chartType: store.chartType,
    });
    setOpen(false);
    // Load bars for the focused slot (and empty siblings on focus)
    const slot = store.chartLayout?.slots?.find((s) => s.id === store.chartLayout.activeId);
    if (slot) void loadSymbolData(slot.symbol, slot.interval, store.source);
  };

  const onSave = () => {
    const name = saveName().trim() || `Layout ${new Date().toLocaleString()}`;
    saveChartLayout(name);
    setSaveName('');
  };

  const onLoad = (id: string) => {
    if (loadChartLayout(id)) {
      setOpen(false);
      // Load bars for active slot after layout restore
      const slot = store.chartLayout?.slots?.find((s) => s.id === store.chartLayout.activeId);
      if (slot) void loadSymbolData(slot.symbol, slot.interval, store.source);
    }
  };

  return (
    <div class="relative" data-testid="axis-chart-layout-menu">
      <button
        ref={btnEl}
        type="button"
        class={`sc-btn sc-btn-ghost ${open() ? 'is-active' : ''}`}
        title="Chart layouts — multi-chart grid and saved layouts"
        aria-expanded={open() ? 'true' : 'false'}
        aria-haspopup="menu"
        aria-pressed={open() ? 'true' : 'false'}
        data-testid="axis-btn-layouts"
        onClick={() => setOpen((o) => !o)}
      >
        <Icons.layers />
        <span class="hidden sm:inline">Layouts</span>
        <svg
          viewBox="0 0 14 14"
          width="14"
          height="14"
          aria-hidden="true"
          data-testid="axis-layout-glyph"
        >
          <For each={layoutCells(mode())}>
            {(cell) => (
              <rect x={cell.x} y={cell.y} width={cell.w} height={cell.h} fill="currentColor" />
            )}
          </For>
        </svg>
        <span class="font-mono text-[10px] opacity-80 ml-0.5">{mode()}</span>
        <Show when={matchedName()}>
          {(name) => (
            <span
              class="font-mono text-[10px] opacity-80 max-w-[7rem] truncate"
              data-testid="axis-layout-saved-match"
            >
              {name()}
            </span>
          )}
        </Show>
      </button>

      <Popover
        open={open()}
        anchor={btnEl}
        onClose={close}
        width={320}
        class="sc-popover w-[min(320px,calc(100vw-24px))] p-2 flex flex-col gap-2"
        role="menu"
        label="Chart layouts"
      >
        <div class="px-1 text-[11px] font-semibold uppercase tracking-wider text-text-faint">
          Workspace
        </div>
        <div class="grid grid-cols-2 gap-1">
          <button
            type="button"
            role="menuitem"
            class={`sc-btn py-1.5 text-[11px] ${shellKind() === 'trader' ? 'border-accent text-accent bg-accent/10' : ''}`}
            title="Chart and status. Watchlist, editor, and logs stay closed."
            data-testid="axis-layout-shell-trader"
            onClick={() => {
              applyShellLayout('trader');
              setOpen(false);
            }}
          >
            Trader
          </button>
          <button
            type="button"
            role="menuitem"
            class={`sc-btn py-1.5 text-[11px] ${shellKind() === 'operator' ? 'border-accent text-accent bg-accent/10' : ''}`}
            title="Watchlist, editor, and system logs around the chart."
            data-testid="axis-layout-shell-operator"
            onClick={() => {
              applyShellLayout('operator');
              setOpen(false);
            }}
          >
            Operator
          </button>
        </div>

        <div class="px-1 text-[11px] font-semibold uppercase tracking-wider text-text-faint">
          Grid
        </div>
        <div class="grid grid-cols-3 gap-1 sm:grid-cols-6">
          <For each={[...CHART_GRID_MODES]}>
            {(m) => (
              <button
                type="button"
                role="menuitem"
                class={`sc-btn py-2 text-[11px] font-mono ${
                  mode() === m.id ? 'border-accent text-accent bg-accent/10' : ''
                }`}
                title={gridTitle(m.id, m.hint)}
                data-testid={`axis-layout-mode-${m.id}`}
                onClick={() => pickMode(m.id)}
              >
                {m.label}
              </button>
            )}
          </For>
        </div>
        <p class="text-pretty px-1 text-[11px] leading-[1.4] text-text-faint">
          Click a chart to focus it. Topbar symbol / Load / Run apply to the active chart.
        </p>

        <div class="border-t border-border-soft pt-2 mt-0.5">
          <div class="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wider text-text-faint">
            Recipes
          </div>
          <div class="flex flex-col gap-1">
            <For each={[...LAYOUT_RECIPES]}>
              {(r) => (
                <button
                  type="button"
                  role="menuitem"
                  class="sc-btn sc-btn-ghost justify-start text-left text-[11px] py-1.5"
                  title={r.hint}
                  data-testid={`axis-layout-recipe-${r.id}`}
                  onClick={() => pickRecipe(r)}
                >
                  <span class="truncate flex-1">{r.label}</span>
                  <span class="font-mono text-[10px] text-text-faint ml-1 flex-shrink-0">
                    {r.mode}
                  </span>
                </button>
              )}
            </For>
          </div>
        </div>

        <div class="border-t border-border-soft pt-2 mt-0.5">
          <div class="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wider text-text-faint">
            Saved layouts
          </div>
          <div class="mb-2 flex gap-1">
            <input
              class="sc-input flex-1 min-w-0 text-[11px]"
              placeholder="Name this layout…"
              value={saveName()}
              onInput={(e) => setSaveName(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSave();
              }}
              data-testid="axis-layout-save-name"
            />
            <Button
              variant="primary"
              class="px-2"
              title="Save current grid + panel chrome"
              testId="axis-layout-save"
              onClick={onSave}
            >
              Save
            </Button>
          </div>
          <Show
            when={saved().length > 0}
            fallback={
              <div class="rounded-[var(--radius-chip)] border border-dashed border-[var(--color-border-soft)] px-2 py-2 text-[11px] text-text-faint">
                No saved layouts yet.
              </div>
            }
          >
            <ul class="flex max-h-[180px] flex-col gap-1 overflow-y-auto">
              <For each={saved()}>
                {(lay) => (
                  <li class="flex items-center gap-1 group">
                    <button
                      type="button"
                      class="sc-btn sc-btn-ghost flex-1 justify-start text-left text-[11px] min-w-0"
                      title={`Load “${lay.name}”`}
                      onClick={() => onLoad(lay.id)}
                    >
                      <span class="truncate">{lay.name}</span>
                      <span class="font-mono text-[10px] text-text-faint ml-1 flex-shrink-0">
                        {lay.chartLayout?.mode || '1'}
                      </span>
                    </button>
                    <Button
                      variant="ghost"
                      class="px-1 opacity-60 hover:opacity-100 hover:text-[var(--color-down)]"
                      icon={<Icons.x />}
                      iconOnly={false}
                      title="Delete layout"
                      ariaLabel={`Delete ${lay.name}`}
                      onClick={() => deleteChartLayout(lay.id)}
                    />
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </div>
      </Popover>
    </div>
  );
};

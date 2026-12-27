/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * ChartLayoutMenu: trigger + menu contracts, grid mode switching, shell
 * presets, one-click recipes, named save, and saved-layout load/delete.
 * The shared Popover shell is replaced with a passthrough wrapper so the menu
 * contents mount for assertions (Popover itself is covered by its render test).
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { click, fireInput, flush, installRenderEnv, mount, text } from './helpers/render-harness';

installRenderEnv();

const loaded: Array<{ symbol?: string; interval?: string; source?: string }> = [];
mock.module('../src/data/load-symbol', () => ({
  loadSymbolData: (symbol: string, interval: string, source: string) => {
    loaded.push({ symbol, interval, source });
    return Promise.resolve();
  },
}));

mock.module('../src/ui/Popover', () => ({
  Popover: (props: Record<string, unknown>) => {
    return (
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: test shim mirrors Popover's role/label props
      <div
        role={props.role as string}
        aria-label={props.label as string}
        data-testid="layout-popover"
      >
        {props.children as never}
      </div>
    );
  },
}));

const { ChartLayoutMenu } = await import('../src/ui/ChartLayoutMenu');
const { CHART_GRID_MODES } = await import('../src/chart/layout');
const { LAYOUT_RECIPES } = await import('../src/chart/layout-recipes');
const { layoutCells } = await import('../src/chart/layout-glyph');
const storeApi = await import('../src/store');
const { store, setStore, setChartGridMode, saveChartLayout, applyShellLayout, isPanelOpen } =
  storeApi;

function resetMenu() {
  setStore('savedLayouts', []);
  applyShellLayout('trader');
  setChartGridMode('1');
}

describe('ChartLayoutMenu', () => {
  beforeEach(async () => {
    loaded.length = 0;
    resetMenu();
    await flush();
  });

  afterEach(() => {
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('renders the trigger, glyph, and menu sections', async () => {
    const view = mount(() => <ChartLayoutMenu />);
    await flush();
    const trigger = view.host.querySelector('[data-testid="axis-btn-layouts"]') as MiniElement;
    expect(trigger).not.toBeNull();
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-pressed')).toBe('false');
    expect(trigger.getAttribute('title')).toContain('Chart layouts');
    expect(text(trigger)).toContain('Layouts');
    expect(text(trigger)).toContain('1');
    const glyphCells = trigger.querySelectorAll('[data-testid="axis-layout-glyph"] rect');
    expect(glyphCells.length).toBe(layoutCells('1').length);

    const pop = view.host.querySelector('[data-testid="layout-popover"]') as MiniElement;
    expect(pop.getAttribute('role')).toBe('menu');
    expect(pop.getAttribute('aria-label')).toBe('Chart layouts');
    expect(text(pop)).toContain('Workspace');
    expect(text(pop)).toContain('Grid');
    expect(text(pop)).toContain('Recipes');
    expect(text(pop)).toContain('Saved layouts');
    expect(text(pop)).toContain('No saved layouts yet.');
    expect(pop.querySelector('[data-testid="axis-layout-shell-trader"]')).not.toBeNull();
    expect(pop.querySelector('[data-testid="axis-layout-shell-operator"]')).not.toBeNull();
    for (const mode of CHART_GRID_MODES) {
      expect(pop.querySelector(`[data-testid="axis-layout-mode-${mode.id}"]`)).not.toBeNull();
    }
    for (const recipe of LAYOUT_RECIPES) {
      expect(pop.querySelector(`[data-testid="axis-layout-recipe-${recipe.id}"]`)).not.toBeNull();
    }
    view.dispose();
  });

  it('switches grid modes and shell presets through the store', async () => {
    const view = mount(() => <ChartLayoutMenu />);
    await flush();
    click(view.host.querySelector('[data-testid="axis-layout-mode-2h"]'));
    await flush();
    expect(store.chartLayout.mode).toBe('2h');

    click(view.host.querySelector('[data-testid="axis-layout-shell-operator"]'));
    await flush();
    expect(isPanelOpen('watchlist')).toBe(true);
    expect(isPanelOpen('editor')).toBe(true);
    expect(isPanelOpen('logs')).toBe(true);

    click(view.host.querySelector('[data-testid="axis-layout-shell-trader"]'));
    await flush();
    expect(isPanelOpen('watchlist')).toBe(false);
    expect(isPanelOpen('editor')).toBe(false);
    expect(isPanelOpen('logs')).toBe(false);
    view.dispose();
  });

  it('applies a recipe and loads bars for the active slot', async () => {
    const view = mount(() => <ChartLayoutMenu />);
    await flush();
    const recipe = LAYOUT_RECIPES[0];
    if (!recipe) throw new Error('missing layout recipe');
    click(view.host.querySelector(`[data-testid="axis-layout-recipe-${recipe.id}"]`));
    await flush();
    expect(store.chartLayout.mode).toBe(recipe.mode);
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded[0]?.symbol).toBeTruthy();
    view.dispose();
  });

  it('saves a named layout and loads/deletes a saved layout', async () => {
    const view = mount(() => <ChartLayoutMenu />);
    await flush();
    const nameInput = view.host.querySelector(
      '[data-testid="axis-layout-save-name"]',
    ) as MiniElement;
    fireInput(nameInput, 'Desk');
    await flush();
    click(view.host.querySelector('[data-testid="axis-layout-save"]'));
    await flush();
    expect(store.savedLayouts.length).toBe(1);
    expect(store.savedLayouts[0]?.name).toBe('Desk');
    view.dispose();

    // Seed a saved layout and mount again so the saved row renders.
    const snap = saveChartLayout('Saved Desk');
    await flush();
    const second = mount(() => <ChartLayoutMenu />);
    await flush();
    const rowButtons = second.host.querySelectorAll('ul button');
    expect(rowButtons.length).toBeGreaterThanOrEqual(2);
    click(rowButtons[0]);
    await flush();
    expect(loaded.length).toBeGreaterThan(0);
    const del = second.host
      .querySelectorAll('button')
      .find((b) => b.getAttribute('aria-label') === 'Delete Saved Desk') as MiniElement | undefined;
    expect(del).toBeDefined();
    click(del);
    await flush();
    expect(store.savedLayouts.some((l) => l.id === snap.id)).toBe(false);
    second.dispose();
  });
});

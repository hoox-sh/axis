// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Dock column helpers — open panels share left/right side-by-side
 * (DOCK_STACK_ORDER is left→right); bottom stacks top→bottom.
 */

import { describe, expect, it, beforeEach } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DOCK_STACK_ORDER,
  dockColumnWidth,
  dockStackCount,
  dockStackCssOrder,
  indexInDockStack,
  isLastInDockStack,
  overlayPanelsOnDock,
  panelsOnDock,
} from '../src/ui/panels/dock-layout.ts';
import {
  store,
  setStore,
  setPanelOpen,
  setPanelDock,
  setPanelGeometry,
  getPanelChrome,
} from '../src/store/index.ts';
import { defaultPanelChromeMap } from '../src/ui/panels/types.ts';

beforeEach(() => {
  // All panels closed (defaults open watchlist+editor)
  const chrome = defaultPanelChromeMap();
  for (const id of Object.keys(chrome) as (keyof typeof chrome)[]) {
    chrome[id] = { ...chrome[id], open: false };
  }
  setStore('panelChrome', chrome);
  setStore('watchlist', 'open', false);
  setStore('editor', { open: false, width: 460, mode: 'docked' });
  setStore('indicatorPanel', { open: false, width: 224 });
  setStore('layerPanel', { open: false, width: 240 });
  setStore('dataViewPanel', { open: false, width: 240 });
  setStore('alertsPanel', { open: false, width: 280 });
  setStore('resultsPanel', { open: false, height: 220 });
  setStore('logsPanel', { open: false, height: 160 });
});

describe('panelsOnDock / stack order', () => {
  it('returns empty when nothing is open on a side', () => {
    expect(panelsOnDock('left')).toEqual([]);
    expect(dockStackCount('left')).toBe(0);
    expect(dockColumnWidth('left')).toBe(0);
  });

  it('orders two left-docked panels start→end (side-by-side)', () => {
    setPanelDock('watchlist', 'left');
    setPanelOpen('watchlist', true);
    setPanelDock('layers', 'left');
    setPanelOpen('layers', true);

    expect(panelsOnDock('left')).toEqual(['watchlist', 'layers']);
    expect(dockStackCount('left')).toBe(2);
    expect(isLastInDockStack('layers', 'left')).toBe(true);
    expect(isLastInDockStack('watchlist', 'left')).toBe(false);
    expect(dockStackCssOrder('watchlist')).toBeLessThan(dockStackCssOrder('layers'));
  });

  it('sums widths for side-by-side right dock (indicators left of editor)', () => {
    setPanelDock('indicators', 'right');
    setPanelGeometry('indicators', { w: 224 });
    setPanelOpen('indicators', true);
    setPanelDock('editor', 'right');
    setPanelGeometry('editor', { w: 460 });
    setPanelOpen('editor', true);

    expect(panelsOnDock('right')).toEqual(['indicators', 'editor']);
    // indicators before editor in order ⇒ left of editor in a row
    expect(dockStackCssOrder('indicators')).toBeLessThan(dockStackCssOrder('editor'));
    expect(dockColumnWidth('right')).toBe(224 + 460);
  });

  it('chart-overlay panels leave the outer column and list on the inner host', () => {
    setPanelDock('watchlist', 'left');
    setPanelOpen('watchlist', true);
    setPanelDock('layers', 'left');
    setPanelOpen('layers', true);
    setStore('panelChrome', 'layers', 'chartOverlay', true);

    expect(panelsOnDock('left')).toEqual(['watchlist']);
    expect(overlayPanelsOnDock('left')).toEqual(['layers']);
    expect(dockColumnWidth('left')).toBe(getPanelChrome('watchlist').w);
  });

  it('single panel width is not summed', () => {
    setPanelDock('editor', 'right');
    setPanelGeometry('editor', { w: 460 });
    setPanelOpen('editor', true);
    expect(dockColumnWidth('right')).toBe(460);
  });

  it('ignores panels docked elsewhere', () => {
    setPanelDock('watchlist', 'left');
    setPanelOpen('watchlist', true);
    setPanelDock('editor', 'right');
    setPanelOpen('editor', true);

    expect(panelsOnDock('left')).toEqual(['watchlist']);
    expect(panelsOnDock('right')).toEqual(['editor']);
  });

  it('covers every PanelId in stack order', () => {
    for (const id of Object.keys(store.panelChrome)) {
      expect(DOCK_STACK_ORDER.includes(id as (typeof DOCK_STACK_ORDER)[number])).toBe(true);
    }
  });
});

describe('dock stack divider ownership', () => {
  it('marks the visual second panel, not the second DOM child', () => {
    setPanelDock('indicators', 'right');
    setPanelOpen('indicators', true);
    setPanelDock('editor', 'right');
    setPanelOpen('editor', true);

    // Indicators sit left of editor even though the editor mounts first.
    expect(indexInDockStack('indicators', 'right')).toBe(0);
    expect(indexInDockStack('editor', 'right')).toBe(1);
  });

  it('keeps the shell marker and CSS selectors in sync', () => {
    const root = join(import.meta.dir, '..');
    const css = readFileSync(join(root, 'src/index.css'), 'utf-8');
    const shell = readFileSync(join(root, 'src/ui/panels/FloatableShell.tsx'), 'utf-8');

    expect(shell).toContain("'is-dock-stack-divider': stackIndex() > 0");
    expect(css).toContain('.axis-dock-col .axis-panel-shell.is-dock-stack-divider');
    expect(css).toContain('.axis-dock-col-bottom .axis-panel-shell.is-dock-stack-divider');
    // Solid 2 portals mount shells directly, so sibling/descendant selectors
    // cannot reach them; the class owns the shared edge instead.
    expect(css).not.toContain('> * + * .axis-panel-shell');
  });
});

describe('side-by-side column width', () => {
  it('keeps independent widths when one peer is resized', () => {
    setPanelDock('watchlist', 'left');
    setPanelGeometry('watchlist', { w: 200 });
    setPanelOpen('watchlist', true);
    setPanelDock('layers', 'left');
    setPanelGeometry('layers', { w: 240 });
    setPanelOpen('layers', true);

    setPanelGeometry('watchlist', { w: 280 });
    expect(getPanelChrome('watchlist').w).toBe(280);
    // Peer keeps its own width (side-by-side, not shared strip width)
    expect(getPanelChrome('layers').w).toBe(240);
    expect(dockColumnWidth('left')).toBe(280 + 240);
  });

  it('rebalances height weights when a second panel docks left', () => {
    setPanelDock('watchlist', 'left');
    setPanelOpen('watchlist', true);
    setPanelGeometry('watchlist', { h: 400 });

    setPanelDock('layers', 'left');
    setPanelOpen('layers', true);

    // Equal height weights (both full-height in a row; h is chrome weight)
    expect(getPanelChrome('watchlist').h).toBe(100);
    expect(getPanelChrome('layers').h).toBe(100);
  });
});

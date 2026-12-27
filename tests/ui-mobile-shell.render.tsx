/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * MobileShell sheets: the Panels sheet and More drawer are modal dialogs —
 * aria-modal, tabindex=-1, focus trap install/restore, and Escape closes the
 * open sheet and returns focus to the opener.
 */

import { afterEach, describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MiniElement } from './helpers/mini-dom';
import { click, flush, installRenderEnv, mount } from './helpers/render-harness';

const env = installRenderEnv();

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

const { MobileTabBar, MobileOverlays } = await import('../src/ui/mobile/MobileShell');

// One-parameter callbacks keep the hyperscript test runtime from treating the
// prop as a zero-arg accessor getter.
const chromeProps = {
  onOpenStudio: (_e?: unknown) => {},
  onOpenStudioPage: (_page?: unknown) => {},
  studioOpen: (_e?: unknown) => false,
  editorRef: { getDoc: () => '' },
};

describe('MobileShell overlays', () => {
  afterEach(() => {
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('source contract: both sheets declare aria-modal, tabindex -1, a focus trap, and Escape', () => {
    const src = read('src/ui/mobile/MobileShell.tsx');
    const overlays = src.slice(src.indexOf('export const MobileOverlays'));
    expect(overlays.match(/aria-modal="true"/g)?.length).toBe(2);
    expect(overlays.match(/tabindex=\{-1\}/g)?.length).toBe(2);
    expect(overlays.match(/installFocusTrap\(el, \{ autoFocus: true \}\)/g)?.length).toBe(2);
    expect(overlays).toContain("if (e.key !== 'Escape') return;");
    expect(overlays).toContain('setPanelsOpen(false)');
    expect(overlays).toContain('setMoreOpen(false)');
  });

  it('opens the More drawer as a modal dialog, traps focus, closes on Escape, and restores focus to the opener', async () => {
    // The hyperscript test runtime evaluates Show conditions eagerly, so toggle
    // the module-scoped sheet signal through the tab bar first, then mount the
    // overlay host with the sheet already open.
    const tabView = mount(() => <MobileTabBar {...(chromeProps as never)} />);
    const moreBtn = tabView.host.querySelector(
      '[data-testid="axis-mobile-tab-more"]',
    ) as MiniElement;
    expect(moreBtn).not.toBeNull();
    moreBtn.focus();
    click(moreBtn);
    await flush();

    const view = mount(() => <MobileOverlays {...(chromeProps as never)} />);
    await flush();
    const sheet = document.querySelector('[data-testid="axis-mobile-more"]') as MiniElement | null;
    expect(sheet).not.toBeNull();
    expect(sheet?.getAttribute('role')).toBe('dialog');
    expect(sheet?.getAttribute('aria-modal')).toBe('true');
    expect(sheet?.getAttribute('tabindex')).toBe('-1');
    expect(sheet?.getAttribute('aria-label')).toBe('More');

    // Trap auto-focuses inside the sheet (first focusable or the panel itself).
    const active = document.activeElement as MiniElement | null;
    expect(active).not.toBeNull();
    expect(sheet?.contains(active)).toBe(true);

    const esc = env.makeKeyEvent('Escape', { target: sheet as MiniElement });
    env.dispatchWindow('keydown', esc.ev);
    await flush();

    // Escape closed the sheet state and the trap restored focus to the opener.
    expect(document.activeElement).toBe(moreBtn);
    const closed = mount(() => <MobileOverlays {...(chromeProps as never)} />);
    await flush();
    expect(closed.host.querySelector('[data-testid="axis-mobile-more"]')).toBeNull();
    closed.dispose();
    view.dispose();
    tabView.dispose();
  });

  it('closes the open sheet through its close button', async () => {
    const tabView = mount(() => <MobileTabBar {...(chromeProps as never)} />);
    const moreBtn = tabView.host.querySelector(
      '[data-testid="axis-mobile-tab-more"]',
    ) as MiniElement;
    click(moreBtn);
    await flush();
    const view = mount(() => <MobileOverlays {...(chromeProps as never)} />);
    await flush();
    const sheet = document.querySelector('[data-testid="axis-mobile-more"]') as MiniElement;
    const close = sheet.querySelectorAll('button')[0] as MiniElement;
    click(close);
    await flush();
    const closed = mount(() => <MobileOverlays {...(chromeProps as never)} />);
    await flush();
    expect(closed.host.querySelector('[data-testid="axis-mobile-more"]')).toBeNull();
    closed.dispose();
    view.dispose();
    tabView.dispose();
  });
});

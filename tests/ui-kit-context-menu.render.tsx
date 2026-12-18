/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Migrated ContextMenu mount: the solid-ui-style ContextMenu parts over
 * `@ui-sdk/solid/menu` behind `src/ui/ContextMenu.tsx` keep the pointer
 * coordinates API, item roles/states, selection routing, Escape capture and
 * scroll/resize dismissal.
 */

import { describe, expect, it } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { installUiSdkDom } from './helpers/ui-sdk-dom';

const env = installUiSdkDom();
const { makeKeyEvent, makePointerEvent } = env;

const { render } = await import('@solidjs/web');
const { ContextMenu } = await import('../src/ui/ContextMenu');
import type { ContextMenuEntry } from '../src/ui/context-menu';

function mount(node: () => unknown) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const dispose = render(node as () => never, host);
  return {
    host,
    dispose: () => {
      dispose();
      host.remove();
    },
  };
}

const ITEMS: ContextMenuEntry[] = [
  { type: 'item', id: 'run', label: 'Run script' },
  { type: 'item', id: 'rerun', label: 'Re-run on bar close', checked: true },
  { type: 'sep', id: 's1' },
  { type: 'item', id: 'type.candles', label: 'Candles', checked: true },
  { type: 'item', id: 'type.bars', label: 'Bars', checked: false },
  { type: 'item', id: 'remove', label: 'Remove', danger: true },
  { type: 'item', id: 'disabled', label: 'Export (no data)', disabled: true },
];

describe('kit ContextMenu behind ContextMenu', () => {
  it('renders role=menu with menuitem, checkbox, radio, separator and test ids', async () => {
    const view = mount(() => (
      <ContextMenu
        x={40}
        y={60}
        label="Chart"
        items={ITEMS}
        onClose={(_e?: unknown) => {}}
        onSelect={(_id?: unknown) => {}}
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const menu = document.querySelector('[data-testid="axis-context-menu"]') as MiniElement | null;
    expect(menu).not.toBeNull();
    expect(menu?.getAttribute('role')).toBe('menu');
    expect(menu?.getAttribute('aria-label')).toBe('Chart');
    expect(menu?.getAttribute('data-slot')).toBe('menu-content');
    expect(menu?.className).toContain('axis-context-menu');

    const run = document.querySelector('[data-testid="axis-context-run"]') as MiniElement;
    expect(run.getAttribute('role')).toBe('menuitem');
    expect(run.textContent).toContain('Run script');

    const rerun = document.querySelector('[data-testid="axis-context-rerun"]') as MiniElement;
    expect(rerun.getAttribute('role')).toBe('menuitemcheckbox');
    expect(rerun.getAttribute('aria-checked')).toBe('true');
    expect(rerun.hasAttribute('data-checked')).toBe(true);

    const candles = document.querySelector(
      '[data-testid="axis-context-type.candles"]',
    ) as MiniElement;
    expect(candles.getAttribute('role')).toBe('menuitemradio');
    expect(candles.getAttribute('aria-checked')).toBe('true');

    const bars = document.querySelector('[data-testid="axis-context-type.bars"]') as MiniElement;
    expect(bars.getAttribute('role')).toBe('menuitemradio');
    expect(bars.getAttribute('aria-checked')).toBe('false');

    const remove = document.querySelector('[data-testid="axis-context-remove"]') as MiniElement;
    expect(remove.getAttribute('data-destructive')).toBe('');
    expect(remove.className).toContain('data-[destructive]:text-[color:var(--color-red)]');

    const disabled = document.querySelector('[data-testid="axis-context-disabled"]') as MiniElement;
    expect(disabled.getAttribute('aria-disabled')).toBe('true');
    expect(disabled.hasAttribute('data-disabled')).toBe(true);

    const separators = menu?.querySelectorAll('[role="separator"]') ?? [];
    expect(separators.length).toBe(1);

    view.dispose();
    expect(document.querySelector('[data-testid="axis-context-menu"]')).toBeNull();
  });

  it('routes plain, checkbox and radio selections and ignores disabled rows', async () => {
    const selected: string[] = [];
    let closes = 0;
    const view = mount(() => (
      <ContextMenu
        x={40}
        y={60}
        label="Chart"
        items={ITEMS}
        onClose={(_e?: unknown) => {
          closes++;
        }}
        onSelect={(id?: string) => {
          if (id) selected.push(id);
        }}
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const disabled = document.querySelector('[data-testid="axis-context-disabled"]') as MiniElement;
    disabled.click();
    expect(selected).toEqual([]);

    const run = document.querySelector('[data-testid="axis-context-run"]') as MiniElement;
    run.click();
    expect(selected).toEqual(['run']);
    expect(closes).toBeGreaterThanOrEqual(1);

    view.dispose();

    const radioSelected: string[] = [];
    const second = mount(() => (
      <ContextMenu
        x={40}
        y={60}
        label="Chart"
        items={ITEMS}
        onClose={(_e?: unknown) => {}}
        onSelect={(id?: string) => {
          if (id) radioSelected.push(id);
        }}
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const bars = document.querySelector('[data-testid="axis-context-type.bars"]') as MiniElement;
    bars.click();
    expect(radioSelected).toEqual(['type.bars']);
    second.dispose();
  });

  it('closes on Escape capture (stopping propagation), scroll and resize', async () => {
    let closes = 0;
    const view = mount(() => (
      <ContextMenu
        x={40}
        y={60}
        label="Chart"
        items={ITEMS}
        onClose={(_e?: unknown) => {
          closes++;
        }}
        onSelect={(_id?: unknown) => {}}
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const escapeEv = makeKeyEvent('Escape', { target: document.body as MiniElement });
    env.dispatchDoc('keydown', escapeEv.ev);
    expect(escapeEv.wasStopped()).toBe(true);
    expect(escapeEv.wasPrevented()).toBe(true);
    expect(closes).toBe(1);

    env.dispatchWindow(
      'scroll',
      makePointerEvent('pointerdown', { target: document.body as MiniElement }).ev,
    );
    expect(closes).toBe(2);

    env.dispatchWindow(
      'resize',
      makePointerEvent('pointerdown', { target: document.body as MiniElement }).ev,
    );
    expect(closes).toBe(3);

    view.dispose();
  });
});

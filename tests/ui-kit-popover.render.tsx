/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Migrated Popover mount: the solid-ui-style Popover parts behind
 * `src/ui/Popover.tsx` keep the `.sc-popover` shell, role/aria wiring,
 * placement, outside-dismiss and Escape contracts.
 */

import { describe, expect, it } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { installUiSdkDom } from './helpers/ui-sdk-dom';

const env = installUiSdkDom();
const { makeKeyEvent, makePointerEvent } = env;

const { render } = await import('@solidjs/web');
const { Popover } = await import('../src/ui/Popover');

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

function anchorEl(rect: { left: number; top: number; width: number; height: number }) {
  const el = document.createElement('button');
  el.getBoundingClientRect = () =>
    ({
      x: rect.left,
      y: rect.top,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height,
      toJSON() {
        return {};
      },
    }) as DOMRect;
  document.body.appendChild(el);
  return el;
}

describe('kit Popover behind Popover', () => {
  it('renders the non-modal sc-popover shell with role, label, no aria-modal and test id', async () => {
    const anchor = anchorEl({ left: 100, top: 100, width: 120, height: 28 });
    const view = mount(() => (
      <Popover
        open
        anchor={anchor}
        onClose={(_e?: unknown) => {}}
        width={200}
        role="dialog"
        label="Chart layouts"
        testId="kit-popover"
        class="sc-popover p-2"
      >
        <p>Popover body</p>
      </Popover>
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const panel = document.querySelector('[data-testid="kit-popover"]') as MiniElement | null;
    expect(panel).not.toBeNull();
    expect(panel?.getAttribute('role')).toBe('dialog');
    expect(panel?.getAttribute('aria-label')).toBe('Chart layouts');
    expect(panel?.getAttribute('aria-modal')).toBeNull();
    expect(panel?.getAttribute('tabindex')).toBe('-1');
    expect(panel?.getAttribute('data-slot')).toBe('popover-content');
    expect(panel?.className).toContain('sc-popover');
    expect(panel?.className).toContain('fixed');
    expect(panel?.textContent).toContain('Popover body');
    // Anchored below the trigger, right-aligned to the anchor, clamped into view.
    expect(panel?.style.getPropertyValue('top')).toBe('132px');
    expect(panel?.style.getPropertyValue('left')).toBe('20px');

    view.dispose();
    anchor.remove();
    expect(document.querySelector('[data-testid="kit-popover"]')).toBeNull();
  });

  it('omits aria-modal for menu-role popovers, focuses the first menuitem, and pins above with side=top', async () => {
    const anchor = anchorEl({ left: 100, top: 300, width: 80, height: 28 });
    const view = mount(() => (
      <Popover
        open
        anchor={anchor}
        onClose={(_e?: unknown) => {}}
        role="menu"
        label="Add options"
        testId="kit-popover-menu"
        width={160}
        side="top"
        class="sc-popover"
      >
        <button type="button" role="menuitem" data-testid="menu-add">
          Add
        </button>
      </Popover>
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const panel = document.querySelector('[data-testid="kit-popover-menu"]') as MiniElement | null;
    expect(panel).not.toBeNull();
    expect(panel?.getAttribute('role')).toBe('menu');
    expect(panel?.getAttribute('aria-modal')).toBeNull();
    expect(panel?.style.getPropertyValue('top')).toBe('296px');
    expect(panel?.style.getPropertyValue('left')).toBe('20px');
    const item = document.querySelector('[data-testid="menu-add"]') as MiniElement;
    expect(document.activeElement).toBe(item);

    view.dispose();
    anchor.remove();
  });

  it('moves focus into the panel on open and returns it to the anchor on close', async () => {
    const anchor = anchorEl({ left: 20, top: 100, width: 120, height: 28 });
    anchor.focus();
    const view = mount(() => (
      <Popover
        open
        anchor={anchor}
        onClose={(_e?: unknown) => {}}
        role="dialog"
        testId="kit-popover-focus"
        class="sc-popover"
      >
        <button type="button" data-testid="focus-first">
          First
        </button>
      </Popover>
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const first = document.querySelector('[data-testid="focus-first"]') as MiniElement;
    const panel = document.querySelector('[data-testid="kit-popover-focus"]') as MiniElement;
    const active = document.activeElement as MiniElement | null;
    expect(active === first || active === panel || panel.contains(active)).toBe(true);

    view.dispose();
    expect(document.activeElement).toBe(anchor);
    anchor.remove();
  });

  it('does not yank focus back to the anchor when focus moved outside the panel', async () => {
    const anchor = anchorEl({ left: 20, top: 100, width: 120, height: 28 });
    const outside = anchorEl({ left: 400, top: 100, width: 80, height: 28 });
    const view = mount(() => (
      <Popover
        open
        anchor={anchor}
        onClose={(_e?: unknown) => {}}
        role="dialog"
        testId="kit-popover-noyank"
        class="sc-popover"
      >
        <button type="button">Inside</button>
      </Popover>
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));
    outside.focus();

    view.dispose();
    expect(document.activeElement).toBe(outside);
    anchor.remove();
    outside.remove();
  });

  it('dismisses on outside pointerdown and Escape', async () => {
    const anchor = anchorEl({ left: 20, top: 100, width: 120, height: 28 });
    let closes = 0;
    const view = mount(() => (
      <Popover
        open
        anchor={anchor}
        onClose={(_e?: unknown) => {
          closes++;
        }}
        testId="kit-popover-dismiss"
        class="sc-popover"
      >
        <button type="button" data-testid="inside">
          Inside
        </button>
      </Popover>
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const inside = document.querySelector('[data-testid="inside"]') as MiniElement;
    const panel = document.querySelector('[data-testid="kit-popover-dismiss"]') as MiniElement;
    expect(panel.contains(inside)).toBe(true);
    env.dispatchDoc('pointerdown', makePointerEvent('pointerdown', { target: inside }).ev);
    expect(closes).toBe(0);

    env.dispatchDoc(
      'pointerdown',
      makePointerEvent('pointerdown', { target: document.body as MiniElement }).ev,
    );
    expect(closes).toBe(1);

    const escapeEv = makeKeyEvent('Escape', { target: document.body as MiniElement });
    env.dispatchDoc('keydown', escapeEv.ev);
    expect(closes).toBe(2);

    view.dispose();
    anchor.remove();
  });
});

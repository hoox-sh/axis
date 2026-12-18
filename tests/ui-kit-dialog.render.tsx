/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Migrated Dialog/Modal mount: the solid-ui-style Dialog parts behind `Modal`
 * keep role="dialog", aria-modal, title→aria-labelledby wiring, the focus
 * trap, and Escape dismissal. Uses the mini DOM with the small browser shims
 * the UI SDK primitives need (no testing-library).
 */

import { describe, expect, it } from 'bun:test';
import { installMiniDom, type MiniElement } from './helpers/mini-dom';

const doc = installMiniDom();

// ── Mini-DOM shims for the UI SDK popup layer ──────────────────────────────
const proto = Object.getPrototypeOf(doc.body) as Record<string, unknown>;

if (!proto.prepend) {
  proto.prepend = function (this: MiniElement, ...nodes: MiniElement[]) {
    for (const node of nodes) this.insertBefore(node, this.firstChild);
  };
}
if (!proto.append) {
  proto.append = function (this: MiniElement, ...nodes: MiniElement[]) {
    for (const node of nodes) this.appendChild(node);
  };
}
if (!proto.after) {
  proto.after = function (this: MiniElement, node: MiniElement) {
    this.parentNode?.insertBefore(node, this.nextSibling);
  };
}
if (!proto.toggleAttribute) {
  proto.toggleAttribute = function (this: MiniElement, name: string, force?: boolean) {
    const on = force === undefined ? !this.hasAttribute(name) : force;
    if (on) this.setAttribute(name, '');
    else this.removeAttribute(name);
    return on;
  };
}
proto.matches = function (this: MiniElement, selector: string) {
  if (selector === ':popover-open') return false;
  if (selector === ':disabled') return this.hasAttribute('disabled');
  try {
    return this.ownerDocument.querySelectorAll(selector).includes(this);
  } catch {
    return false;
  }
};
if (!proto.getClientRects) {
  proto.getClientRects = function (this: MiniElement) {
    return this.isConnected ? [this.getBoundingClientRect()] : [];
  };
}
if (!proto.checkVisibility) {
  proto.checkVisibility = () => true;
}
if (!Object.getOwnPropertyDescriptor(proto, 'children')) {
  Object.defineProperty(proto, 'children', {
    get(this: MiniElement) {
      return this.childNodes.filter((node) => node.nodeType === 1);
    },
    configurable: true,
  });
}
proto.closest = function (this: MiniElement, selector: string) {
  let node: MiniElement | null = this;
  while (node) {
    if (node.matches(selector)) return node;
    node = node.parentElement;
  }
  return null;
};
if (!proto.getRootNode) {
  proto.getRootNode = function (this: MiniElement) {
    let node: MiniElement = this;
    while (node.parentElement) node = node.parentElement;
    return node.localName === 'html' ? this.ownerDocument : node;
  };
}

let activeElement: MiniElement | null = null;
Object.defineProperty(doc, 'activeElement', {
  get: () => activeElement,
  configurable: true,
});
proto.focus = function (this: MiniElement) {
  activeElement = this;
};

const globals = globalThis as unknown as Record<string, unknown>;
if (!globals.requestAnimationFrame) {
  globals.requestAnimationFrame = (fn: (time: number) => void) => setTimeout(() => fn(0), 0);
  globals.cancelAnimationFrame = (id: number) => clearTimeout(id);
}
if (!globals.getComputedStyle) {
  globals.getComputedStyle = () => ({ getPropertyValue: () => '', position: 'static' });
}
if (!globals.MutationObserver) {
  globals.MutationObserver = class {
    observe() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
}
if (!globals.ResizeObserver) {
  globals.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// `useEventListener(window, 'keydown', …)` needs a dispatchable window.
const windowListeners = new Map<string, Set<(ev: Event) => void>>();
const windowRecord = window as unknown as Record<string, unknown>;
windowRecord.addEventListener = (type: string, fn: (ev: Event) => void) => {
  let set = windowListeners.get(type);
  if (!set) {
    set = new Set();
    windowListeners.set(type, set);
  }
  set.add(fn);
};
windowRecord.removeEventListener = (type: string, fn: (ev: Event) => void) => {
  windowListeners.get(type)?.delete(fn);
};

function dispatchWindow(type: string, ev: Event) {
  for (const fn of windowListeners.get(type) ?? []) fn(ev);
}

function keyEvent(key: string, opts: { shiftKey?: boolean; target?: MiniElement } = {}) {
  let prevented = false;
  const ev: Record<string, unknown> = {
    type: 'keydown',
    key,
    shiftKey: opts.shiftKey ?? false,
    target: opts.target,
    defaultPrevented: false,
    composedPath: () => (opts.target ? [opts.target] : []),
    stopPropagation() {},
  };
  ev.preventDefault = () => {
    prevented = true;
    ev.defaultPrevented = true;
  };
  return { ev: ev as unknown as Event, wasPrevented: () => prevented };
}

const { render } = await import('@solidjs/web');
const { Modal } = await import('../src/ui/Modal');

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

describe('kit Dialog behind Modal', () => {
  it('renders role=dialog, aria-modal, title wiring, accent strip and backdrop', () => {
    const view = mount(() => (
      <Modal
        open
        onClose={(_e?: unknown) => {}}
        title="Kit dialog"
        titleId="kit-dialog-title"
        hint="Backed by @ui-sdk/solid/dialog"
        testId="kit-dialog"
        backdropTestId="kit-dialog-backdrop"
      >
        <p>Dialog body</p>
      </Modal>
    ));

    const dialog = document.querySelector('[role="dialog"]') as MiniElement | null;
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.getAttribute('aria-labelledby')).toBe('kit-dialog-title');
    expect(dialog?.getAttribute('data-testid')).toBe('kit-dialog');
    expect(dialog?.getAttribute('data-slot')).toBe('dialog-content');
    expect(document.getElementById('kit-dialog-title')?.textContent).toBe('Kit dialog');
    expect(document.querySelector('[data-testid="kit-dialog-backdrop"]')).not.toBeNull();
    expect(document.querySelector('.sc-dialog-accent')).not.toBeNull();
    expect(dialog?.textContent).toContain('Dialog body');

    view.dispose();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('traps Tab focus inside the dialog', () => {
    const view = mount(() => (
      <Modal open onClose={(_e?: unknown) => {}} title="Trap" titleId="trap-title">
        <a href="#first">first</a>
        <a href="#second">second</a>
      </Modal>
    ));

    const dialog = document.querySelector('[role="dialog"]') as MiniElement | null;
    if (!dialog) throw new Error('missing dialog');
    const links = dialog.querySelectorAll('a[href]');
    expect(links.length).toBe(2);
    const first = links[0] as MiniElement;
    const last = links[1] as MiniElement;

    last.focus();
    const forward = keyEvent('Tab', { target: dialog });
    dialog.dispatchEvent(forward.ev);
    expect(forward.wasPrevented()).toBe(true);
    expect(doc.activeElement).toBe(first);

    first.focus();
    const backward = keyEvent('Tab', { shiftKey: true, target: dialog });
    dialog.dispatchEvent(backward.ev);
    expect(backward.wasPrevented()).toBe(true);
    expect(doc.activeElement).toBe(last);

    view.dispose();
  });

  it('dismisses on Escape and honors a custom onEscape', () => {
    let closes = 0;
    const first = mount(() => (
      <Modal
        open
        onClose={(_e?: unknown) => {
          closes++;
        }}
        title="Escape"
        titleId="escape-title"
      />
    ));

    expect(windowListeners.get('keydown')?.size ?? 0).toBeGreaterThan(0);
    const escapeEv = keyEvent('Escape', { target: document.body as MiniElement });
    dispatchWindow('keydown', escapeEv.ev);
    expect(escapeEv.wasPrevented()).toBe(true);
    expect(closes).toBe(1);
    first.dispose();
    expect(windowListeners.get('keydown')?.size ?? 0).toBe(0);

    let customEscapes = 0;
    let customCloses = 0;
    const second = mount(() => (
      <Modal
        open
        onClose={(_e?: unknown) => {
          customCloses++;
        }}
        onEscape={(_e: KeyboardEvent) => {
          customEscapes++;
        }}
        title="Custom escape"
        titleId="custom-escape-title"
      />
    ));
    const custom = keyEvent('Escape', { target: document.body as MiniElement });
    dispatchWindow('keydown', custom.ev);
    expect(customEscapes).toBe(1);
    expect(customCloses).toBe(0);
    second.dispose();
  });
});

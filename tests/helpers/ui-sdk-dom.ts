/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Mini-DOM + the small browser shims the UI SDK popup/list primitives need.
 * Shared by the kit overlay render tests (no testing-library).
 */

import { installMiniDom, type MiniElement } from './mini-dom';

type Listener = (ev: Event) => void;

function listenerMap() {
  const map = new Map<string, Set<Listener>>();
  const add = (type: string, fn: Listener) => {
    let set = map.get(type);
    if (!set) {
      set = new Set();
      map.set(type, set);
    }
    set.add(fn);
  };
  const remove = (type: string, fn: Listener) => {
    map.get(type)?.delete(fn);
  };
  const dispatch = (type: string, ev: Event) => {
    for (const fn of [...(map.get(type) ?? [])]) {
      if ((ev as unknown as Record<string, unknown>).__stopped) break;
      fn(ev);
    }
  };
  return { map, add, remove, dispatch };
}

export function installUiSdkDom() {
  const doc = installMiniDom();
  const globals = globalThis as unknown as Record<string, unknown>;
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
  if (!proto.compareDocumentPosition) {
    proto.compareDocumentPosition = function (this: MiniElement, other: unknown) {
      const root = this.ownerDocument.documentElement;
      const order: unknown[] = [];
      const walk = (node: unknown) => {
        order.push(node);
        const children = (node as { childNodes?: unknown[] }).childNodes ?? [];
        for (const child of children) walk(child);
      };
      walk(root);
      const a = order.indexOf(this);
      const b = order.indexOf(other);
      if (a < 0 || b < 0) return 1;
      if (a === b) return 0;
      return b > a ? 4 : 2;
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

  if (!globals.requestAnimationFrame) {
    globals.requestAnimationFrame = (fn: (time: number) => void) => setTimeout(() => fn(0), 0);
    globals.cancelAnimationFrame = (id: number) => clearTimeout(id);
  }
  if (!globals.getComputedStyle) {
    globals.getComputedStyle = () => ({
      getPropertyValue: () => '',
      position: 'static',
      direction: 'ltr',
      display: 'block',
    });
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
  if (!globals.CSS) {
    globals.CSS = { escape: (value: string) => String(value) };
  }
  if (!globals.MouseEvent) globals.MouseEvent = class MouseEvent {};
  if (!globals.PointerEvent) globals.PointerEvent = class PointerEvent {};
  if (!globals.KeyboardEvent) globals.KeyboardEvent = class KeyboardEvent {};
  if (!globals.Event) globals.Event = class Event {};
  if (!globals.HTMLFieldSetElement) globals.HTMLFieldSetElement = class HTMLFieldSetElement {};
  if (!globals.HTMLFormElement) globals.HTMLFormElement = class HTMLFormElement {};
  if (!globals.HTMLSelectElement) globals.HTMLSelectElement = class HTMLSelectElement {};
  if (!globals.HTMLTextAreaElement) globals.HTMLTextAreaElement = class HTMLTextAreaElement {};

  // The popup layer listens on the document for outside presses/Escape.
  const docListeners = listenerMap();
  const docRecord = doc as unknown as Record<string, unknown>;
  docRecord.addEventListener = docListeners.add;
  docRecord.removeEventListener = docListeners.remove;

  // Bubble element events to ancestors and the document so Solid's delegated
  // listeners (click/keydown) and the UI SDK's document listeners both fire.
  const baseDispatch = proto.dispatchEvent as (this: MiniElement, ev: Event) => boolean;
  proto.dispatchEvent = function (this: MiniElement, ev: Event) {
    const event = ev as unknown as Record<string, unknown>;
    if (event.target == null) {
      try {
        event.target = this;
      } catch {
        try {
          Object.defineProperty(event, 'target', { value: this, configurable: true });
        } catch {
          /* native Event target is not writable */
        }
      }
    }
    const path = eventPath(this);
    try {
      if (!event.composedPath || (ev.composedPath?.()?.length ?? 0) === 0) {
        Object.defineProperty(event, 'composedPath', {
          value: () => path,
          configurable: true,
        });
      }
    } catch {
      /* ignore */
    }
    baseDispatch.call(this, ev);
    let node = this.parentElement;
    while (node && !event.__stopped) {
      baseDispatch.call(node, ev);
      node = node.parentElement;
    }
    if (!event.__stopped) docListeners.dispatch(ev.type, ev);
    return true;
  };

  if (typeof (doc as unknown as Record<string, unknown>).getSelection !== 'function') {
    (doc as unknown as Record<string, unknown>).getSelection = () => ({
      rangeCount: 0,
      anchorNode: null,
      setBaseAndExtent() {},
    });
  }

  const windowListeners = listenerMap();
  const windowRecord = window as unknown as Record<string, unknown>;
  windowRecord.addEventListener = windowListeners.add;
  windowRecord.removeEventListener = windowListeners.remove;

  const eventPath = (target?: MiniElement) => {
    const path: unknown[] = [];
    let node = target as unknown as { parentNode?: unknown } | undefined;
    while (node) {
      path.push(node);
      node = node.parentNode as { parentNode?: unknown } | undefined;
    }
    return path;
  };

  const makeKeyEvent = (
    key: string,
    opts: { shiftKey?: boolean; target?: MiniElement; ctrlKey?: boolean; metaKey?: boolean } = {},
  ) => {
    let prevented = false;
    let stopped = false;
    const ev: Record<string, unknown> = {
      type: 'keydown',
      key,
      shiftKey: opts.shiftKey ?? false,
      ctrlKey: opts.ctrlKey ?? false,
      metaKey: opts.metaKey ?? false,
      target: opts.target,
      defaultPrevented: false,
      composedPath: () => eventPath(opts.target),
      stopPropagation() {
        stopped = true;
        (ev as Record<string, unknown>).__stopped = true;
      },
      stopImmediatePropagation() {
        stopped = true;
        (ev as Record<string, unknown>).__stopped = true;
      },
    };
    ev.preventDefault = () => {
      prevented = true;
      ev.defaultPrevented = true;
    };
    return { ev: ev as unknown as Event, wasPrevented: () => prevented, wasStopped: () => stopped };
  };

  const makePointerEvent = (
    type: 'pointerdown' | 'pointerup' | 'click' | 'contextmenu',
    opts: { target?: MiniElement; clientX?: number; clientY?: number; button?: number } = {},
  ) => {
    let prevented = false;
    let stopped = false;
    const ev: Record<string, unknown> = {
      type,
      target: opts.target,
      clientX: opts.clientX ?? 0,
      clientY: opts.clientY ?? 0,
      button: opts.button ?? 0,
      pointerType: 'mouse',
      detail: 1,
      defaultPrevented: false,
      composedPath: () => eventPath(opts.target),
      stopPropagation() {
        stopped = true;
        (ev as Record<string, unknown>).__stopped = true;
      },
      stopImmediatePropagation() {
        stopped = true;
        (ev as Record<string, unknown>).__stopped = true;
      },
    };
    ev.preventDefault = () => {
      prevented = true;
      ev.defaultPrevented = true;
    };
    return { ev: ev as unknown as Event, wasPrevented: () => prevented, wasStopped: () => stopped };
  };

  return {
    doc,
    proto,
    dispatchDoc: docListeners.dispatch,
    docListenerCount: (type: string) => docListeners.map.get(type)?.size ?? 0,
    dispatchWindow: windowListeners.dispatch,
    windowListenerCount: (type: string) => windowListeners.map.get(type)?.size ?? 0,
    makeKeyEvent,
    makePointerEvent,
    setActiveElement: (el: MiniElement | null) => {
      activeElement = el;
    },
  };
}

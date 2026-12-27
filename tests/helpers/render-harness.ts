/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Small mount + event helpers for component render tests on the mini DOM.
 * Mirrors the shims the existing `*.render.tsx` suites install inline:
 * browser bubbling + `currentTarget` on dispatched events, so Solid handlers
 * that read `e.currentTarget.value` / `.checked` behave like a browser.
 */

import { installUiSdkDom } from './ui-sdk-dom';
import type { MiniElement } from './mini-dom';

type AnyEvent = Record<string, unknown>;

/** Install mini-DOM + UI SDK shims, plus `currentTarget` on every dispatch. */
export function installRenderEnv() {
  const env = installUiSdkDom();
  const globals = globalThis as unknown as Record<string, unknown>;
  if (!globals.HTMLSlotElement) {
    globals.HTMLSlotElement = class HTMLSlotElement {
      assignedElements() {
        return [];
      }
      assignedNodes() {
        return [];
      }
    };
  }
  if (!globals.HTMLDivElement) globals.HTMLDivElement = class HTMLDivElement {};
  if (!globals.HTMLSpanElement) globals.HTMLSpanElement = class HTMLSpanElement {};
  const win = window as unknown as Record<string, unknown>;
  if (!win.setInterval) win.setInterval = setInterval;
  if (!win.clearInterval) win.clearInterval = clearInterval;
  if (!win.setTimeout) win.setTimeout = setTimeout;
  if (!win.clearTimeout) win.clearTimeout = clearTimeout;
  if (!win.queueMicrotask) win.queueMicrotask = queueMicrotask;
  const proto = Object.getPrototypeOf(document.body) as Record<string, unknown>;
  const baseDispatch = proto.dispatchEvent as (this: MiniElement, ev: Event) => boolean;
  proto.dispatchEvent = function (this: MiniElement, ev: Event) {
    const event = ev as unknown as AnyEvent;
    if (event.currentTarget == null) {
      try {
        Object.defineProperty(ev, 'currentTarget', {
          value: this,
          configurable: true,
          writable: true,
        });
      } catch {
        /* ignore */
      }
    }
    return baseDispatch.call(this, ev);
  };
  return env;
}

export interface Mounted {
  host: MiniElement;
  dispose: () => void;
}

/** Mount a JSX thunk into a host div appended to document.body. */
export function mount(node: () => unknown): Mounted {
  const host = document.createElement('div') as unknown as MiniElement;
  document.body.appendChild(host);
  const dispose = render(node as () => never, host as unknown as Element);
  return {
    host,
    dispose: () => {
      dispose();
      host.remove();
    },
  };
}

// Resolved lazily so the preload alias in tests/helpers/mock-solid.ts wins.
const { render } = await import('@solidjs/web');

/** Collapse whitespace in an element's text content. */
export function text(el: MiniElement | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function dispatch(el: MiniElement, type: string, init: Record<string, unknown> = {}) {
  const ev = {
    type,
    target: el,
    bubbles: true,
    defaultPrevented: false,
    composedPath: () => [el],
    stopPropagation() {
      (ev as AnyEvent).__stopped = true;
    },
    stopImmediatePropagation() {
      (ev as AnyEvent).__stopped = true;
    },
    preventDefault() {
      ev.defaultPrevented = true;
    },
    ...init,
  };
  el.dispatchEvent(ev as unknown as Event);
  return ev;
}

/** Click an element through the bubbling mini-DOM dispatcher. */
export function click(el: MiniElement | null | undefined): void {
  if (!el) throw new Error('click: element missing');
  dispatch(el, 'click');
}

/** Set an input/select value and fire `input`. */
export function fireInput(el: MiniElement | null | undefined, value: string): void {
  if (!el) throw new Error('fireInput: element missing');
  el.value = value;
  dispatch(el, 'input');
}

/** Set an input/select value and fire `change`. */
export function fireChange(el: MiniElement | null | undefined, value: string | boolean): void {
  if (!el) throw new Error('fireChange: element missing');
  if (typeof value === 'boolean') el.checked = value;
  else el.value = value;
  dispatch(el, 'change');
}

/** Dispatch a submit event on a form. */
export function fireSubmit(form: MiniElement | null | undefined): void {
  if (!form) throw new Error('fireSubmit: form missing');
  dispatch(form, 'submit');
}

/** Dispatch a keydown with the standard modifier fields. */
export function fireKeydown(
  el: MiniElement | null | undefined,
  key: string,
  init: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean } = {},
): AnyEvent {
  if (!el) throw new Error('fireKeydown: element missing');
  return dispatch(el, 'keydown', {
    key,
    shiftKey: init.shiftKey ?? false,
    ctrlKey: init.ctrlKey ?? false,
    metaKey: init.metaKey ?? false,
    altKey: init.altKey ?? false,
  });
}

/** Wait one macrotask so `onSettled` / effects flush. */
export function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

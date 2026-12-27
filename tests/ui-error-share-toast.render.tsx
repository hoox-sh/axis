/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * ErrorShareToast: hidden without a pending offer, renders the status toast
 * contract when an offer exists, Dismiss clears the offer, Escape dismisses
 * while visible without stealing focus, and Share calls the opt-in transfer
 * exactly once with the pending offer while showing busy.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { click, flush, installRenderEnv, mount, text } from './helpers/render-harness';

const env = installRenderEnv();

let acceptCalls: Array<unknown> = [];
let dismissCalls = 0;
let resolveAccept: (() => void) | null = null;

mock.module('../src/ui/error-share', () => ({
  acceptErrorShareOffer: (offer: unknown) => {
    acceptCalls.push(offer);
    return new Promise<void>((resolve) => {
      resolveAccept = resolve;
    });
  },
  dismissErrorShareOffer: () => {
    dismissCalls++;
  },
}));

const { ErrorShareToast } = await import('../src/ui/ErrorShareToast');
const { setStore } = await import('../src/store');

const OFFER = {
  id: 'errshare_test',
  summary: 'Chart apply failed: kaboom',
  payload: { kind: 'axis-error-diagnostic' },
  at: 1,
};

describe('ErrorShareToast', () => {
  beforeEach(() => {
    acceptCalls = [];
    dismissCalls = 0;
    resolveAccept = null;
    setStore('errorShareOffer', null);
  });

  it('renders nothing when there is no pending offer', () => {
    const view = mount(() => <ErrorShareToast />);
    expect(view.host.querySelector('[data-testid="axis-error-share-toast"]')).toBeNull();
    view.dispose();
  });

  it('renders the offer as a labelled status toast with summary and both actions', () => {
    setStore('errorShareOffer', OFFER as never);
    const view = mount(() => <ErrorShareToast />);
    const toast = view.host.querySelector(
      '[data-testid="axis-error-share-toast"]',
    ) as MiniElement | null;
    expect(toast).not.toBeNull();
    expect(toast?.getAttribute('role')).toBe('status');
    expect(toast?.getAttribute('aria-modal')).toBeNull();
    expect(toast?.getAttribute('aria-label')).toBe('Share error diagnostic');
    expect(text(toast)).toContain('Error diagnostic');
    expect(text(toast)).toContain('Chart apply failed: kaboom');
    expect(text(toast)).toContain('Nothing is uploaded automatically');
    expect(toast?.querySelector('[data-testid="axis-error-share-dismiss"]')).not.toBeNull();
    expect(toast?.querySelector('[data-testid="axis-error-share-accept"]')).not.toBeNull();
    view.dispose();
  });

  it('Dismiss calls dismissErrorShareOffer', () => {
    setStore('errorShareOffer', OFFER as never);
    const view = mount(() => <ErrorShareToast />);
    click(view.host.querySelector('[data-testid="axis-error-share-dismiss"]'));
    expect(dismissCalls).toBe(1);
    expect(acceptCalls.length).toBe(0);
    view.dispose();
  });

  it('Escape dismisses while visible and never moves focus', async () => {
    const outside = document.createElement('button') as unknown as MiniElement;
    document.body.appendChild(outside);
    outside.focus();
    setStore('errorShareOffer', OFFER as never);
    const view = mount(() => <ErrorShareToast />);
    await flush();
    expect(document.activeElement).toBe(outside);

    const esc = env.makeKeyEvent('Escape', { target: document.body as MiniElement });
    env.dispatchWindow('keydown', esc.ev);
    expect(dismissCalls).toBe(1);
    expect(document.activeElement).toBe(outside);

    view.dispose();
    outside.remove();
  });

  it('Share runs the transfer once while busy and passes the pending offer', async () => {
    setStore('errorShareOffer', OFFER as never);
    const view = mount(() => <ErrorShareToast />);
    await flush();
    const accept = view.host.querySelector(
      '[data-testid="axis-error-share-accept"]',
    ) as MiniElement;

    click(accept);
    await flush();
    expect(acceptCalls.length).toBe(1);
    expect(JSON.parse(JSON.stringify(acceptCalls[0]))).toEqual(OFFER);

    // A second click while busy must not start a second transfer.
    click(accept);
    await flush();
    expect(acceptCalls.length).toBe(1);

    // Escape is ignored while the transfer is in flight.
    const esc = env.makeKeyEvent('Escape', { target: document.body as MiniElement });
    env.dispatchWindow('keydown', esc.ev);
    expect(dismissCalls).toBe(0);

    resolveAccept?.();
    await flush();
    view.dispose();
  });
});

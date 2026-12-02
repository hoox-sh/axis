/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * PriceTicker mount shape: reduced-motion static mode, the optimistic
 * single-set first paint, pending rows, and the a11y contract that must be
 * true before any tick.
 *
 * Post-mount reactivity (clone after measurement, node identity, focus) is
 * **not** observable here: Bun's JSX runtime does not run Solid's compiler, so
 * signal writes after `render()` do not update the mini DOM. Those assertions
 * live in `e2e/price-ticker.spec.ts` against a real browser.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';
import type { StartWatchlistQuotesOpts } from '../src/data/watchlist-live';
import { installMiniDom, type MiniElement } from './helpers/mini-dom';

installMiniDom();

mock.module('../src/data/watchlist-live', () => ({
  startWatchlistQuotes: (_opts: StartWatchlistQuotesOpts) => ({ stop: () => {} }),
}));

const { render } = await import('@solidjs/web');
const { PriceTicker } = await import('../src/ui/extras/PriceTicker');
const { setStore } = await import('../src/store');

const TICKER_DEFAULTS = {
  enabled: true,
  symbols: ['BTCUSDT', 'ETHUSDT'],
  speed: 1,
  direction: 'left' as const,
  showChange: true,
  itemSpacing: 1.5,
  bandHeight: 22,
  fontSize: 11,
  opacity: 1,
  draggable: true,
  offsetY: 0,
};

function installMedia(reduced: boolean) {
  (globalThis.window as unknown as { matchMedia: (q: string) => unknown }).matchMedia = (
    query: string,
  ) => ({
    matches: reduced && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
}

function mount() {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const dispose = render(() => <PriceTicker />, host);
  return {
    host: host as MiniElement,
    dispose: () => {
      dispose();
      host.remove();
    },
  };
}

function text(el: Element | null): string {
  return ((el as MiniElement | null)?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

describe('PriceTicker mount', () => {
  beforeEach(() => {
    installMedia(false);
    setStore('source', 'csv-upload');
    setStore('symbol', 'BTCUSDT');
    setStore('extras', 'ticker', TICKER_DEFAULTS);
  });

  it('paints one optimistic set with no clone or pause before measurement', () => {
    const view = mount();
    const section = view.host.querySelector('[data-testid="axis-extra-ticker"]');
    expect(section?.getAttribute('aria-label')).toBe('Price ticker');
    expect(section?.getAttribute('data-conn')).toBe('live');
    expect(section?.classList.contains('is-static')).toBe(true);
    expect(view.host.querySelectorAll('[data-testid="axis-extra-ticker-set"]').length).toBe(1);
    expect(view.host.querySelector('[data-testid="axis-extra-ticker-set-clone"]')).toBeNull();
    expect(view.host.querySelector('[data-testid="axis-extra-ticker-pause"]')).toBeNull();
    expect(view.host.querySelectorAll('[aria-live]').length).toBe(0);
    view.dispose();
  });

  it('renders one set, no clone, no pause under reduced motion', () => {
    installMedia(true);
    const view = mount();
    const section = view.host.querySelector('[data-testid="axis-extra-ticker"]');
    expect(section?.classList.contains('is-static')).toBe(true);
    expect(view.host.querySelectorAll('[data-testid="axis-extra-ticker-set"]').length).toBe(1);
    expect(view.host.querySelector('[data-testid="axis-extra-ticker-set-clone"]')).toBeNull();
    expect(view.host.querySelector('[data-testid="axis-extra-ticker-pause"]')).toBeNull();
    view.dispose();
  });

  it('renders pending rows as em dashes with an action label', () => {
    const view = mount();
    const btc = view.host.querySelector('[data-testid="axis-extra-ticker-item-BTCUSDT"]');
    expect(btc?.classList.contains('is-pending')).toBe(true);
    expect(text(btc?.querySelector('[data-part="price"]') ?? null)).toBe('—');
    expect(text(btc?.querySelector('[data-part="change"]') ?? null)).toContain('—');
    expect(btc?.getAttribute('aria-label')).toBe('BTCUSDT, price pending. Open on chart');
    view.dispose();
  });

  it('marks the selected symbol current and leaves no pin semantics', () => {
    const view = mount();
    const btc = view.host.querySelector('[data-testid="axis-extra-ticker-item-BTCUSDT"]');
    const eth = view.host.querySelector('[data-testid="axis-extra-ticker-item-ETHUSDT"]');
    expect(btc?.getAttribute('aria-current')).toBe('true');
    expect(eth?.getAttribute('aria-current')).toBeNull();
    expect(btc?.hasAttribute('aria-pressed')).toBe(false);
    expect(btc?.classList.contains('is-pinned')).toBe(false);
    expect(
      view.host.querySelectorAll('[data-testid="axis-extra-ticker-item-BTCUSDT"]').length,
    ).toBe(1);
    expect(
      view.host.querySelectorAll('[data-testid="axis-extra-ticker-item-ETHUSDT"]').length,
    ).toBe(1);
    view.dispose();
  });
});

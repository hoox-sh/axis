/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * DsmComposer: form contract, estimate/preset rendering, valid submit routing
 * to `startBackfill` + notify/started callbacks, validation guards (bad date,
 * future date, empty symbol), preset date updates, and use-chart reset.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import {
  click,
  fireInput,
  fireSubmit,
  flush,
  installRenderEnv,
  mount,
  text,
} from './helpers/render-harness';

installRenderEnv();

type StartOpts = {
  sourceId?: string;
  symbol?: string;
  interval?: string;
  targetFromSec?: number;
  applyWhenComplete?: boolean;
};
const started: StartOpts[] = [];

function parseDate(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 1000;
}

mock.module('../src/data/data-source-manager', () => ({
  DSM_MAX_BARS_PER_JOB: 50_000,
  DSM_MAX_PAGES: 200,
  defaultPastDateInput: () => '2026-01-01',
  pastDateInputToSec: (value: string) => parseDate(value),
  startBackfill: (opts: StartOpts) => {
    started.push(opts);
    return 'dsj_test_1234567890';
  },
}));

const { DsmComposer } = await import('../src/ui/dsm/DsmComposer');
const { BACKFILL_PRESETS, dateInputDaysAgo } = await import('../src/ui/dsm/estimate');
const { setStore } = await import('../src/store');

function makeProps(overrides: Partial<Record<string, unknown>> = {}) {
  const calls = { notify: [] as string[], startedIds: [] as string[], closes: 0 };
  const props = {
    testIdPrefix: 't',
    onNotify: (msg: string) => calls.notify.push(msg),
    onStarted: (id: string) => calls.startedIds.push(id),
    onCloseRequest: (_e?: unknown) => {
      calls.closes++;
    },
    ...overrides,
  };
  return { props, calls };
}

describe('DsmComposer', () => {
  beforeEach(async () => {
    started.length = 0;
    setStore('symbol', 'BTCUSDT');
    setStore('interval', '1d');
    setStore('source', 'binance-rest');
    await flush();
  });

  afterEach(() => {
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('renders the form, initial chart settings, estimate, and presets', async () => {
    const { props } = makeProps();
    const view = mount(() => <DsmComposer {...(props as never)} />);
    await flush();
    const form = view.host.querySelector('[data-testid="t-form"]') as MiniElement;
    expect(form).not.toBeNull();
    expect(form.localName).toBe('form');
    expect(text(form)).toContain('New job');
    expect(text(form)).toContain('BTCUSDT · 1d · binance-rest');

    const symbol = form.querySelector('[data-testid="t-symbol"]') as MiniElement;
    expect(symbol.value).toBe('BTCUSDT');
    const interval = form.querySelector('[data-testid="t-interval"]') as MiniElement;
    expect(interval.value).toBe('1d');
    const source = form.querySelector('[data-testid="t-source"]') as MiniElement;
    expect(source.value).toBe('binance-rest');
    expect(source.hasAttribute('disabled')).toBe(true);
    const date = form.querySelector('[data-testid="t-past-date"]') as MiniElement;
    expect(date.value).toBe('2026-01-01');

    const presets = form.querySelectorAll('[data-testid="t-preset-30d"]');
    expect(presets.length).toBe(1);
    for (const preset of BACKFILL_PRESETS) {
      expect(form.querySelector(`[data-testid="t-preset-${preset.id}"]`)).not.toBeNull();
    }
    const estimate = form.querySelector('[data-testid="t-estimate"]') as MiniElement;
    expect(estimate.getAttribute('aria-live')).toBe('polite');
    expect(text(estimate)).toContain('Span');
    expect(text(estimate)).toContain('Bars');
    expect(text(estimate)).toContain('Pages');
    expect(form.querySelector('[data-testid="t-start"]')).not.toBeNull();
    expect(form.querySelector('[data-testid="t-apply-when-done"]')).not.toBeNull();
    view.dispose();
  });

  it('submits a valid job to startBackfill and notifies callbacks', async () => {
    const { props, calls } = makeProps();
    const view = mount(() => <DsmComposer {...(props as never)} />);
    await flush();
    const form = view.host.querySelector('[data-testid="t-form"]') as MiniElement;
    fireSubmit(form);
    await flush();
    expect(started.length).toBe(1);
    expect(started[0]?.sourceId).toBe('binance-rest');
    expect(started[0]?.symbol).toBe('BTCUSDT');
    expect(started[0]?.interval).toBe('1d');
    expect(started[0]?.targetFromSec).toBe(parseDate('2026-01-01'));
    expect(started[0]?.applyWhenComplete).toBe(false);
    expect(calls.notify.length).toBe(1);
    expect(calls.notify[0]).toContain('Started background job');
    expect(calls.startedIds).toEqual(['dsj_test_1234567890']);
    view.dispose();
  });

  it('preset click updates the target date used by the next submit', async () => {
    const { props } = makeProps();
    const view = mount(() => <DsmComposer {...(props as never)} />);
    await flush();
    const preset = BACKFILL_PRESETS[1];
    if (!preset) throw new Error('missing backfill preset');
    click(view.host.querySelector(`[data-testid="t-preset-${preset.id}"]`));
    await flush();
    fireSubmit(view.host.querySelector('[data-testid="t-form"]'));
    await flush();
    expect(started.length).toBe(1);
    expect(started[0]?.targetFromSec).toBe(parseDate(dateInputDaysAgo(preset.days)));
    view.dispose();
  });

  it('rejects invalid/future dates and falls back to the chart symbol when empty', async () => {
    const { props } = makeProps();
    const view = mount(() => <DsmComposer {...(props as never)} />);
    await flush();
    const form = view.host.querySelector('[data-testid="t-form"]') as MiniElement;
    const date = form.querySelector('[data-testid="t-past-date"]') as MiniElement;

    fireInput(date, 'not-a-date');
    await flush();
    fireSubmit(form);
    await flush();
    expect(started.length).toBe(0);

    fireInput(date, '2999-01-01');
    await flush();
    fireSubmit(form);
    await flush();
    expect(started.length).toBe(0);

    fireInput(date, '2026-01-01');
    fireInput(form.querySelector('[data-testid="t-symbol"]'), '');
    await flush();
    fireSubmit(form);
    await flush();
    expect(started.length).toBe(1);
    expect(started[0]?.symbol).toBe('BTCUSDT');
    view.dispose();
  });

  it('Chart button resets dirty symbol/interval to the chart settings and close fires', async () => {
    const { props, calls } = makeProps();
    const view = mount(() => <DsmComposer {...(props as never)} />);
    await flush();
    const form = view.host.querySelector('[data-testid="t-form"]') as MiniElement;
    fireInput(form.querySelector('[data-testid="t-symbol"]'), 'ethusdt');
    await flush();
    click(form.querySelector('[data-testid="t-use-chart"]'));
    await flush();
    fireSubmit(form);
    await flush();
    expect(started[0]?.symbol).toBe('BTCUSDT');

    const closeBtn = form
      .querySelectorAll('button')
      .find((b) => b.getAttribute('aria-label') === 'Close new-job form') as MiniElement;
    expect(closeBtn).toBeDefined();
    click(closeBtn);
    expect(calls.closes).toBe(1);
    view.dispose();
  });
});

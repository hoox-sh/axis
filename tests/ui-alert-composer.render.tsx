/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * AlertComposer: create/edit draft contracts — initial form shell, validation
 * guard, create routing to the alerts store with "Last" price fill, edit
 * routing via `updateAlert`, and close/cancel callbacks.
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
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
import { installMemoryLocalStorage } from './setup';

installRenderEnv();
installMemoryLocalStorage();

const { AlertComposer } = await import('../src/ui/alerts/Composer');
const alerts = await import('../src/alerts/index');
const { setStore } = await import('../src/store');

type Request = {
  alert: Record<string, unknown> | null;
  duplicate?: boolean;
  name?: string;
};

function makeProps(request: Request, items: Array<Record<string, unknown>> = []) {
  const calls = {
    closes: 0,
    saved: [] as string[],
    statuses: [] as string[],
  };
  const props = {
    request: (_unused?: unknown) => request,
    items: (_unused?: unknown) => items,
    notifPerm: 'default',
    notifyGranted: 0,
    onClose: (_e?: unknown) => {
      calls.closes++;
    },
    onSaved: (message: string) => calls.saved.push(message),
    onStatus: (message: string) => calls.statuses.push(message),
  };
  return { props, calls };
}

function formOf(host: MiniElement): MiniElement {
  const form = host.querySelector('form') as MiniElement | null;
  if (!form) throw new Error('missing composer form');
  return form;
}

describe('AlertComposer', () => {
  beforeEach(async () => {
    alerts._resetAlertsForTests();
    setStore('symbol', 'BTCUSDT');
    setStore('interval', '1h');
    setStore('bars', [{ time: 1, open: 1, high: 1, low: 1, close: 42000, volume: 1 }] as never);
    await flush();
  });

  afterEach(() => {
    alerts._resetAlertsForTests();
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('renders the create form shell with name, symbol, kind, price, and actions', async () => {
    const { props } = makeProps({ alert: null });
    const view = mount(() => <AlertComposer {...(props as never)} />);
    await flush();
    const section = view.host.querySelector('[data-testid="axis-alerts-composer"]') as MiniElement;
    expect(section).not.toBeNull();
    expect(section.getAttribute('aria-label')).toBe('Create alert');
    expect(text(section)).toContain('New alert');
    expect(section.querySelector('[data-testid="axis-alerts-name"]')).not.toBeNull();
    expect(section.querySelector('[data-testid="axis-alerts-symbol"]')).not.toBeNull();
    expect(section.querySelector('[data-testid="axis-alerts-kind"]')).not.toBeNull();
    expect(section.querySelector('[data-testid="axis-alerts-price"]')).not.toBeNull();
    expect(section.querySelector('[data-testid="axis-alerts-create"]')).not.toBeNull();
    expect(section.querySelector('[data-testid="axis-alerts-cancel"]')).not.toBeNull();
    view.dispose();
  });

  it('creates an alert from the draft and routes Last price fill', async () => {
    const { props, calls } = makeProps({ alert: null });
    const view = mount(() => <AlertComposer {...(props as never)} />);
    await flush();
    const form = formOf(view.host);
    fireInput(form.querySelector('[data-testid="axis-alerts-name"]'), 'BTC breakout');
    await flush();
    click(form.querySelector('[data-testid="axis-alerts-use-last"]'));
    await flush();
    fireSubmit(form);
    await flush();
    expect(calls.saved).toEqual(['Alert created.']);
    const list = alerts.listAlerts();
    expect(list.length).toBe(1);
    expect(list[0]?.name).toBe('BTC breakout');
    expect(list[0]?.symbol).toBe('BTCUSDT');
    expect(list[0]?.kind).toBe('price_cross');
    expect(list[0]?.params?.['price']).toBe(42000);
    view.dispose();
  });

  it('does not save an invalid draft (missing price)', async () => {
    const { props, calls } = makeProps({ alert: null });
    const view = mount(() => <AlertComposer {...(props as never)} />);
    await flush();
    fireSubmit(formOf(view.host));
    await flush();
    expect(calls.saved).toEqual([]);
    expect(alerts.listAlerts().length).toBe(0);
    view.dispose();
  });

  it('edits an existing alert and reports Alert updated', async () => {
    const existing = alerts.createAlert({
      name: 'Old alert',
      symbol: 'BTCUSDT',
      kind: 'price_cross',
      params: { price: 100 },
    });
    const items = () => alerts.listAlerts();
    const { props, calls } = makeProps({ alert: existing }, items());
    const view = mount(() => <AlertComposer {...(props as never)} />);
    await flush();
    fireSubmit(formOf(view.host));
    await flush();
    expect(calls.saved).toEqual(['Alert updated.']);
    const list = alerts.listAlerts();
    expect(list.length).toBe(1);
    expect(list[0]?.name).toBe('Old alert');
    expect(list[0]?.params?.['price']).toBe(100);
    view.dispose();
  });

  it('closes via the X button and Cancel button', async () => {
    const { props, calls } = makeProps({ alert: null });
    const view = mount(() => <AlertComposer {...(props as never)} />);
    await flush();
    click(view.host.querySelector('[data-testid="axis-alerts-composer-close"]'));
    click(view.host.querySelector('[data-testid="axis-alerts-cancel"]'));
    expect(calls.closes).toBe(2);
    view.dispose();
  });
});

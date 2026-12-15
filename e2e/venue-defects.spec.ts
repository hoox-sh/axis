/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Venue Manager defects (user-reported on live 00df3c6c) — browser repro.
 *
 * Defect 1: Topbar Venue picker shows the wrong venue after a manager run.
 * Defect 2: checker outcomes never applied (unavailable stay enabled).
 *
 * Not @smoke — run directly:
 *   bunx playwright test e2e/venue-defects.spec.ts
 */

import { expect, test } from '@playwright/test';
import { seedAxisStore } from './charts';

/** Kline-shaped body that satisfies any candle-fetching transport. */
const CANDLES = (n = 50) =>
  JSON.stringify(
    Array.from({ length: n }, (_, i) => [
      1_700_000_000_000 + i * 3_600_000,
      '100',
      '101',
      '99',
      '100.5',
      '10',
    ]),
  );

test.beforeEach(async ({ page }) => {
  await seedAxisStore(page, { autoload: false });

  // Catch-all first (Playwright consults the most recent route first).
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
      return route.abort(); // sidecar / pyne-pro probes: clean connection-refused
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: CANDLES() });
  });
  // Specifics (higher priority than the catch-all).
  await page.route('**/okx.com/**', (r) =>
    r.fulfill({ status: 500, contentType: 'text/plain', body: 'down' }),
  );
  await page.route('**/bybit.com/**', (r) =>
    r.fulfill({ status: 500, contentType: 'text/plain', body: 'down' }),
  );
  await page.route('**/datafeed/health', (r) =>
    r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '["bitget","kucoin","gateio"]',
    }),
  );
  await page.route('**/datafeed/ohlcv**', async (r) => {
    const exchange = new URL(r.request().url()).searchParams.get('exchange');
    if (exchange === 'bitget') {
      await r.fulfill({ status: 500, contentType: 'text/plain', body: 'exchange down' });
    } else {
      await r.fulfill({ status: 200, contentType: 'application/json', body: CANDLES(5) });
    }
  });
});

test('manager outcomes apply and the venue picker stays truthful', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('axis-topbar')).toBeVisible();

  // Park the picker on OKX — second native row, NOT the first option.
  await page.getByTestId('axis-select-source').selectOption('okx-rest');

  // Open the Venue Manager and let the check settle.
  await page.getByTestId('axis-btn-venue-manager').click();
  const manager = page.getByRole('dialog', { name: 'Venue Manager' });
  await expect(manager).toBeVisible();
  await expect(page.getByTestId('axis-vm-row-okx-rest')).toHaveAttribute(
    'data-status',
    'unavailable',
    {
      timeout: 30_000,
    },
  );
  await expect(page.getByTestId('axis-vm-row-bybit-rest')).toHaveAttribute(
    'data-status',
    'unavailable',
  );
  await expect(page.getByTestId('axis-vm-row-ccxt:bitget')).toHaveAttribute(
    'data-status',
    'unavailable',
  );
  await expect(page.getByTestId('axis-vm-row-binance-rest')).toHaveAttribute(
    'data-status',
    'available',
  );
  await expect(page.locator('.axis-vm-row[data-status="checking"]')).toHaveCount(0, {
    timeout: 30_000,
  });

  // DEFECT 2 (apply, in-manager): the unavailable rows flip to disabled.
  await expect(page.getByTestId('axis-vm-row-okx-rest')).toHaveClass(/is-disabled/);
  await expect(page.getByTestId('axis-vm-row-bybit-rest')).toHaveClass(/is-disabled/);
  const persisted = await page.evaluate(() => localStorage.getItem('axis.venueManager.state'));
  expect(JSON.parse(persisted ?? '{}').disabled).toEqual(
    expect.arrayContaining(['okx-rest', 'bybit-rest', 'ccxt:bitget']),
  );

  await page.getByTestId('axis-vm-close').click();
  await expect(manager).toBeHidden();

  // DEFECT 2 (apply, picker): disabled non-active rows are gone from the
  // dropdown; the active-but-disabled token stays (relabeled).
  const optionValues = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="axis-select-source"] option')].map(
      (o) => (o as HTMLOptionElement).value,
    ),
  );
  expect(optionValues).not.toContain('bybit-rest');
  expect(optionValues).not.toContain('ccxt:bitget');
  expect(optionValues).toContain('okx-rest');

  // DEFECT 1: the select still displays the venue we parked on.
  const sel = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="axis-select-source"]') as HTMLSelectElement;
    return { value: el.value, label: el.selectedOptions[0]?.textContent?.trim() ?? '' };
  });
  expect(sel.value).toBe('okx-rest');
  expect(sel.label).toMatch(/OKX/);
});

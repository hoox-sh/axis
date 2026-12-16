/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Venue Manager — scope-switch supersede race (user-reported "after changing
 * the selection different times the showed content is wrong").
 *
 * Regression coverage for the run-lifecycle defect: a superseded run's late
 * probes must never overwrite the current run's rows, and switching scope
 * must clear the previous scope's rows BEFORE the new scope enumerates
 * (`native+all` waits on the gateway `/health` round-trip, which this spec
 * holds behind a controllable gate so the assertion is deterministic).
 *
 * Not @smoke — run directly:
 *   bunx playwright test e2e/venue-scope-switch.spec.ts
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

/** Gateway `/health` payload: pinned list plus one non-pinned extra (gemini). */
const HEALTH_BODY = JSON.stringify({
  ccxt_exchanges: ['bitget', 'kucoin', 'gateio', 'htx', 'phemex', 'bingx', 'gemini'],
});

// Deterministic gate for the /health round-trip: the route handler awaits
// this promise, so the test decides exactly when the gateway "responds".
let releaseHealth: (() => void) | null = null;
let healthGate: Promise<void> = Promise.resolve();

test.beforeEach(async ({ page }) => {
  releaseHealth = null;
  healthGate = new Promise<void>((resolve) => {
    releaseHealth = resolve;
  });

  await seedAxisStore(page, { autoload: false });
  // Start on the native-only scope: no gateway round-trip on first open,
  // so the /health cache (60s TTL) stays cold and the gated route below is
  // guaranteed to be consulted when the user switches to "Native + all CCXT".
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'axis.venueManager.state',
      JSON.stringify({ disabled: [], scope: 'native' }),
    );
  });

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
  await page.route('**/datafeed/health', async (route) => {
    // Deterministic: the response only goes out once the test releases the
    // gate, so the pre-enumeration state is observable without races.
    await healthGate;
    await route.fulfill({ status: 200, contentType: 'application/json', body: HEALTH_BODY });
  });
  await page.route('**/datafeed/ohlcv**', async (r) => {
    const exchange = new URL(r.request().url()).searchParams.get('exchange');
    if (exchange === 'bitget') {
      await r.fulfill({ status: 500, contentType: 'text/plain', body: 'exchange down' });
    } else {
      await r.fulfill({ status: 200, contentType: 'application/json', body: CANDLES(5) });
    }
  });
});

test('scope switch never shows superseded rows; rows and persisted state converge on the latest run', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByTestId('axis-topbar')).toBeVisible();

  // Open the Venue Manager: scope is `native`, six native rows only.
  await page.getByTestId('axis-btn-venue-manager').click();
  const manager = page.getByRole('dialog', { name: 'Venue Manager' });
  await expect(manager).toBeVisible();
  await expect(page.locator('.axis-vm-row')).toHaveCount(6);
  await expect(page.locator('.axis-vm-row[data-status="checking"]')).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect(page.getByTestId('axis-vm-row-binance-rest')).toHaveAttribute(
    'data-status',
    'available',
  );
  await expect(page.getByTestId('axis-vm-row-okx-rest')).toHaveAttribute(
    'data-status',
    'unavailable',
  );
  await expect(page.getByTestId('axis-vm-row-bybit-rest')).toHaveAttribute(
    'data-status',
    'unavailable',
  );

  // Switch to "Native + all CCXT". The gateway /health enumeration is gated,
  // so the previous scope's rows must be gone BEFORE any CCXT row can appear.
  await page.getByTestId('axis-vm-scope-native+all').click();
  await expect(page.locator('.axis-vm-row')).toHaveCount(0);
  await expect(page.locator('[data-testid^="axis-vm-row-ccxt:"]')).toHaveCount(0);
  await expect(page.getByTestId('axis-vm-recheck-all')).toContainText('Checking…');

  // Release the gateway; enumeration resolves and the full scope renders:
  // 6 native + 6 pinned CCXT + 1 extra listed by the gateway (gemini).
  releaseHealth?.();
  await expect(page.locator('.axis-vm-row')).toHaveCount(13, { timeout: 15_000 });
  await expect(page.locator('.axis-vm-row[data-status="checking"]')).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect(page.getByTestId('axis-vm-row-binance-rest')).toHaveAttribute(
    'data-status',
    'available',
  );
  await expect(page.getByTestId('axis-vm-row-okx-rest')).toHaveAttribute(
    'data-status',
    'unavailable',
  );
  await expect(page.getByTestId('axis-vm-row-ccxt:bitget')).toHaveAttribute(
    'data-status',
    'unavailable',
  );
  await expect(page.getByTestId('axis-vm-row-ccxt:gemini')).toHaveAttribute(
    'data-status',
    'available',
  );

  // Switch back to "Native only": CCXT rows disappear, natives re-probe.
  await page.getByTestId('axis-vm-scope-native').click();
  await expect(page.locator('.axis-vm-row')).toHaveCount(6, { timeout: 15_000 });
  await expect(page.locator('[data-testid^="axis-vm-row-ccxt:"]')).toHaveCount(0);
  await expect(page.locator('.axis-vm-row[data-status="checking"]')).toHaveCount(0, {
    timeout: 15_000,
  });
  // Statuses come from the latest run — not a mix of earlier scopes.
  await expect(page.getByTestId('axis-vm-row-binance-rest')).toHaveAttribute(
    'data-status',
    'available',
  );
  await expect(page.getByTestId('axis-vm-row-okx-rest')).toHaveAttribute(
    'data-status',
    'unavailable',
  );
  await expect(page.getByTestId('axis-vm-row-bybit-rest')).toHaveAttribute(
    'data-status',
    'unavailable',
  );
  // Kraken's native plugin rejects the synthetic candle shape (as in the
  // venue-defects fixture), so the expected tally is 3/3.
  await expect(page.getByTestId('axis-vm-summary')).toContainText('3 available');
  await expect(page.getByTestId('axis-vm-summary')).toContainText('3 unavailable');

  // Persisted disabled set matches the accumulated checker outcomes
  // (available enables / unavailable disables / unknown never writes),
  // and contains nothing from outside the mocks.
  const persisted = await page.evaluate(() => localStorage.getItem('axis.venueManager.state'));
  expect(JSON.parse(persisted ?? '{}').disabled).toEqual([
    'bybit-rest',
    'ccxt:bitget',
    'kraken-rest',
    'okx-rest',
  ]);
});

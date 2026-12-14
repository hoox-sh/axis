/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Status-bar: the signal line. Live + Last + bars + Telemetry chevron are
 * always on; attention chips (feed · on-chain · pair) stay hidden on a
 * healthy session. The HUD inspector opens on click, never on hover, and
 * the chevron opens the telemetry deck above the row without replacing it.
 */
import { test, expect } from '@playwright/test';
import { seedAxisStore, stubAppNetwork } from './charts';

test.describe('status-bar signal line', () => {
  test.beforeEach(async ({ page }) => {
    await stubAppNetwork(page, {
      status: 'success',
      plots: [1, 2, 3, 4, 5],
      series: {},
      events: [],
      meta: { script_name: 'statusbar', overlay: true, ms: 8 },
    });
    await seedAxisStore(page, {
      panelChrome: { statusbar: { open: true } },
    });
  });

  test('always-on set: Live, Last, bars, Telemetry — attention chips hidden', async ({ page }) => {
    await page.goto('/');
    const bar = page.getByTestId('axis-statusbar');
    await expect(bar).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('axis-connection-hud')).toBeVisible();

    // Always-on set, nothing else on the left segment.
    await expect(page.getByTestId('axis-hud-live')).toBeVisible();
    await expect(page.getByTestId('axis-tick-indicator')).toBeVisible();
    await expect(page.getByTestId('axis-statusbar-counts')).toBeVisible();
    await expect(page.getByTestId('axis-statusbar-bars')).toBeVisible();
    await expect(page.getByTestId('axis-statusbar-expand')).toBeVisible();

    // Cut chips never render on a healthy session.
    await expect(page.getByTestId('axis-hud-compose')).toHaveCount(0);
    await expect(page.getByTestId('axis-hud-provider')).toHaveCount(0);
    await expect(page.getByTestId('axis-hud-feed')).toHaveCount(0);
    await expect(page.getByTestId('axis-hud-onc')).toHaveCount(0);
    await expect(page.getByTestId('axis-hud-pair-fix')).toHaveCount(0);

    // Cut right-hand counts are gone.
    await expect(page.getByTestId('axis-statusbar-dataset')).toHaveCount(0);
    await expect(page.getByTestId('axis-statusbar-scripts')).toHaveCount(0);
    await expect(page.getByTestId('axis-statusbar-panes')).toHaveCount(0);
  });

  test('HUD inspector opens on click, not hover', async ({ page }) => {
    await page.goto('/');
    const bar = page.getByTestId('axis-statusbar');
    await expect(bar).toBeVisible({ timeout: 30_000 });

    const live = page.getByTestId('axis-hud-live');
    await expect(live).toBeVisible();
    await live.hover();
    await expect(page.getByTestId('axis-hud-info')).toHaveCount(0);

    await live.click();
    const inspector = page.getByTestId('axis-hud-info');
    await expect(inspector).toBeVisible();
    await expect(inspector).toHaveAttribute('role', 'dialog');

    await page.keyboard.press('Escape');
    await expect(inspector).toHaveCount(0);

    await live.click();
    await expect(page.getByTestId('axis-hud-info')).toBeVisible();
    await live.click();
    await expect(page.getByTestId('axis-hud-info')).toHaveCount(0);
  });

  test('telemetry deck expands above the signal line and absorbs the cut facts', async ({
    page,
  }) => {
    await page.goto('/');
    const bar = page.getByTestId('axis-statusbar');
    await expect(bar).toBeVisible({ timeout: 30_000 });
    await expect(bar).toHaveAttribute('data-expanded', '0');
    await expect(page.getByTestId('axis-statusbar-counts')).toBeVisible();
    await expect(page.getByTestId('axis-statusbar-bars')).toBeVisible();
    await expect(page.getByTestId('axis-telemetry-deck')).toHaveCount(0);

    await page.getByTestId('axis-statusbar-expand').click();
    await expect(bar).toHaveAttribute('data-expanded', '1');
    await expect(page.getByTestId('axis-telemetry-deck')).toBeVisible();
    await expect(page.getByTestId('axis-signal-path')).toBeVisible();
    await expect(page.getByTestId('axis-telemetry-latency')).toBeVisible();
    await expect(page.getByTestId('axis-telemetry-latency-run')).toBeVisible();
    // Paint row only exists once a live tick has landed; otherwise the card
    // says so instead of drawing an empty trend.
    await expect(
      page
        .getByTestId('axis-telemetry-latency-paint')
        .or(page.getByText(/Tick → frame samples appear/)),
    ).toBeVisible();
    await expect(page.getByTestId('axis-telemetry-depth')).toBeVisible();
    await expect(page.getByTestId('axis-telemetry-run')).toBeVisible();

    // Cut facts live here now: engine compose strip + Data/Studio shortcuts.
    await expect(page.getByTestId('axis-telemetry-compose')).toBeVisible();
    await expect(page.getByTestId('axis-telemetry-data')).toBeVisible();
    await expect(page.getByTestId('axis-telemetry-studio')).toBeVisible();

    // The deck opens above the row — it never replaces the signal line.
    await expect(page.getByTestId('axis-statusbar-counts')).toBeVisible();
    await expect(page.getByTestId('axis-hud-live')).toBeVisible();

    await page.getByTestId('axis-telemetry-close').click();
    await expect(page.getByTestId('axis-telemetry-deck')).toHaveCount(0);
    await expect(bar).toHaveAttribute('data-expanded', '0');

    // Escape closes the deck from the expand control.
    await page.getByTestId('axis-statusbar-expand').click();
    await expect(page.getByTestId('axis-telemetry-deck')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('axis-telemetry-deck')).toHaveCount(0);
    await expect(bar).toHaveAttribute('data-expanded', '0');
  });
});

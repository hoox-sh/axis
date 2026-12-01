/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Status-bar: HUD inspector opens on click, never on hover.
 * Scanline = Live/Last/Compose + bars/Dataset/Script/Pane; the chevron opens
 * the telemetry deck above it without replacing the scanline.
 */
import { test, expect } from '@playwright/test';
import { seedAxisStore, stubAppNetwork } from './charts';

test.describe('status-bar scanline', () => {
  test.beforeEach(async ({ page }) => {
    await stubAppNetwork(page, {
      status: 'success',
      plots: [1, 2, 3, 4, 5],
      series: {},
      events: [],
      meta: { script_name: 'statusbar', overlay: true, ms: 8 },
    });
    await seedAxisStore(page, {
      telemetry: { hud: { compact: true, overlay: false, diagnostics: false } },
      panelChrome: { statusbar: { open: true } },
    });
  });

  test('HUD inspector opens on click, not hover', async ({ page }) => {
    await page.goto('/');
    const bar = page.getByTestId('axis-statusbar');
    await expect(bar).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('axis-connection-hud')).toBeVisible();
    await expect(bar).toHaveAttribute('data-compact', '1');
    await expect(page.getByTestId('axis-statusbar-counts')).toBeVisible();
    await expect(page.getByTestId('axis-statusbar-bars')).toBeVisible();
    await expect(page.getByTestId('axis-statusbar-dataset')).toBeVisible();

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

  test('Compose inspector is click-open on compact chips', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('axis-statusbar')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('axis-statusbar')).toHaveAttribute('data-compact', '1');
    const compose = page.getByTestId('axis-hud-compose');
    await expect(compose).toBeVisible();
    await compose.hover();
    await expect(page.getByTestId('axis-compose-menu')).toHaveCount(0);
    await compose.click();
    await expect(page.getByTestId('axis-compose-menu')).toBeVisible();
    await expect(page.getByTestId('axis-compose-menu')).toHaveAttribute('role', 'dialog');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('axis-compose-menu')).toHaveCount(0);
  });

  test('telemetry deck expands above the scanline; counts stay put', async ({ page }) => {
    await page.goto('/');
    const bar = page.getByTestId('axis-statusbar');
    await expect(bar).toBeVisible({ timeout: 30_000 });
    await expect(bar).toHaveAttribute('data-expanded', '0');
    await expect(page.getByTestId('axis-hud-compose')).toBeVisible();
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

    // The deck opens above the row — it never replaces the scanline.
    await expect(page.getByTestId('axis-statusbar-counts')).toBeVisible();
    await expect(page.getByTestId('axis-hud-compose')).toBeVisible();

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

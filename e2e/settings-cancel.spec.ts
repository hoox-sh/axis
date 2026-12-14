/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Settings → General is a Save/Cancel tab.
 *
 * The status-bar toggles (and now the telemetry prefs) used to write the
 * store and `flushPersist()` from their `onChange`, so the change was
 * persisted before the footer's Save was pressed and Cancel could not
 * undo it. They are local until Save now — pinned here with the
 * share-on-error toggle, the General tab's surviving telemetry pref.
 */

import { expect, test } from '@playwright/test';
import { loadMockBars, stubAppNetwork } from './charts';
import { openStudio } from './studio';

test.describe('settings cancel semantics @settings', () => {
  test.beforeEach(async ({ page }) => {
    await stubAppNetwork(page, {
      status: 'success',
      plots: Array.from({ length: 32 }, (_, i) => i),
      series: {},
      events: [],
      meta: { script_name: 'e2e', ms: 4 },
    });
  });

  test('cancelling keeps the telemetry pref as it was', async ({ page }) => {
    await loadMockBars(page, { historyBars: 300, rollingWindowBars: 300 });
    await openStudio(page, 'settings');
    await expect(page.getByTestId('axis-settings')).toBeVisible();

    const share = page.getByTestId('axis-settings-share-on-error');
    const before = (await share.getAttribute('aria-checked')) ?? 'false';

    await share.click();
    await expect(share).not.toHaveAttribute('aria-checked', before);

    // General is a Save/Cancel tab: closing without saving must not persist.
    await page.getByTestId('axis-settings-close').click();
    await expect(page.getByTestId('axis-settings')).toHaveCount(0);

    await page.reload({ waitUntil: 'load' });
    await openStudio(page, 'settings');
    await expect(page.getByTestId('axis-settings-share-on-error')).toHaveAttribute(
      'aria-checked',
      before,
    );
  });
});

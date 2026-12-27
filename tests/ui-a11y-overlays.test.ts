/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Overlay a11y source contracts (design follow-up spec D3):
 * - Watchlist alert pop is a non-modal dialog: Escape at pop level, focus to
 *   the price field on open, focus return to the alert row under the shared rule.
 * - DrawingToolbar settings pop is a non-modal dialog: focus into the pop on
 *   open, focus return to the settings trigger under the shared rule.
 * - ErrorShareToast is a status toast: role=status, Escape dismiss (not busy),
 *   no focus trap.
 * - The three global Escape guards treat any `[role="dialog"]` as open.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

describe('Watchlist alert pop non-modal dialog contract', () => {
  const src = read('src/ui/Watchlist.tsx');

  it('keeps role=dialog + aria-label, no aria-modal, and a panel tabindex', () => {
    expect(src).toContain('role="dialog"');
    expect(src).toMatch(/aria-label=\{`Alert \$\{sym\(\)\}`\}/);
    expect(src).toContain('tabindex={-1}');
    expect(src).not.toContain('aria-modal');
  });

  it('handles Escape at the pop level and closes via closeAlert', () => {
    const pop = src.slice(src.indexOf('class="axis-wl-alert-pop"'));
    expect(pop).toContain("if (e.key !== 'Escape') return;");
    expect(pop).toContain('closeAlert();');
  });

  it('focuses the price field on open and returns focus to the alert row when focus is still owned', () => {
    expect(src).toContain('[data-testid="axis-watchlist-alert-price"]');
    expect(src).toContain('const anchor = alertAnchorEl;');
    expect(src).toContain('anchor?.focus();');
    expect(src).toContain('alertPopEl.contains(active)');
  });
});

describe('DrawingToolbar settings pop non-modal dialog contract', () => {
  const src = read('src/chart/DrawingToolbar.tsx');

  it('keeps role=dialog + aria-label, no aria-modal, tabindex, and focus management', () => {
    expect(src).toContain('role="dialog"');
    expect(src).toContain('aria-label="Drawing settings"');
    expect(src).toContain('tabindex={-1}');
    expect(src).not.toContain('aria-modal');
    expect(src).toContain('listFocusable(pop)[0] ?? pop');
    expect(src).toContain('querySelector(\'[data-testid="axis-drawing-settings"]\')');
    expect(src).toContain('settingsPopEl.contains(active)');
    // Existing Escape / outside dismiss stays.
    expect(src).toContain("if (e.key === 'Escape') {");
    expect(src).toContain("document.addEventListener('pointerdown', onDoc, true)");
  });
});

describe('ErrorShareToast status contract', () => {
  const src = read('src/ui/ErrorShareToast.tsx');

  it('uses role=status and Escape dismiss guarded by busy, with no focus trap', () => {
    expect(src).toContain('role="status"');
    expect(src).not.toContain('role="dialog"');
    expect(src).not.toContain('aria-modal');
    expect(src).not.toContain('installFocusTrap');
    expect(src).toContain("if (e.key !== 'Escape' || busy()) return;");
    expect(src).toContain('dismissErrorShareOffer();');
  });
});

describe('global Escape guards match any role=dialog', () => {
  const guards = [
    'src/ui/presentation.ts',
    'src/ui/shortcuts/runtime.ts',
    'src/ui/status/TelemetryDeck.tsx',
  ] as const;

  it('replaces the aria-modal selector with [role="dialog"] in all three guards', () => {
    for (const rel of guards) {
      const src = read(rel);
      expect(src, rel).toContain('[role="dialog"]');
      expect(src, rel).not.toContain('[role="dialog"][aria-modal="true"]');
    }
  });
});

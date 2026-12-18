// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * UI kit Phase 4 — feature-by-feature consumer migrations.
 *
 * Source-level contracts pin each migrated surface to the kit primitive that
 * replaced its hand-rolled markup and keep the skipped dense surfaces from
 * being force-rewritten.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

describe('Phase 4 — Topbar icon controls', () => {
  const src = read('src/ui/Topbar.tsx');

  it('uses kit IconButton for the icon-only chrome actions', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<IconButton');
    expect(src).not.toContain('class="sc-btn sc-btn-ghost sc-btn-icon"');
    expect(src).not.toContain('sc-btn sc-btn-ghost sc-btn-icon axis-tb-studio');
  });

  it('keeps test ids, aria labels, titles, and active wiring', () => {
    for (const testId of [
      'axis-btn-venue-manager',
      'axis-btn-theme',
      'axis-btn-fullscreen',
      'axis-btn-chart-only',
      'axis-btn-studio',
    ]) {
      expect(src).toContain(`testId="${testId}"`);
    }
    expect(src).toContain('ariaLabel="Open Venue Manager"');
    expect(src).toContain('ariaLabel="Toggle color theme"');
    expect(src).toContain('ariaLabel="Toggle fullscreen"');
    expect(src).toContain('ariaLabel="Toggle chart-only mode"');
    expect(src).toContain('ariaLabel="Open Studio"');
    expect(src).toContain('active={!!store.presentation?.fullscreen}');
    expect(src).toContain('active={!!store.presentation?.chartOnly}');
  });
});

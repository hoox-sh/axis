// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * UI kit Phase 5 — remaining skipped-surface migrations.
 *
 * Source-level contracts pin the migrated surfaces to kit Checkbox/ScInput and
 * keep test ids, aria labels, and indeterminate wiring intact.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

describe('Phase 5 — PluginConfigRow', () => {
  const src = read('src/ui/PluginConfigRow.tsx');

  it('uses inline kit Checkbox for the inline boolean row and keeps TopbarField rows', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<Checkbox');
    expect(src).toContain('layout="inline"');
    expect(src).toContain('checked={Boolean(readFieldValue(key))}');
    expect(src).toContain('disabled={f.disabled}');
    expect(src).toContain('onChange={(checked) => applyField(key, checked)}');
    expect(src).not.toContain('type="checkbox"');
    expect(src).toContain('<TopbarField');
    expect(src).toContain('<StudioToggle');
  });
});

describe('Phase 5 — SavedTab', () => {
  const src = read('src/ui/results/SavedTab.tsx');

  it('uses indeterminate kit Checkbox for select-all and row checks', () => {
    expect(src).toContain("from '../kit'");
    expect(src).toContain('<Checkbox');
    expect(src).toContain('layout="inline"');
    expect(src).toContain('indeterminate={selectedRuns().size > 0 && !allVisibleSelected()}');
    expect(src).toContain('testId="axis-results-saved-selectall"');
    expect(src).toContain('testId="axis-results-saved-rowcheck"');
    expect(src).toContain('ariaLabel={`Select ${run.label || defaultSavedLabel(run)}`}');
    expect(src).not.toContain('type="checkbox"');
    expect(src).not.toContain('aria-checked');
  });
});

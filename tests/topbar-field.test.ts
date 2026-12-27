/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Smoke + source checks for the integrated-label topbar field export.
 * Render assertions for auto-id, static aria-labelledby, and aria pass-through
 * live in `tests/ui-kit-field.render.tsx` (browser-condition render suite).
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TopbarField } from '../src/ui/TopbarField';
import type { TopbarFieldVariant } from '../src/ui/TopbarField';

const ROOT = join(import.meta.dir, '..');
const src = readFileSync(join(ROOT, 'src/ui/TopbarField.tsx'), 'utf-8');

describe('TopbarField', () => {
  it('exports a component function', () => {
    expect(typeof TopbarField).toBe('function');
  });

  it('accepts documented variant tokens', () => {
    const variants: TopbarFieldVariant[] = ['input', 'select', 'static'];
    expect(variants).toHaveLength(3);
  });

  it('auto-generates the control id and wires the static variant label via aria-labelledby', () => {
    expect(src).toContain('createUniqueId');
    expect(src).toContain('props.id ??');
    expect(src).toMatch(/axis-tf-\$\{uid\}/);
    expect(src).toContain('aria-labelledby={labelId()}');
    expect(src).toContain('ariaRequired?: boolean');
    expect(src).toContain('ariaDescribedBy?: string');
  });
});

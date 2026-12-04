// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Visibility eye tone — red means **hidden**, never visible.
 *
 * Layer rows, chart pane badges, on-chain series, and Scripts panel cards all
 * use the same contract: `is-off` when the thing is hidden. A visible eye is
 * neutral. This locks the CSS tone and the state class together so an
 * inversion cannot quietly come back.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

describe('visibility eye tone', () => {
  it('reds layer eyes only when the row is off', () => {
    const css = read('src/ui/layers/layers.css');
    const src = read('src/ui/layers/rows.tsx');

    expect(src).toContain("'is-off': !props.visible");
    expect(css).toMatch(/\.ax-layers-eye\.is-off[^{]*\{[^}]*color: var\(--color-red\)/s);
    expect(css).not.toMatch(/\.ax-layers-eye\.is-on\s*\{/);
  });

  it('reds on-chain series eyes only when hidden', () => {
    const css = read('src/ui/onchain/onchain.css');
    const src = read('src/ui/OnChainPanel.tsx');

    expect(src).toContain("'is-off': !s.visible");
    expect(css).toMatch(/\.ax-oc-eye\.is-off \{[^}]*color: var\(--color-red\)/s);
    expect(css).not.toMatch(/\.ax-oc-eye\.is-on\s*\{/);
  });

  it('reds chart pane badge eyes only when the script is hidden', () => {
    const css = read('src/index.css');
    const src = read('src/chart/pane-badge.ts');

    expect(src).toContain("toggleClass(eye, 'is-off', !script.visible)");
    expect(css).toMatch(/\.axis-pane-badge-btn\.is-off[^{]*\{[^}]*color: var\(--color-red/s);
    expect(css).not.toMatch(/\.axis-pane-badge-btn\.is-on\s*\{/);
  });

  it('keeps Scripts panel card and plot eyes on is-off', () => {
    const css = read('src/indicators/scripts.css');
    const src = read('src/indicators/IndicatorCard.tsx');

    expect(src).toContain("'is-off': !props.indicator.visible");
    expect(src).toContain("plotVisible ? 'text-text-faint' : 'is-off'");
    expect(css).toMatch(/\.ax-scripts-iconbtn\.is-off,[^{]*\{[^}]*color: var\(--color-red\)/s);
    expect(css).toMatch(/\.ax-scripts-hit\.is-off \{[^}]*color: var\(--color-red\)/s);
  });
});

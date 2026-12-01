/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Chart page-load splash is its own centered layer. The shared list
 * empty-state (flex-start) must not pull the logo back to the corner.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dir, '..');

describe('multi-chart grid boot', () => {
  it('lets an inactive cell paint its first hydrated bars', () => {
    const host = readFileSync(join(root, 'src/chart/ChartHost.tsx'), 'utf8');
    const marker = host.indexOf('Inactive slots: paint whenever');
    expect(marker).toBeGreaterThan(-1);
    const start = host.indexOf('createTrackedEffect', marker);
    const end = host.indexOf('createTrackedEffect', start + 1);
    const block = host.slice(start, end);
    // The pane is created with an empty series map. Requiring an existing
    // candle series here made the effect bail, so a hydrated sibling stayed
    // blank until the user focused it.
    expect(block).not.toMatch(/if \(!price\?\.series\['candle'\]\) return;/);
    expect(block).toContain('fit: firstPaint');
    expect(block).toContain('chartType: slotType');
  });

  it('hydrates every sibling cell when the workspace mounts', () => {
    const ws = readFileSync(join(root, 'src/chart/ChartWorkspace.tsx'), 'utf8');
    expect(ws).toContain('hydrateSiblingSlots');
    expect(ws).toContain('onSettled(() => {');
  });
});

describe('chart boot splash', () => {
  it('centers the logo, caption, and notice action on the chart', () => {
    const host = readFileSync(join(root, 'src/chart/ChartHost.tsx'), 'utf8');
    expect(host).toContain('class="axis-chart-boot"');
    expect(host).toContain('axis-chart-boot-cluster');
    expect(host).toContain('axis-chart-notice-action');
    expect(host).not.toContain('axis-empty-state absolute');

    const css = readFileSync(join(root, 'src/index.css'), 'utf8');
    const block = css.slice(
      css.indexOf('.axis-chart-boot {'),
      css.indexOf('.axis-chart-boot-title'),
    );
    expect(block).toContain('align-items: center');
    expect(block).toContain('justify-content: center');
    expect(block).toContain('text-align: center');
  });

  it('keeps the expand arrow inside the drawing-tool button', () => {
    const src = readFileSync(join(root, 'src/chart/DrawingToolbar.tsx'), 'utf8');
    expect(src).toContain('axis-draw-tool');
    expect(src).toContain('ToolCaret');
    expect(src).not.toContain('Icons.chevronRight');
    const primitives = readFileSync(
      join(root, 'src/chart/drawings/toolbar/tool-button.tsx'),
      'utf8',
    );
    expect(primitives).toContain('axis-draw-caret');
    const css = readFileSync(join(root, 'src/index.css'), 'utf8');
    const caret = css.slice(
      css.indexOf('.axis-draw-caret {'),
      css.indexOf('.axis-draw-caret.is-down'),
    );
    expect(caret).toContain('position: absolute');
    expect(caret).toContain('right: 0');
    expect(caret).toContain('bottom: 0');
    expect(caret).toContain('width: 16px');
    expect(caret).toContain('height: 16px');
  });
});

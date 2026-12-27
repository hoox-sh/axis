/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Design-token guards from the component inventory (§5–§7):
 *  - border-radius stays on the 2/4/6 ladder (or 0 / 50% / 999px / inherit)
 *  - font sizes respect the 10px floor
 *  - no literal hex colors in src/ui CSS or non-token declarations in src/index.css
 */

import { describe, expect, it } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

function listCss(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, name.name);
    if (name.isDirectory()) listCss(p, acc);
    else if (name.name.endsWith('.css')) acc.push(p);
  }
  return acc;
}

/** Strip comments while keeping line numbers stable for failure messages. */
function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
}

function declarations(css: string, prop: string): { line: number; value: string }[] {
  const out: { line: number; value: string }[] = [];
  const re = new RegExp(`\\b${prop}\\s*:\\s*([^;]+);`);
  stripComments(css)
    .split('\n')
    .forEach((text, index) => {
      const m = text.match(re);
      const value = m?.[1];
      if (value !== undefined) out.push({ line: index + 1, value: value.trim() });
    });
  return out;
}

function ruleBody(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) return '';
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open + 1);
  if (open < 0 || close < 0) return '';
  return css.slice(open + 1, close);
}

const INDEX_CSS = join(ROOT, 'src/index.css');
const ALL_CSS = listCss(join(ROOT, 'src'));

const ALLOWED_RADIUS = /^(0|50%|999px|inherit|2px|4px|6px)$/;

function radiusOffScale(value: string): boolean {
  if (/var\(--(?:radius|ax-theme-radius)/.test(value)) return false;
  return value.split(/\s+/).some((token) => !ALLOWED_RADIUS.test(token));
}

function fontBelowFloor(value: string): boolean {
  const max = value.match(/max\(\s*([\d.]+)px/);
  if (max) return Number(max[1]) < 10;
  const px = [...value.matchAll(/(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
  return px.some((n) => n < 10);
}

describe('radius scale', () => {
  it('keeps every border-radius on the 2/4/6 ladder or a true pill/circle', () => {
    const bad: string[] = [];
    for (const file of ALL_CSS) {
      for (const d of declarations(readFileSync(file, 'utf8'), 'border-radius')) {
        if (radiusOffScale(d.value)) bad.push(`${relative(ROOT, file)}:${d.line} ${d.value}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('pins the component-inventory radius mappings', () => {
    const alerts = read('src/ui/alerts/alerts.css');
    expect(ruleBody(alerts, '.ax-alerts-kbd')).toContain('border-radius: var(--radius-chip)');
    expect(ruleBody(alerts, '.ax-alerts-composer')).toContain('border-radius: var(--radius-panel)');
    expect(ruleBody(alerts, '.ax-alerts-delivery')).toContain('border-radius: var(--radius-input)');
    expect(ruleBody(alerts, '.ax-alerts-empty')).toContain('border-radius: var(--radius-panel)');

    const layers = read('src/ui/layers/layers.css');
    expect(ruleBody(layers, '.ax-layers-kbd')).toContain('border-radius: var(--radius-chip)');
    expect(ruleBody(layers, '.ax-layers-row')).toContain('border-radius: var(--radius-input)');
    expect(ruleBody(layers, '.ax-layers-empty')).toContain('border-radius: var(--radius-panel)');

    const library = read('src/ui/library/library.css');
    expect(ruleBody(library, '.ax-library-card')).toContain('border-radius: var(--radius-panel)');
    expect(ruleBody(library, '.ax-library-more-btn')).toContain(
      'border-radius: var(--radius-input)',
    );
    expect(ruleBody(library, '.ax-library-empty')).toContain('border-radius: var(--radius-panel)');

    const results = read('src/ui/results/results.css');
    expect(ruleBody(results, '.ax-results-search')).toContain('border-radius: var(--radius-input)');
    expect(ruleBody(results, '.ax-strategy-commission')).toContain(
      'border-radius: var(--radius-panel)',
    );

    const buttons = read('src/ui/studio/button-designs.css');
    expect(ruleBody(buttons, '.axd-kbd')).toContain('border-radius: var(--radius-chip)');
    expect(ruleBody(buttons, '.axd-dock')).toContain('border-radius: var(--radius-panel)');

    const inputs = read('src/ui/studio/input-designs.css');
    expect(ruleBody(inputs, '.axi-panel')).toContain('border-radius: var(--radius-panel)');

    const scripts = read('src/indicators/scripts.css');
    expect(ruleBody(scripts, '.ax-scripts-kbd')).toContain('border-radius: var(--radius-chip)');
    expect(ruleBody(scripts, '.ax-scripts-card')).toContain('border-radius: var(--radius-panel)');
    expect(ruleBody(scripts, '.ax-scripts-empty')).toContain('border-radius: var(--radius-panel)');

    const theme = read('src/ui/theme-panel/theme-panel.css');
    expect(ruleBody(theme, '.ax-theme-preset-card')).toContain(
      'border-radius: var(--radius-panel)',
    );
    expect(ruleBody(theme, '.ax-theme-preview-stage')).toContain(
      'border-radius: var(--radius-panel)',
    );
    expect(ruleBody(theme, '.ax-theme-token-field')).toContain(
      'border-radius: var(--radius-panel)',
    );

    const index = read('src/index.css');
    expect(ruleBody(index, '.axis-tcard')).toContain('border-radius: var(--radius-panel)');
    expect(ruleBody(index, '.axis-tdepth-bar')).toContain('border-radius: var(--radius-chip)');
    expect(ruleBody(index, '.axis-tdepth-legend i')).toContain('border-radius: var(--radius-chip)');
    expect(ruleBody(index, '.axis-mcp-chip.is-connect .axis-mcp-glyph::after')).toContain(
      'border-radius: calc(var(--radius-chip) + 1px)',
    );
  });
});

describe('10px type floor', () => {
  it('keeps every font-size at or above the 10px floor', () => {
    const bad: string[] = [];
    for (const file of ALL_CSS) {
      for (const d of declarations(readFileSync(file, 'utf8'), 'font-size')) {
        if (fontBelowFloor(d.value)) bad.push(`${relative(ROOT, file)}:${d.line} ${d.value}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('floors the telemetry and MCP type on the shared scale pattern', () => {
    const index = read('src/index.css');
    for (const selector of [
      '.axis-telemetry-head',
      '.axis-telemetry-eyebrow',
      '.axis-tcard-eyebrow',
      '.axis-tcard-note',
      '.axis-tcompose-key',
      '.axis-tlat-key',
      '.axis-tlat-figs',
      '.axis-tbudget-cap',
      '.axis-tdepth-figure span',
      '.axis-tdepth-legend',
      '.axis-tdepth-fresh',
      '.axis-trun-stats',
      '.axis-mcp-tag',
    ]) {
      expect(ruleBody(index, selector), selector).toContain('font-size: max(10px,');
    }
  });
});

describe('literal hex tokens', () => {
  it('has no literal hex colors outside src/index.css', () => {
    const bad: string[] = [];
    for (const file of ALL_CSS.filter((f) => f !== INDEX_CSS)) {
      stripComments(readFileSync(file, 'utf8'))
        .split('\n')
        .forEach((line, index) => {
          if (/#[0-9a-fA-F]{3,8}\b/.test(line)) {
            bad.push(`${relative(ROOT, file)}:${index + 1} ${line.trim()}`);
          }
        });
    }
    expect(bad).toEqual([]);
  });

  it('keeps src/index.css hex only in token definitions', () => {
    const bad: string[] = [];
    stripComments(read('src/index.css'))
      .split('\n')
      .forEach((line, index) => {
        if (/^\s*--[a-zA-Z0-9-]+\s*:/.test(line)) return;
        if (/#[0-9a-fA-F]{3,8}\b/.test(line)) {
          bad.push(`src/index.css:${index + 1} ${line.trim()}`);
        }
      });
    expect(bad).toEqual([]);
  });

  it('defines the effect and on-chain tokens in the token source', () => {
    const css = read('src/index.css');
    expect(css).toContain('--color-shadow: #000000;');
    expect(css).toContain('--color-highlight: #ffffff;');
    expect(css).toContain('--color-checker: #c8c8c8;');
    expect(css).toContain('--color-onchain: #b18cff;');
    expect(css).toContain('--color-onchain: #6d28d9;');
  });
});

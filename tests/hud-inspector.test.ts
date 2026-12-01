// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Status bar HUD inspector: click/keyboard only. Hover never opens a container.
 * The scanline keeps the chips + counts; the telemetry deck above it carries
 * the measured signal path, latency, data depth and last-run cards.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { reduceHudInspector } from '../src/ui/hud-model';
import { latencySampleStats } from '../src/ui/telemetry';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

describe('reduceHudInspector', () => {
  it('opens a chip on toggle from closed', () => {
    expect(reduceHudInspector(null, { type: 'toggle', id: 'live' })).toBe('live');
  });

  it('closes the same chip on a second toggle', () => {
    expect(reduceHudInspector('live', { type: 'toggle', id: 'live' })).toBe(null);
  });

  it('switches chips without a hover step', () => {
    expect(reduceHudInspector('live', { type: 'toggle', id: 'tick' })).toBe('tick');
  });

  it('close always clears', () => {
    expect(reduceHudInspector('eng', { type: 'close' })).toBe(null);
    expect(reduceHudInspector(null, { type: 'close' })).toBe(null);
  });
});

describe('latencySampleStats', () => {
  it('returns nulls for an empty window', () => {
    expect(latencySampleStats([])).toEqual({
      n: 0,
      last: null,
      p50: null,
      p95: null,
      max: null,
    });
  });

  it('reports last / p50 / p95 / max over samples', () => {
    const stats = latencySampleStats([10, 20, 30, 40, 100]);
    expect(stats.n).toBe(5);
    expect(stats.last).toBe(100);
    expect(stats.p50).toBe(30);
    expect(stats.p95).toBe(100);
    expect(stats.max).toBe(100);
  });
});

describe('status shell source contract', () => {
  it('StatusBar keeps the scanline and adds an expandable deck', () => {
    const src = read('src/ui/StatusBar.tsx');
    expect(src).toMatch(/scanline/i);
    expect(src).toContain('never hover');
    expect(src).toContain('data-testid="axis-statusbar"');
    expect(src).toContain('data-testid="axis-statusbar-bars"');
    expect(src).toContain('data-testid="axis-statusbar-dataset"');
    expect(src).toContain('data-testid="axis-statusbar-counts"');
    expect(src).toContain('data-testid="axis-statusbar-expand"');
    expect(src).toContain('data-testid="axis-statusbar-pnl"');
    expect(src).toContain('data-expanded');
    expect(src).toContain('TelemetryDeck');
    expect(src).toContain('toggleStatusDeck');
    expect(src).toContain('Dataset');
    // Chip density is ConnectionHud's job; the scanline no longer flips it.
    expect(src).not.toContain("setStore('telemetry', 'hud', 'compact'");
  });

  it('ConnectionHud has no hover-open inspector', () => {
    const src = read('src/ui/ConnectionHud.tsx');
    expect(src).not.toContain('onMouseEnter');
    expect(src).not.toContain('onMouseLeave');
    expect(src).not.toContain('scheduleClose');
    expect(src).not.toContain('useStickyInfo');
    expect(src).not.toContain('hover bridge');
    expect(src).not.toContain('axis-hud-pin');
    expect(src).not.toContain('Hover for info');
    expect(src).not.toContain('getBoundingClientRect');
  });

  it('ConnectionHud Last and Live follow the one price object', () => {
    const src = read('src/ui/ConnectionHud.tsx');
    expect(src).toContain('priceView');
    expect(src).toContain('readLiveArm');
    expect(src).not.toContain('displayedLastPrice');
  });

  it('ConnectionHud click-opens the shared Popover above the rail', () => {
    const src = read('src/ui/ConnectionHud.tsx');
    expect(src).toContain("from './Popover'");
    expect(src).toContain('side="top"');
    expect(src).toContain('reduceHudInspector');
    expect(src).toContain('role="dialog"');
    expect(src).toContain('axis-hud-info');
    expect(src).toContain('Click a chip for details');
  });
});

describe('telemetry deck source contract', () => {
  it('deck renders the four measured cards', () => {
    const src = read('src/ui/status/TelemetryDeck.tsx');
    expect(src).toContain('axis-telemetry-deck');
    expect(src).toContain('axis-telemetry-path');
    expect(src).toContain('axis-telemetry-latency');
    expect(src).toContain('axis-telemetry-depth');
    expect(src).toContain('axis-telemetry-run');
    expect(src).toContain('buildStatusMetrics');
    expect(src).toContain('formatStatusSnapshot');
    expect(src).toContain('paintLatencyStats');
    expect(src).toContain('SignalPath');
    expect(src).toContain('Sparkline');
  });

  it('signal path is an accessible orthogonal SVG with masked labels', () => {
    const src = read('src/ui/status/SignalPath.tsx');
    expect(src).toContain('role="img"');
    expect(src).toContain('axis-signal-path-title');
    expect(src).toContain('axis-signal-path-desc');
    expect(src).toContain('TRACK_Y');
    expect(src).toContain('marker-end');
    // Mask fill must match the card it sits on, not the page.
    expect(src).toContain('var(--color-bg-elev)');
  });

  it('metrics model stays pure and measured', () => {
    const src = read('src/ui/status/status-metrics.ts');
    expect(src).toContain('buildStatusMetrics');
    expect(src).toContain('paintLatency');
    expect(src).toContain('windowShare');
    expect(src).toContain('formatStatusSnapshot');
    expect(src).not.toContain('Math.random');
  });
});

describe('chip density', () => {
  it('ConnectionHud compact is Compose; raw chips otherwise', () => {
    const src = read('src/ui/ConnectionHud.tsx');
    expect(src).toContain('hud?.compact');
    expect(src).toContain('rawChips');
    expect(src).toContain('diagnostics');
    expect(src).toContain('when={rawChips()}');
    expect(src).toContain('ComposeChip');
    expect(src).toContain('axis-hud-metric');
    expect(src).toContain('metric="live"');
    expect(src).toContain('metric="last"');
    expect(src).toContain('kind="compose"');
    // Measured perf moved to the deck — not the one-line rail.
    expect(src).not.toContain('axis-hud-perf');
    expect(src).not.toContain('paintLatencyStats');
    expect(src).not.toContain('PerfMetrics');
  });
});

describe('Popover can pin above the anchor', () => {
  it('supports top-side placement', () => {
    const src = read('src/ui/Popover.tsx');
    expect(src).toContain("side?: 'top' | 'bottom'");
    expect(src).toContain("props.side === 'top'");
  });
});

describe('Settings labels match chips + deck', () => {
  it('describes compact chips and the telemetry deck', () => {
    const src = read('src/ui/settings/SettingsPage.tsx');
    expect(src).toContain('Compact chips');
    expect(src).toContain('raw engine · path · source · stream · storage chips');
    expect(src).toContain('telemetry deck');
    expect(src).toContain('axis-settings-hud-compact');
    expect(src).toContain('axis-settings-hud-diagnostics');
    expect(src).toContain('While compact, replace Compose');
    expect(src).not.toContain('Collapse to Live + Last only');
    expect(src).not.toContain('Classic scanline (Live, Last, Compose, bars)');
  });
});

describe('CSS metric glyphs and deck respect reduced motion', () => {
  it('keeps the HUD glyphs and ships the deck styles', () => {
    const css = read('src/index.css');
    expect(css).toContain('axis-hud-metric--live');
    expect(css).toContain('axis-hud-metric--last');
    expect(css).toContain('axis-hud-metric--compose');
    expect(css).toContain('axis-statusbar-expand');
    expect(css).toContain('axis-statusbar-counts');
    expect(css).toContain('axis-telemetry-deck');
    expect(css).toContain('axis-tcard');
    expect(css).toContain('axis-spark-line');
    expect(css).toMatch(
      /prefers-reduced-motion: reduce[\s\S]*axis-hud-metric--live[\s\S]*animation:\s*none/,
    );
  });
});

describe('store defaults', () => {
  it('compact chips are on and the deck boots closed', () => {
    const src = read('src/store/index.ts');
    expect(src).toContain('hud: { compact: true, overlay: false, diagnostics: false }');
    expect(src).toContain('statusPanel: { open: false, height: STATUS_DECK_HEIGHT_DEFAULT }');
    expect(src).not.toContain('hud: { compact: false, overlay: false, diagnostics: false }');
  });
});

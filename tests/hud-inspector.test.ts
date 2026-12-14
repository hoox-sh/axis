// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Status bar v3 — the signal line.
 *
 * Always-on: Live, Last, chart bars, Telemetry chevron. Attention chips
 * (feed · on-chain · pair mismatch) appear only while something needs
 * them; the telemetry deck above the row carries the measured signal
 * path, latency, data depth, last-run cards, and the engine compose
 * facts that used to live in the row.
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
    expect(reduceHudInspector('feed', { type: 'close' })).toBe(null);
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
  it('StatusBar keeps the signal line and adds an expandable deck', () => {
    const src = read('src/ui/StatusBar.tsx');
    expect(src).toMatch(/signal line/i);
    expect(src).toContain('never hover');
    expect(src).toContain('data-testid="axis-statusbar"');
    expect(src).toContain('data-testid="axis-statusbar-bars"');
    expect(src).toContain('data-testid="axis-statusbar-bars-input"');
    expect(src).toContain('data-testid="axis-statusbar-counts"');
    expect(src).toContain('data-testid="axis-statusbar-expand"');
    expect(src).toContain('data-testid="axis-statusbar-pnl"');
    expect(src).toContain('data-expanded');
    expect(src).toContain('TelemetryDeck');
    expect(src).toContain('toggleStatusDeck');
    // One density: no compact flag, no dataset/scripts/panes count cells.
    expect(src).not.toContain('data-compact');
    expect(src).not.toContain('axis-statusbar-dataset');
    expect(src).not.toContain('axis-statusbar-scripts');
    expect(src).not.toContain('axis-statusbar-panes');
    expect(src).not.toContain("setStore('telemetry', 'hud'");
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

describe('signal line chip contract', () => {
  it('ConnectionHud is Live + Last always-on, attention chips only', () => {
    const src = read('src/ui/ConnectionHud.tsx');
    expect(src).toContain('LiveBadge');
    expect(src).toContain('TickPulse');
    expect(src).toContain('FeedChip');
    expect(src).toContain('PairMismatchFix');
    expect(src).toContain('showOnchainPlane');
    expect(src).toContain('feedChipNeedsAttention');
    // Cut chips and density gates are gone.
    expect(src).not.toContain('ComposeChip');
    expect(src).not.toContain('hud?.compact');
    expect(src).not.toContain('hud?.diagnostics');
    expect(src).not.toContain('data-compact');
    expect(src).not.toContain('data-mode');
    expect(src).not.toContain('axis-hud-provider');
    expect(src).not.toContain('axis-hud-compose');
  });

  it('no internal jargon labels survive on the row', () => {
    const src = read('src/ui/ConnectionHud.tsx');
    for (const acro of ['eng', 'run', 'mode', 'path', 'src', 'str', 'sto']) {
      expect(src).not.toContain(`label="${acro}"`);
    }
  });

  it('attention gates are pure and honest', () => {
    const src = read('src/ui/hud-model.ts');
    expect(src).toContain('export function feedChipNeedsAttention');
    expect(src).toContain('FEED_STUCK_MS = 5_000');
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

  it('deck absorbs the cut facts: compose strip, provider identity, shortcuts', () => {
    const src = read('src/ui/status/TelemetryDeck.tsx');
    expect(src).toContain('useHudSnapshot');
    expect(src).toContain('hud: hud()');
    expect(src).toContain('data-testid="axis-telemetry-compose"');
    expect(src).toContain('data-testid="axis-telemetry-data"');
    expect(src).toContain('data-testid="axis-telemetry-studio"');
    expect(src).toContain('setDataSourcePanelOpen');
    expect(src).toContain("openStudioPage('wire')");
    // Provider identity facts: venue · market · authMode in the header.
    expect(src).toContain('identity.market');
    expect(src).toContain('identity.authMode');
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

describe('Popover can pin above the anchor', () => {
  it('supports top-side placement', () => {
    const src = read('src/ui/Popover.tsx');
    expect(src).toContain("side?: 'top' | 'bottom'");
    expect(src).toContain("props.side === 'top'");
  });
});

describe('Settings match the one-density signal line', () => {
  it('has no chip-density toggles or hud persist writes', () => {
    const src = read('src/ui/settings/SettingsPage.tsx');
    expect(src).not.toContain('axis-settings-hud-compact');
    expect(src).not.toContain('axis-settings-hud-diagnostics');
    expect(src).not.toContain('hudCompact');
    expect(src).not.toContain('hudDiagnostics');
    expect(src).not.toContain("setStore('telemetry', 'hud'");
    // The section still describes the one density it has.
    expect(src).toContain('attention chips');
    expect(src).toContain('telemetry deck');
  });
});

describe('CSS metric glyphs and deck respect reduced motion', () => {
  it('keeps the surviving glyphs and ships the deck styles', () => {
    const css = read('src/index.css');
    expect(css).toContain('axis-hud-metric--live');
    expect(css).toContain('axis-hud-metric--last');
    expect(css).toContain('axis-hud-metric--plane');
    expect(css).toContain('axis-tcompose');
    expect(css).toContain('axis-statusbar-expand');
    expect(css).toContain('axis-statusbar-counts');
    expect(css).toContain('axis-telemetry-deck');
    expect(css).toContain('axis-tcard');
    expect(css).toContain('axis-spark-line');
    expect(css).toMatch(
      /prefers-reduced-motion: reduce[\s\S]*axis-hud-metric--live[\s\S]*animation:\s*none/,
    );
  });

  it('cuts the compose/diag glyphs and their animations', () => {
    const css = read('src/index.css');
    expect(css).not.toContain('axis-hud-metric--compose');
    expect(css).not.toContain('axis-hud-metric--diag');
    expect(css).not.toContain('axis-hud-metric--ready');
    expect(css).not.toContain('axis-hud-eq');
    expect(css).not.toContain('axis-statusbar-count-sep');
  });
});

describe('store defaults', () => {
  it('no hud prefs ship; the deck boots closed', () => {
    const src = read('src/store/index.ts');
    expect(src).not.toContain('hud: { compact');
    expect(src).not.toContain("'telemetry', 'hud'");
    expect(src).toContain('statusPanel: { open: false, height: STATUS_DECK_HEIGHT_DEFAULT }');
  });
});

// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Raw-markup migration contracts (component inventory §7).
 *
 * The 29 `src/ui` files that still carried hand-written `.sc-btn` markup now
 * use kit `Button`/`IconButton`; the four raw checkbox surfaces use kit
 * `Checkbox`; TopbarField callers pass a stable id; the anchor link in
 * GitForm stays an anchor; StrategyReport switches stay untouched (ratified
 * non-goal); the compact textarea uses the D2 `.sc-textarea` grammar.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

const MIGRATED_FILES = [
  'src/ui/AlertsPanel.tsx',
  'src/ui/CachedDatasetsModal.tsx',
  'src/ui/ChartLayoutMenu.tsx',
  'src/ui/ConnectionHud.tsx',
  'src/ui/DataViewPanel.tsx',
  'src/ui/dsm/DatasetsBrowser.tsx',
  'src/ui/dsm/DsmJobsList.tsx',
  'src/ui/EditorGitBar.tsx',
  'src/ui/EditorProblems.tsx',
  'src/ui/ErrorFallback.tsx',
  'src/ui/ErrorShareToast.tsx',
  'src/ui/extras/FullscreenAlert.tsx',
  'src/ui/FirstRunHint.tsx',
  'src/ui/library/GitForm.tsx',
  'src/ui/OnChainPanel.tsx',
  'src/ui/panels/FloatableShell.tsx',
  'src/ui/RunSplitButton.tsx',
  'src/ui/ScreenshotMenu.tsx',
  'src/ui/ScriptLibraryPanel.tsx',
  'src/ui/status/TelemetryDeck.tsx',
  'src/ui/StorageChangeDialog.tsx',
  'src/ui/SymbolModal.tsx',
  'src/ui/SystemLogs.tsx',
  'src/ui/TablesPanel.tsx',
  'src/ui/Toasts.tsx',
  'src/ui/Topbar.tsx',
  'src/ui/UpdateBanner.tsx',
  'src/ui/VenueManagerPanel.tsx',
  'src/ui/Watchlist.tsx',
] as const;

describe('raw .sc-btn migration — 29 src/ui files', () => {
  it('uses kit Button/IconButton/Checkbox instead of raw .sc-btn markup in every migrated surface', () => {
    for (const rel of MIGRATED_FILES) {
      const src = read(rel);
      if (!rel.endsWith('GitForm.tsx')) expect(src, rel).not.toContain('sc-btn');
      expect(src, rel).toMatch(/<(Button|IconButton|Checkbox)\b/);
    }
  });

  it('keeps the GitForm external link as an anchor (Button is a <button>)', () => {
    const git = read('src/ui/library/GitForm.tsx');
    expect(git).toContain('<a');
    expect(git).toContain('class="sc-btn sc-btn-ghost sc-btn-sm');
    expect(git).toContain('target="_blank"');
    expect(git).toContain('rel="noopener noreferrer"');
  });

  it('preserves test ids, labels, and menu semantics on the dense triggers', () => {
    const layouts = read('src/ui/ChartLayoutMenu.tsx');
    expect(layouts).toContain('ref={btnEl}');
    expect(layouts).toContain('ariaHaspopup="menu"');
    expect(layouts).toContain('role="menuitem"');
    expect(layouts).toContain('testId="axis-btn-layouts"');
    expect(layouts).toContain('labelClass="flex-1 min-w-0"');

    const screenshot = read('src/ui/ScreenshotMenu.tsx');
    expect(screenshot).toContain('ref={btnEl}');
    expect(screenshot).toContain('ariaHaspopup="dialog"');
    expect(screenshot).toContain('testId="axis-btn-screenshot"');

    const run = read('src/ui/RunSplitButton.tsx');
    expect(run).toContain('ariaLabel="Add instance or built-in"');
    expect(run).toContain('testId={ids().main}');
    expect(run).toContain('testId={ids().caret}');

    const floatable = read('src/ui/panels/FloatableShell.tsx');
    expect(floatable).toContain('testId={`axis-panel-header-icon-${props.id}`}');
    expect(floatable).toContain('ariaLabel="Panel menu"');
    expect(floatable).toContain('onPointerDown={onPanelIconPointerDown}');
  });
});

describe('raw checkbox migration', () => {
  const CHECKBOX_FILES = [
    'src/ui/OnChainPanel.tsx',
    'src/ui/ResultsModal.tsx',
    'src/ui/ScreenshotMenu.tsx',
    'src/ui/extras/ExtraMenu.tsx',
  ] as const;

  it('uses kit Checkbox (bare for custom visuals) instead of raw checkbox inputs', () => {
    for (const rel of CHECKBOX_FILES) {
      const src = read(rel);
      expect(src, rel).toContain('<Checkbox');
      expect(src, rel).not.toContain('type="checkbox"');
    }
  });

  it('preserves checkbox ids, labels, classes, and test ids', () => {
    const onchain = read('src/ui/OnChainPanel.tsx');
    expect(onchain).toContain("'is-off': !s.visible");
    expect(onchain).toContain('inputClass="sr-only"');
    expect(onchain).toContain('testId={`axis-onchain-visible-${s.id}`}');

    const results = read('src/ui/ResultsModal.tsx');
    expect(results).toContain('class="ax-toggle ax-results-autotoggle"');
    expect(results).toContain('Auto-open on strategies');

    const screenshot = read('src/ui/ScreenshotMenu.tsx');
    expect(screenshot).toContain('testId="axis-screenshot-drawings"');
    expect(screenshot).toContain('testId="axis-screenshot-watermark"');
    expect(screenshot).toContain('label="Include drawings"');
    expect(screenshot).toContain('label="Watermark (symbol · time)"');

    const extra = read('src/ui/extras/ExtraMenu.tsx');
    expect(extra).toContain('inputClass="sr-only"');
    expect(extra).toContain('testId={`axis-extra-ticker-sym-${sym}`}');
    expect(extra).toContain("class={`ax-chip${on() ? ' is-on' : ''}`}");
  });

  it('leaves StrategyReport switch semantics untouched (ratified non-goal)', () => {
    const report = read('src/ui/StrategyReport.tsx');
    expect(report.match(/type="checkbox"/g)?.length).toBe(4);
    expect(report).not.toContain('<Checkbox');
    expect(report).toContain('class="ax-toggle"');
  });
});

describe('compact textarea grammar (design spec D2)', () => {
  it('uses ratified native textarea grammar with the shared .sc-textarea modifier', () => {
    const settings = read('src/ui/ScriptSettingsModal.tsx');
    expect(settings).toContain('<textarea');
    expect(settings).toContain('class="sc-input sc-textarea"');
    expect(settings).not.toContain('min-h-[4.5rem] resize-y font-mono text-[11px]');
    expect(settings).toContain('rows={3}');

    const css = read('src/index.css');
    expect(css).toContain('.sc-textarea {');
    const start = css.indexOf('.sc-textarea {');
    const block = css.slice(start, css.indexOf('}', start));
    expect(block).toContain('display: block');
    expect(block).toContain('width: 100%');
    expect(block).toContain('min-height: calc(4.5rem * var(--ui-scale))');
    expect(block).toContain('resize: vertical');
    expect(block).toContain('font-family: var(--font-mono)');
    expect(block).toContain('font-size: var(--ui-label)');
  });
});

describe('TopbarField id wiring', () => {
  const CALLERS = [
    'src/ui/CompareSymbolControl.tsx',
    'src/ui/Topbar.tsx',
    'src/ui/PluginConfigRow.tsx',
  ] as const;

  it('passes a stable id to every TopbarField so its label `for` is set', () => {
    for (const rel of CALLERS) {
      const src = read(rel);
      const tags = src.match(/<TopbarField\b[\s\S]*?>/g) ?? [];
      expect(tags.length, rel).toBeGreaterThan(0);
      for (const tag of tags) expect(tag, `${rel}: ${tag}`).toContain('id=');
    }
  });

  it('wires the previously id-less callers to stable ids', () => {
    expect(read('src/ui/CompareSymbolControl.tsx')).toContain('id="axis-compare-mode"');
    const topbar = read('src/ui/Topbar.tsx');
    expect(topbar).toContain('id="axis-select-source"');
    expect(topbar).toContain('id="axis-select-market"');
    expect(topbar).toContain('id="axis-select-stream"');
  });
});

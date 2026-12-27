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

describe('Phase 4 — DatasetsBrowser actions', () => {
  const src = read('src/ui/dsm/DatasetsBrowser.tsx');

  it('uses kit Button for the filter, refresh, export, backfill, and delete actions', () => {
    expect(src).toContain("from '../kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('iconOnly={false}');
    expect(src).toContain("testId={tid('refresh')}");
    expect(src).toContain("testId={tid('export-csv')}");
    expect(src).toContain("testId={tid('backfill')}");
    expect(src).not.toContain('class="sc-btn sc-btn-ghost sc-btn-sm self-end"');
    expect(src).not.toContain('class="sc-btn sc-btn-ghost sc-btn-sm text-red"');
  });

  it('uses kit ScInput for the dense fields and keeps native selects + kit Load button', () => {
    expect(src.match(/<ScInput/g)?.length).toBe(4);
    expect(src).toContain("testId={tid('filter-query')}");
    expect(src).toContain("testId={tid('from')}");
    expect(src).toContain("testId={tid('to')}");
    expect(src).toContain("testId={tid('max-bars')}");
    expect(src).toContain('<select');
    expect(src).toContain('class="sc-input"');
    expect(src).toContain("testId={tid('load')}");
    expect(src).toContain('ariaBusy={busy()}');
    expect(src).not.toContain('class="sc-btn sc-btn-primary sc-btn-sm"');
  });
});

describe('Phase 4 — DsmComposer actions', () => {
  const src = read('src/ui/dsm/DsmComposer.tsx');

  it('uses kit Button for the submit action', () => {
    expect(src).toContain("from '../kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('type="submit"');
    expect(src).toContain('variant="primary"');
    expect(src).toContain('class="ax-dsm-start"');
    expect(src).toContain("testId={tid('start')}");
    expect(src).not.toContain('class="sc-btn sc-btn-primary ax-dsm-start"');
  });

  it('uses kit ScInput + inline Checkbox rows while native selects stay', () => {
    expect(src.match(/<ScInput/g)?.length).toBe(2);
    expect(src).toContain("testId={tid('symbol')}");
    expect(src).toContain("testId={tid('past-date')}");
    expect(src).toContain('<Checkbox');
    expect(src).toContain('layout="inline"');
    expect(src).toContain("testId={tid('other-provider')}");
    expect(src).toContain("testId={tid('apply-when-done')}");
    expect(src).not.toContain('ax-dsm-check');
    expect(src).toContain('<select');
    expect(src).toContain('class="sc-input"');
  });
});

describe('Phase 4 — OnChainPanel actions', () => {
  const src = read('src/ui/OnChainPanel.tsx');

  it('uses kit Button for clear, export, job dismiss, and clear-events actions', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('testId="axis-onchain-clear-all"');
    expect(src).toContain('testId="axis-onchain-export-series"');
    expect(src).toContain('testId="axis-onchain-export-events"');
    expect(src).toContain('axis-onchain-job-dismiss-');
    expect(src).toContain('testId="axis-onchain-clear-events"');
  });

  it('uses kit ScInput for the fields while Spinner actions and the eye toggle stay', () => {
    expect(src).toContain('<Spinner />');
    expect(src.match(/<ScInput/g)?.length).toBe(3);
    expect(src).toContain('size="sm"');
    expect(src).toContain('testId="axis-onchain-search-input"');
    expect(src).toContain('testId="axis-onchain-dex-pool-input"');
    expect(src).toContain('testId="axis-onchain-dex-search-input"');
    expect(src).not.toContain('axis-search');
    expect(src).toContain("class={['ax-oc-eye'");
  });
});

describe('Phase 4 — ScriptSettingsModal actions', () => {
  const src = read('src/ui/ScriptSettingsModal.tsx');

  it('uses kit Button for footer, copy, and clear-filter actions', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('testId="axis-script-settings-apply"');
    expect(src).toContain('loading={busy()}');
    expect(src).toContain('ariaLabel="Copy all input values"');
    expect(src).toContain('iconOnly={false}');
    expect(src).toContain('Clear filter');
    expect(src).not.toContain('class="sc-btn sc-btn-primary"');
    expect(src).not.toContain('class="sc-btn sc-btn-ghost"');
  });

  it('uses kit Checkbox/ScInput while keeping custom sc-field chrome, dots, and native controls', () => {
    expect(src).toContain('class={`sc-field ${props.compact');
    expect(src).toContain('<Checkbox');
    expect(src).toContain('layout="inline"');
    expect(src).toContain('<ScInput');
    expect(src).not.toContain('StudioInput');
    expect(src).toContain('ss-field-modified');
    expect(src).toContain('ss-field-reset');
    expect(src).toContain('type="color"');
    expect(src).toContain('<textarea');
    expect(src).toContain('class="sc-input w-full"');
  });

  it('restores search icon/kbd/clear and strategy unit suffixes through ScInput adornments', () => {
    expect(src).toContain('icon={<Icons.search size={12} />}');
    expect(src).toContain('kbd="/"');
    expect(src).toContain('clearable');
    expect(src).toContain('const suffix = () => {');
    expect(src).toContain("return '%';");
    expect(src).toContain("return '×';");
    expect(src).toContain("return 'ticks';");
    expect(src).toContain('suffix={suffix()}');
    // Escape-to-clear stays surface-owned in onKeyDown.
    expect(src).toContain("if (e.key !== 'Escape') return;");
    expect(src).toContain('testId="axis-script-settings-search"');
  });
});

describe('Phase 4 — alerts Composer actions', () => {
  const src = read('src/ui/alerts/Composer.tsx');

  it('uses kit Button for create/save and cancel', () => {
    expect(src).toContain("from '../kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('type="submit"');
    expect(src).toContain('testId="axis-alerts-create"');
    expect(src).toContain('testId="axis-alerts-cancel"');
    expect(src).not.toContain('class="sc-btn sc-btn-primary flex-1"');
    expect(src).not.toContain('class="sc-btn sc-btn-ghost"');
  });

  it('uses kit ScInput + inline Checkbox rows while native selects stay', () => {
    expect(src).toContain('<ScInput');
    expect(src).toContain('<Checkbox');
    expect(src).toContain('layout="inline"');
    expect(src).toContain('trailing={`(${props.notifPerm})`}');
    expect(src).toContain("trailing={store.interval || ''}");
    expect(src).toContain('testId="axis-alerts-notify"');
    expect(src).toContain('testId="axis-alerts-bind-interval"');
    expect(src).not.toContain('ax-alerts-check');
    expect(src).toContain('<select');
    expect(src).toContain('class="sc-input w-full"');
  });

  it('restores unit suffixes and copyable webhook meta through ScInput adornments', () => {
    expect(src.match(/suffix="%"/g)?.length).toBe(2);
    expect(src).toContain('suffix="s"');
    expect(src.match(/\bcopyable\b/g)?.length).toBe(2);
    expect(src).toContain('testId="axis-alerts-pct"');
    expect(src).toContain('testId="axis-alerts-min-abs-pct"');
    expect(src).toContain('testId="axis-alerts-cooldown"');
    expect(src).toContain('testId="axis-alerts-webhook"');
    expect(src).toContain('testId="axis-alerts-l2"');
  });
});

describe('Phase 4 — ChartLayoutMenu actions', () => {
  const src = read('src/ui/ChartLayoutMenu.tsx');

  it('uses kit Button for save and delete actions', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('testId="axis-layout-save"');
    expect(src).toContain('ariaLabel={`Delete ');
    expect(src).toContain('iconOnly={false}');
    expect(src).not.toContain('class="sc-btn sc-btn-primary px-2"');
  });

  it('migrates the anchor trigger (ref/aria-haspopup) and role=menuitem items to Button', () => {
    expect(src).toContain('ref={btnEl}');
    expect(src).toContain('ariaHaspopup="menu"');
    expect(src).toContain('role="menuitem"');
    expect(src).toContain('testId="axis-layout-shell-trader"');
    expect(src).toContain('<ScInput');
    expect(src).toContain('testId="axis-layout-save-name"');
    expect(src).not.toContain('class="sc-input flex-1 min-w-0 text-[11px]"');
  });
});

describe('Phase 4 — BarReplayControls actions', () => {
  const src = read('src/ui/BarReplayControls.tsx');

  it('uses kit Button for step, play, and exit controls', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('testId="axis-bar-replay-step-back"');
    expect(src).toContain('testId="axis-bar-replay-play"');
    expect(src).toContain('testId="axis-bar-replay-step-fwd"');
    expect(src).toContain('testId="axis-bar-replay-exit"');
    expect(src).not.toContain('class="sc-btn sc-btn-ghost px-1.5"');
  });

  it('keeps the native speed select and range scrubber untouched', () => {
    expect(src).toContain('class="sc-input min-w-[5.5em] text-[11px]"');
    expect(src).toContain('data-testid="axis-bar-replay-scrub"');
  });
});

describe('Phase 4 — ChartSettingsPanel controls', () => {
  const src = read('src/ui/ChartSettingsPanel.tsx');

  it('uses kit Button for close and chart-type buttons', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('ariaLabel="Close chart settings"');
    expect(src).toContain('testId={`axis-chart-settings-type-');
    expect(src).not.toContain('class="sc-btn sc-btn-ghost px-1.5 py-1"');
  });

  it('uses between Checkbox rows while the interval select stays native', () => {
    expect(src).toContain('<Checkbox');
    expect(src).toContain('layout="between"');
    expect(src).toContain('testId="axis-chart-settings-toggle-logscale"');
    expect(src).toContain('testId="axis-chart-settings-toggle-autoscale"');
    expect(src).toContain('testId={`axis-chart-settings-toggle-${key}`}');
    expect(src).not.toContain('type="checkbox"');
    expect(src).toContain('class="sc-input w-full text-[11px]"');
  });
});

describe('Phase 4 — FloatableShell dock chrome', () => {
  const src = read('src/ui/panels/FloatableShell.tsx');

  it('uses kit Button for the panel close action', () => {
    expect(src).toContain("from '../kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('ariaLabel="Close panel"');
    expect(src).toContain('class="px-1"');
    expect(src).not.toContain('class="sc-btn sc-btn-ghost px-1"');
  });

  it('uses kit Button for the drag/menu trigger and keeps the float-panel header', () => {
    expect(src).toContain('axis-panel-menu-btn');
    expect(src).toContain('ariaLabel="Panel menu"');
    expect(src).toContain('onPointerDown={onPanelIconPointerDown}');
    expect(src).toContain('sc-float-panel-header');
    expect(src).not.toContain('class={`sc-btn sc-btn-ghost px-1 axis-panel-menu-btn');
  });
});

describe('Phase 4 — CompareSymbolControl actions', () => {
  const src = read('src/ui/CompareSymbolControl.tsx');

  it('uses kit Button with active wiring for compare toggles', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('testId="axis-compare-enabled"');
    expect(src).toContain('testId="axis-compare-normalize-main"');
    expect(src).toContain('active={store.compare.enabled}');
    expect(src).toContain('active={store.compare.normalizeMain}');
    expect(src).not.toContain('class={`sc-btn sc-btn-ghost ${store.compare.enabled');
  });
});

describe('Phase 4 — ScreenshotMenu controls', () => {
  const src = read('src/ui/ScreenshotMenu.tsx');

  it('uses kit Button for scope, scale, copy, and download actions', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<Button');
    expect(src).toContain('testId={`axis-screenshot-scope-');
    expect(src).toContain('testId="axis-screenshot-scale-1"');
    expect(src).toContain('testId="axis-screenshot-scale-2"');
    expect(src).toContain('testId="axis-screenshot-copy"');
    expect(src).toContain('testId="axis-screenshot-download"');
    expect(src).not.toContain('class="sc-btn sc-btn-ghost flex-1 text-[11px]"');
  });

  it('migrates the anchor trigger (ref/aria-haspopup) and checkbox rows to kit primitives', () => {
    expect(src).toContain('ref={btnEl}');
    expect(src).toContain('ariaHaspopup="dialog"');
    expect(src).toContain('<Checkbox');
    expect(src).toContain('testId="axis-screenshot-drawings"');
    expect(src).toContain('testId="axis-screenshot-watermark"');
    expect(src).not.toContain('type="checkbox"');
  });
});

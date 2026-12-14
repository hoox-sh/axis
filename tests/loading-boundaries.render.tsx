// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Loading-boundary scoping regression.
 *
 * The app shell used to wrap a group of lazy panels in one `<Loading>`, so the
 * first pending chunk held the whole group on `fallback={null}`. `PanelBoundary`
 * is the per-panel boundary now used at every lazy call site. These tests mount
 * a never-resolving `lazy()` beside a ready sibling: split boundaries keep the
 * sibling visible; the wide-boundary control blanks it, proving the test can
 * detect the regression.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { JSX } from '@solidjs/web';

import { installMiniDom, type MiniElement } from './helpers/mini-dom';

installMiniDom();

const { lazy } = await import('solid-js');
const { render } = await import('@solidjs/web');
const { PanelBoundary } = await import('../src/ui/panels/PanelBoundary');

type Chunk = { default: () => JSX.Element };

/** A chunk that never resolves: its boundary must stay on the fallback. */
const pendingChunk = () => new Promise<Chunk>(() => {});
const Slow = lazy(pendingChunk);
const SlowInWide = lazy(pendingChunk);

function Fast() {
  return <div data-testid="fast">fast</div>;
}

function SplitHarness() {
  return (
    <div>
      <PanelBoundary>
        <Slow />
      </PanelBoundary>
      <PanelBoundary>
        <Fast />
      </PanelBoundary>
    </div>
  );
}

function WideHarness() {
  return (
    <div>
      <PanelBoundary>
        <SlowInWide />
        <Fast />
      </PanelBoundary>
    </div>
  );
}

function mount(view: () => JSX.Element) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const dispose = render(view, host);
  return {
    host: host as MiniElement,
    dispose: () => {
      dispose();
      host.remove();
    },
  };
}

const LAZY_PANELS = [
  'Watchlist',
  'ResultsModal',
  'AlertsPanel',
  'LibraryPanel',
  'DataSourceManagerPanel',
  'OnChainPanel',
  'EditorPane',
  'StudioHost',
  'ScriptSettingsModal',
  'CommandPalette',
  'AboutModal',
  'VenueManagerPanel',
];

describe('PanelBoundary', () => {
  it('keeps a ready sibling visible while another chunk is pending', () => {
    const view = mount(() => <SplitHarness />);
    expect(view.host.querySelector('[data-testid="fast"]')).not.toBeNull();
    view.dispose();
  });

  it('control: one wide boundary blanks the sibling while a chunk is pending', () => {
    const view = mount(() => <WideHarness />);
    expect(view.host.querySelector('[data-testid="fast"]')).toBeNull();
    view.dispose();
  });

  it('app shell gives every lazy panel its own boundary', () => {
    const app = readFileSync(join(import.meta.dir, '..', 'src/app.tsx'), 'utf-8');
    expect(app).not.toContain('<Loading');
    const blocks = [...app.matchAll(/<PanelBoundary>([\s\S]*?)<\/PanelBoundary>/g)].map(
      (match) => match[1],
    );
    expect(blocks.length).toBe(LAZY_PANELS.length);
    for (const name of LAZY_PANELS) {
      const hits = blocks.filter((block) => new RegExp(`<${name}\\b`).test(block));
      expect(hits.length).toBe(1);
    }
  });
});

// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * UI kit Phase 5 wave 2 — remaining dense inputs → ScInput.
 *
 * Source-level contracts pin each migrated surface to the kit primitive while
 * preserving test ids, aria labels, titles, event wiring, and footprints, and
 * keep native selects and custom chrome out of the sweep.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

describe('Phase 5 wave 2 — ScriptLibraryPanel save inputs', () => {
  const src = read('src/ui/ScriptLibraryPanel.tsx');

  it('uses ScInput for the script name and description while custom search stays', () => {
    expect(src).toContain("from './kit'");
    expect(src.match(/<ScInput/g)?.length).toBe(2);
    expect(src).toContain('class="ax-library-name"');
    expect(src).not.toContain('class="sc-input ax-library-name"');
    expect(src).toContain('placeholder="Script name"');
    expect(src).toContain('value={name()}');
    expect(src).toContain('onFocus={onNameFocus}');
    expect(src).toContain('autocomplete="off"');
    expect(src).toContain('ariaLabel="Script name"');
    expect(src).toContain('nameInput = el');
    expect(src).toContain('placeholder="Description (optional)"');
    expect(src).toContain('value={desc()}');
    expect(src).toContain('ariaLabel="Script description"');
    // Custom ax-* search chrome (icon + clear/kbd adornments) and native select stay.
    expect(src).toContain('class="ax-library-search-input"');
    expect(src).toContain('class="sc-input ax-library-select"');
  });
});

describe('Phase 5 wave 2 — ChartLayoutMenu save-name input', () => {
  const src = read('src/ui/ChartLayoutMenu.tsx');

  it('uses ScInput with preserved layout classes, placeholder, and handlers', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<ScInput');
    expect(src).toContain('class="flex-1 min-w-0 text-[11px]"');
    expect(src).not.toContain('class="sc-input flex-1 min-w-0 text-[11px]"');
    expect(src).toContain('placeholder="Name this layout…"');
    expect(src).toContain('value={saveName()}');
    expect(src).toContain('testId="axis-layout-save-name"');
    expect(src).toContain("if (e.key === 'Enter') onSave();");
  });
});

describe('Phase 5 wave 2 — SymbolModal search input', () => {
  const src = read('src/ui/SymbolModal.tsx');

  it('uses ScInput with preserved label, ref, placeholder, and handlers', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<ScInput');
    expect(src).toContain('mono');
    expect(src).toContain('class="text-[0.95em]"');
    expect(src).not.toContain('class="sc-input font-mono text-[0.95em]"');
    expect(src).toContain('id="axis-symbol-modal-search"');
    expect(src).toContain('for="axis-symbol-modal-search"');
    expect(src).toContain('testId="axis-symbol-modal-search"');
    expect(src).toContain('value={query()}');
    expect(src).toContain('spellcheck={false}');
    expect(src).toContain('autocomplete="off"');
    expect(src).toContain('onKeyDown={onSearchKey}');
    expect(src).toContain('searchRef = el');
    expect(src).toContain('Search or type symbol');
    expect(src).toContain(
      "venue() === 'gecko' ? 'eth:0x… or search later in On-Chain' : 'BTC, ETHUSDT, SOL…'",
    );
  });
});

describe('Phase 5 wave 2 — StatusBar bars input', () => {
  const src = read('src/ui/StatusBar.tsx');

  it('uses compact ScInput with preserved ref, range, and event wiring', () => {
    expect(src).toContain("from './kit'");
    expect(src).toContain('<ScInput');
    expect(src).toContain('size="sm"');
    expect(src).toContain('mono');
    expect(src).toContain('class="w-20"');
    expect(src).not.toContain(
      'class="sc-input h-5 w-20 px-1 py-0 text-[11px] font-mono tabular-nums"',
    );
    expect(src).toContain('type="number"');
    expect(src).toContain('min={ROLLING_WINDOW_MIN}');
    expect(src).toContain('max={ROLLING_WINDOW_MAX}');
    expect(src).toContain('step={100}');
    expect(src).toContain('ariaLabel="Chart bars to display (Rolling window)"');
    expect(src).toContain('testId="axis-statusbar-bars-input"');
    expect(src).toContain('inputEl = el');
    expect(src).toContain('onInput={(e) => setDraft(e.currentTarget.value)}');
    expect(src).toContain('onBlur={() => commitEdit()}');
  });
});

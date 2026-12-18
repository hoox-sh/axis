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

describe('Phase 5 wave 2 — Watchlist dense inputs', () => {
  const src = read('src/ui/Watchlist.tsx');

  it('uses ScInput for all four dense inputs with preserved ids, labels, and handlers', () => {
    expect(src).toContain("from './kit'");
    expect(src.match(/<ScInput/g)?.length).toBe(4);
    expect(src).not.toContain('class="sc-input axis-wl-rename-input"');
    expect(src).not.toContain(
      'class="axis-wl-list-rename sc-input h-6 min-h-6 text-[11px] flex-1 min-w-0"',
    );
    expect(src).not.toContain(
      'class="sc-input h-7 min-h-7 text-[11px] placeholder:text-text-faint bg-transparent"',
    );
    expect(src).not.toContain('class="sc-input w-full h-7 min-h-7 text-[11px] font-mono mb-1"');
    // Manager rename
    expect(src).toContain('class="axis-wl-rename-input"');
    expect(src).toContain('ariaLabel={`Rename ${kind}`}');
    expect(src).toContain('testId={`axis-watchlist-rename-${kind}`}');
    expect(src).toContain('el.select()');
    // List rename
    expect(src).toContain('class="axis-wl-list-rename flex-1 min-w-0"');
    expect(src).toContain('autofocus');
    expect(src).toContain('testId="axis-watchlist-rename"');
    // Add symbol
    expect(src).toContain('class="placeholder:text-text-faint bg-transparent"');
    expect(src).toContain('placeholder="Add symbol…"');
    expect(src).toContain('ariaLabel="Add symbol"');
    expect(src).toContain('testId="axis-watchlist-add"');
    // Alert price
    expect(src).toContain('inputmode="decimal"');
    expect(src).toContain('ariaLabel="Alert price"');
    expect(src).toContain('testId="axis-watchlist-alert-price"');
    expect(src).toContain('class="w-full mb-1"');
    // Native selects stay native.
    expect(src).toContain('<select');
  });
});

describe('Phase 5 wave 2 — ScriptLibraryPanel save + search inputs', () => {
  const src = read('src/ui/ScriptLibraryPanel.tsx');

  it('uses ScInput for the script name, description, and adorned search', () => {
    expect(src).toContain("from './kit'");
    expect(src.match(/<ScInput/g)?.length).toBe(3);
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
    // Search migrated to ScInput adornments; `/` focus, Escape, and test id stay panel-owned.
    expect(src).not.toContain('ax-library-search');
    expect(src).not.toContain('ax-library-kbd');
    expect(src).toContain('type="search"');
    expect(src).toContain('icon={<Icons.search size={12} />}');
    expect(src).toContain('kbd="/"');
    expect(src).toContain('clearable');
    expect(src).toContain('testId="axis-library-builtin-search"');
    expect(src).toContain('ariaLabel="Find across scripts"');
    expect(src).toContain('findInput = el');
    expect(src).toContain('bindSlashToSearch(() => findInput)');
    expect(src).toContain("if (e.key === 'Escape' && query())");
    expect(src).toContain('class="sc-input ax-library-select"');
  });

  it('retires the .ax-library-search CSS family now that its last consumer is gone', () => {
    const css = read('src/ui/library/library.css');
    expect(css).not.toContain('.ax-library-search');
    expect(css).not.toContain('.ax-library-kbd');
    expect(css).toContain('.ax-library .sc-input-shell');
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

describe('Phase 5 wave 2 — skipped surfaces stay on their layers', () => {
  it('Topbar keeps TopbarField (no raw sc-input text controls remain)', () => {
    const topbar = read('src/ui/Topbar.tsx');
    expect(topbar).toContain('<TopbarField');
    expect(topbar).not.toContain('class="sc-input');
    expect(topbar).toContain('type="file"');
  });

  it('SystemLogs keeps its native filter selects', () => {
    const logs = read('src/ui/SystemLogs.tsx');
    expect(logs.match(/<select/g)?.length).toBe(2);
    expect(logs).toContain('data-testid="axis-logs-filter-source"');
    expect(logs).toContain('data-testid="axis-logs-filter-level"');
    expect(logs).not.toContain('<ScInput');
  });

  it('BarReplayControls keeps its native speed select and range scrubber', () => {
    const replay = read('src/ui/BarReplayControls.tsx');
    expect(replay).toContain('class="sc-input min-w-[5.5em] text-[11px]"');
    expect(replay).toContain('data-testid="axis-bar-replay-speed"');
    expect(replay).toContain('data-testid="axis-bar-replay-scrub"');
    expect(replay).not.toContain('<ScInput');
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

// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * The shared modal shell.
 *
 * Six dialogs carried the same chrome — backdrop, accent, header (title,
 * hint, close), body, footer — each with its own copy of the focus trap, the
 * Escape handling and the backdrop dismiss. One of them (the shortcuts modal)
 * had `aria-modal="true"` and **no** focus trap.
 *
 * This test pins the consolidation: the dialogs use the shared shell, and the
 * shell is the only place that renders the dialog chrome.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');

/** The six dialogs that share the shell. */
const DIALOGS = [
  'src/ui/AboutModal.tsx',
  'src/ui/SymbolModal.tsx',
  'src/ui/ScriptSettingsModal.tsx',
  'src/ui/CachedDatasetsModal.tsx',
  'src/ui/shortcuts/ShortcutsModal.tsx',
  'src/ui/StorageChangeDialog.tsx',
] as const;

const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

describe('shared modal shell', () => {
  it('every dialog uses the shared Modal', () => {
    for (const rel of DIALOGS) {
      const src = read(rel);
      expect(src.includes("from './Modal'") || src.includes("from '../Modal'")).toBe(true);
    }
  });

  it('no dialog hand-rolls the dialog chrome', () => {
    for (const rel of DIALOGS) {
      const src = read(rel);
      // The chrome belongs to the shared shell.
      expect(src).not.toContain('sc-dialog-header');
      expect(src).not.toContain('sc-dialog-accent');
      expect(src).not.toContain('class="sc-dialog-backdrop"');
    }
  });

  it('no dialog installs its own Escape listener', () => {
    for (const rel of DIALOGS) {
      const src = read(rel);
      expect(src).not.toContain("addEventListener('keydown'");
    }
  });

  it('no dialog installs its own focus trap', () => {
    for (const rel of DIALOGS) {
      const src = read(rel);
      expect(src).not.toContain('installFocusTrap');
    }
  });

  it('the shell owns the chrome and the focus trap', () => {
    const src = read('src/ui/Modal.tsx');
    expect(src).toContain('sc-dialog-backdrop');
    expect(src).toContain('sc-dialog-accent');
    expect(src).toContain('sc-dialog-header');
    expect(src).toContain('sc-dialog-body');
    expect(src).toContain('sc-dialog-footer');
    expect(src).toContain('installFocusTrap');
    expect(src).toContain('useEventListener');
  });

  it('exposes returnElement and an aria-hidden sibling guard', () => {
    const modal = read('src/ui/Modal.tsx');
    expect(modal).toContain('returnElement');
    const trap = read('src/ui/focus-trap.ts');
    expect(trap).toContain('returnElement');
    expect(trap).toContain('aria-hidden');
  });
});

describe('shared modal shell design invariants', () => {
  const css = read('src/index.css');
  const token = (name: string) => css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim() ?? '';

  it('groups header actions with the close button and owns title classes', () => {
    const modal = read('src/ui/Modal.tsx');
    expect(modal).toContain('sc-dialog-header-main');
    expect(modal).toContain('sc-dialog-heading');
    expect(modal).toContain('sc-dialog-title');
    expect(modal).toContain('sc-dialog-header-actions');
    expect(modal).toContain('sc-dialog-icon-btn');
    expect(modal).toContain('sc-dialog-close');
  });

  it('pins dialog spacing to the 4/8 space tokens and type floors', () => {
    expect(token('--ui-dialog-header-pad-y')).toBe('var(--ui-space-12)');
    expect(token('--ui-dialog-header-pad-x')).toBe('var(--ui-space-16)');
    expect(token('--ui-dialog-body-pad-y')).toBe('var(--ui-space-16)');
    expect(token('--ui-dialog-body-pad-x')).toBe('var(--ui-space-16)');
    expect(token('--ui-dialog-body-gap')).toBe('var(--ui-space-12)');
    expect(token('--ui-dialog-footer-pad-y')).toBe('var(--ui-space-12)');
    expect(token('--ui-dialog-footer-pad-x')).toBe('var(--ui-space-16)');
    expect(token('--ui-dialog-footer-gap')).toBe('var(--ui-space-8)');
    expect(token('--ui-dialog-font')).toContain('max(12px');
    expect(token('--ui-dialog-title')).toContain('max(13px');
  });

  it('right-aligns footer actions and keeps the phone sheet on panel radius', () => {
    expect(css).toMatch(/\.sc-dialog-footer\s*\{[^}]*justify-content:\s*flex-end/);
    expect(css).toMatch(/\.sc-dialog-footer > \.sc-hint:first-child\s*\{[^}]*margin-right:\s*auto/);
    expect(css).toMatch(/\.sc-dialog\s*\{[^}]*border-radius:\s*var\(--radius-panel\)/);
    expect(css).not.toContain('border-radius: 10px 10px 0 0');
    const phone = css.slice(css.indexOf('Phone dialogs'));
    expect(phone).toContain('border-radius: var(--radius-panel) var(--radius-panel) 0 0');
    expect(phone).toContain('animation: none');
  });

  it('keeps consumer chrome on the shell bands and the 10px text floor', () => {
    const symbol = read('src/ui/SymbolModal.tsx');
    expect(symbol).toContain('footer={');
    expect(symbol).toContain('data-testid="axis-symbol-modal-apply"');
    expect(symbol).not.toContain('min-h-[200px]');
    const vm = read('src/ui/VenueManagerPanel.tsx');
    expect(vm).toContain('<div class="axis-vm-scope-wrap">');
    expect(vm).not.toContain('sc-dialog-body axis-vm-scope-wrap');
    for (const rel of DIALOGS) {
      expect(read(rel), rel).not.toMatch(/text-\[0\.(6\d|7[0-5])rem\]/);
    }
  });
});

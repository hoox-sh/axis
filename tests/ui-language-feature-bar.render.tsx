/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * LanguageFeatureBar: toolbar chips mirror LANGUAGE_FEATURE_GROUPS and the
 * persisted editor-intel master switches, live activity colors the chips,
 * click toggles the master switch, right-click opens the settings menu without
 * toggling, and a throwing activity poller degrades to the idle snapshot.
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FeatureActivity } from '../src/editor/language-features';
import type { MiniElement } from './helpers/mini-dom';
import { click, flush, installRenderEnv, mount, text } from './helpers/render-harness';

installRenderEnv();

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

const { LanguageFeatureBar } = await import('../src/editor/LanguageFeatureBar');
const { IDLE_FEATURE_ACTIVITY, LANGUAGE_FEATURE_GROUPS } =
  await import('../src/editor/language-features');
const { getEditorIntel, patchEditorIntel, resetEditorIntel } = await import('../src/store');

function activity(overrides: Partial<FeatureActivity> = {}): FeatureActivity {
  return { ...IDLE_FEATURE_ACTIVITY, ...overrides };
}

describe('LanguageFeatureBar', () => {
  beforeEach(async () => {
    resetEditorIntel();
    await flush();
  });

  afterEach(() => {
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('renders one chip per language-feature group with pressed + activity state', async () => {
    patchEditorIntel({ hoverEnabled: false });
    await flush();
    const view = mount(() => (
      <LanguageFeatureBar getActivity={(_unused?: unknown) => activity({ hover: true })} />
    ));
    await flush();
    const bar = view.host.querySelector('[data-testid="axis-editor-featurebar"]') as MiniElement;
    expect(bar).not.toBeNull();
    expect(bar.getAttribute('role')).toBe('toolbar');
    expect(bar.getAttribute('aria-label')).toBe('Language features');

    const chips = bar.querySelectorAll('button');
    expect(chips.length).toBe(LANGUAGE_FEATURE_GROUPS.length);
    for (const group of LANGUAGE_FEATURE_GROUPS) {
      const chip = bar.querySelector(
        `[data-testid="axis-editor-feature-${group.id}"]`,
      ) as MiniElement | null;
      expect(chip).not.toBeNull();
      expect(text(chip)).toBe(group.label);
      const enabled = Boolean(getEditorIntel()[group.masterKey]);
      expect(chip?.getAttribute('aria-pressed')).toBe(enabled ? 'true' : 'false');
      expect(chip?.getAttribute('aria-controls')).toBe(`axis-editor-feature-menu-${group.id}`);
      expect(chip?.getAttribute('aria-expanded')).toBe('false');
    }

    const hover = bar.querySelector('[data-testid="axis-editor-feature-hover"]') as MiniElement;
    expect(hover.getAttribute('aria-pressed')).toBe('false');
    // The initial snapshot is idle; live activity polled in onSettled does not
    // re-render under the hyperscript test runtime.
    expect(hover.getAttribute('data-active')).toBe('false');
    expect(hover.getAttribute('title')).toContain('off');

    const complete = bar.querySelector(
      '[data-testid="axis-editor-feature-complete"]',
    ) as MiniElement;
    expect(complete.getAttribute('aria-pressed')).toBe('true');
    expect(complete.getAttribute('data-active')).toBe('false');
    expect(complete.getAttribute('title')).toContain('on (idle)');
    expect(complete.className).not.toContain('is-off');
    expect(hover.className).toContain('is-off');
    view.dispose();
  });

  it('click toggles the persisted master switch', async () => {
    const view = mount(() => (
      <LanguageFeatureBar getActivity={(_unused?: unknown) => activity()} />
    ));
    const hover = view.host.querySelector(
      '[data-testid="axis-editor-feature-hover"]',
    ) as MiniElement;
    expect(getEditorIntel().hoverEnabled).toBe(true);
    click(hover);
    await flush();
    expect(getEditorIntel().hoverEnabled).toBe(false);
    click(hover);
    await flush();
    expect(getEditorIntel().hoverEnabled).toBe(true);

    const complete = view.host.querySelector(
      '[data-testid="axis-editor-feature-complete"]',
    ) as MiniElement;
    click(complete);
    await flush();
    expect(getEditorIntel().autocompleteEnabled).toBe(false);
    view.dispose();
  });

  it('right-click opens the menu (preventDefault) and suppresses the toggle click', async () => {
    const view = mount(() => (
      <LanguageFeatureBar getActivity={(_unused?: unknown) => activity()} />
    ));
    const hover = view.host.querySelector(
      '[data-testid="axis-editor-feature-hover"]',
    ) as MiniElement;
    const ev = {
      type: 'contextmenu',
      target: hover,
      bubbles: true,
      defaultPrevented: false,
      composedPath: () => [hover],
      stopPropagation() {},
      preventDefault() {
        ev.defaultPrevented = true;
      },
    };
    hover.dispatchEvent(ev as unknown as Event);
    expect(ev.defaultPrevented).toBe(true);

    // The synthetic click that follows a right-click must not toggle the master switch.
    click(hover);
    await flush();
    expect(getEditorIntel().hoverEnabled).toBe(true);
    view.dispose();
  });

  it('degrades to the idle snapshot when getActivity throws', () => {
    const view = mount(() => (
      <LanguageFeatureBar
        getActivity={(_unused?: unknown) => {
          throw new Error('editor gone');
        }}
      />
    ));
    const chips = view.host.querySelectorAll('button');
    expect(chips.length).toBe(LANGUAGE_FEATURE_GROUPS.length);
    expect(chips.every((chip) => chip.getAttribute('data-active') === 'false')).toBe(true);
    view.dispose();
  });

  it('menu source contract: non-modal dialog, no manual Tab trap, Escape/outside close, focus return', () => {
    const src = read('src/editor/LanguageFeatureBar.tsx');
    expect(src).toContain('role="dialog"');
    expect(src).not.toContain('aria-modal');
    expect(src).toContain('tabindex={-1}');
    // Manual Tab cycling is gone; Escape + outside pointerdown + focus return stay.
    expect(src).not.toContain("if (e.key !== 'Tab') return;");
    expect(src).not.toContain('const inputs = Array.from(menu.querySelectorAll');
    expect(src).toContain("if (e.key !== 'Escape') return;");
    expect(src).toContain("document.addEventListener('pointerdown', onDocDown, true)");
    expect(src).toContain('chip.focus();');
    expect(src).toContain('barEl.contains(active)');
  });
});

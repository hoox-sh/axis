/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Migrated StudioTabs mount: the solid-ui-style Tabs parts over
 * `@ui-sdk/solid/tabs` behind `src/ui/studio/StudioTabs.tsx` keep the
 * segmented `.axis-engine-switch` grammar, ids/test ids, ARIA wiring,
 * roving focus, selection and caption contracts.
 */

import { describe, expect, it } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { installUiSdkDom } from './helpers/ui-sdk-dom';

const env = installUiSdkDom();

const { render } = await import('@solidjs/web');
const { StudioTabs } = await import('../src/ui/studio/StudioTabs');

const TABS = [
  { id: 'general' as const, label: 'General', hint: 'Scale and labels.', group: 'workspace' },
  { id: 'topbar' as const, label: 'Topbar', hint: 'Chrome groups.', group: 'workspace' },
  { id: 'data' as const, label: 'Data', hint: 'Exchange keys and datasets.', group: 'data' },
];

function mount(node: () => unknown) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const dispose = render(node as () => never, host);
  return {
    host,
    dispose: () => {
      dispose();
      host.remove();
    },
  };
}

describe('kit Tabs behind StudioTabs', () => {
  it('renders segmented tablist with ids, test ids, ARIA and caption', async () => {
    const view = mount(() => (
      <StudioTabs
        tabs={TABS}
        value="general"
        onChange={(_id?: string) => {}}
        ariaLabel="Settings sections"
        idPrefix="axis-settings"
        testId="axis-settings-tabs"
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const list = document.querySelector('[data-testid="axis-settings-tabs"]') as MiniElement | null;
    expect(list).not.toBeNull();
    expect(list?.getAttribute('role')).toBe('tablist');
    expect(list?.getAttribute('aria-label')).toBe('Settings sections');
    expect(list?.getAttribute('data-slot')).toBe('tabs-list');
    expect(list?.className).toContain('axis-engine-switch');
    expect(list?.className).toContain('h-[28px]');
    expect(list?.className).not.toContain('ax-tab');

    const general = document.querySelector(
      '[data-testid="axis-settings-tab-general"]',
    ) as MiniElement;
    expect(general.getAttribute('role')).toBe('tab');
    expect(general.getAttribute('id')).toBe('axis-settings-tab-general');
    expect(general.getAttribute('aria-selected')).toBe('true');
    expect(general.getAttribute('aria-controls')).toBe('axis-settings-panel-general');
    expect(general.getAttribute('tabindex')).toBe('0');
    expect(general.hasAttribute('data-selected')).toBe(true);
    expect(general.getAttribute('data-state')).toBe('active');
    expect(general.className).toContain('is-active');
    expect(general.className).toContain(
      'data-[selected]:shadow-[inset_0_-1px_0_var(--color-accent)]',
    );
    expect(general.getAttribute('title')).toBe('Scale and labels.');

    const topbar = document.querySelector(
      '[data-testid="axis-settings-tab-topbar"]',
    ) as MiniElement;
    expect(topbar.getAttribute('aria-selected')).toBe('false');
    expect(topbar.getAttribute('aria-controls')).toBe('axis-settings-panel-topbar');
    expect(topbar.getAttribute('tabindex')).toBe('-1');
    expect(topbar.hasAttribute('data-selected')).toBe(false);

    const caption = document.querySelector('[data-testid="axis-settings-tab-caption"]');
    expect(caption?.textContent).toContain('Scale and labels.');

    const separators = list?.querySelectorAll('[aria-hidden="true"]') ?? [];
    expect(separators.length).toBe(1);

    view.dispose();
    expect(document.querySelector('[data-testid="axis-settings-tabs"]')).toBeNull();
  });

  it('selects on click and ArrowRight through the UI SDK primitive', async () => {
    const changes: string[] = [];
    const view = mount(() => (
      <StudioTabs
        tabs={TABS}
        value="general"
        onChange={(id?: string) => {
          if (id) changes.push(id);
        }}
        ariaLabel="Settings sections"
        idPrefix="axis-settings"
        testId="axis-settings-tabs"
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const topbar = document.querySelector(
      '[data-testid="axis-settings-tab-topbar"]',
    ) as MiniElement;
    topbar.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(changes).toEqual(['topbar']);
    view.dispose();

    const keyChanges: string[] = [];
    const second = mount(() => (
      <StudioTabs
        tabs={TABS}
        value="general"
        onChange={(id?: string) => {
          if (id) keyChanges.push(id);
        }}
        ariaLabel="Settings sections"
        idPrefix="axis-settings"
        testId="axis-settings-tabs"
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const general = document.querySelector(
      '[data-testid="axis-settings-tab-general"]',
    ) as MiniElement;
    const keyEv = env.makeKeyEvent('ArrowRight', { target: general });
    general.dispatchEvent(keyEv.ev);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(keyChanges).toEqual(['topbar']);

    second.dispose();
  });
});

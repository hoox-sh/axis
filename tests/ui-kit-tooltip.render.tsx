/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Migrated kit Tooltip: the solid-ui-style Tooltip parts over
 * `@ui-sdk/solid/tooltip` keep the smaller Popover shell grammar, trigger
 * naming/description wiring, test ids and shortcut hint.
 */

import { describe, expect, it } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { installUiSdkDom } from './helpers/ui-sdk-dom';

installUiSdkDom();

const { render } = await import('@solidjs/web');
const { Tooltip } = await import('../src/ui/kit/Tooltip');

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

describe('kit Tooltip over @ui-sdk/solid/tooltip', () => {
  it('renders the smaller Popover shell, content, trigger wiring and test ids', async () => {
    const view = mount(() => (
      <Tooltip
        content="Save script"
        shortcut="mod+s"
        ariaLabel="Save"
        defaultOpen
        triggerTestId="axis-tooltip-trigger"
        testId="axis-tooltip-content"
        triggerClass="sc-btn sc-btn-ghost"
      >
        Save
      </Tooltip>
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const trigger = document.querySelector(
      '[data-testid="axis-tooltip-trigger"]',
    ) as MiniElement | null;
    expect(trigger).not.toBeNull();
    expect(trigger?.localName).toBe('button');
    expect(trigger?.getAttribute('aria-label')).toBe('Save');
    expect(trigger?.className).toContain('sc-btn');
    expect(trigger?.className).toContain('sc-btn-ghost');

    const content = document.querySelector(
      '[data-testid="axis-tooltip-content"]',
    ) as MiniElement | null;
    expect(content).not.toBeNull();
    expect(content?.getAttribute('role')).toBe('tooltip');
    expect(content?.getAttribute('data-slot')).toBe('tooltip-content');
    expect(content?.className).toContain('bg-[var(--popover)]');
    expect(content?.className).toContain('border-[var(--border)]');
    expect(content?.className).toContain('rounded-[var(--radius-input)]');
    expect(content?.className).toContain('px-[var(--ui-space-8)]');
    expect(content?.className).toContain('py-[var(--ui-space-4)]');
    expect(content?.className).toContain('text-[length:var(--ui-label)]');
    expect(content?.className).toContain('shadow-[var(--ui-shadow-panel)]');
    expect(content?.className).not.toContain('text-xs');
    expect(content?.textContent).toContain('Save script');

    const contentId = content?.getAttribute('id');
    expect(contentId).toBeTruthy();
    const describedBy = trigger?.getAttribute('aria-describedby');
    const labelledBy = trigger?.getAttribute('aria-labelledby');
    expect(describedBy === contentId || labelledBy === contentId).toBe(true);

    view.dispose();
    expect(document.querySelector('[data-testid="axis-tooltip-content"]')).toBeNull();
  });

  it('keeps the tooltip hidden when closed', async () => {
    const view = mount(() => (
      <Tooltip
        content="Hidden hint"
        triggerTestId="axis-tooltip-closed-trigger"
        testId="axis-tooltip-closed"
      >
        Hover me
      </Tooltip>
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const content = document.querySelector(
      '[data-testid="axis-tooltip-closed"]',
    ) as MiniElement | null;
    expect(content).not.toBeNull();
    expect(content?.hasAttribute('hidden')).toBe(true);

    view.dispose();
  });
});

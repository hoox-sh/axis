/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Migrated kit Select: the solid-ui-style Select parts over
 * `@ui-sdk/solid/select` keep the 28px trigger, bg-elev/hairline/radius-input
 * shell, floating-label field variant, ARIA wiring and selection routing.
 */

import { describe, expect, it } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { installUiSdkDom } from './helpers/ui-sdk-dom';

installUiSdkDom();

const { render } = await import('@solidjs/web');
const { Select } = await import('../src/ui/kit/Select');

const ITEMS = [
  { value: '1m', label: '1m' },
  { value: '1h', label: '1h' },
  { value: '1d', label: '1d' },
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

describe('kit Select over @ui-sdk/solid/select', () => {
  it('renders the 28px trigger shell, label, test id and ARIA wiring', async () => {
    const view = mount(() => (
      <Select
        id="axis-select-test"
        label="Interval"
        items={ITEMS}
        value="1h"
        onChange={(_v?: string) => {}}
        testId="axis-select-test"
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const trigger = document.querySelector(
      '[data-testid="axis-select-test"]',
    ) as MiniElement | null;
    expect(trigger).not.toBeNull();
    expect(trigger?.getAttribute('role')).toBe('combobox');
    expect(trigger?.getAttribute('aria-haspopup')).toBe('listbox');
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(trigger?.getAttribute('id')).toBe('axis-select-test');
    expect(trigger?.getAttribute('aria-labelledby')).toBeTruthy();
    expect(trigger?.className).toContain('h-[var(--ui-control-h)]');
    expect(trigger?.className).toContain('bg-[var(--secondary)]');
    expect(trigger?.className).toContain('border-[var(--border)]');
    expect(trigger?.className).toContain('rounded-[var(--radius-input)]');
    expect(trigger?.textContent).toContain('1h');

    const label = document.getElementById(`${trigger?.getAttribute('aria-labelledby') ?? ''}`);
    expect(label?.textContent).toBe('Interval');

    view.dispose();
    expect(document.querySelector('[data-testid="axis-select-test"]')).toBeNull();
  });

  it('renders the floating-label field variant with .axis-tb-field--select grammar', async () => {
    const view = mount(() => (
      <Select
        variant="field"
        label="Source"
        items={[
          { value: 'binance-rest', label: 'Binance REST' },
          { value: 'okx-rest', label: 'OKX REST' },
        ]}
        value="binance-rest"
        onChange={(_v?: string) => {}}
        testId="axis-select-field"
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const trigger = document.querySelector('[data-testid="axis-select-field"]') as MiniElement;
    const shell = trigger.parentElement as MiniElement | null;
    expect(shell).not.toBeNull();
    expect(shell?.className).toContain('axis-tb-field');
    expect(shell?.className).toContain('axis-tb-field--select');
    const label = shell?.querySelector('.axis-tb-field-label') as MiniElement | null;
    expect(label?.textContent).toBe('Source');
    expect(trigger.getAttribute('role')).toBe('combobox');
    expect(trigger.className).toContain('h-[calc(var(--ui-control-h)-2px)]');
    expect(trigger.className).toContain('border-0');
    expect(trigger.className).toContain('bg-transparent');
    expect(trigger.textContent).toContain('Binance REST');

    view.dispose();
  });

  it('renders the listbox and routes option selection', async () => {
    const picked: string[] = [];
    const view = mount(() => (
      <Select
        id="axis-select-open"
        label="Interval"
        items={ITEMS}
        value="1h"
        defaultOpen
        onChange={(v?: string) => {
          if (v) picked.push(v);
        }}
        testId="axis-select-open"
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const content = document.querySelector('[data-slot="select-content"]') as MiniElement | null;
    expect(content).not.toBeNull();
    expect(content?.className).toContain('bg-[var(--popover)]');
    const listbox = content?.querySelector('[role="listbox"]') as MiniElement | null;
    expect(listbox).not.toBeNull();
    const options = listbox?.querySelectorAll('[role="option"]') ?? [];
    expect(options.length).toBe(3);
    const day = options.find((o) => o.textContent?.includes('1d')) as MiniElement | undefined;
    expect(day).toBeDefined();
    day?.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(picked).toEqual(['1d']);

    view.dispose();
  });
});

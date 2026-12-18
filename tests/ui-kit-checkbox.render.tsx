/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Kit Checkbox: layout modifiers keep one DOM shape, trailing meta renders
 * inside the row, hint wires aria-describedby, and indeterminate writes the
 * native DOM property (no aria-checked override).
 */

import { describe, expect, it } from 'bun:test';
import { installMiniDom, type MiniElement } from './helpers/mini-dom';

installMiniDom();

const { render } = await import('@solidjs/web');
const { Checkbox } = await import('../src/ui/kit/Checkbox');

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

describe('kit Checkbox', () => {
  it('keeps the stack default markup with hint wiring', () => {
    const view = mount(() => (
      <Checkbox
        checked
        label="Show grid"
        hint="Draws session lines"
        testId="axis-cb-stack"
        onChange={() => {}}
      />
    ));

    const input = document.querySelector('[data-testid="axis-cb-stack"]') as MiniElement;
    const label = input.parentElement as MiniElement;
    expect(label.className).toBe('sc-settings-check');
    expect(label.localName).toBe('label');
    expect(input.getAttribute('type')).toBe('checkbox');
    const hintId = input.getAttribute('aria-describedby');
    expect(hintId).toBeTruthy();
    expect(document.getElementById(hintId ?? '')?.textContent).toBe('Draws session lines');
    expect(input.hasAttribute('aria-checked')).toBe(false);

    view.dispose();
  });

  it('applies inline/between modifiers, trailing meta, and title', () => {
    const view = mount(() => (
      <>
        <Checkbox
          layout="inline"
          checked={false}
          label="Notify"
          trailing="(2)"
          title="Send a notification"
          testId="axis-cb-inline"
          onChange={() => {}}
        />
        <Checkbox
          layout="between"
          checked
          label="Log scale"
          testId="axis-cb-between"
          onChange={() => {}}
        />
      </>
    ));

    const inlineInput = document.querySelector('[data-testid="axis-cb-inline"]') as MiniElement;
    const inlineLabel = inlineInput.parentElement as MiniElement;
    expect(inlineLabel.className).toBe('sc-settings-check sc-settings-check--inline');
    expect(inlineLabel.getAttribute('title')).toBe('Send a notification');
    const textWrap = inlineLabel.childNodes[1] as MiniElement;
    const spans = textWrap.childNodes.filter((node) => node.nodeType === 1) as MiniElement[];
    expect(spans.map((s) => s.textContent)).toEqual(['Notify', '(2)']);

    const betweenInput = document.querySelector('[data-testid="axis-cb-between"]') as MiniElement;
    const betweenLabel = betweenInput.parentElement as MiniElement;
    expect(betweenLabel.className).toBe('sc-settings-check sc-settings-check--between');
    // DOM keeps input-first order (focus order unchanged).
    expect(betweenLabel.childNodes[0]).toBe(betweenInput);

    view.dispose();
  });

  it('writes indeterminate to the native property without aria-checked', () => {
    const mixed = mount(() => (
      <Checkbox
        checked={false}
        indeterminate
        label="Select all"
        testId="axis-cb-indeterminate"
        onChange={() => {}}
      />
    ));
    const mixedInput = document.querySelector(
      '[data-testid="axis-cb-indeterminate"]',
    ) as MiniElement;
    expect(mixedInput.indeterminate).toBe(true);
    expect(mixedInput.hasAttribute('aria-checked')).toBe(false);
    mixed.dispose();

    const clear = mount(() => (
      <Checkbox
        checked={false}
        indeterminate={false}
        label="Select all"
        testId="axis-cb-clear"
        onChange={() => {}}
      />
    ));
    const clearInput = document.querySelector('[data-testid="axis-cb-clear"]') as MiniElement;
    expect(clearInput.indeterminate).toBe(false);
    clear.dispose();
  });
});

/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Kit ScInput: native `<input>` on `.sc-input` keeps the md/sm height classes,
 * invalid/busy ARIA attribute states, mono treatment, and test id wiring.
 */

import { describe, expect, it } from 'bun:test';
import { installMiniDom, type MiniElement } from './helpers/mini-dom';

installMiniDom();

const { render } = await import('@solidjs/web');
const { ScInput } = await import('../src/ui/kit/Input');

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

describe('kit ScInput', () => {
  it('renders the md default shell with native pass-through props', () => {
    const view = mount(() => (
      <ScInput
        id="axis-sc-input-test"
        value="BTCUSDT"
        placeholder="Symbol"
        testId="axis-sc-input-test"
        autocomplete="off"
        spellcheck={false}
      />
    ));

    const input = document.querySelector(
      '[data-testid="axis-sc-input-test"]',
    ) as MiniElement | null;
    expect(input).not.toBeNull();
    expect(input?.localName).toBe('input');
    expect(input?.getAttribute('type')).toBe('text');
    expect(input?.getAttribute('id')).toBe('axis-sc-input-test');
    expect(input?.getAttribute('placeholder')).toBe('Symbol');
    expect(input?.getAttribute('autocomplete')).toBe('off');
    expect(input?.className).toBe('sc-input');
    expect(input?.value).toBe('BTCUSDT');

    view.dispose();
  });

  it('applies sm size, mono treatment, invalid/busy state attrs, and extra class', () => {
    const view = mount(() => (
      <ScInput
        type="number"
        size="sm"
        mono
        invalid
        busy
        disabled
        min={1}
        step={1}
        ariaLabel="Max bars"
        class="w-20"
        testId="axis-sc-input-sm"
      />
    ));

    const input = document.querySelector('[data-testid="axis-sc-input-sm"]') as MiniElement;
    expect(input.getAttribute('type')).toBe('number');
    expect(input.className).toBe('sc-input sc-input-sm sc-input--mono w-20');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-busy')).toBe('true');
    expect(input.getAttribute('aria-label')).toBe('Max bars');
    expect(input.getAttribute('min')).toBe('1');
    expect(input.getAttribute('step')).toBe('1');
    expect(input.hasAttribute('disabled')).toBe(true);

    view.dispose();
  });

  it('passes through autofocus and inputmode', () => {
    const view = mount(() => (
      <ScInput testId="axis-sc-input-native" autofocus inputmode="decimal" />
    ));
    const input = document.querySelector('[data-testid="axis-sc-input-native"]') as MiniElement;
    expect(input.getAttribute('inputmode')).toBe('decimal');
    expect(input.hasAttribute('autofocus')).toBe(true);
    view.dispose();
  });

  it('leaves invalid/busy attrs absent when false', () => {
    const view = mount(() => <ScInput testId="axis-sc-input-plain" />);
    const input = document.querySelector('[data-testid="axis-sc-input-plain"]') as MiniElement;
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    expect(input.hasAttribute('aria-busy')).toBe(false);
    view.dispose();
  });
});

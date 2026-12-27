/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Raw-markup migration primitives: Button pass-through attributes (ref,
 * role, aria-haspopup, explicit aria-pressed/aria-busy, labelClass), Checkbox
 * bare mode for custom visuals, and TopbarField label `for` wiring.
 */

import { describe, expect, it } from 'bun:test';
import { installMiniDom, type MiniElement } from './helpers/mini-dom';

class TestEvent {
  type: string;
  bubbles: boolean;
  constructor(type: string, init?: { bubbles?: boolean }) {
    this.type = type;
    this.bubbles = !!init?.bubbles;
  }
}
(globalThis as unknown as Record<string, unknown>).Event = TestEvent;
installMiniDom();

const elementProto = Object.getPrototypeOf(document.body) as Record<string, unknown>;
const baseDispatch = elementProto.dispatchEvent as (this: MiniElement, ev: Event) => boolean;
elementProto.dispatchEvent = function (this: MiniElement, ev: Event) {
  Object.defineProperty(ev, 'currentTarget', {
    value: this,
    configurable: true,
    writable: true,
  });
  return baseDispatch.call(this, ev);
};

const { render } = await import('@solidjs/web');
const { Button, Checkbox } = await import('../src/ui/kit');
const { TopbarField } = await import('../src/ui/TopbarField');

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

function byClass(root: MiniElement, className: string): MiniElement[] {
  const out: MiniElement[] = [];
  const walk = (node: MiniElement) => {
    if (node.nodeType === 1 && node.classList?.contains(className)) out.push(node);
    for (const child of node.childNodes) walk(child as MiniElement);
  };
  walk(root);
  return out;
}

describe('kit Button migration pass-throughs', () => {
  it('forwards ref, id, role, aria-haspopup, aria-expanded, aria-pressed, aria-busy, and labelClass', () => {
    let refEl: HTMLButtonElement | undefined;
    const view = mount(() => (
      <Button
        ref={(el) => {
          refEl = el;
        }}
        id="axis-btn-pass"
        role="menuitem"
        variant="ghost"
        class="axis-run-main"
        labelClass="axis-tb-btn-label min-w-0"
        ariaLabel="Run"
        ariaHaspopup="menu"
        ariaExpanded
        ariaPressed={false}
        ariaBusy={false}
        testId="axis-btn-pass"
        icon={<span>glyph</span>}
      >
        Run
      </Button>
    ));

    const btn = document.querySelector('[data-testid="axis-btn-pass"]') as MiniElement;
    expect(btn.localName).toBe('button');
    expect(btn.getAttribute('id')).toBe('axis-btn-pass');
    expect(btn.getAttribute('role')).toBe('menuitem');
    expect(btn.getAttribute('aria-haspopup')).toBe('menu');
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    expect(btn.getAttribute('aria-busy')).toBe('false');
    expect(btn.getAttribute('aria-label')).toBe('Run');
    expect(btn.className).toContain('sc-btn sc-btn-ghost');
    expect(btn.className).toContain('axis-run-main');
    expect(byClass(btn, 'axis-tb-btn-label')[0]?.textContent).toBe('Run');
    expect(byClass(btn, 'sc-btn-glyph')[0]?.textContent).toBe('glyph');
    expect(refEl).toBe(btn);
    view.dispose();
  });

  it('omits aria-pressed/aria-busy when neither active nor explicit flags are set', () => {
    const view = mount(() => <Button testId="axis-btn-plain">Plain</Button>);
    const btn = document.querySelector('[data-testid="axis-btn-plain"]') as MiniElement;
    expect(btn.hasAttribute('aria-pressed')).toBe(false);
    expect(btn.hasAttribute('aria-busy')).toBe(false);
    expect(btn.hasAttribute('aria-haspopup')).toBe(false);
    view.dispose();
  });
});

describe('kit Checkbox bare mode', () => {
  it('renders the custom class + label + sr-only input with generated id/for wiring', () => {
    const view = mount(() => (
      <Checkbox
        bare
        class="ax-chip is-on"
        inputClass="sr-only"
        checked
        testId="axis-cb-bare"
        label={<span class="font-mono">BTCUSDT</span>}
        onChange={() => {}}
      />
    ));

    const input = document.querySelector('[data-testid="axis-cb-bare"]') as MiniElement;
    const label = input.parentElement as MiniElement;
    expect(label.localName).toBe('label');
    expect(label.className).toBe('ax-chip is-on');
    expect(input.localName).toBe('input');
    expect(input.className).toBe('sr-only');
    expect(input.getAttribute('type')).toBe('checkbox');
    expect(input.getAttribute('id')).toBeTruthy();
    expect(label.getAttribute('for')).toBe(input.getAttribute('id'));
    expect(byClass(label, 'font-mono')[0]?.textContent).toBe('BTCUSDT');
    view.dispose();
  });

  it('wires the change handler to the checked value', () => {
    const seen: boolean[] = [];
    const view = mount(() => (
      <Checkbox
        bare
        class="ax-chip"
        checked={false}
        testId="axis-cb-change"
        label="Toggle"
        onChange={(checked) => seen.push(checked)}
      />
    ));
    const input = document.querySelector('[data-testid="axis-cb-change"]') as MiniElement;
    input.checked = true;
    input.dispatchEvent(new TestEvent('change') as unknown as Event);
    expect(seen).toEqual([true]);
    view.dispose();
  });
});

describe('TopbarField label wiring', () => {
  it('sets the label `for` to the control id for select variants', () => {
    const view = mount(() => (
      <TopbarField
        id="axis-field-test"
        label="Venue"
        variant="select"
        value="binance"
        testId="axis-field-test-select"
      >
        <option value="binance">Binance</option>
      </TopbarField>
    ));
    const select = document.querySelector('[data-testid="axis-field-test-select"]') as MiniElement;
    const label = view.host.querySelector('label') as MiniElement;
    expect(select.getAttribute('id')).toBe('axis-field-test');
    expect(label.getAttribute('for')).toBe('axis-field-test');
    view.dispose();
  });
});

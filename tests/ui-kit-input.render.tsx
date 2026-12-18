/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Kit ScInput: native `<input>` on `.sc-input` keeps the md/sm height classes,
 * invalid/busy ARIA attribute states, mono treatment, and test id wiring; the
 * opt-in adornment slots wrap the input in `.sc-input-shell` without changing
 * the bare DOM shape.
 */

import { describe, expect, it } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { installUiSdkDom } from './helpers/ui-sdk-dom';

class TestEvent {
  type: string;
  bubbles: boolean;
  constructor(type: string, init?: { bubbles?: boolean }) {
    this.type = type;
    this.bubbles = !!init?.bubbles;
  }
}
(globalThis as unknown as Record<string, unknown>).Event = TestEvent;
installUiSdkDom();

// Mini-DOM does not set currentTarget on directly attached (non-delegated)
// listeners; the browser does, so mirror it for change/focus/blur assertions.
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
const { Icons } = await import('../src/ui/icons');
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

function byClass(root: MiniElement, className: string): MiniElement[] {
  const out: MiniElement[] = [];
  const walk = (node: MiniElement) => {
    if (node.nodeType === 1 && node.classList?.contains(className)) out.push(node);
    for (const child of node.childNodes) walk(child as MiniElement);
  };
  walk(root);
  return out;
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

  it('keeps bare mode byte-identical: one input, no shell wrapper', () => {
    const view = mount(() => <ScInput class="w-full" testId="axis-sc-input-bare" />);
    expect(view.host.childNodes.length).toBe(1);
    const input = view.host.childNodes[0] as MiniElement;
    expect(input.localName).toBe('input');
    expect(input.className).toBe('sc-input w-full');
    expect(byClass(view.host, 'sc-input-shell').length).toBe(0);
    expect(input.parentElement).toBe(view.host);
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

  it('wraps in .sc-input-shell with icon, suffix, kbd, and class on the shell', () => {
    const view = mount(() => (
      <ScInput
        size="sm"
        mono
        invalid
        icon={<Icons.search size={12} />}
        suffix="%"
        kbd="/"
        class="w-full"
        testId="axis-sc-input-adorned"
      />
    ));

    const input = document.querySelector('[data-testid="axis-sc-input-adorned"]') as MiniElement;
    const shell = input.parentElement as MiniElement;
    expect(shell.className).toBe('sc-input-shell sc-input-shell--sm sc-input-shell--mono w-full');
    expect(shell.getAttribute('data-invalid')).toBe('true');
    expect(shell.hasAttribute('aria-invalid')).toBe(false);
    expect(input.className).toBe('sc-input');
    expect(input.getAttribute('aria-invalid')).toBe('true');

    const adorn = byClass(shell, 'sc-input-adorn')[0] as MiniElement;
    expect(adorn.getAttribute('aria-hidden')).toBe('true');
    expect(byClass(adorn, 'lucide')[0]?.localName).toBe('svg');

    const suffix = byClass(shell, 'sc-input-suffix')[0] as MiniElement;
    expect(suffix.textContent).toBe('%');
    expect(suffix.hasAttribute('aria-hidden')).toBe(false);

    const kbd = byClass(shell, 'sc-input-kbd')[0] as MiniElement;
    expect(kbd.localName).toBe('kbd');
    expect(kbd.className).toBe('sc-kbd sc-input-kbd');
    expect(kbd.textContent).toBe('/');

    view.dispose();
  });

  it('gates the kbd hint on an empty value', () => {
    let focused = 0;
    let blurred = 0;
    const empty = mount(() => (
      <ScInput
        icon={<Icons.search size={12} />}
        kbd="/"
        onFocus={() => {
          focused++;
        }}
        onBlur={() => {
          blurred++;
        }}
        testId="axis-sc-input-kbd"
      />
    ));
    expect(byClass(empty.host, 'sc-input-kbd')[0]?.textContent).toBe('/');
    const input = document.querySelector('[data-testid="axis-sc-input-kbd"]') as MiniElement;
    input.dispatchEvent(new TestEvent('focus'));
    input.dispatchEvent(new TestEvent('blur'));
    expect(focused).toBe(1);
    expect(blurred).toBe(1);
    empty.dispose();

    const filled = mount(() => (
      <ScInput
        value="rsi"
        icon={<Icons.search size={12} />}
        kbd="/"
        testId="axis-sc-input-kbd-filled"
      />
    ));
    expect(byClass(filled.host, 'sc-input-kbd').length).toBe(0);
    filled.dispose();
  });

  it('keeps clearable off by default and clears via native bubbling events', () => {
    const off = mount(() => <ScInput value="abc" testId="axis-sc-input-noclear" />);
    expect(byClass(off.host, 'sc-input-clear').length).toBe(0);
    off.dispose();

    const seenInput: string[] = [];
    const seenChange: string[] = [];
    const bubbled: string[] = [];
    const view = mount(() => (
      <ScInput
        value="abc"
        clearable
        onInput={(e) => seenInput.push(e.currentTarget.value)}
        onChange={(e) => seenChange.push(e.currentTarget.value)}
        testId="axis-sc-input-clear"
      />
    ));
    view.host.addEventListener('input', (e) => {
      bubbled.push((e as unknown as { bubbles?: boolean }).bubbles ? 'bubbles' : 'flat');
    });

    const input = document.querySelector('[data-testid="axis-sc-input-clear"]') as MiniElement;
    const clear = byClass(view.host, 'sc-input-clear')[0] as MiniElement;
    expect(clear).not.toBeNull();
    expect(clear.localName).toBe('button');
    expect(clear.getAttribute('type')).toBe('button');
    expect(clear.getAttribute('aria-label')).toBe('Clear');
    expect(clear.getAttribute('title')).toBe('Clear');

    clear.click();
    expect(input.value).toBe('');
    expect(seenInput).toEqual(['']);
    expect(seenChange).toEqual(['']);
    expect(bubbled).toEqual(['bubbles']);
    expect(document.activeElement).toBe(input);
    view.dispose();
  });

  it('hides clear/copy when disabled', () => {
    const view = mount(() => (
      <ScInput
        value="https://example.test"
        clearable
        copyable
        disabled
        testId="axis-sc-input-disabled"
      />
    ));
    expect(byClass(view.host, 'sc-input-clear').length).toBe(0);
    expect(byClass(view.host, 'sc-input-copy').length).toBe(0);
    view.dispose();
  });

  it('copies the live value through the shared clipboard helper', async () => {
    let copiedText = '';
    const docAny = document as unknown as Record<string, unknown>;
    const prevExec = docAny.execCommand;
    docAny.execCommand = (cmd: string) => {
      if (cmd === 'copy') {
        const ta = document.querySelector('textarea') as MiniElement | null;
        copiedText = ta?.value ?? '';
      }
      return true;
    };

    const view = mount(() => (
      <ScInput value="https://example.test/hook" copyable testId="axis-sc-input-copy" />
    ));
    const copy = byClass(view.host, 'sc-input-copy')[0] as MiniElement;
    expect(copy).not.toBeNull();
    expect(copy.localName).toBe('button');
    expect(copy.getAttribute('type')).toBe('button');
    expect(copy.getAttribute('aria-label')).toBe('Copy value');
    expect(copy.getAttribute('title')).toBe('Copy');

    copy.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(copiedText).toBe('https://example.test/hook');

    view.dispose();
    docAny.execCommand = prevExec;
  });
});

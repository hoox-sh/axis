/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Field label a11y: TopbarField auto-generates a control id and wires its
 * label (static variant uses aria-labelledby), forwards aria-required /
 * aria-describedby; ScField keeps a wrapping label without auto `for` and
 * publishes ScFieldContext so ScInput wires id, aria-required, aria-invalid,
 * and aria-describedby.
 */

import { describe, expect, it } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { installRenderEnv, mount, text } from './helpers/render-harness';

installRenderEnv();

const { TopbarField } = await import('../src/ui/TopbarField');
const { ScField } = await import('../src/ui/Field');
const { ScInput } = await import('../src/ui/kit/Input');

function byClass(root: MiniElement, className: string): MiniElement[] {
  const out: MiniElement[] = [];
  const walk = (node: MiniElement) => {
    if (node.nodeType === 1 && node.classList?.contains(className)) out.push(node);
    for (const child of node.childNodes) walk(child as MiniElement);
  };
  walk(root);
  return out;
}

describe('TopbarField label wiring', () => {
  it('auto-generates a control id so the label for always matches the input', () => {
    const view = mount(() => <TopbarField label="Symbol" testId="tf-symbol" value="BTCUSDT" />);
    const input = view.host.querySelector('[data-testid="tf-symbol"]') as MiniElement;
    const label = view.host.querySelector('label') as MiniElement;
    expect(input).not.toBeNull();
    expect(label).not.toBeNull();
    expect(input.getAttribute('id')).toMatch(/^axis-tf-/);
    expect(label.getAttribute('for')).toBe(input.getAttribute('id'));
    expect(text(label)).toBe('Symbol');
    view.dispose();
  });

  it('keeps an explicit id override', () => {
    const view = mount(() => (
      <TopbarField label="Venue" id="axis-select-source" variant="select" testId="tf-venue">
        <option value="binance">Binance</option>
      </TopbarField>
    ));
    const select = view.host.querySelector('[data-testid="tf-venue"]') as MiniElement;
    const label = view.host.querySelector('label') as MiniElement;
    expect(select.getAttribute('id')).toBe('axis-select-source');
    expect(label.getAttribute('for')).toBe('axis-select-source');
    view.dispose();
  });

  it('wires static fields with a span label id + aria-labelledby instead of for', () => {
    const view = mount(() => (
      <TopbarField label="Status" variant="static" testId="tf-static" value="Live" />
    ));
    const body = view.host.querySelector('[data-testid="tf-static"]') as MiniElement;
    const label = byClass(view.host, 'axis-tb-field-label')[0] as MiniElement;
    expect(label.localName).toBe('span');
    expect(label.getAttribute('id')).not.toBeNull();
    expect(label.hasAttribute('for')).toBe(false);
    expect(body.getAttribute('aria-labelledby')).toBe(label.getAttribute('id'));
    expect(view.host.querySelector('label')).toBeNull();
    view.dispose();
  });

  it('forwards ariaRequired and ariaDescribedBy to input and select controls', () => {
    const inputView = mount(() => (
      <TopbarField label="Symbol" testId="tf-input-aria" ariaRequired ariaDescribedBy="tf-help" />
    ));
    const input = inputView.host.querySelector('[data-testid="tf-input-aria"]') as MiniElement;
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('tf-help');
    inputView.dispose();

    const selectView = mount(() => (
      <TopbarField
        label="Venue"
        variant="select"
        testId="tf-select-aria"
        ariaRequired
        ariaDescribedBy="tf-help"
      >
        <option value="binance">Binance</option>
      </TopbarField>
    ));
    const select = selectView.host.querySelector('[data-testid="tf-select-aria"]') as MiniElement;
    expect(select.getAttribute('aria-required')).toBe('true');
    expect(select.getAttribute('aria-describedby')).toBe('tf-help');
    selectView.dispose();
  });
});

describe('ScField context + ScInput consumption', () => {
  it('wires ScInput id, aria-required, aria-invalid, and aria-describedby from ScField', () => {
    const view = mount(() => (
      <ScField
        label="API key"
        required
        hint={<span>Used locally</span>}
        error={<span>Required</span>}
        testId="sc-field-key"
      >
        <ScInput testId="sc-input-key" />
      </ScField>
    ));
    const field = view.host.querySelector('[data-testid="sc-field-key"]') as MiniElement;
    const input = view.host.querySelector('[data-testid="sc-input-key"]') as MiniElement;
    const hint = byClass(field, 'sc-hint')[0] as MiniElement;
    const error = byClass(field, 'sc-field-error')[0] as MiniElement;

    expect(field.localName).toBe('label');
    expect(field.hasAttribute('for')).toBe(false);
    expect(byClass(field, 'sc-field-req')[0]?.getAttribute('aria-hidden')).toBe('true');
    expect(input.getAttribute('id')).not.toBeNull();
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(
      `${hint.getAttribute('id')} ${error.getAttribute('id')}`,
    );
    expect(error.getAttribute('role')).toBe('alert');
    expect(text(hint)).toBe('Used locally');
    expect(text(error)).toBe('Required');
    view.dispose();
  });

  it('omits aria-invalid/aria-describedby when no error or hint is passed', () => {
    const view = mount(() => (
      <ScField label="Name">
        <ScInput testId="sc-input-name" />
      </ScField>
    ));
    const input = view.host.querySelector('[data-testid="sc-input-name"]') as MiniElement;
    expect(input.getAttribute('id')).not.toBeNull();
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    expect(input.hasAttribute('aria-required')).toBe(false);
    expect(input.hasAttribute('aria-describedby')).toBe(false);
    view.dispose();
  });

  it('renders an explicit for override and keeps the raw select implicitly labelled', () => {
    const explicit = mount(() => (
      <ScField label="Filter" for="axis-filter-id">
        <ScInput testId="sc-input-for" />
      </ScField>
    ));
    const explicitLabel = explicit.host.querySelector('label') as MiniElement;
    expect(explicitLabel.getAttribute('for')).toBe('axis-filter-id');
    expect(explicit.host.querySelector('[data-testid="sc-input-for"]')?.getAttribute('id')).toBe(
      'axis-filter-id',
    );
    explicit.dispose();

    const raw = mount(() => (
      <ScField label="Source">
        <select class="sc-input" data-testid="sc-raw-select">
          <option value="binance">Binance</option>
        </select>
      </ScField>
    ));
    const label = raw.host.querySelector('label') as MiniElement;
    const select = raw.host.querySelector('[data-testid="sc-raw-select"]') as MiniElement;
    expect(label.hasAttribute('for')).toBe(false);
    expect(label.contains(select)).toBe(true);
    raw.dispose();
  });

  it('merges an explicit ariaDescribedBy with ScField hint/error ids', () => {
    const view = mount(() => (
      <ScField label="Symbol" hint={<span>Hint</span>}>
        <ScInput testId="sc-input-described" ariaDescribedBy="extra-help" />
      </ScField>
    ));
    const input = view.host.querySelector('[data-testid="sc-input-described"]') as MiniElement;
    const hint = byClass(view.host, 'sc-hint')[0] as MiniElement;
    expect(input.getAttribute('aria-describedby')).toBe(`extra-help ${hint.getAttribute('id')}`);
    view.dispose();
  });
});

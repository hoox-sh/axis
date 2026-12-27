/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * ErrorFallback mount: Solid 2 `Errored` hands the fallback the error as an
 * accessor (`(error: Accessor<unknown>, reset)`), not the plain value. The
 * `errorFallback` factory must resolve it so the page shows the real message
 * and `onError` logs the real error — never `function () { [native code] }`.
 */

import { describe, expect, it } from 'bun:test';
import { installMiniDom, type MiniElement } from './helpers/mini-dom';

installMiniDom();

const { render } = await import('@solidjs/web');
const { Errored } = await import('solid-js');
const { ErrorFallback, errorFallback, resolveBoundaryError } =
  await import('../src/ui/ErrorFallback');

function mount(node: () => unknown) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const dispose = render(node as () => never, host);
  return {
    host: host as MiniElement,
    dispose: () => {
      dispose();
      host.remove();
    },
  };
}

function Boom(): never {
  throw new Error('kaboom from a dead chart host');
}

describe('ErrorFallback behind Solid 2 Errored', () => {
  it('shows the real error message, not the boundary accessor', async () => {
    const view = mount(() => (
      <Errored fallback={errorFallback({ variant: 'page', source: 'chart' })}>
        <Boom />
      </Errored>
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const fallback = view.host.querySelector('[data-testid="axis-error-fallback"]');
    expect(fallback).not.toBeNull();
    expect(fallback?.getAttribute('data-variant')).toBe('page');
    const text = (fallback?.textContent ?? '').replace(/\s+/g, ' ');
    expect(text).toContain('kaboom from a dead chart host');
    expect(text).not.toContain('function');
    // Migrated kit buttons keep their test ids, tone, and busy state.
    const share = fallback?.querySelector('[data-testid="axis-error-share"]');
    const reload = fallback?.querySelector('[data-testid="axis-error-reload"]');
    expect(share?.localName).toBe('button');
    expect(share?.getAttribute('aria-busy')).toBe('false');
    expect(reload?.localName).toBe('button');
    view.dispose();
  });

  it('reports the resolved error through onError', async () => {
    const seen: unknown[] = [];
    const view = mount(() => (
      <Errored
        fallback={errorFallback({
          variant: 'inline',
          source: 'chart',
          onError: (err) => seen.push(err),
        })}
      >
        <Boom />
      </Errored>
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(seen.length).toBeGreaterThan(0);
    expect(String(seen[0])).toContain('kaboom from a dead chart host');
    const inline = view.host.querySelector('[data-testid="axis-error-fallback"]');
    expect(inline?.getAttribute('data-variant')).toBe('inline');
    view.dispose();
  });

  it('resolveBoundaryError unwraps accessors and passes plain values through', () => {
    const err = new Error('plain');
    expect(resolveBoundaryError(err)).toBe(err);
    expect(resolveBoundaryError(() => err)).toBe(err);
    expect(resolveBoundaryError('string error')).toBe('string error');
  });

  it('renders the kit retry button when reset is supplied', async () => {
    const view = mount(() => (
      <ErrorFallback
        error={new Error('boom')}
        reset={true as unknown as () => void}
        variant="inline"
      />
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const retry = view.host.querySelector('[data-testid="axis-error-retry"]');
    expect(retry?.localName).toBe('button');
    expect(retry?.className).toContain('sc-btn sc-btn-primary');
    view.dispose();
  });
});

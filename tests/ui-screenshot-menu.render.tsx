/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * ScreenshotMenu: trigger + popover option controls, persistence through
 * `saveScreenshotOptions`, copy/download dispatch, busy guard, and error
 * reporting. The shared Popover shell is replaced with a passthrough wrapper
 * so the menu contents mount for the assertions (Popover itself is covered by
 * `tests/ui-kit-popover.render.tsx`).
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { click, fireChange, flush, installRenderEnv, mount, text } from './helpers/render-harness';

installRenderEnv();

type ShotOpts = {
  scope: 'price' | 'panes' | 'workspace';
  includeDrawings: boolean;
  includeWatermark: boolean;
  scale: 1 | 2;
};

let currentOpts: ShotOpts = {
  scope: 'price',
  includeDrawings: false,
  includeWatermark: true,
  scale: 1,
};
let saved: ShotOpts[] = [];
let copied: ShotOpts[] = [];
let downloaded: ShotOpts[] = [];
let loadCount = 0;
let copyError: Error | null = null;
let reported: Array<Record<string, unknown>> = [];

mock.module('../src/ui/Popover', () => ({
  Popover: (props: Record<string, unknown>) => {
    return (
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: test shim mirrors Popover's role/label props
      <div
        role={props.role as string}
        aria-label={props.label as string}
        data-testid={props.testId as string}
      >
        {props.children as never}
      </div>
    );
  },
}));

mock.module('../src/ui/boot-errors', () => ({
  reportUiError: (err: unknown, opts: Record<string, unknown>) => {
    reported.push({ err, ...opts });
  },
}));

mock.module('../src/chart/screenshot', () => ({
  loadScreenshotOptions: () => {
    loadCount++;
    return { ...currentOpts };
  },
  saveScreenshotOptions: (opts: ShotOpts) => {
    saved.push({ ...opts });
    currentOpts = { ...opts };
  },
  copyScreenshot: async (opts: ShotOpts) => {
    if (copyError) throw copyError;
    copied.push({ ...opts });
  },
  downloadScreenshot: async (opts: ShotOpts) => {
    downloaded.push({ ...opts });
  },
}));

const { ScreenshotMenu } = await import('../src/ui/ScreenshotMenu');
const { store } = await import('../src/store');

describe('ScreenshotMenu', () => {
  beforeEach(() => {
    currentOpts = {
      scope: 'price',
      includeDrawings: false,
      includeWatermark: true,
      scale: 1,
    };
    saved = [];
    copied = [];
    downloaded = [];
    loadCount = 0;
    copyError = null;
    reported = [];
  });

  afterEach(() => {
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('renders the trigger and popover option controls from saved options', () => {
    const view = mount(() => <ScreenshotMenu />);
    const trigger = view.host.querySelector('[data-testid="axis-btn-screenshot"]') as MiniElement;
    expect(trigger.getAttribute('aria-label')).toBe('Screenshot');
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('title')).toContain('Screenshot');
    expect(loadCount).toBe(1);

    const pop = view.host.querySelector('[data-testid="axis-screenshot-popover"]') as MiniElement;
    expect(pop).not.toBeNull();
    expect(pop.getAttribute('role')).toBe('dialog');
    expect(pop.getAttribute('aria-label')).toBe('Screenshot options');
    expect(text(pop)).toContain('Capture');

    const price = pop.querySelector('[data-testid="axis-screenshot-scope-price"]') as MiniElement;
    const panes = pop.querySelector('[data-testid="axis-screenshot-scope-panes"]') as MiniElement;
    const workspace = pop.querySelector(
      '[data-testid="axis-screenshot-scope-workspace"]',
    ) as MiniElement;
    expect(price.className).toContain('is-active');
    expect(panes.className).not.toContain('is-active');
    expect(workspace.className).not.toContain('is-active');
    expect(
      (pop.querySelector('[data-testid="axis-screenshot-scale-1"]') as MiniElement).className,
    ).toContain('is-active');
    expect(
      (pop.querySelector('[data-testid="axis-screenshot-scale-2"]') as MiniElement).className,
    ).not.toContain('is-active');
    expect(
      (pop.querySelector('[data-testid="axis-screenshot-drawings"]') as MiniElement).checked,
    ).toBe(false);
    expect(
      (pop.querySelector('[data-testid="axis-screenshot-watermark"]') as MiniElement).checked,
    ).toBe(true);
    expect(pop.querySelector('[data-testid="axis-screenshot-copy"]')).not.toBeNull();
    expect(pop.querySelector('[data-testid="axis-screenshot-download"]')).not.toBeNull();
    view.dispose();
  });

  it('persists scope, scale, and checkbox changes through saveScreenshotOptions', async () => {
    const view = mount(() => <ScreenshotMenu />);
    click(view.host.querySelector('[data-testid="axis-screenshot-scope-panes"]'));
    await flush();
    expect(saved.at(-1)).toEqual({
      scope: 'panes',
      includeDrawings: false,
      includeWatermark: true,
      scale: 1,
    });

    click(view.host.querySelector('[data-testid="axis-screenshot-scale-2"]'));
    await flush();
    expect(saved.at(-1)).toEqual({
      scope: 'panes',
      includeDrawings: false,
      includeWatermark: true,
      scale: 2,
    });

    fireChange(view.host.querySelector('[data-testid="axis-screenshot-drawings"]'), true);
    await flush();
    expect(saved.at(-1)?.includeDrawings).toBe(true);

    fireChange(view.host.querySelector('[data-testid="axis-screenshot-watermark"]'), false);
    await flush();
    expect(saved.at(-1)?.includeWatermark).toBe(false);
    expect(saved.at(-1)?.scope).toBe('panes');
    expect(saved.at(-1)?.scale).toBe(2);
    view.dispose();
  });

  it('Copy and Download pass the current options to the screenshot pipeline', async () => {
    currentOpts = { scope: 'workspace', includeDrawings: true, includeWatermark: false, scale: 2 };
    const view = mount(() => <ScreenshotMenu />);
    click(view.host.querySelector('[data-testid="axis-screenshot-copy"]'));
    await flush();
    expect(copied).toEqual([currentOpts]);
    expect(downloaded).toEqual([]);
    expect(saved.at(-1)).toEqual(currentOpts);

    click(view.host.querySelector('[data-testid="axis-screenshot-download"]'));
    await flush();
    expect(downloaded).toEqual([currentOpts]);
    view.dispose();
  });

  it('reports a failed capture instead of leaving the menu busy', async () => {
    copyError = new Error('canvas tainted');
    const view = mount(() => <ScreenshotMenu />);
    click(view.host.querySelector('[data-testid="axis-screenshot-copy"]'));
    await flush();
    expect(reported.length).toBe(1);
    expect(String(reported[0]?.err)).toContain('canvas tainted');
    expect(reported[0]?.source).toBe('chart');
    expect(reported[0]?.context).toBe('Screenshot failed');
    expect(reported[0]?.status).toBe(true);
    expect(store.status).toBe('error');
    expect(store.statusMessage).toBe('canvas tainted');
    expect(copied).toEqual([]);
    view.dispose();
  });
});

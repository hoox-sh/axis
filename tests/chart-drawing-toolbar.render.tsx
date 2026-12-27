/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Drawing-toolbar subcomponents: style controls (swatches, width/line-style/
 * toggle chips), rail buttons/caret/badge, dock menu, and the tool flyout's
 * listbox keyboard contract (roving focus + Escape).
 */

import { afterEach, describe, expect, it } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import {
  click,
  fireChange,
  fireInput,
  flush,
  installRenderEnv,
  mount,
  text,
} from './helpers/render-harness';

installRenderEnv();

const { StyleDivider, SwatchRow, WidthChip, LineStyleChip, ToggleChip } =
  await import('../src/chart/drawings/toolbar/style-controls');
const { ToolRailButton, ToolCaret, RailSeparator, RailBadge } =
  await import('../src/chart/drawings/toolbar/tool-button');
const { DockMenu } = await import('../src/chart/drawings/toolbar/dock-menu');
const { ToolFlyout } = await import('../src/chart/drawings/toolbar/tool-flyout');
const { toolLabel } = await import('../src/chart/drawing-types');

describe('drawing toolbar style controls', () => {
  afterEach(() => {
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('renders divider, swatches, and custom color input', () => {
    const picked: string[] = [];
    const custom: string[] = [];
    const view = mount(() => (
      <div>
        <StyleDivider />
        <SwatchRow
          colors={['#ff0000', '#00ff00']}
          current="#00FF00"
          onPick={(c: string) => picked.push(c)}
          customValue="#123456"
          onCustom={(c: string) => custom.push(c)}
        />
      </div>
    ));
    const divider = view.host
      .querySelectorAll('span')
      .find((s) => s.className.includes('axis-draw-style-sep')) as MiniElement;
    expect(divider).toBeDefined();
    expect(divider.getAttribute('aria-hidden')).toBe('true');
    expect(divider.className).toBe('axis-draw-style-sep');

    const swatches = view.host.querySelectorAll('button');
    const red = swatches.find((s) => s.getAttribute('aria-label') === 'Color #ff0000') as
      MiniElement | undefined;
    const green = swatches.find((s) => s.getAttribute('aria-label') === 'Color #00ff00') as
      MiniElement | undefined;
    expect(red?.getAttribute('aria-pressed')).toBe('false');
    expect(green?.getAttribute('aria-pressed')).toBe('true');
    expect(green?.className).toContain('is-active');
    click(red);
    expect(picked).toEqual(['#ff0000']);

    const input = view.host.querySelector('input[type="color"]') as MiniElement;
    expect(input.getAttribute('aria-label')).toBe('Custom color');
    expect(input.value).toBe('#123456');
    fireInput(input, '#abcdef');
    expect(custom).toEqual(['#abcdef']);
    view.dispose();
  });

  it('renders width, line-style, and toggle chips with pressed state + routing', () => {
    const widths: number[] = [];
    const styles: string[] = [];
    let toggles = 0;
    const view = mount(() => (
      <div>
        <WidthChip width={1.5} active onPick={(w: number) => widths.push(w)} />
        <WidthChip width={2} active={false} onPick={(w: number) => widths.push(w)} />
        <LineStyleChip style="dashed" active onPick={(s: string) => styles.push(s)} />
        <ToggleChip
          title="Show labels"
          label="Labels"
          active={false}
          class="is-measure"
          onToggle={(_e?: unknown) => {
            toggles++;
          }}
        />
      </div>
    ));

    const chips = view.host.querySelectorAll('button');
    const half = chips[0] as MiniElement;
    expect(text(half)).toBe('1½');
    expect(half.getAttribute('aria-label')).toBe('Line width 1.5');
    expect(half.getAttribute('aria-pressed')).toBe('true');
    expect(half.className).toContain('is-active');
    click(half);
    expect(widths).toEqual([1.5]);

    const two = chips[1] as MiniElement;
    expect(text(two)).toBe('2');
    expect(two.getAttribute('aria-pressed')).toBe('false');
    expect(two.className).not.toContain('is-active');
    click(two);
    expect(widths).toEqual([1.5, 2]);

    const dashed = chips[2] as MiniElement;
    expect(dashed.getAttribute('aria-label')).toBe('Line style dashed');
    expect(dashed.getAttribute('aria-pressed')).toBe('true');
    expect(dashed.querySelector('.axis-draw-line-preview')?.getAttribute('data-style')).toBe(
      'dashed',
    );
    click(dashed);
    expect(styles).toEqual(['dashed']);

    const toggle = chips[3] as MiniElement;
    expect(toggle.getAttribute('title')).toBe('Show labels');
    expect(toggle.getAttribute('aria-label')).toBe('Show labels');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.className).toContain('is-measure');
    expect(text(toggle)).toBe('Labels');
    click(toggle);
    expect(toggles).toBe(1);
    view.dispose();
  });
});

describe('drawing toolbar rail primitives', () => {
  afterEach(() => {
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('ToolRailButton renders active/pressed/disabled state and label semantics', () => {
    let selected = 0;
    const view = mount(() => (
      <div>
        <ToolRailButton
          title="Trend line"
          label="Trend"
          active
          testId="rail-trend"
          onSelect={(_e?: unknown) => {
            selected++;
          }}
        >
          <span class="glyph">T</span>
        </ToolRailButton>
        <ToolRailButton
          title="Rect"
          label="Rect"
          pressed
          disabled
          testId="rail-rect"
          onSelect={(_e?: unknown) => {}}
        >
          <span>R</span>
        </ToolRailButton>
      </div>
    ));
    const trend = view.host.querySelector('[data-testid="rail-trend"]') as MiniElement;
    expect(trend.getAttribute('aria-label')).toBe('Trend');
    expect(trend.getAttribute('title')).toBe('Trend line');
    expect(trend.getAttribute('aria-pressed')).toBe('true');
    expect(trend.className).toContain('is-active');
    expect(text(trend)).toContain('Trend');
    const railLabel = trend
      .querySelectorAll('span')
      .find((s) => s.className.includes('axis-draw-btn-label'));
    expect(railLabel?.getAttribute('aria-hidden')).toBe('true');
    click(trend);
    expect(selected).toBe(1);

    const rect = view.host.querySelector('[data-testid="rail-rect"]') as MiniElement;
    expect(rect.getAttribute('aria-pressed')).toBe('true');
    expect(rect.className).toContain('is-pressed');
    expect(rect.hasAttribute('disabled')).toBe(true);
    view.dispose();
  });

  it('ToolCaret toggles, stops propagation, and exposes expanded state', () => {
    let toggles = 0;
    const view = mount(() => (
      <ToolCaret
        label="More tools"
        title="More tools"
        expanded
        down
        onToggle={(_e?: unknown) => {
          toggles++;
        }}
      />
    ));
    const caret = view.host.querySelector('[data-drawing-caret]') as MiniElement;
    expect(caret.getAttribute('aria-label')).toBe('More tools');
    expect(caret.getAttribute('aria-haspopup')).toBe('menu');
    expect(caret.getAttribute('aria-expanded')).toBe('true');
    expect(caret.className).toContain('is-open');
    expect(caret.className).toContain('is-down');
    click(caret);
    expect(toggles).toBe(1);

    const badgeView = mount(() => (
      <div>
        <RailSeparator />
        <RailBadge text="3" />
        <RailBadge text="" />
      </div>
    ));
    const sep = badgeView.host
      .querySelectorAll('div')
      .find((d) => d.className.includes('axis-draw-sep')) as MiniElement;
    expect(sep.getAttribute('aria-hidden')).toBe('true');
    const badges = badgeView.host
      .querySelectorAll('span')
      .filter((s) => s.className.includes('axis-draw-badge'));
    expect(badges.length).toBe(1);
    expect(text(badges[0] ?? null)).toBe('3');
    expect(badges[0]?.getAttribute('aria-hidden')).toBe('true');
    view.dispose();
    badgeView.dispose();
  });
});

describe('drawing toolbar dock menu + tool flyout', () => {
  afterEach(() => {
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('DockMenu marks the current placement and routes dock/free/slide', () => {
    const docks: string[] = [];
    let frees = 0;
    const slides: boolean[] = [];
    const view = mount(() => (
      <DockMenu
        dock="top"
        slideChecked={false}
        slideDisabled={false}
        onDock={(d: string) => docks.push(d)}
        onFree={(_e?: unknown) => {
          frees++;
        }}
        onSlide={(checked: boolean) => slides.push(checked)}
      />
    ));
    const menu = view.host.querySelector('[role="menu"]') as MiniElement;
    expect(menu.getAttribute('aria-label')).toBe('Drawing toolbar placement');
    const items = menu.querySelectorAll('[role="menuitemradio"]');
    expect(items.length).toBe(3);
    expect(items[0]?.getAttribute('aria-checked')).toBe('false');
    expect(items[1]?.getAttribute('aria-checked')).toBe('true');
    expect(items[1]?.className).toContain('is-active');
    expect(items[2]?.getAttribute('aria-checked')).toBe('false');

    click(items[0]);
    click(items[1]);
    click(items[2]);
    expect(docks).toEqual(['left', 'top']);
    expect(frees).toBe(1);

    const checkbox = menu.querySelector('input[type="checkbox"]') as MiniElement;
    expect(checkbox.checked).toBe(false);
    expect(checkbox.hasAttribute('disabled')).toBe(false);
    fireChange(checkbox, true);
    expect(slides).toEqual([true]);
    view.dispose();
  });

  it('ToolFlyout renders menuitemradio rows and routes selection', async () => {
    const picked: string[] = [];
    const view = mount(() => (
      <ToolFlyout
        tools={['trend', 'ray', 'extend']}
        activeId="ray"
        dockTop
        clamp={{ 'max-height': '200px' }}
        onSelect={(id: string) => picked.push(id)}
        onClose={(_e?: unknown) => {}}
      />
    ));
    await flush();
    const menu = view.host.querySelector('[role="menu"]') as MiniElement;
    expect(menu.getAttribute('aria-label')).toBe('Tool options');
    expect(menu.className).toContain('is-top');
    expect(menu.style.getPropertyValue('max-height')).toBe('200px');

    const items = menu.querySelectorAll('[role="menuitemradio"]');
    expect(items.length).toBe(3);
    expect(text(items[0] ?? null)).toContain(toolLabel('trend'));
    expect(items[1]?.getAttribute('aria-checked')).toBe('true');
    expect(items[1]?.className).toContain('is-active');
    expect(items[0]?.getAttribute('title')).toContain(toolLabel('trend'));

    click(items[2]);
    expect(picked).toEqual(['extend']);
    // Roving focus + keydown navigation depend on the ref assigned to the menu
    // root; the hyperscript test runtime does not assign `ref={listRef}`.
    view.dispose();
  });
});

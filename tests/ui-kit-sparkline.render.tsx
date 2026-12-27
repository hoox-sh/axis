/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Kit Sparkline: decorative shape-only SVG with `aria-hidden`, null/non-finite
 * drop-and-connect, empty baseline under two finite values, optional fill and
 * dashed zero line, tone classes, test id, and height clamping.
 */

import { describe, expect, it } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { installRenderEnv, mount } from './helpers/render-harness';

installRenderEnv();

const { Sparkline } = await import('../src/ui/kit/Sparkline');

function points(el: MiniElement | null): string[] {
  const raw = el?.getAttribute('points') ?? '';
  return raw.trim() === '' ? [] : raw.trim().split(/\s+/);
}

describe('kit Sparkline', () => {
  it('renders a decorative SVG with aria-hidden, default tone, and clamped height', () => {
    const view = mount(() => <Sparkline values={[1, 2, 3]} testId="spark-default" />);
    const svg = document.querySelector('[data-testid="spark-default"]') as MiniElement;
    expect(svg.localName).toBe('svg');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('role')).toBeNull();
    expect(svg.className).toContain('axis-spark');
    expect(svg.className).toContain('axis-spark--accent');
    expect(svg.getAttribute('viewBox')).toBe('0 0 120 28');
    expect(svg.style.getPropertyValue('height')).toBe('28px');
    expect(svg.querySelector('polyline')).not.toBeNull();
    view.dispose();
  });

  it('clamps height to at least 12px and applies the tone class + custom class', () => {
    for (const tone of ['up', 'down', 'warn', 'muted', 'accent'] as const) {
      const view = mount(() => (
        <Sparkline
          values={[1, 2]}
          tone={tone}
          height={2}
          class="my-spark"
          testId={`spark-${tone}`}
        />
      ));
      const svg = document.querySelector(`[data-testid="spark-${tone}"]`) as MiniElement;
      expect(svg.className).toContain(`axis-spark--${tone}`);
      expect(svg.className).toContain('my-spark');
      expect(svg.getAttribute('viewBox')).toBe('0 0 120 12');
      expect(svg.style.getPropertyValue('height')).toBe('12px');
      view.dispose();
    }
  });

  it('drops null and non-finite entries and connects across them', () => {
    const view = mount(() => (
      <Sparkline values={[1, null, 3, Number.NaN, 2]} testId="spark-nulls" />
    ));
    const svg = document.querySelector('[data-testid="spark-nulls"]') as MiniElement;
    const line = svg.querySelector('polyline') as MiniElement;
    expect(points(line).length).toBe(3);
    expect(line.getAttribute('vector-effect')).toBe('non-scaling-stroke');
    view.dispose();
  });

  it('renders the flat empty baseline when fewer than two finite values exist', () => {
    for (const values of [[], [5], [null, null], [1, Number.POSITIVE_INFINITY]]) {
      const view = mount(() => <Sparkline values={values} testId="spark-empty" />);
      const svg = document.querySelector('[data-testid="spark-empty"]') as MiniElement;
      expect(svg.querySelector('line')).not.toBeNull();
      expect(svg.querySelector('polyline')).toBeNull();
      view.dispose();
    }
  });

  it('renders the fill area and dashed zero line only when requested', () => {
    const plain = mount(() => <Sparkline values={[-2, 4]} testId="spark-plain" />);
    const plainSvg = document.querySelector('[data-testid="spark-plain"]') as MiniElement;
    expect(plainSvg.querySelector('path')).toBeNull();
    expect(plainSvg.querySelector('line')).toBeNull();
    plain.dispose();

    const equity = mount(() => (
      <Sparkline values={[-2, 4]} fill includeZero testId="spark-equity" />
    ));
    const svg = document.querySelector('[data-testid="spark-equity"]') as MiniElement;
    expect(svg.querySelector('path')).not.toBeNull();
    expect(svg.querySelector('line')).not.toBeNull();
    equity.dispose();

    // Zero line only appears when the range straddles zero.
    const positive = mount(() => <Sparkline values={[2, 4]} includeZero testId="spark-positive" />);
    const posSvg = document.querySelector('[data-testid="spark-positive"]') as MiniElement;
    expect(posSvg.querySelector('path')).toBeNull();
    expect(posSvg.querySelector('line')).toBeNull();
    positive.dispose();
  });
});

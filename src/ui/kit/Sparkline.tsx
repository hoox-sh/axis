// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kit Sparkline — dependency-free, decorative SVG shape glyph (`.axis-spark*`).
 *
 * No axes, no labels, no hover: the adjacent figures carry the numbers, so
 * the glyph only has to show *shape* (a latency spike, an equity slide). The
 * stroke uses `vector-effect: non-scaling-stroke` so stretching the viewBox
 * across a card never turns a 1px line into a 4px slab. `null` and non-finite
 * entries are dropped and the line connects across them.
 *
 * @module ui/kit/Sparkline
 */

import { type Component, Show, createMemo } from 'solid-js';
import type { JSX } from '@solidjs/web';

/** Fixed internal width; the SVG stretches to its container. */
const W = 120;

/** Props for {@link Sparkline}. */
export interface SparklineProps {
  /** Oldest → newest values; `null` and non-finite entries are dropped (connected across). */
  values: readonly (number | null)[];
  /** Rendered height in px (default 28, min 12). */
  height?: number;
  /** Semantic color; defaults to 'accent'. */
  tone?: 'accent' | 'up' | 'down' | 'warn' | 'muted';
  /** Fill the area under the line at 10% opacity. */
  fill?: boolean;
  /** Force zero into the range and draw a dashed zero line (equity). */
  includeZero?: boolean;
  testId?: string;
  class?: string;
}

/** Decorative shape-only sparkline used by results and the telemetry deck. */
export const Sparkline: Component<SparklineProps> = (props): JSX.Element => {
  const height = () => Math.max(12, props.height ?? 28);

  const model = createMemo(() => {
    const values = props.values.filter((v): v is number => v != null && Number.isFinite(v));
    if (values.length < 2) return null;
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (props.includeZero) {
      min = Math.min(0, min);
      max = Math.max(0, max);
    }
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const h = height();
    const x = (i: number) => (i / (values.length - 1)) * W;
    const y = (v: number) => h - 2 - ((v - min) / (max - min)) * (h - 4);
    const points = values.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(' ');
    const zeroY = props.includeZero && min < 0 && max > 0 ? y(0) : undefined;
    return { points, zeroY, h };
  });

  return (
    <svg
      class={`axis-spark axis-spark--${props.tone ?? 'accent'} ${props.class ?? ''}`}
      viewBox={`0 0 ${W} ${height()}`}
      preserveAspectRatio="none"
      style={{ height: `${height()}px` }}
      aria-hidden="true"
      data-testid={props.testId}
    >
      <Show
        when={model()}
        fallback={
          <line x1="0" y1={height() / 2} x2={W} y2={height() / 2} class="axis-spark-empty" />
        }
      >
        {(m) => (
          <>
            <Show when={props.fill}>
              <path d={`M0,${m().h} L ${m().points} L${W},${m().h} Z`} class="axis-spark-area" />
            </Show>
            <Show when={m().zeroY}>
              {(zeroY) => <line x1="0" y1={zeroY()} x2={W} y2={zeroY()} class="axis-spark-zero" />}
            </Show>
            <polyline
              points={m().points}
              class="axis-spark-line"
              vector-effect="non-scaling-stroke"
            />
          </>
        )}
      </Show>
    </svg>
  );
};

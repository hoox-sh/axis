// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// This file is part of axis.
//
// axis is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// axis is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with axis.  If not, see <https://www.gnu.org/licenses/>.
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * HOOX logo loader — CRT path flicker in three sizes (xs / m / l).
 * Effect inspired by hoox-landing-page logo-flicker + crt-flicker.
 * Layouts: icon only, inline label, or stacked. Aliases: HooxLoaderXs/M/L.
 */

import { type Component, Show, omit } from 'solid-js';
import type { JSX } from '@solidjs/web';

import { HooxLogo, type HooxLogoSize, resolveLogoSize } from './HooxLogo';

/** Props for the branded loader: mark size, optional caption, and layout mode. */
export type HooxLoaderProps = {
  size?: HooxLogoSize;
  /** Optional caption under / beside the mark */
  label?: string;
  /** layout: icon only | row with label | stacked */
  layout?: 'icon' | 'inline' | 'stack';
  class?: string;
  'data-testid'?: string;
} & JSX.HTMLAttributes<HTMLSpanElement>;

/**
 * Branded loading indicator: animated mark plus optional caption. Announces
 * "Loading" (or the label) to assistive tech and defaults to an inline row when
 * a label is given.
 */
export const HooxLoader: Component<HooxLoaderProps> = (props): JSX.Element => {
  const rest = omit(props, 'size', 'label', 'layout', 'class', 'data-testid');
  const size = () => props.size ?? 'm';
  const layout = () => props.layout ?? (props.label ? 'inline' : 'icon');
  const px = () => resolveLogoSize(size());

  return (
    <span
      class={`hoox-loader inline-flex items-center justify-center gap-1.5 text-accent ${
        layout() === 'stack' ? 'flex-col gap-2' : ''
      } ${props.class || ''}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-testid={props['data-testid'] || 'hoox-loader'}
      data-size={typeof size() === 'string' ? size() : String(px())}
      {...rest}
    >
      <span
        class="hoox-loader-plate relative inline-flex items-center justify-center"
        style={{ width: `${px()}px`, height: `${px()}px` }}
      >
        <HooxLogo size={size()} animate hoverFlicker={false} class="hoox-loader-mark" />
        {/* soft phosphor glow ring */}
        <span class="hoox-loader-glow pointer-events-none absolute inset-0" aria-hidden="true" />
      </span>
      <Show when={props.label && layout() !== 'icon'}>
        <span
          class={`font-mono uppercase tracking-[0.12em] text-text-faint ${
            size() === 'l' ? 'text-[11px]' : 'text-[10px]'
          }`}
        >
          {props.label}
        </span>
      </Show>
      <span class="sr-only">{props.label || 'Loading'}</span>
    </span>
  );
};

/** Convenience aliases */
/** Small loader preset (`size="xs"`); all other props pass through. */
export const HooxLoaderXs: Component<Omit<HooxLoaderProps, 'size'>> = (p): JSX.Element => (
  <HooxLoader {...p} size="xs" />
);
/** Medium loader preset (`size="m"`), the default size. */
export const HooxLoaderM: Component<Omit<HooxLoaderProps, 'size'>> = (p): JSX.Element => (
  <HooxLoader {...p} size="m" />
);
/** Large loader preset (`size="l"`) for full-page boot states. */
export const HooxLoaderL: Component<Omit<HooxLoaderProps, 'size'>> = (p): JSX.Element => (
  <HooxLoader {...p} size="l" />
);

// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kit badge — non-interactive label (`.sc-badge`).
 *
 * The read-only sibling of `Chip` (`.ax-chip` button) and `Status` (health
 * pill): use it for counts, tags, and state words that are not clickable.
 *
 * @module ui/kit/Badge
 */

import type { JSX } from '@solidjs/web';

/** Semantic tone of a {@link Badge}. */
export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

/** Props for {@link Badge}. */
export type BadgeProps = {
  tone?: BadgeTone;
  title?: string;
  testId?: string;
  class?: string;
  children: JSX.Element;
};

/**
 * Small non-interactive badge on chip radius (2px) with a 10px type floor.
 *
 * @param props - Tone, optional title/test id, and label content.
 * @returns A `<span class="sc-badge">`.
 */
export function Badge(props: BadgeProps): JSX.Element {
  const tone = () => props.tone ?? 'neutral';
  const className = () =>
    ['sc-badge', tone() === 'neutral' ? '' : `sc-badge--${tone()}`, props.class ?? '']
      .filter(Boolean)
      .join(' ');

  return (
    <span class={className()} title={props.title} data-testid={props.testId}>
      {props.children}
    </span>
  );
}

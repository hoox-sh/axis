// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kit panel — compact elevated surface with an optional title row.
 *
 * One primitive for the `border + bg-elev + padding` blocks repeated across
 * compact forms (library storage forms, settings cards). Studio page cards use
 * `Card` (`StudioCard`) for the larger `ax-card` scale.
 *
 * @module ui/kit/Panel
 */

import { Show } from 'solid-js';
import type { JSX } from '@solidjs/web';

/** Props for {@link Panel}. */
export type PanelProps = {
  title?: string;
  headerEnd?: JSX.Element;
  testId?: string;
  class?: string;
  children: JSX.Element;
};

/**
 * Compact panel surface on the 4/8 spacing rhythm and 6px panel radius.
 *
 * @param props - Optional title/header-end slot, test id, and body content.
 * @returns A `<section class="sc-panel">`.
 */
export function Panel(props: PanelProps): JSX.Element {
  return (
    <section class={`sc-panel${props.class ? ` ${props.class}` : ''}`} data-testid={props.testId}>
      <Show when={props.title || props.headerEnd}>
        <div class="sc-panel-head">
          <Show when={props.title}>
            <h3 class="sc-panel-title">{props.title}</h3>
          </Show>
          <Show when={props.headerEnd}>
            <div class="sc-panel-head-end">{props.headerEnd}</div>
          </Show>
        </div>
      </Show>
      {props.children}
    </section>
  );
}

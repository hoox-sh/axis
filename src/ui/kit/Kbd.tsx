// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kit keyboard chord chip (`.sc-kbd`).
 *
 * @module ui/kit/Kbd
 */

import type { JSX } from '@solidjs/web';

/** Props for {@link Kbd}. */
export type KbdProps = {
  class?: string;
  children: JSX.Element;
};

/**
 * Keyboard shortcut chip used in the shortcuts hub, modal, and buttons.
 *
 * @param props - Optional extra class and chord text.
 * @returns A `<kbd class="sc-kbd">`.
 */
export function Kbd(props: KbdProps): JSX.Element {
  return <kbd class={`sc-kbd${props.class ? ` ${props.class}` : ''}`}>{props.children}</kbd>;
}

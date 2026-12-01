/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * MCP bridge chip — one shell for the **Connect** call to action and the quiet
 * connected status.
 *
 * The visual is a small machined "port": an 18px glyph plate with a cable icon
 * and a status LED, a human label, and a mono tag behind a hairline. Connect
 * promotes the plate and border with an accent wash; connected drops back to a
 * transparent, low-contrast row so the topbar keeps one clear primary action
 * (Run). The chip is deliberately compact: the command bar trailing edge has
 * ~100px before it starts to scroll.
 *
 * Purely presentational — `McpHud` owns bridge state, `McpConnectCta` mounts
 * the same chip on the boot splash.
 *
 * @module ui/McpChip
 */

import { type Component, Show } from 'solid-js';
import type { McpBridgeState } from '../mcp/bridge';
import { Icons } from './icons';

/** Props for {@link McpChip}. */
export interface McpChipProps {
  /** True while the bridge still needs an explicit connect action. */
  connect: boolean;
  /** Bridge socket state (ignored for the LED when `connect`). */
  state: McpBridgeState['status'];
  /** Main word: `Connect` or `MCP`. */
  label: string;
  /** Mono tag after the hairline: `MCP`, `1 tab`, `error`, `off`, … */
  tag: string;
  /** Native tooltip (bridge facts or the connect hint). */
  title: string;
  /** Agent activity dot (connected + recently invoked only). */
  active?: boolean;
  /** Last capability name for the activity tooltip. */
  lastCapability?: string | null;
  onClick: () => void;
  /** Extra classes on the button (e.g. splash margins). */
  class?: string;
  testId?: string;
}

/** Port glyph + status LED + label/tag + chevron, in one compact capsule. */
export const McpChip: Component<McpChipProps> = (props): JSX.Element => {
  const state = () => (props.connect ? 'connect' : props.state);
  return (
    <button
      type="button"
      class={`axis-mcp-chip ${props.connect ? 'is-connect' : 'is-status'} ${props.class || ''}`.trim()}
      data-testid={props.testId ?? 'axis-mcp-hud'}
      data-connect={props.connect ? '1' : '0'}
      data-state={state()}
      title={props.title}
      onClick={() => props.onClick()}
    >
      <span class="axis-mcp-glyph" aria-hidden="true">
        <Icons.cable size={13} strokeWidth={1.6} />
        <Show when={!props.connect}>
          <span class="axis-mcp-spark" data-state={state()} />
        </Show>
      </span>
      <span class="axis-mcp-label">{props.label}</span>
      <span class="axis-mcp-tag">{props.tag}</span>
      <Show when={!props.connect && props.active}>
        <span
          class="axis-mcp-activity"
          data-testid="axis-mcp-activity"
          data-active="true"
          data-on="1"
          title={
            props.lastCapability
              ? `Last agent call: ${props.lastCapability}`
              : 'Lights up while an agent drives this tab'
          }
        />
      </Show>
    </button>
  );
};

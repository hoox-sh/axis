/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * "Connect MCP" call to action. Hidden once the bridge is open or already
 * connecting. Click attaches this tab, or opens Settings when the Worker key
 * is missing. Shares the command-bar {@link McpChip} so the splash and the
 * topbar never drift apart.
 *
 * @module ui/McpConnectCta
 */

import { type Component, Show, createSignal, onCleanup } from 'solid-js';
import { mcpBridgeState, onMcpBridge, type McpBridgeState } from '../mcp/bridge';
import { requestMcpConnect } from '../mcp/host';
import { McpChip } from './McpChip';

/**
 * Whether the MCP bridge still needs an explicit connect action.
 *
 * @param status - Current bridge status.
 * @returns `true` unless the bridge is open or already connecting.
 */
export function mcpNeedsConnect(status: McpBridgeState['status']): boolean {
  return status !== 'open' && status !== 'connecting';
}

/** Primary connect action for the chart boot splash and anywhere else it is mounted. */
export const McpConnectCta: Component<{ class?: string }> = (props): JSX.Element => {
  const [s, setS] = createSignal<McpBridgeState>(mcpBridgeState());
  const unsub = onMcpBridge(setS);
  onCleanup(unsub);

  return (
    <Show when={mcpNeedsConnect(s().status)}>
      <McpChip
        connect
        state={s().status}
        label="Connect"
        tag="MCP"
        title="Connect this tab so agents can drive the chart. Opens Settings if no Worker key is saved."
        onClick={() => requestMcpConnect()}
        class={props.class}
        testId="axis-mcp-connect-cta"
      />
    </Show>
  );
};

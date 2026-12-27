/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * MCP bridge connect decision — whether the bridge still needs an explicit
 * connect action, shared by the command-bar and mobile shell surfaces.
 *
 * @module ui/McpConnectCta
 */

import type { McpBridgeState } from '../mcp/bridge';

/**
 * Whether the MCP bridge still needs an explicit connect action.
 *
 * @param status - Current bridge status.
 * @returns `true` unless the bridge is open or already connecting.
 */
export function mcpNeedsConnect(status: McpBridgeState['status']): boolean {
  return status !== 'open' && status !== 'connecting';
}

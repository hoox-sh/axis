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
 * MCP bridge capsule on the command bar trailing edge (very top row, above Studio).
 *
 * One shell, two readings:
 * - **Connect** — the bridge still needs this tab attached. The chip is a
 *   promoted port capsule (accent plate, pulsing LED, `Connect │ MCP ›`).
 * - **Status** — the bridge is open / connecting / errored / idle. The same
 *   shell drops to a quiet row: cable glyph, state LED, `MCP │ 1 tab`, and an
 *   activity dot that lights while an agent invoke is in flight.
 *
 * MCP clients are stateless HTTP, so socket invokes are the only presence
 * signal. Clicking the status state opens Settings → Storage → Cloud Worker.
 *
 * @module ui/McpHud
 */

import { type Component, createMemo, createSignal, onCleanup } from 'solid-js';
import { useNow } from './clock';
import { mcpBridgeState, onMcpBridge, type McpBridgeState } from '../mcp/bridge';
import { requestMcpConnect } from '../mcp/host';
import { mcpNeedsConnect } from './McpConnectCta';
import { McpChip } from './McpChip';

/** Activity window: an invoke counts as "active" this long after receipt. */
export const MCP_ACTIVITY_WINDOW_MS = 6000;

/** Split the bridge state into the chip's main word + mono tag. */
function parts(s: McpBridgeState): { label: string; tag: string } {
  switch (s.status) {
    case 'open':
      return {
        label: 'MCP',
        tag: s.tabs == null ? '…' : `${s.tabs} tab${s.tabs === 1 ? '' : 's'}`,
      };
    case 'connecting':
      return { label: 'MCP', tag: '…' };
    case 'error':
      return { label: 'MCP', tag: 'error' };
    case 'closed':
      return { label: 'MCP', tag: 'off' };
    default:
      return { label: 'MCP', tag: s.session ? 'idle' : 'no key' };
  }
}

function activityAgo(lastInvokeAt: number | null, now: number): string | null {
  if (lastInvokeAt == null) return null;
  const s = Math.max(0, Math.round((now - lastInvokeAt) / 1000));
  return s < 60 ? `${s}s ago` : `${Math.round(s / 60)}m ago`;
}

function title(s: McpBridgeState, now: number): string {
  const parts = [`Bridge: ${s.status}`];
  if (s.session) parts.push(`session ${s.session.slice(0, 12)}…`);
  if (s.tabs != null) parts.push(`${s.tabs} tab${s.tabs === 1 ? '' : 's'} attached`);
  const ago = activityAgo(s.lastInvokeAt, now);
  if (s.lastCapability && ago) parts.push(`last agent call: ${s.lastCapability} (${ago})`);
  else if (s.lastCapability) parts.push(`last agent call: ${s.lastCapability}`);
  if (s.error) parts.push(s.error);
  parts.push('Click for Settings → Storage → Cloud Worker & MCP.');
  return parts.join(' · ');
}

function openSettings(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('axis-open-settings', { detail: { tab: 'storage' } }));
  }
}

/** Command-bar MCP/session capsule with agent-activity dot. */
export const McpHud: Component = (): JSX.Element => {
  const [s, setS] = createSignal<McpBridgeState>(mcpBridgeState());
  const now = useNow();
  const unsub = onMcpBridge(setS);
  onCleanup(unsub);

  const active = () => {
    const at = s().lastInvokeAt;
    return at != null && now() - at < MCP_ACTIVITY_WINDOW_MS;
  };

  const offerConnect = () => mcpNeedsConnect(s().status);

  const view = createMemo(() => {
    const st = s();
    if (mcpNeedsConnect(st.status)) {
      return {
        connect: true,
        label: 'Connect',
        tag: 'MCP',
        title: 'Connect this tab to MCP. Opens Settings if no Worker key is saved.',
      };
    }
    const p = parts(st);
    return { connect: false, label: p.label, tag: p.tag, title: title(st, now()) };
  });

  return (
    <McpChip
      connect={view().connect}
      state={s().status}
      label={view().label}
      tag={view().tag}
      title={view().title}
      active={active()}
      lastCapability={s().lastCapability}
      onClick={() => {
        if (offerConnect()) requestMcpConnect();
        else openSettings();
      }}
    />
  );
};

/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * MCP port chip — connect call to action and the quiet connected status.
 */
import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import { McpChip } from '../ui/McpChip';
import '../ui/shell-chrome.css';

const meta: Meta = {
  title: 'Chrome/McpChip',
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
};
export default meta;

const onClick = () => {};

const row = (children: JSX.Element) => (
  <div
    class="flex items-center justify-end gap-3 p-4"
    style={{ background: 'var(--color-bg-panel)', 'min-width': '320px' }}
  >
    {children}
  </div>
);

/** Bridge needs this tab attached. */
export const Connect: StoryObj = {
  render: () =>
    row(
      <McpChip
        connect
        state="idle"
        label="Connect"
        tag="MCP"
        title="Connect this tab to MCP"
        onClick={onClick}
      />,
    ),
};

/** Bridge open with one attached tab and an agent invoke in flight. */
export const Open: StoryObj = {
  render: () =>
    row(
      <McpChip
        connect={false}
        state="open"
        label="MCP"
        tag="1 tab"
        title="Bridge: open · 1 tab attached"
        active
        lastCapability="chart.get"
        onClick={onClick}
      />,
    ),
};

/** Bridge handshake in progress. */
export const Connecting: StoryObj = {
  render: () =>
    row(
      <McpChip
        connect={false}
        state="connecting"
        label="MCP"
        tag="…"
        title="Bridge: connecting"
        onClick={onClick}
      />,
    ),
};

/** Socket error (visible when the status state is used directly). */
export const ErrorState: StoryObj = {
  render: () =>
    row(
      <McpChip
        connect={false}
        state="error"
        label="MCP"
        tag="error"
        title="Bridge: error"
        onClick={onClick}
      />,
    ),
};

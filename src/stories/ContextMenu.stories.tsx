/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import { ContextMenu } from '../ui/ContextMenu';
import type { ContextMenuEntry } from '../ui/context-menu';
const meta: Meta = {
  title: 'Chrome/ContextMenu',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Pointer-positioned context menu behind `src/ui/ContextMenu.tsx`, composed from the solid-ui-style ContextMenu parts (`@ui-sdk/solid/menu`). The shell keeps `.axis-context-menu`, Escape capture/stop, scroll/resize dismissal, first-item focus and the `axis-context-*` test ids; the UI SDK menu supplies placement, outside-press dismissal, keyboard navigation and menuitem/menuitemcheckbox/menuitemradio roles.',
      },
    },
  },
};
export default meta;
const ITEMS: ContextMenuEntry[] = [
  { type: 'item', id: 'run', label: 'Run script' },
  { type: 'item', id: 'rerun', label: 'Re-run on bar close', checked: true },
  { type: 'sep', id: 's1' },
  { type: 'item', id: 'type.candles', label: 'Candles', checked: true },
  { type: 'item', id: 'type.bars', label: 'Bars', checked: false },
  { type: 'sep', id: 's2' },
  { type: 'item', id: 'duplicate', label: 'Duplicate pane' },
  { type: 'item', id: 'remove', label: 'Remove', danger: true },
  { type: 'item', id: 'disabled', label: 'Export (no data)', disabled: true },
];
/** Chart context menu with checked, radio, danger and disabled rows plus separators. */
export const ChartMenu: StoryObj = {
  render: () => (
    <div
      style={{
        position: 'relative',
        width: '320px',
        height: '260px',
        border: '1px dashed var(--color-border)',
        'border-radius': '6px',
      }}
    >
      <ContextMenu
        x={24}
        y={24}
        label="Chart"
        items={ITEMS}
        onClose={() => {}}
        onSelect={() => {}}
      />
    </div>
  ),
};

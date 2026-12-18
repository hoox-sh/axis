/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import { createSignal } from 'solid-js';
import { StudioTabs } from '../ui/studio/StudioTabs';

const meta: Meta = {
  title: 'Chrome/Tabs',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Segmented tabs behind `src/ui/studio/StudioTabs.tsx`, composed from the solid-ui-style Tabs parts (`@ui-sdk/solid/tabs`). The `.axis-engine-switch` grammar keeps 28px cells, inner hairlines and a footprint-stable accent active state (no underline); roving focus, Arrow/Home/End and selection come from the UI SDK tabs primitive.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

function TabsDemo() {
  const [tab, setTab] = createSignal<'general' | 'topbar' | 'data' | 'storage'>('general');
  return (
    <div style={{ width: '640px', 'max-width': '100%' }}>
      <StudioTabs
        tabs={[
          {
            id: 'general',
            label: 'General',
            hint: 'Scale, chart depth, labels.',
            group: 'workspace',
          },
          {
            id: 'topbar',
            label: 'Topbar',
            hint: 'Chrome groups and panel buttons.',
            group: 'workspace',
          },
          { id: 'data', label: 'Data', hint: 'Exchange keys and datasets.', group: 'data' },
          {
            id: 'storage',
            label: 'Storage',
            hint: 'Script library and cloud Worker.',
            group: 'data',
          },
        ]}
        value={tab()}
        onChange={setTab}
        ariaLabel="Demo tabs"
        idPrefix="axis-tabs-story"
        testId="axis-tabs-story"
      />
    </div>
  );
}

/** Grouped segmented tabs with separators and an active-tab caption. */
export const Segmented: Story = { render: () => <TabsDemo /> };

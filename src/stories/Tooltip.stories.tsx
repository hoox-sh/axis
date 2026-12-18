/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import { Tooltip } from '../ui/kit/Tooltip';

const meta: Meta = {
  title: 'Chrome/Tooltip',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Kit Tooltip over the solid-ui-style Tooltip parts (`@ui-sdk/solid/tooltip`). Same shell as the Popover at a smaller scale: `bg-panel`, hairline, `--ui-shadow-panel`, `--radius-input`, compact `--ui-space-8`/`--ui-space-4` padding and `--ui-label` type above the 10px floor.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/** Hover or focus the trigger to show the hint. */
export const Default: Story = {
  render: () => (
    <div style={{ padding: '48px' }}>
      <Tooltip
        content="Save script"
        shortcut="mod+s"
        triggerClass="sc-btn sc-btn-ghost"
        triggerTestId="axis-tooltip-story-trigger"
        testId="axis-tooltip-story"
      >
        Save
      </Tooltip>
    </div>
  ),
};

/** Tooltip rendered open for visual inspection. */
export const Open: Story = {
  render: () => (
    <div style={{ padding: '48px' }}>
      <Tooltip
        content="Copy chart link"
        defaultOpen
        triggerClass="sc-btn sc-btn-ghost"
        triggerTestId="axis-tooltip-story-open-trigger"
        testId="axis-tooltip-story-open"
      >
        Copy link
      </Tooltip>
    </div>
  ),
};

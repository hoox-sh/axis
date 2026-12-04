/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Default store state — preset shelf, live preview, and token workspace over
 * the built-in void-dark theme. No seeding needed.
 */
import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import { ThemePanel } from '../ui/ThemePanel';
const meta: Meta = { title: 'Panels/Theme', tags: ['autodocs'], parameters: { layout: 'padded' } };
export default meta;
/** Preset shelf, live preview, and token workspace at desktop width. */
export const Defaults: StoryObj = {
  render: () => (
    <div style={{ width: 'min(1240px, 96vw)' }}>
      <ThemePanel />
    </div>
  ),
};
/** Same studio in its compact layout (Settings embed / narrower page). */
export const Compact: StoryObj = {
  render: () => (
    <div style={{ width: 'min(920px, 96vw)' }}>
      <ThemePanel compact />
    </div>
  ),
};

/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Empty store state — the signal line renders Offline + a dash until a
 * session seeds symbols, engine status, and connection health. Click a chip
 * for the inspector; hover does not open it. The chevron expands the
 * telemetry deck above the row (signal path · latency · data depth · last
 * run, with the engine compose strip and Data/Studio shortcuts).
 */
import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import { onCleanup, onSettled } from 'solid-js';
import { StatusBar } from '../ui/StatusBar';
import { setStatusDeckOpen } from '../store';
import '../ui/shell-chrome.css';
const meta: Meta = {
  title: 'Chrome/StatusBar',
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
};
export default meta;
/** Capsules with empty store state (dashes / offline until a session seeds them). */
export const EmptyState: StoryObj = {
  render: () => (
    <div style={{ width: '760px', 'max-width': '94vw' }}>
      <StatusBar />
    </div>
  ),
};
/** Telemetry deck expanded above the scanline. */
export const TelemetryExpanded: StoryObj = {
  render: () => {
    onSettled(() => setStatusDeckOpen(true));
    onCleanup(() => setStatusDeckOpen(false));
    return (
      <div style={{ width: '1200px', 'max-width': '96vw' }}>
        <StatusBar />
      </div>
    );
  },
};

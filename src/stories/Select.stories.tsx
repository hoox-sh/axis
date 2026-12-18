/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import { createSignal } from 'solid-js';
import { Select } from '../ui/kit/Select';

const ITEMS = [
  { value: '1m', label: '1m' },
  { value: '5m', label: '5m' },
  { value: '15m', label: '15m' },
  { value: '1h', label: '1h' },
  { value: '4h', label: '4h' },
  { value: '1d', label: '1d' },
];

const meta: Meta = {
  title: 'Chrome/Select',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Kit Select over the solid-ui-style Select parts (`@ui-sdk/solid/select`). Keeps the 28px `--ui-control-h` trigger on `bg-elev` + hairline + `--radius-input`, a chevron that moves from `--color-text-dim` to `--color-accent` on focus, and the floating-label `variant="field"` using the `.axis-tb-field--select` grammar.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

function DefaultDemo() {
  const [value, setValue] = createSignal('1h');
  return (
    <div style={{ width: '220px' }}>
      <Select
        label="Interval"
        items={ITEMS}
        value={value()}
        onChange={setValue}
        testId="axis-select-story"
      />
    </div>
  );
}

function FieldDemo() {
  const [value, setValue] = createSignal('binance-rest');
  return (
    <div style={{ width: '220px', padding: '16px' }}>
      <Select
        variant="field"
        label="Source"
        items={[
          { value: 'binance-rest', label: 'Binance REST' },
          { value: 'okx-rest', label: 'OKX REST' },
          { value: 'bybit-rest', label: 'Bybit REST' },
        ]}
        value={value()}
        onChange={setValue}
        testId="axis-select-field-story"
      />
    </div>
  );
}

/** Compact 28px trigger with the selected value and chevron. */
export const Default: Story = { render: () => <DefaultDemo /> };

/** Floating-label field variant using the `.axis-tb-field--select` shell. */
export const FloatingField: Story = { render: () => <FieldDemo /> };

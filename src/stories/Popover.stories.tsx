/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import { createSignal } from 'solid-js';
import { Popover } from '../ui/Popover';

const meta: Meta = {
  title: 'Chrome/Popover',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Shared AXIS popover shell behind `src/ui/Popover.tsx`, composed from the solid-ui-style Popover parts (`@ui-sdk/solid/popover`). The shell keeps the `.sc-popover` grammar, measure-and-clamp placement, outside-dismiss, Escape and `aria-modal` contracts.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

function AnchoredDemo(props: { role?: 'dialog' | 'menu' }) {
  const [open, setOpen] = createSignal(true);
  let anchor: HTMLButtonElement | undefined;
  return (
    <div style={{ position: 'relative', padding: '48px' }}>
      <button
        type="button"
        ref={(el) => {
          anchor = el;
        }}
        class={`sc-btn sc-btn-ghost ${open() ? 'is-active' : ''}`}
        aria-expanded={open() ? 'true' : 'false'}
        onClick={() => setOpen((v) => !v)}
      >
        Toggle popover
      </button>
      <Popover
        open={open()}
        anchor={anchor}
        onClose={() => setOpen(false)}
        width={280}
        role={props.role ?? 'dialog'}
        label={props.role === 'menu' ? 'Popover menu' : 'Popover dialog'}
        testId="axis-popover-story"
        class="sc-popover w-[min(280px,calc(100vw-24px))] p-[var(--ui-space-12)] flex flex-col gap-[var(--ui-space-8)]"
      >
        <div class="text-[length:var(--ui-label)] font-semibold text-text">Popover content</div>
        <p class="m-0 text-[length:var(--ui-label)] leading-[1.4] text-text-dim">
          Anchored below the trigger, clamped into the viewport, dismissed by Escape or an outside
          press.
        </p>
      </Popover>
    </div>
  );
}

/** Default dialog-role popover anchored to a trigger button. */
export const Anchored: Story = { render: () => <AnchoredDemo /> };

/** Menu-role popover (`aria-modal` is omitted for menus). */
export const MenuRole: Story = { render: () => <AnchoredDemo role="menu" /> };

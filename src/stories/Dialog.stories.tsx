/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { Meta, StoryObj } from 'storybook-solidjs-vite';
import { createSignal } from 'solid-js';
import { Button } from '../ui/kit/Button';
import { Modal } from '../ui/Modal';

const meta: Meta = {
  title: 'Chrome/Dialog',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Shared AXIS modal shell composed from the solid-ui-style Dialog parts (`@ui-sdk/solid/dialog`) behind the existing `Modal` API. Focus trap, Escape, role="dialog", aria-modal, title→aria-labelledby, accent strip and the `.sc-dialog-backdrop` scrim are unchanged.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/** Default dialog with title, hint, body and footer actions. */
export const Open: Story = {
  render: () => {
    const [open, setOpen] = createSignal(true);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open dialog</Button>
        <Modal
          open={open()}
          onClose={() => setOpen(false)}
          title="Dialog title"
          titleId="axis-dialog-story-title"
          hint="Shared modal shell backed by the solid-ui Dialog primitive."
          testId="axis-dialog-story"
          backdropTestId="axis-dialog-story-backdrop"
          footer={
            <>
              <Button onClick={() => setOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => setOpen(false)}>
                Done
              </Button>
            </>
          }
        >
          <p class="m-0">Dialog body content sits on the shared sc-dialog-body rhythm.</p>
        </Modal>
      </>
    );
  },
};

/** Dialog with a custom header lead and extra header action. */
export const WithHeaderActions: Story = {
  render: () => {
    const [open, setOpen] = createSignal(true);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open dialog</Button>
        <Modal
          open={open()}
          onClose={() => setOpen(false)}
          title="With header actions"
          titleId="axis-dialog-story-actions-title"
          hint="Header lead and actions render before the close button."
          headerLead={<span aria-hidden="true">◆</span>}
          headerActions={<Button size="sm">Refresh</Button>}
          testId="axis-dialog-story-actions"
        >
          <p class="m-0">Body content.</p>
        </Modal>
      </>
    );
  },
};

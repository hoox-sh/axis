// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only
//
// Adapted from Solid UI (https://github.com/stefan-karger/solid-ui)
// MIT License — Copyright (c) 2023 Stefan E-K; Copyright (c) 2026 Solid UI contributors;
// portions adapted from shadcn/ui, Copyright (c) 2023 shadcn.
//
// Inline SVG icons from Lucide (https://lucide.dev), ISC License, Copyright (c) Lucide Icons and Contributors.

/**
 * solid-ui-style Dialog composition over the UI SDK primitives.
 *
 * Copied from solid-ui's `components/ui/dialog.tsx` and adapted to AXIS:
 * - colors resolve through the `shadcn alias layer` (`solid-alias.css`) with
 *   `var(--slot)` references (never a second token vocabulary or `@theme` block);
 * - sizing/type/radius follow the token map — no shadcn `h-9`/`h-10`,
 *   `text-xs`, or `rounded-[min(var(--radius-4xl),24px)]`; spacing uses
 *   `--ui-space-*`, controls use `--ui-control-h`, radii stay on 2/4/6 and
 *   type stays above the 10px floor;
 * - `overlay={false}` lets `src/ui/Modal.tsx` keep its `.sc-dialog-backdrop`
 *   wrapper + `.sc-dialog` chrome without a duplicate overlay.
 *
 * Upstream source/version: `src/ui/kit/UPSTREAM.md`.
 *
 * @module ui/kit/solid/dialog
 */

import type { ComponentProps } from '@solidjs/web';
import * as DialogPrimitive from '@ui-sdk/solid/dialog';
import { omit, Show, type Component } from 'solid-js';

import { cn } from '../cn';

type DialogProps = ComponentProps<typeof DialogPrimitive.Dialog>;
// Re-export the primitive root directly (no props-spread wrapper) so the
// Solid context provider it creates wraps the parts lazily in every runtime.
const Dialog: Component<DialogProps> = DialogPrimitive.Dialog;

type DialogTriggerProps = Omit<ComponentProps<typeof DialogPrimitive.DialogTrigger>, 'class'> & {
  class?: string;
};
const DialogTrigger = (props: DialogTriggerProps) => <DialogPrimitive.DialogTrigger {...props} />;

type DialogCloseProps = Omit<ComponentProps<typeof DialogPrimitive.DialogClose>, 'class'> & {
  class?: string;
};
const DialogClose = (props: DialogCloseProps) => <DialogPrimitive.DialogClose {...props} />;

type DialogOverlayProps = Omit<ComponentProps<typeof DialogPrimitive.DialogBackdrop>, 'class'> & {
  class?: string;
};
const DialogOverlay = (props: DialogOverlayProps) => (
  <DialogPrimitive.DialogBackdrop
    {...props}
    class={cn(
      'fixed inset-0 isolate z-50 flex items-center justify-center p-[var(--ui-space-16)] bg-[color-mix(in_srgb,var(--color-bg-base)_72%,transparent)] backdrop-blur-[3px]',
      props.class,
    )}
  />
);

type DialogContentProps = Omit<ComponentProps<typeof DialogPrimitive.DialogContent>, 'class'> & {
  class?: string;
  showCloseButton?: boolean;
  /** Render the built-in overlay. Set false when a wrapper owns the backdrop. */
  overlay?: boolean;
};
const DialogContent = (props: DialogContentProps) => {
  const others = omit(props, 'children', 'showCloseButton', 'overlay');
  return (
    <>
      <Show when={props.overlay !== false}>
        <DialogOverlay />
      </Show>
      <DialogPrimitive.DialogContent
        {...others}
        class={cn(
          'grid w-full max-w-[min(32rem,calc(100vw-2*var(--ui-space-16)))] gap-[var(--ui-space-12)] rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--popover)] p-[var(--ui-space-16)] text-[length:var(--ui-dialog-font)] text-[color:var(--popover-foreground)] shadow-[var(--ui-shadow-dialog)] ring-1 ring-[var(--ring)] outline-none',
          props.class,
        )}
      >
        {props.children}
        <Show when={props.showCloseButton !== false}>
          <DialogPrimitive.DialogClose
            class="absolute top-[var(--ui-space-8)] right-[var(--ui-space-8)] inline-flex h-[var(--ui-control-h)] w-[var(--ui-control-h)] items-center justify-center rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--secondary)] text-[color:var(--secondary-foreground)]"
            aria-label="Close"
          >
            <svg
              class="h-[1em] w-[1em]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </DialogPrimitive.DialogClose>
        </Show>
      </DialogPrimitive.DialogContent>
    </>
  );
};

type DialogHeaderProps = ComponentProps<'div'>;
const DialogHeader = (props: DialogHeaderProps) => (
  <div
    data-slot="dialog-header"
    {...props}
    class={cn('flex flex-col gap-[var(--ui-space-4)]', props.class)}
  />
);

type DialogFooterProps = Omit<ComponentProps<'div'>, 'class'> & {
  class?: string;
  showCloseButton?: boolean;
};
const DialogFooter = (props: DialogFooterProps) => {
  const others = omit(props, 'children', 'showCloseButton');
  return (
    <div
      data-slot="dialog-footer"
      {...others}
      class={cn(
        'flex flex-col-reverse gap-[var(--ui-space-8)] sm:flex-row sm:justify-end',
        props.class,
      )}
    >
      {props.children}
      <Show when={props.showCloseButton}>
        <DialogPrimitive.DialogClose class="inline-flex h-[var(--ui-control-h)] items-center justify-center rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--secondary)] px-[var(--ui-space-8)] text-[length:var(--ui-label)] text-[color:var(--secondary-foreground)]">
          Close
        </DialogPrimitive.DialogClose>
      </Show>
    </div>
  );
};

type DialogTitleProps = Omit<ComponentProps<typeof DialogPrimitive.DialogTitle>, 'class'> & {
  class?: string;
};
const DialogTitle = (props: DialogTitleProps) => (
  <DialogPrimitive.DialogTitle
    {...props}
    class={cn(
      'text-[length:var(--ui-dialog-title)] leading-[1.3] font-semibold tracking-[-0.01em] text-[color:var(--foreground)]',
      props.class,
    )}
  />
);

type DialogDescriptionProps = Omit<
  ComponentProps<typeof DialogPrimitive.DialogDescription>,
  'class'
> & {
  class?: string;
};
const DialogDescription = (props: DialogDescriptionProps) => (
  <DialogPrimitive.DialogDescription
    {...props}
    class={cn(
      'text-[length:var(--ui-label)] leading-[1.4] text-[color:var(--muted-foreground)]',
      props.class,
    )}
  />
);

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
};
export type {
  DialogCloseProps,
  DialogContentProps,
  DialogDescriptionProps,
  DialogFooterProps,
  DialogHeaderProps,
  DialogOverlayProps,
  DialogProps,
  DialogTitleProps,
  DialogTriggerProps,
};

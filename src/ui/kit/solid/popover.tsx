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
 * solid-ui-style Popover composition over the UI SDK primitives.
 *
 * Copied from solid-ui's `popover.tsx` and adapted to AXIS:
 * - colors resolve through the `shadcn alias layer` (`solid-alias.css`) with
 *   `var(--slot)` references (never a second token vocabulary or `@theme` block);
 * - the content keeps the `.sc-popover` shell grammar (`bg-panel`, hairline,
 *   `--radius-panel`, `--ui-shadow-panel`) via token-map utilities;
 * - no shadcn `h-9`/`h-10`, `text-xs`, or `rounded-[min(var(--radius-4xl),24px)]`;
 *   type stays above the 10px floor and spacing uses `--ui-space-*`.
 *
 * Upstream source/version: `src/ui/kit/UPSTREAM.md`.
 *
 * @module ui/kit/solid/popover
 */

import type { ComponentProps } from '@solidjs/web';
import * as PopoverPrimitive from '@ui-sdk/solid/popover';
import { type Component, omit } from 'solid-js';

import { cn } from '../cn';

type PopoverProps = ComponentProps<typeof PopoverPrimitive.Popover>;
// Re-export the primitive root directly (no props-spread wrapper) so the
// Solid context provider it creates wraps the parts lazily in every runtime.
const Popover: Component<PopoverProps> = PopoverPrimitive.Popover;

type PopoverTriggerProps = Omit<ComponentProps<typeof PopoverPrimitive.PopoverTrigger>, 'class'> & {
  class?: string;
};
const PopoverTrigger = (props: PopoverTriggerProps) => (
  <PopoverPrimitive.PopoverTrigger {...props} />
);

type PopoverContentProps = Omit<ComponentProps<typeof PopoverPrimitive.PopoverContent>, 'class'> & {
  class?: string;
};
const PopoverContent = (props: PopoverContentProps) => {
  const others = omit(props, 'class', 'children');
  return (
    <PopoverPrimitive.PopoverContent
      class={cn(
        'z-50 origin-[var(--transform-origin)] outline-none rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--popover)] text-[color:var(--popover-foreground)] shadow-[var(--ui-shadow-panel)]',
        props.class,
      )}
      {...others}
    >
      {props.children}
    </PopoverPrimitive.PopoverContent>
  );
};

type PopoverCloseButtonProps = Omit<
  ComponentProps<typeof PopoverPrimitive.PopoverClose>,
  'class'
> & {
  class?: string;
};
const PopoverCloseButton = (props: PopoverCloseButtonProps) => (
  <PopoverPrimitive.PopoverClose
    {...props}
    class={cn(
      'inline-flex h-[var(--ui-control-h)] items-center justify-center rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--secondary)] px-[var(--ui-space-8)] text-[length:var(--ui-label)] text-[color:var(--secondary-foreground)]',
      props.class,
    )}
  />
);

type PopoverHeaderProps = ComponentProps<'div'> & {
  class?: string | undefined;
};
const PopoverHeader = (props: PopoverHeaderProps) => (
  <div
    data-slot="popover-header"
    {...props}
    class={cn('flex flex-col gap-[var(--ui-space-4)]', props.class)}
  />
);

type PopoverTitleProps = Omit<ComponentProps<typeof PopoverPrimitive.PopoverTitle>, 'class'> & {
  class?: string;
};
const PopoverTitle = (props: PopoverTitleProps) => (
  <PopoverPrimitive.PopoverTitle
    {...props}
    class={cn(
      'text-[length:var(--ui-label)] leading-[1.3] font-semibold text-[color:var(--foreground)]',
      props.class,
    )}
  />
);

type PopoverDescriptionProps = Omit<
  ComponentProps<typeof PopoverPrimitive.PopoverDescription>,
  'class'
> & {
  class?: string;
};
const PopoverDescription = (props: PopoverDescriptionProps) => (
  <PopoverPrimitive.PopoverDescription
    {...props}
    class={cn(
      'text-[length:var(--ui-label)] leading-[1.4] text-[color:var(--muted-foreground)]',
      props.class,
    )}
  />
);

type PopoverArrowProps = Omit<ComponentProps<typeof PopoverPrimitive.PopoverArrow>, 'class'> & {
  class?: string;
};
const PopoverArrow = (props: PopoverArrowProps) => (
  <PopoverPrimitive.PopoverArrow
    {...props}
    class={cn('fill-[var(--popover)] stroke-[var(--border)]', props.class)}
  />
);

export {
  Popover,
  PopoverArrow,
  PopoverCloseButton,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
};
export type {
  PopoverArrowProps,
  PopoverCloseButtonProps,
  PopoverContentProps,
  PopoverDescriptionProps,
  PopoverHeaderProps,
  PopoverProps,
  PopoverTitleProps,
  PopoverTriggerProps,
};

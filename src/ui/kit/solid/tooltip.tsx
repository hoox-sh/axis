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
 * solid-ui-style Tooltip composition over the UI SDK tooltip primitives.
 *
 * Copied from solid-ui's `tooltip.tsx` and adapted to AXIS:
 * - colors resolve through the `shadcn alias layer` (`solid-alias.css`) with
 *   `var(--slot)` references (never a second token vocabulary or `@theme` block);
 * - the content keeps the `.sc-popover` shell grammar (`bg-panel`, hairline,
 *   `--ui-shadow-panel`) at a smaller tooltip scale (`--radius-input`,
 *   `--ui-space-8`/`--ui-space-4` padding, `--ui-label` type above the 10px floor);
 * - no shadcn `text-xs` or `rounded-[min(var(--radius-4xl),24px)]`.
 *
 * Upstream source/version: `src/ui/kit/UPSTREAM.md`.
 *
 * @module ui/kit/solid/tooltip
 */

import type { ComponentProps } from '@solidjs/web';
import * as TooltipPrimitive from '@ui-sdk/solid/tooltip';
import { type Component, omit } from 'solid-js';

import { cn } from '../cn';

type TooltipProps = ComponentProps<typeof TooltipPrimitive.Tooltip>;
// Re-export the primitive root directly (no props-spread wrapper) so the
// Solid context provider it creates wraps the parts lazily in every runtime.
const Tooltip: Component<TooltipProps> = TooltipPrimitive.Tooltip as Component<TooltipProps>;

type TooltipTriggerProps = Omit<ComponentProps<typeof TooltipPrimitive.TooltipTrigger>, 'class'> & {
  class?: string;
};
const TooltipTrigger = (props: TooltipTriggerProps) => (
  <TooltipPrimitive.TooltipTrigger {...props} class={cn('inline-flex', props.class)} />
);

type TooltipContentProps = Omit<
  ComponentProps<typeof TooltipPrimitive.TooltipContent>,
  'class' | 'children'
> & {
  class?: string;
  children?: ComponentProps<typeof TooltipPrimitive.TooltipContent>['children'];
};
const TooltipContent = (props: TooltipContentProps) => {
  const others = omit(props, 'class', 'children');
  return (
    <TooltipPrimitive.TooltipContent
      class={cn(
        'z-50 max-w-[min(18rem,calc(100vw-2*var(--ui-space-8)))] origin-[var(--transform-origin)] overflow-hidden rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--popover)] px-[var(--ui-space-8)] py-[var(--ui-space-4)] text-[length:var(--ui-label)] leading-[1.35] text-[color:var(--popover-foreground)] shadow-[var(--ui-shadow-panel)] outline-none',
        props.class,
      )}
      {...others}
    >
      {props.children}
      <TooltipPrimitive.TooltipArrow class="z-50 fill-[var(--popover)] stroke-[var(--border)]" />
    </TooltipPrimitive.TooltipContent>
  );
};

type TooltipArrowProps = Omit<ComponentProps<typeof TooltipPrimitive.TooltipArrow>, 'class'> & {
  class?: string;
};
const TooltipArrow = (props: TooltipArrowProps) => (
  <TooltipPrimitive.TooltipArrow
    {...props}
    class={cn('fill-[var(--popover)] stroke-[var(--border)]', props.class)}
  />
);

type TooltipShortcutProps = Omit<
  ComponentProps<typeof TooltipPrimitive.TooltipShortcut>,
  'class'
> & {
  class?: string;
};
const TooltipShortcut = (props: TooltipShortcutProps) => (
  <TooltipPrimitive.TooltipShortcut
    {...props}
    class={cn(
      'ml-[var(--ui-space-4)] font-mono text-[length:var(--ui-label)] opacity-70',
      props.class,
    )}
  />
);

export { Tooltip, TooltipArrow, TooltipContent, TooltipShortcut, TooltipTrigger };
export type {
  TooltipArrowProps,
  TooltipContentProps,
  TooltipProps,
  TooltipShortcutProps,
  TooltipTriggerProps,
};

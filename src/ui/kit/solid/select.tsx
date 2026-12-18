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
 * solid-ui-style Select composition over the UI SDK select primitives.
 *
 * Copied from solid-ui's `select.tsx` and adapted to AXIS:
 * - colors resolve through the `shadcn alias layer` (`solid-alias.css`) with
 *   `var(--slot)` references (never a second token vocabulary or `@theme` block);
 * - the trigger keeps the 28px `--ui-control-h` height, `bg-elev` fill
 *   (`var(--secondary)`), 1px hairline (`var(--border)`) and `--radius-input`;
 *   the chevron moves from `--color-text-dim` to `--color-accent` on focus;
 * - the popup uses the `.sc-popover` shell grammar and menu-item hover grammar;
 * - sizing/type/radius follow the token map — no shadcn `h-10`, `text-xs`, or
 *   `rounded-[min(var(--radius-4xl),24px)]`; type stays above the 10px floor.
 *
 * Upstream source/version: `src/ui/kit/UPSTREAM.md`.
 *
 * @module ui/kit/solid/select
 */

import type { ComponentProps, JSX } from '@solidjs/web';
import * as SelectPrimitive from '@ui-sdk/solid/select';
import { type Component, omit } from 'solid-js';

import { cn } from '../cn';

type SelectProps = ComponentProps<typeof SelectPrimitive.Select>;
const Select: Component<SelectProps> = SelectPrimitive.Select as Component<SelectProps>;

type SelectLabelProps = Omit<ComponentProps<typeof SelectPrimitive.SelectLabel>, 'class'> & {
  class?: string;
};
const SelectLabel = (props: SelectLabelProps) => (
  <SelectPrimitive.SelectLabel
    {...props}
    class={cn(
      'text-[length:var(--ui-label)] font-medium text-[color:var(--color-text-dim)]',
      props.class,
    )}
  />
);

const selectTriggerClass =
  'group inline-flex h-[var(--ui-control-h)] min-h-[var(--ui-control-h)] w-full min-w-0 items-center justify-between gap-[var(--ui-space-4)] whitespace-nowrap rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--secondary)] px-[var(--ui-space-8)] text-left text-[length:var(--ui-label)] text-[color:var(--secondary-foreground)] outline-none focus-visible:border-[var(--color-border-focus)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[color-mix(in_srgb,var(--color-accent)_70%,transparent)] disabled:cursor-not-allowed disabled:opacity-55 data-[invalid]:border-[var(--color-red)]';

type SelectTriggerProps = Omit<ComponentProps<typeof SelectPrimitive.SelectTrigger>, 'class'> & {
  class?: string;
};
const SelectTrigger = (props: SelectTriggerProps) => {
  const rest = omit(props, 'class', 'children');
  return (
    <SelectPrimitive.SelectTrigger {...rest} class={cn(selectTriggerClass, props.class)}>
      {props.children}
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class="pointer-events-none h-[14px] w-[14px] shrink-0 text-[var(--color-text-dim)] group-focus-within:text-[var(--color-accent)]"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </SelectPrimitive.SelectTrigger>
  );
};

type SelectValueProps = Omit<ComponentProps<typeof SelectPrimitive.SelectValue>, 'class'> & {
  class?: string;
};
const SelectValue = (props: SelectValueProps) => (
  <SelectPrimitive.SelectValue {...props} class={cn('truncate', props.class)} />
);

const selectContentClass =
  'z-50 max-h-[var(--available-height)] min-w-[8rem] w-[var(--anchor-width)] origin-[var(--transform-origin)] overflow-x-hidden overflow-y-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--popover)] p-[var(--ui-space-4)] text-[color:var(--popover-foreground)] shadow-[var(--ui-shadow-panel)] outline-none';

type SelectContentProps = Omit<
  ComponentProps<typeof SelectPrimitive.SelectContent>,
  'class' | 'children'
> & {
  class?: string;
  children?: JSX.Element;
};
const SelectContent = (props: SelectContentProps) => {
  const rest = omit(props, 'class', 'children');
  return (
    <SelectPrimitive.SelectContent
      sideOffset={4}
      align="start"
      {...rest}
      class={cn(selectContentClass, props.class)}
    >
      <SelectPrimitive.SelectList class="m-0 p-0">{props.children}</SelectPrimitive.SelectList>
    </SelectPrimitive.SelectContent>
  );
};

const selectItemClass =
  'relative flex w-full cursor-pointer items-center gap-[var(--ui-space-4)] rounded-[var(--radius-input)] border border-transparent px-[var(--ui-space-8)] py-[var(--ui-space-4)] text-left text-[length:var(--ui-label)] text-[color:var(--foreground)] outline-none select-none data-[highlighted]:bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] data-[highlighted]:border-[color-mix(in_srgb,var(--color-accent)_35%,transparent)] data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[selected]:text-[color:var(--color-accent)]';

type SelectItemProps = Omit<
  ComponentProps<typeof SelectPrimitive.SelectItem>,
  'class' | 'children'
> & {
  class?: string;
  children?: JSX.Element;
};
const SelectItem = (props: SelectItemProps) => {
  const rest = omit(props, 'class', 'children');
  return (
    <SelectPrimitive.SelectItem {...rest} class={cn(selectItemClass, props.class)}>
      <SelectPrimitive.SelectItemText class="shrink-0 whitespace-nowrap">
        {props.children}
      </SelectPrimitive.SelectItemText>
      <SelectPrimitive.SelectItemIndicator class="ml-auto inline-flex h-[1em] w-[1em] items-center justify-center">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          class="pointer-events-none h-[1em] w-[1em]"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </SelectPrimitive.SelectItemIndicator>
    </SelectPrimitive.SelectItem>
  );
};

type SelectGroupProps = Omit<ComponentProps<typeof SelectPrimitive.SelectGroup>, 'class'> & {
  class?: string;
};
const SelectGroup = (props: SelectGroupProps) => (
  <SelectPrimitive.SelectGroup {...props} class={cn('py-[var(--ui-space-4)]', props.class)} />
);

type SelectGroupLabelProps = Omit<
  ComponentProps<typeof SelectPrimitive.SelectGroupLabel>,
  'class'
> & {
  class?: string;
};
const SelectGroupLabel = (props: SelectGroupLabelProps) => (
  <SelectPrimitive.SelectGroupLabel
    {...props}
    class={cn(
      'px-[var(--ui-space-8)] py-[var(--ui-space-4)] text-[length:var(--ui-label)] font-semibold text-[color:var(--foreground)]',
      props.class,
    )}
  />
);

type SelectSeparatorProps = Omit<
  ComponentProps<typeof SelectPrimitive.SelectSeparator>,
  'class'
> & {
  class?: string;
};
const SelectSeparator = (props: SelectSeparatorProps) => (
  <SelectPrimitive.SelectSeparator
    {...props}
    class={cn('my-[var(--ui-space-4)] h-px bg-[var(--border)]', props.class)}
  />
);

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  selectContentClass,
  selectItemClass,
  selectTriggerClass,
  SelectTrigger,
  SelectValue,
};
export type {
  SelectContentProps,
  SelectGroupLabelProps,
  SelectGroupProps,
  SelectItemProps,
  SelectLabelProps,
  SelectProps,
  SelectSeparatorProps,
  SelectTriggerProps,
  SelectValueProps,
};

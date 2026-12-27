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
 * solid-ui-style ContextMenu composition over the UI SDK menu primitives.
 *
 * Copied from solid-ui's `context-menu.tsx` and adapted to AXIS:
 * - colors resolve through the `shadcn alias layer` (`solid-alias.css`) with
 *   `var(--slot)` references (never a second token vocabulary or `@theme` block);
 * - the content uses the `.sc-popover` shell grammar (`bg-panel`, hairline,
 *   `--radius-panel`, `--ui-shadow-panel`) and menu items follow the
 *   `.axis-run-menu-item` hover grammar (transparent rest, `--radius-input`,
 *   accent-tint + accent-border-mix hover);
 * - sizing/type/radius follow the token map — no shadcn `h-9`/`h-10`,
 *   `text-xs`, or `rounded-[min(var(--radius-4xl),24px)]`; type stays above the
 *   10px floor and spacing uses `--ui-space-*`.
 *
 * Upstream source/version: `src/ui/kit/UPSTREAM.md`.
 *
 * @module ui/kit/solid/context-menu
 */

import type { ComponentProps, JSX } from '@solidjs/web';
import * as MenuPrimitive from '@ui-sdk/solid/menu';
import { type Component, createUniqueId, merge, omit } from 'solid-js';

import { cn } from '../cn';

type ContextMenuProps = ComponentProps<typeof MenuPrimitive.Menu>;
// Re-export the primitive root directly (no props-spread wrapper) so the
// Solid context provider it creates wraps the parts lazily in every runtime.
const ContextMenu: Component<ContextMenuProps> = MenuPrimitive.Menu;

const menuShellClass =
  'z-50 max-h-[var(--available-height)] min-w-[11.5rem] max-w-[18rem] origin-[var(--transform-origin)] overflow-x-hidden overflow-y-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--popover)] p-[var(--ui-space-4)] text-[color:var(--popover-foreground)] shadow-[var(--ui-shadow-panel)] outline-none';

const menuItemClass =
  'relative flex w-full cursor-pointer items-center gap-[var(--ui-space-4)] rounded-[var(--radius-input)] border border-transparent px-[var(--ui-space-8)] py-[var(--ui-space-4)] text-left text-[length:var(--ui-label)] text-[color:var(--foreground)] outline-none select-none data-[highlighted]:bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] data-[highlighted]:border-[color-mix(in_srgb,var(--color-accent)_35%,transparent)] data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[destructive]:text-[color:var(--color-red)] data-[destructive]:data-[highlighted]:bg-[color-mix(in_srgb,var(--color-red)_14%,transparent)] data-[destructive]:data-[highlighted]:border-[color-mix(in_srgb,var(--color-red)_35%,transparent)]';

const menuCheckableClass = cn(
  menuItemClass,
  'data-[checked]:bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] data-[checked]:text-[color:var(--color-accent)]',
);

type ContextMenuContentProps = Omit<ComponentProps<typeof MenuPrimitive.MenuContent>, 'class'> & {
  class?: string;
};
const ContextMenuContent = (props: ContextMenuContentProps) => (
  <MenuPrimitive.MenuContent {...props} class={cn(menuShellClass, props.class)} />
);

type ContextMenuItemProps = Omit<ComponentProps<typeof MenuPrimitive.MenuItem>, 'class'> & {
  class?: string;
  inset?: boolean;
  variant?: 'default' | 'destructive';
};
const ContextMenuItem = (rawProps: ContextMenuItemProps) => {
  const local = merge(
    { variant: 'default' } as ContextMenuItemProps,
    rawProps,
  ) as ContextMenuItemProps;
  const others = omit(rawProps, 'class', 'inset', 'variant');
  return (
    <MenuPrimitive.MenuItem
      class={cn(menuItemClass, local.inset ? 'pl-[var(--ui-space-24)]' : '', local.class)}
      data-inset={local.inset}
      data-variant={local.variant}
      destructive={local.variant === 'destructive'}
      {...others}
    />
  );
};

type ContextMenuCheckboxItemProps = Omit<
  Omit<ComponentProps<typeof MenuPrimitive.MenuCheckboxItem>, 'value'> & {
    value?: string;
  },
  'class'
> & {
  class?: string;
};
const ContextMenuCheckboxItem = (props: ContextMenuCheckboxItemProps) => {
  const others = omit(props, 'class', 'children', 'value');
  const value = createUniqueId();
  return (
    <MenuPrimitive.MenuCheckboxItem
      value={props.value ?? value}
      class={cn(menuCheckableClass, props.class)}
      {...others}
    >
      {props.children}
    </MenuPrimitive.MenuCheckboxItem>
  );
};

type ContextMenuRadioGroupProps = Omit<
  ComponentProps<typeof MenuPrimitive.MenuRadioGroup>,
  'class'
> & {
  class?: string;
};
// Direct re-export: the primitive provides radio-group context to its items.
const ContextMenuRadioGroup = MenuPrimitive.MenuRadioGroup as (
  props: ContextMenuRadioGroupProps,
) => JSX.Element;

type ContextMenuRadioItemProps = Omit<
  ComponentProps<typeof MenuPrimitive.MenuRadioItem>,
  'class'
> & {
  class?: string;
};
const ContextMenuRadioItem = (props: ContextMenuRadioItemProps) => {
  const others = omit(props, 'class', 'children');
  return (
    <MenuPrimitive.MenuRadioItem class={cn(menuCheckableClass, props.class)} {...others}>
      {props.children}
    </MenuPrimitive.MenuRadioItem>
  );
};

type ContextMenuSeparatorProps = Omit<
  ComponentProps<typeof MenuPrimitive.MenuSeparator>,
  'class'
> & {
  class?: string;
};
const ContextMenuSeparator = (props: ContextMenuSeparatorProps) => (
  <MenuPrimitive.MenuSeparator
    {...props}
    class={cn('my-[var(--ui-space-4)] h-px bg-[var(--border)]', props.class)}
  />
);

export {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
};
export type {
  ContextMenuCheckboxItemProps,
  ContextMenuContentProps,
  ContextMenuItemProps,
  ContextMenuProps,
  ContextMenuRadioGroupProps,
  ContextMenuRadioItemProps,
  ContextMenuSeparatorProps,
};

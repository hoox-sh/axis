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
 * solid-ui-style Tabs composition over the UI SDK tabs primitives.
 *
 * Copied from solid-ui's `tabs.tsx` and adapted to AXIS:
 * - colors resolve through the `shadcn alias layer` (`solid-alias.css`) with
 *   `var(--slot)` references (never a second token vocabulary or `@theme` block);
 * - the list adopts the segmented `.axis-engine-switch` grammar (28px cells,
 *   inner hairlines, accent-tint active + inset bottom rule), underline-free;
 * - active state never changes footprint (no weight/border/padding swap, only
 *   color/background/inset shadow), type stays above the 10px floor and radii
 *   stay on the pinned 2/4/6 ladder;
 * - no shadcn `h-10`, `text-xs`, or `rounded-[min(var(--radius-4xl),24px)]`.
 *
 * Upstream source/version: `src/ui/kit/UPSTREAM.md`.
 *
 * @module ui/kit/solid/tabs
 */

import type { ComponentProps } from '@solidjs/web';
import * as TabsPrimitive from '@ui-sdk/solid/tabs';
import type { Component } from 'solid-js';

import { cn } from '../cn';

type TabsProps = ComponentProps<typeof TabsPrimitive.Tabs>;
// Re-export the primitive root directly (no props-spread wrapper) so the
// Solid context provider it creates wraps the parts lazily in every runtime.
const Tabs: Component<TabsProps> = TabsPrimitive.Tabs as Component<TabsProps>;

const tabsListClass =
  'inline-flex items-stretch h-[28px] min-h-[28px] m-0 p-0 min-w-0 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-transparent overflow-hidden shrink-0';

const tabsTriggerClass =
  'relative inline-flex h-[28px] min-h-[28px] items-center justify-center border-0 bg-transparent px-[var(--ui-space-8)] text-[length:var(--ui-label)] text-[color:var(--color-text-dim)] cursor-pointer box-border transition-colors [&+&]:border-l [&+&]:border-solid [&+&]:border-[var(--color-border)] hover:bg-[var(--color-bg-hover)] hover:text-[color:var(--color-text)] focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-[color-mix(in_srgb,var(--color-accent)_60%,transparent)] data-[selected]:bg-[color-mix(in_srgb,var(--color-accent)_18%,transparent)] data-[selected]:text-[color:var(--color-accent)] data-[selected]:shadow-[inset_0_-1px_0_var(--color-accent)] disabled:pointer-events-none disabled:opacity-50';

type TabsListProps = Omit<ComponentProps<typeof TabsPrimitive.TabsList>, 'class'> & {
  class?: string;
};
const TabsList = (props: TabsListProps) => (
  <TabsPrimitive.TabsList {...props} class={cn(tabsListClass, props.class)} />
);

type TabsTriggerProps = Omit<ComponentProps<typeof TabsPrimitive.TabsTab>, 'class'> & {
  class?: string;
};
const TabsTrigger = (props: TabsTriggerProps) => (
  <TabsPrimitive.TabsTab {...props} class={cn(tabsTriggerClass, props.class)} />
);

type TabsContentProps = Omit<ComponentProps<typeof TabsPrimitive.TabsPanel>, 'class'> & {
  class?: string;
};
const TabsContent = (props: TabsContentProps) => (
  <TabsPrimitive.TabsPanel {...props} class={cn('flex-1 outline-none', props.class)} />
);

export { Tabs, TabsContent, TabsList, tabsListClass, tabsTriggerClass, TabsTrigger };
export type { TabsContentProps, TabsListProps, TabsProps, TabsTriggerProps };

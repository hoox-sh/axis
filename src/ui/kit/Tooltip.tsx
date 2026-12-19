// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kit Tooltip — small label/hint over the solid-ui-style Tooltip parts.
 *
 * Same shell as the Popover (`bg-panel`, hairline, `--ui-shadow-panel`) at a
 * smaller scale: `--radius-input`, compact `--ui-space-8`/`--ui-space-4`
 * padding and `--ui-label` type above the 10px floor.
 *
 * @module ui/kit/Tooltip
 */

import { Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { cn } from './cn';
import {
  Tooltip as TooltipRoot,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from './solid/tooltip';
import type { TooltipTriggerProps } from './solid/tooltip';

/** Props for {@link Tooltip}. */
export type TooltipProps = {
  /** Tooltip text/content. */
  content: JSX.Element;
  /** Trigger content rendered inside the tooltip trigger button. */
  children: JSX.Element;
  /** Preferred side of the trigger. Default `top`. */
  side?: 'top' | 'right' | 'bottom' | 'left';
  /** Alignment along the trigger. */
  align?: 'start' | 'center' | 'end';
  /** Keyboard shortcut hint shown after the content. */
  shortcut?: string;
  /** Accessible name for an icon-only trigger. */
  ariaLabel?: string;
  /** `data-testid` on the tooltip content element. */
  testId?: string;
  /** `data-testid` on the trigger button. */
  triggerTestId?: string;
  /**
   * Extra attributes for the trigger button (`aria-pressed`, `type`, …) that
   * the shorthand props above do not cover. Class and children stay on the
   * dedicated props; everything here spreads onto the trigger element.
   */
  triggerProps?: Partial<Omit<TooltipTriggerProps, 'class' | 'children'>>;
  /** Disable opening the tooltip. */
  disabled?: boolean;
  /** Pressing the trigger opens/closes the tip (info buttons). */
  toggleable?: boolean;
  /** Whether the tooltip starts open (uncontrolled). */
  defaultOpen?: boolean;
  /** Controlled open state. */
  open?: boolean;
  /** Extra classes on the tooltip content. */
  class?: string;
  /** Extra classes on the trigger button. */
  triggerClass?: string;
  /** Trigger click handler. */
  onClick?: (e: MouseEvent) => void;
};

const triggerBaseClass =
  'inline-flex items-center justify-center gap-[var(--ui-space-4)] border-0 bg-transparent p-0 text-inherit cursor-pointer outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] disabled:cursor-not-allowed disabled:opacity-55';

/**
 * Small hint/label tooltip over `@ui-sdk/solid/tooltip` (through the
 * solid-ui-style kit parts).
 */
export function Tooltip(props: TooltipProps): JSX.Element {
  return (
    <TooltipRoot
      disabled={props.disabled}
      toggleable={props.toggleable}
      defaultOpen={props.defaultOpen}
      open={props.open}
      shortcut={props.shortcut}
    >
      <TooltipTrigger
        class={cn(triggerBaseClass, props.triggerClass)}
        aria-label={props.ariaLabel}
        data-testid={props.triggerTestId}
        onClick={props.onClick}
        {...props.triggerProps}
      >
        {props.children}
      </TooltipTrigger>
      <TooltipContent
        side={props.side ?? 'top'}
        align={props.align}
        class={props.class}
        data-testid={props.testId}
      >
        {props.content}
        <Show when={props.shortcut}>
          <TooltipShortcut />
        </Show>
      </TooltipContent>
    </TooltipRoot>
  );
}

// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kit Select — compact single-select over the solid-ui-style Select parts.
 *
 * Keeps the AXIS 28px trigger (`--ui-control-h`), `bg-elev` fill (`--secondary`),
 * hairline border (`--border`) and `--radius-input`, plus the floating-label
 * field variant (`.axis-tb-field--select` grammar) and a chevron that moves
 * from `--color-text-dim` to `--color-accent` on focus.
 *
 * @module ui/kit/Select
 */

import { For, Show, createUniqueId, useContext } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { cn } from './cn';
import { StudioFieldContext } from '../studio/StudioField';
import {
  Select as SelectRoot,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from './solid/select';

/** One option in a {@link Select} list. */
export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

/** Props for {@link Select}. */
export type SelectProps = {
  /** Options rendered in the popup list. */
  items: SelectOption[];
  /** Controlled selected value. */
  value?: string;
  /** Uncontrolled initial value. */
  defaultValue?: string;
  /** Uncontrolled initial open state (stories/tests). */
  defaultOpen?: boolean;
  /** Called with the newly selected value. */
  onChange?: (value: string) => void;
  /** Visible floating label (`variant="field"`) or accessible name. */
  label?: string;
  /** Placeholder shown when no value is selected. */
  placeholder?: string;
  /** `default` = compact trigger; `field` = floating-label `.axis-tb-field` shell. */
  variant?: 'default' | 'field';
  /** Control id (also used by StudioField's label wiring). */
  id?: string;
  /** `data-testid` on the trigger button. */
  testId?: string;
  /** Accessible name override. */
  ariaLabel?: string;
  /** Disabled state. */
  disabled?: boolean;
  /** Invalid state (red hairline). */
  invalid?: boolean;
  /** Denser horizontal padding for inline rows. */
  compact?: boolean;
  /** Extra classes on the field shell / wrapper. */
  class?: string;
  /** Leading icon adornment. */
  icon?: JSX.Element;
};

/**
 * Compact single-select wrapper over `@ui-sdk/solid/select` (through the
 * solid-ui-style kit parts).
 */
export function Select(props: SelectProps): JSX.Element {
  const field = useContext(StudioFieldContext);
  const uid = createUniqueId();
  const triggerId = () => props.id ?? field?.controlId ?? uid;
  const labelText = () => props.label ?? props.ariaLabel;
  const describedBy = () => [field?.hintId, field?.errorId].filter(Boolean).join(' ') || undefined;
  const isField = () => props.variant === 'field';

  const trigger = () => (
    <SelectTrigger
      id={triggerId()}
      data-testid={props.testId}
      data-invalid={props.invalid ? '' : undefined}
      disabled={props.disabled}
      aria-required={field?.required ? 'true' : undefined}
      aria-describedby={describedBy()}
      aria-label={props.ariaLabel}
      class={
        isField()
          ? 'flex h-[calc(var(--ui-control-h)-2px)] min-h-0 flex-1 items-center justify-between rounded-none border-0 bg-transparent px-[var(--ui-space-8)] text-[length:var(--ui-label)] text-[color:var(--color-text)] shadow-none focus-visible:outline-none'
          : props.compact
            ? 'px-[var(--ui-space-4)]'
            : undefined
      }
    >
      <span class="flex min-w-0 items-center gap-[var(--ui-space-4)]">
        <Show when={props.icon}>
          <span
            class="inline-flex shrink-0 items-center text-[var(--color-text-dim)]"
            aria-hidden="true"
          >
            {props.icon}
          </span>
        </Show>
        <SelectValue placeholder={props.placeholder} />
      </span>
    </SelectTrigger>
  );

  return (
    <SelectRoot
      items={props.items}
      value={props.value}
      defaultValue={props.defaultValue}
      defaultOpen={props.defaultOpen}
      disabled={props.disabled}
      onValueChange={(next: string | null) => {
        if (typeof next === 'string') props.onChange?.(next);
      }}
    >
      <Show
        when={isField()}
        fallback={
          <>
            <Show when={labelText()}>
              <SelectLabel class="sr-only">{labelText()}</SelectLabel>
            </Show>
            <div class={cn('w-full', props.class)}>{trigger()}</div>
          </>
        }
      >
        <div
          class={cn(
            'axis-tb-field axis-tb-field--select group',
            props.disabled && 'axis-tb-field--disabled',
            props.class,
          )}
        >
          <Show when={labelText()}>
            <SelectLabel class="axis-tb-field-label">{labelText()}</SelectLabel>
          </Show>
          {trigger()}
        </div>
      </Show>
      <SelectContent>
        <For each={props.items}>
          {(item) => (
            <SelectItem value={item.value} disabled={item.disabled}>
              {item.label}
            </SelectItem>
          )}
        </For>
      </SelectContent>
    </SelectRoot>
  );
}

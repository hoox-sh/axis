// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kit checkbox — native checkbox + label + optional hint.
 *
 * Uses the shared `.sc-settings-check` pattern (the app already defined it as
 * the single checkbox/label shape) and fills the gap next to `Toggle`
 * (switch semantics) and `Range`.
 *
 * Layout variants (`stack` default, `inline`, `between`) keep one DOM shape;
 * `trailing` adds right-edge meta inside the row, and `indeterminate` writes
 * the native DOM property so assistive tech reads the mixed state without
 * hand-setting an ARIA checked state.
 *
 * @module ui/kit/Checkbox
 */

import { Show, createEffect, createUniqueId } from 'solid-js';
import type { JSX } from '@solidjs/web';

/** Row shape for {@link Checkbox}: stacked settings row, one-line row, or label-left/control-right. */
export type CheckboxLayout = 'stack' | 'inline' | 'between';

/** Props for {@link Checkbox}. */
export type CheckboxProps = {
  id?: string;
  checked: boolean;
  /**
   * Visual/AT "mixed" state. Orthogonal to checked: checked keeps carrying
   * the underlying value (SavedTab: checked=all, indeterminate=some).
   */
  indeterminate?: boolean;
  label: JSX.Element;
  /** Hint copy (title-over-hint in stack, under the title in between). */
  hint?: JSX.Element;
  /** Row shape. Default 'stack' (today's .sc-settings-check). */
  layout?: CheckboxLayout;
  /** Trailing meta inside the row (alerts "({perm})", interval value). */
  trailing?: JSX.Element;
  /** Tooltip on the row shell. */
  title?: string;
  /** Accessible name override (icon-only or sr-only row labels). */
  ariaLabel?: string;
  disabled?: boolean;
  testId?: string;
  class?: string;
  /** Class on the native input (e.g. `sr-only` for icon/chip toggles). */
  inputClass?: string;
  /** Custom visual toggle: render label + input without `.sc-settings-check` chrome. */
  bare?: boolean;
  onChange: (checked: boolean) => void;
};

/**
 * Checkbox row with a generated id so the label and hint are wired even when
 * the caller does not supply one.
 *
 * @param props - Checked/indeterminate state, layout, label/hint/trailing copy, and change handler.
 * @returns A `<label class="sc-settings-check">` wrapping the native input.
 */
export function Checkbox(props: CheckboxProps): JSX.Element {
  const autoId = createUniqueId();
  const inputId = () => props.id || autoId;
  const hintId = () => `${autoId}-hint`;
  const layout = () => props.layout ?? 'stack';
  let inputEl: HTMLInputElement | undefined;

  createEffect(
    () => props.indeterminate,
    (indeterminate) => {
      if (inputEl) inputEl.indeterminate = !!indeterminate;
    },
  );

  const classes = () =>
    [
      'sc-settings-check',
      layout() === 'stack' ? '' : `sc-settings-check--${layout()}`,
      props.class ?? '',
    ]
      .filter(Boolean)
      .join(' ');

  const input = () => (
    <input
      ref={(el) => {
        inputEl = el;
      }}
      id={inputId()}
      type="checkbox"
      class={props.inputClass}
      checked={props.checked}
      disabled={props.disabled}
      aria-describedby={props.hint ? hintId() : undefined}
      aria-label={props.ariaLabel}
      data-testid={props.testId}
      onChange={(e) => props.onChange(e.currentTarget.checked)}
    />
  );

  if (props.bare) {
    return (
      <label class={props.class} for={inputId()} title={props.title}>
        {input()}
        {props.label}
      </label>
    );
  }

  return (
    <label class={classes()} for={inputId()} title={props.title}>
      {input()}
      <span class="sc-settings-check-text">
        <span class="sc-settings-check-title">{props.label}</span>
        <Show when={props.hint}>
          <span class="sc-settings-check-hint" id={hintId()}>
            {props.hint}
          </span>
        </Show>
        <Show when={props.trailing}>
          <span class="sc-settings-check-trailing">{props.trailing}</span>
        </Show>
      </span>
    </label>
  );
}

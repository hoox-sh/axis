// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kit input — compact `sc-*` text control (`.sc-input`).
 *
 * Native `<input>` on the shared `.sc-input` chrome with `md` (28px
 * `--ui-control-h`) and `sm` (22px `.sc-input-sm`) sizes, invalid hairline and
 * mono numeric treatment. Labels stay with `ScField` (stacked) or
 * `TopbarField` (floating); width and layout stay caller-owned.
 *
 * @module ui/kit/Input
 */

import type { JSX } from '@solidjs/web';

/** Height ladder for {@link ScInput}: `md` = 28px control, `sm` = 22px dense row. */
export type ScInputSize = 'md' | 'sm';

/** Props for {@link ScInput}. */
export type ScInputProps = {
  /** Control id (wires ScField/TopbarField label `for`). */
  id?: string;
  /** `value` is string-only; callers parse numbers (existing pattern). */
  value?: string;
  /** Native input type; default 'text' ('number'/'date'/'url' pass through). */
  type?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Red hairline via aria-invalid — tint grammar, never a solid red fill. */
  invalid?: boolean;
  /** `tabular-nums` + mono stack (symbols, URLs, numeric chrome). */
  mono?: boolean;
  /** md = 28px control; sm = 22px dense row. Default 'md'. */
  size?: ScInputSize;
  /** Loading state: cursor wait + busy opacity, footprint unchanged. */
  busy?: boolean;
  name?: string;
  spellcheck?: boolean;
  autocomplete?: string;
  autofocus?: boolean;
  inputmode?: 'text' | 'none' | 'search' | 'numeric' | 'url' | 'decimal' | 'email' | 'tel';
  testId?: string;
  /** Accessible name when no visible label wraps the control. */
  ariaLabel?: string;
  class?: string;
  ref?: (el: HTMLInputElement) => void;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  onInput?: JSX.EventHandlerUnion<HTMLInputElement, InputEvent>;
  onChange?: JSX.EventHandlerUnion<HTMLInputElement, Event>;
  onBlur?: JSX.EventHandlerUnion<HTMLInputElement, FocusEvent>;
  onFocus?: JSX.EventHandlerUnion<HTMLInputElement, FocusEvent>;
  onKeyDown?: JSX.EventHandlerUnion<HTMLInputElement, KeyboardEvent>;
};

/**
 * Compact `sc-*` text control.
 *
 * @param props - Value/type, state flags, native attrs, and event handlers.
 * @returns A native `<input class="sc-input …">` with stable footprints.
 */
export function ScInput(props: ScInputProps): JSX.Element {
  const classes = () =>
    [
      'sc-input',
      props.size === 'sm' ? 'sc-input-sm' : '',
      props.mono ? 'sc-input--mono' : '',
      props.class ?? '',
    ]
      .filter(Boolean)
      .join(' ');

  return (
    <input
      id={props.id}
      type={props.type ?? 'text'}
      class={classes()}
      value={props.value}
      placeholder={props.placeholder}
      disabled={props.disabled}
      name={props.name}
      spellcheck={props.spellcheck}
      autocomplete={props.autocomplete}
      autofocus={props.autofocus}
      inputmode={props.inputmode}
      min={props.min}
      max={props.max}
      step={props.step}
      ref={props.ref}
      data-testid={props.testId}
      aria-label={props.ariaLabel}
      aria-invalid={props.invalid ? 'true' : undefined}
      aria-busy={props.busy ? 'true' : undefined}
      onInput={props.onInput}
      onChange={props.onChange}
      onBlur={props.onBlur}
      onFocus={props.onFocus}
      onKeyDown={props.onKeyDown}
    />
  );
}

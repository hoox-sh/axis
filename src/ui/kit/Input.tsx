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
 * Opt-in adornment slots (`icon`, `suffix`, `clearable`, `copyable`, `kbd`)
 * wrap the input in `.sc-input-shell`, which carries the box chrome. Without
 * any adornment prop the DOM is the bare `<input class="sc-input">` unchanged.
 * `class` follows the root: on the input when bare, on the shell when adorned.
 *
 * @module ui/kit/Input
 */

import { Show, createSignal, onCleanup, useContext } from 'solid-js';
import type { JSX } from '@solidjs/web';

import { copyToClipboard } from '../clipboard';
import { ScFieldContext } from '../Field';
import { Icons } from '../icons';
import { Kbd } from './Kbd';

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
  /** Extra `aria-describedby` ids appended before any ScField hint/error ids. */
  ariaDescribedBy?: string;
  /** Root class: the input when bare, the `.sc-input-shell` when adorned. */
  class?: string;
  ref?: (el: HTMLInputElement) => void;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  /** Leading presentational adornment (usually an icon). */
  icon?: JSX.Element;
  /** Trailing static unit text, e.g. `%`, `s`, `×`, `ticks`. */
  suffix?: JSX.Element | string;
  /** Trailing clear button once a value exists. Default false. */
  clearable?: boolean;
  /** Trailing copy-to-clipboard action for the live value. Default false. */
  copyable?: boolean;
  /** Render-only shortcut hint chip, shown while empty and unfocused. */
  kbd?: string;
  onInput?: JSX.EventHandlerUnion<HTMLInputElement, InputEvent>;
  onChange?: JSX.EventHandlerUnion<HTMLInputElement, Event>;
  onBlur?: JSX.EventHandlerUnion<HTMLInputElement, FocusEvent>;
  onFocus?: JSX.EventHandlerUnion<HTMLInputElement, FocusEvent>;
  onKeyDown?: JSX.EventHandlerUnion<HTMLInputElement, KeyboardEvent>;
};

/**
 * Compact `sc-*` text control.
 *
 * @param props - Value/type, state flags, native attrs, optional adornments, and event handlers.
 * @returns A native `<input class="sc-input …">`, wrapped in `.sc-input-shell` when adorned.
 */
export function ScInput(props: ScInputProps): JSX.Element {
  const field = useContext(ScFieldContext);
  const [focused, setFocused] = createSignal(false);
  const [copied, setCopied] = createSignal(false);
  let inputEl: HTMLInputElement | undefined;
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  onCleanup(() => {
    if (copyTimer) clearTimeout(copyTimer);
  });

  const adorned = () =>
    props.icon != null ||
    props.suffix != null ||
    !!props.clearable ||
    !!props.copyable ||
    !!props.kbd;

  const classes = () =>
    [
      'sc-input',
      props.size === 'sm' ? 'sc-input-sm' : '',
      props.mono ? 'sc-input--mono' : '',
      props.class ?? '',
    ]
      .filter(Boolean)
      .join(' ');

  const shellClasses = () =>
    [
      'sc-input-shell',
      props.size === 'sm' ? 'sc-input-shell--sm' : '',
      props.mono ? 'sc-input-shell--mono' : '',
      props.class ?? '',
    ]
      .filter(Boolean)
      .join(' ');

  const setRef = (el: HTMLInputElement) => {
    inputEl = el;
    props.ref?.(el);
  };

  const clear = () => {
    const el = inputEl;
    if (!el) return;
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.focus();
  };

  const copy = async () => {
    const value = inputEl?.value ?? props.value ?? '';
    if (!value) return;
    const ok = await copyToClipboard(value);
    if (!ok) return;
    setCopied(true);
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => setCopied(false), 1200);
  };

  const describedBy = () =>
    [props.ariaDescribedBy, field?.hintId, field?.errorId].filter(Boolean).join(' ') || undefined;

  const renderInput = () => (
    <input
      id={props.id ?? field?.controlId}
      type={props.type ?? 'text'}
      class={adorned() ? 'sc-input' : classes()}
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
      ref={setRef}
      data-testid={props.testId}
      aria-label={props.ariaLabel}
      aria-invalid={props.invalid || field?.invalid ? 'true' : undefined}
      aria-required={field?.required ? 'true' : undefined}
      aria-describedby={describedBy()}
      aria-busy={props.busy ? 'true' : undefined}
      onInput={props.onInput}
      onChange={props.onChange}
      onBlur={(e) => {
        setFocused(false);
        const handler = props.onBlur;
        if (typeof handler === 'function') handler(e);
        else if (handler) handler[0](handler[1], e);
      }}
      onFocus={(e) => {
        setFocused(true);
        const handler = props.onFocus;
        if (typeof handler === 'function') handler(e);
        else if (handler) handler[0](handler[1], e);
      }}
      onKeyDown={props.onKeyDown}
    />
  );

  return (
    <Show when={adorned()} fallback={renderInput()}>
      <div
        class={shellClasses()}
        data-invalid={props.invalid || field?.invalid ? 'true' : undefined}
      >
        <Show when={props.icon}>
          <span class="sc-input-adorn" aria-hidden="true">
            {props.icon}
          </span>
        </Show>
        {renderInput()}
        <Show when={props.suffix}>
          <span class="sc-input-suffix">{props.suffix}</span>
        </Show>
        <Show when={props.clearable && props.value && !props.disabled}>
          <button
            type="button"
            class="sc-input-action sc-input-clear"
            aria-label="Clear"
            title="Clear"
            onClick={clear}
          >
            <Icons.x size={11} />
          </button>
        </Show>
        <Show when={props.copyable && props.value && !props.disabled}>
          <button
            type="button"
            class="sc-input-action sc-input-copy"
            aria-label={copied() ? 'Copied' : 'Copy value'}
            title={copied() ? 'Copied' : 'Copy'}
            onClick={() => void copy()}
          >
            {copied() ? <Icons.check size={11} /> : <Icons.copy size={11} />}
          </button>
        </Show>
        <Show when={props.kbd && !props.value && !focused()}>
          <Kbd class="sc-input-kbd">{props.kbd}</Kbd>
        </Show>
      </div>
    </Show>
  );
}

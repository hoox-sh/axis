// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// This file is part of axis.
//
// axis is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// axis is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with axis.  If not, see <https://www.gnu.org/licenses/>.
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Compact topbar form field with an integrated label (floating-in-border).
 *
 * Replaces separate `sc-label` + `sc-input` pairs for dense trading chrome:
 *
 * ```
 * ┌─ SYMBOL ─────────┐
 * │ BTCUSDT          │
 * └──────────────────┘
 * ```
 *
 * @module ui/TopbarField
 */

import { type Component, Show, omit } from 'solid-js';
import type { JSX } from '@solidjs/web';

/** Field kind rendered by {@link TopbarField}: text input, select, or static value. */
export type TopbarFieldVariant = 'input' | 'select' | 'static';

/** Props for a topbar field: integrated label, control kind, and pass-through attributes. */
export type TopbarFieldProps = {
  /** Uppercase integrated label text */
  label: string;
  /** Control id (also wires label `for`) */
  id?: string;
  /** Tooltip on the field shell */
  title?: string;
  /** Extra classes on the field shell */
  class?: string;
  /** `data-testid` on the interactive control (select/input), not the shell */
  testId?: string;
  /** Field kind — default `input` */
  variant?: TopbarFieldVariant;
  /** Monospace control text (symbols) */
  mono?: boolean;
  /** Static / read-only body (variant `static`) or select options */
  children?: JSX.Element;
  /** Disabled state for input/select */
  disabled?: boolean;
  value?: string | number | string[];
  placeholder?: string;
  onChange?: JSX.EventHandlerUnion<HTMLInputElement | HTMLSelectElement, Event>;
  onInput?: JSX.EventHandlerUnion<HTMLInputElement, InputEvent>;
  onBlur?: JSX.EventHandlerUnion<HTMLInputElement | HTMLSelectElement, FocusEvent>;
  onKeyDown?: JSX.EventHandlerUnion<HTMLInputElement, KeyboardEvent>;
  spellcheck?: boolean;
  autocomplete?: string;
  name?: string;
  /** Trailing control inside the field (e.g. symbol browse). */
  trailing?: JSX.Element;
  /** Callback with the inner select element (variant `select`). */
  controlRef?: (el: HTMLSelectElement) => void;
};

/**
 * Integrated-label field for the workspace top bar.
 * Focus ring lives on the shell (`.axis-tb-field:focus-within`).
 */
export const TopbarField: Component<TopbarFieldProps> = (props): JSX.Element => {
  const rest = omit(
    props,
    'label',
    'id',
    'title',
    'class',
    'testId',
    'variant',
    'mono',
    'children',
    'disabled',
    'value',
    'placeholder',
    'onChange',
    'onInput',
    'onBlur',
    'onKeyDown',
    'spellcheck',
    'autocomplete',
    'name',
    'trailing',
    'controlRef',
  );

  const variant = () => props.variant ?? 'input';
  const controlId = () => props.id;
  const controlClass = () =>
    [
      'axis-tb-field-control',
      variant() === 'static' ? 'axis-tb-field-control--static' : '',
      props.mono ? 'tabular-nums' : '',
    ]
      .filter(Boolean)
      .join(' ');
  const shellClass = () =>
    [
      'axis-tb-field',
      props.mono ? 'axis-tb-field--mono' : '',
      variant() === 'select' ? 'axis-tb-field--select' : '',
      variant() === 'static' ? 'axis-tb-field--static' : '',
      props.disabled ? 'axis-tb-field--disabled' : '',
      props.trailing ? 'axis-tb-field--trailing' : '',
      props.class || '',
    ]
      .filter(Boolean)
      .join(' ');

  return (
    <div class={shellClass()} title={props.title} {...rest}>
      <label class="axis-tb-field-label" for={controlId() || undefined}>
        {props.label}
      </label>

      <Show when={variant() === 'input'}>
        <input
          type="text"
          id={controlId()}
          class={controlClass()}
          data-testid={props.testId}
          disabled={props.disabled}
          value={props.value as string | number | undefined}
          name={props.name}
          placeholder={props.placeholder}
          spellcheck={props.spellcheck}
          autocomplete={props.autocomplete as JSX.HTMLAutocomplete | undefined}
          onInput={props.onInput}
          onChange={props.onChange as JSX.EventHandlerUnion<HTMLInputElement, Event> | undefined}
          onBlur={props.onBlur as JSX.EventHandlerUnion<HTMLInputElement, FocusEvent> | undefined}
          onKeyDown={props.onKeyDown}
        />
      </Show>

      <Show when={variant() === 'select'}>
        <select
          id={controlId()}
          class={controlClass()}
          data-testid={props.testId}
          disabled={props.disabled}
          value={props.value as string | number | string[] | undefined}
          name={props.name}
          onChange={props.onChange as JSX.EventHandlerUnion<HTMLSelectElement, Event> | undefined}
          onBlur={props.onBlur as JSX.EventHandlerUnion<HTMLSelectElement, FocusEvent> | undefined}
          ref={(el) => {
            if (typeof props.controlRef === 'function') props.controlRef(el);
          }}
        >
          {props.children}
        </select>
      </Show>

      <Show when={variant() === 'static'}>
        <div id={controlId()} class={controlClass()} data-testid={props.testId}>
          {props.children ?? props.value}
        </div>
      </Show>

      <Show when={!!props.trailing}>
        <div class="axis-tb-field-trailing">{props.trailing}</div>
      </Show>
    </div>
  );
};

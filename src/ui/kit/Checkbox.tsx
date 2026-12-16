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
 * @module ui/kit/Checkbox
 */

import { Show, createUniqueId } from 'solid-js';
import type { JSX } from '@solidjs/web';

/** Props for {@link Checkbox}. */
export type CheckboxProps = {
  id?: string;
  checked: boolean;
  label: JSX.Element;
  hint?: JSX.Element;
  disabled?: boolean;
  testId?: string;
  class?: string;
  onChange: (checked: boolean) => void;
};

/**
 * Checkbox row with a generated id so the label and hint are wired even when
 * the caller does not supply one.
 *
 * @param props - Checked state, label/hint copy, and change handler.
 * @returns A `<label class="sc-settings-check">` wrapping the native input.
 */
export function Checkbox(props: CheckboxProps): JSX.Element {
  const autoId = createUniqueId();
  const inputId = () => props.id || autoId;
  const hintId = () => `${autoId}-hint`;

  return (
    <label class={`sc-settings-check${props.class ? ` ${props.class}` : ''}`} for={inputId()}>
      <input
        id={inputId()}
        type="checkbox"
        checked={props.checked}
        disabled={props.disabled}
        aria-describedby={props.hint ? hintId() : undefined}
        data-testid={props.testId}
        onChange={(e) => props.onChange(e.currentTarget.checked)}
      />
      <span class="sc-settings-check-text">
        <span class="sc-settings-check-title">{props.label}</span>
        <Show when={props.hint}>
          <span class="sc-settings-check-hint" id={hintId()}>
            {props.hint}
          </span>
        </Show>
      </span>
    </label>
  );
}

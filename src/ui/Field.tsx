// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

import { Show, createContext, createUniqueId } from 'solid-js';
import type { JSX } from '@solidjs/web';

/** Ids a {@link ScField} exposes to its control so label/description text can be wired without threading ids. */
export type ScFieldContextValue = {
  controlId: string;
  hintId?: string;
  errorId?: string;
  required?: boolean;
  invalid?: boolean;
};

/** Context published by {@link ScField}; controls read it instead of receiving ids as props. */
export const ScFieldContext = createContext<ScFieldContextValue | null>(null);

/**
 * Compact labelled control — the `sc-field` shape.
 *
 * One component for the whole app: the DSM panel, the Dataset manager modal
 * and the Script Library forms all render the same markup, so they all use
 * this one. The wrapping `<label>` keeps implicit association for raw
 * controls; `ScFieldContext` publishes the generated control id plus
 * hint/error ids for `ScInput`.
 */
export function ScField(props: {
  label: string;
  class?: string;
  /** Optional explicit `for` override; never auto-set on the wrapping label. */
  for?: string;
  id?: string;
  required?: boolean;
  hint?: JSX.Element;
  error?: JSX.Element;
  testId?: string;
  children: JSX.Element;
}): JSX.Element {
  const uid = createUniqueId();
  const controlId = () => props.for || props.id || `${uid}-control`;
  const hintId = () => (props.hint ? `${uid}-hint` : undefined);
  const errorId = () => (props.error ? `${uid}-error` : undefined);
  const invalid = () => !!props.error;

  return (
    <label
      class={`sc-field min-w-0 ${props.class || ''}`}
      for={props.for || undefined}
      data-testid={props.testId}
    >
      <span class="sc-label">
        {props.label}
        <Show when={props.required}>
          <span class="sc-field-req" aria-hidden="true">
            {' '}
            *
          </span>
        </Show>
      </span>
      <ScFieldContext
        value={{
          controlId: controlId(),
          hintId: hintId(),
          errorId: errorId(),
          required: !!props.required,
          invalid: invalid(),
        }}
      >
        {/* Keep child evaluation inside the provider's context scope; Solid
            flattens accessor children after the provider sets the context. */}
        {(() => props.children) as unknown as JSX.Element}
      </ScFieldContext>
      <Show when={props.hint}>
        <p class="sc-hint" id={hintId()}>
          {props.hint}
        </p>
      </Show>
      <Show when={props.error}>
        <p class="sc-field-error" id={errorId()} role="alert">
          {props.error}
        </p>
      </Show>
    </label>
  );
}

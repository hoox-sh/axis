// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Kit button — the canonical compact action control (`.sc-btn`).
 *
 * Replaces hand-written `class="sc-btn …"` markup across panels and dialogs.
 * `StudioButton` (`.ax-btn`, studio page scale) and `AppButton` (`.axd-btn`,
 * design explorations with promise microfeedback) stay available as
 * layer-specific primitives; new general chrome uses `Button`.
 *
 * @module ui/kit/Button
 */

import { Show } from 'solid-js';
import type { JSX } from '@solidjs/web';

import { buttonClass, type ButtonSize, type ButtonVariant } from './button-classes';

export type { ButtonSize, ButtonVariant } from './button-classes';

/** Props for {@link Button}. */
export type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading glyph (decorative — hidden from assistive tech). */
  icon?: JSX.Element;
  /** Square icon-only cell. Inferred when an icon has no children. */
  iconOnly?: boolean;
  /** Busy / in-flight — disables clicks, sets `aria-busy`, shows a spinner. */
  loading?: boolean;
  /** Pressed / toggled state (`aria-pressed` + `is-active`). */
  active?: boolean;
  /** Explicit pressed state without forcing the `.is-active` class. */
  ariaPressed?: boolean;
  /** Explicit busy state when the surface owns the busy glyph (e.g. `HooxLoader`). */
  ariaBusy?: boolean;
  /** Disclosure state (`aria-expanded`), e.g. an advanced-options toggle. */
  ariaExpanded?: boolean;
  /** Popup type (`aria-haspopup`), e.g. a popover or menu trigger. */
  ariaHaspopup?: 'menu' | 'dialog' | 'listbox' | 'grid' | 'tree' | 'true' | 'false';
  /** Native ARIA role (e.g. `menuitem` inside a popover menu). */
  role?: JSX.HTMLAttributes<HTMLButtonElement>['role'];
  /** Native button id (label `for` target). */
  id?: string;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  title?: string;
  testId?: string;
  ariaLabel?: string;
  /** Keyboard hint chip rendered after the label. */
  kbd?: string;
  class?: string;
  /** Extra classes on the label wrapper (flex/truncation layout opt-in). */
  labelClass?: string;
  /** Native ref (element variable or callback — e.g. popover anchor). */
  ref?: JSX.Ref<HTMLButtonElement>;
  onClick?: (e: MouseEvent) => void;
  onPointerDown?: (e: PointerEvent) => void;
  onContextMenu?: (e: MouseEvent) => void;
  children?: JSX.Element;
};

/**
 * Compact app button on the shared `.sc-btn` primitive.
 *
 * Unlike `StudioButton`, click events bubble normally (matching raw `.sc-btn`
 * call sites). Native `type` semantics are preserved, so `type="submit"`
 * submits its form and `type="button"` does not.
 *
 * @param props - Variant, size, state flags, optional glyph/kbd, and click handler.
 * @returns A `<button>` with a stable footprint while loading.
 */
export function Button(props: ButtonProps): JSX.Element {
  const iconOnly = () => props.iconOnly ?? (!props.children && !!props.icon);
  const busy = () => !!props.loading;
  const pressed = () => (props.active !== undefined ? props.active : props.ariaPressed);

  return (
    <button
      ref={props.ref}
      id={props.id}
      type={props.type ?? 'button'}
      role={props.role}
      class={buttonClass({
        variant: props.variant,
        size: props.size,
        iconOnly: iconOnly(),
        active: props.active,
        loading: busy(),
        class: props.class,
      })}
      disabled={props.disabled || busy()}
      aria-busy={busy() || props.ariaBusy ? 'true' : props.ariaBusy === false ? 'false' : undefined}
      aria-pressed={pressed() !== undefined ? (pressed() ? 'true' : 'false') : undefined}
      aria-expanded={
        props.ariaExpanded === undefined ? undefined : props.ariaExpanded ? 'true' : 'false'
      }
      aria-haspopup={props.ariaHaspopup}
      aria-label={props.ariaLabel}
      title={props.title}
      data-testid={props.testId}
      onPointerDown={(e) => props.onPointerDown?.(e)}
      onContextMenu={(e) => props.onContextMenu?.(e)}
      onClick={(e) => {
        if (props.disabled || busy()) return;
        props.onClick?.(e);
      }}
    >
      <Show when={busy()}>
        <span class="sc-btn-spin" aria-hidden="true" />
      </Show>
      <Show when={props.icon}>
        <span class="sc-btn-glyph" aria-hidden="true">
          {props.icon}
        </span>
      </Show>
      <Show when={props.children}>
        <span class={props.labelClass ? `sc-btn-label ${props.labelClass}` : 'sc-btn-label'}>
          {props.children}
        </span>
      </Show>
      <Show when={props.kbd && props.children}>
        <span class="sc-kbd" aria-hidden="true">
          {props.kbd}
        </span>
      </Show>
    </button>
  );
}

/** Props for {@link IconButton}. `ariaLabel` is required — an icon alone has no name. */
export type IconButtonProps = Omit<ButtonProps, 'iconOnly' | 'children'> & {
  icon: JSX.Element;
  ariaLabel: string;
};

/**
 * Square icon-only button on the compact kit button.
 *
 * @param props - Icon, required accessible label, and button state/props.
 * @returns A `<button class="sc-btn sc-btn-icon">`.
 */
export function IconButton(props: IconButtonProps): JSX.Element {
  return <Button {...props} iconOnly icon={props.icon} ariaLabel={props.ariaLabel} />;
}

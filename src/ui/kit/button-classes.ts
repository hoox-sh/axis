// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Pure class builder for the compact kit button (`.sc-btn`).
 *
 * Kept outside the TSX component so tests can pin the variant/size/state
 * contract without a DOM.
 *
 * @module ui/kit/button-classes
 */

/** Semantic role of a compact kit button. */
export type ButtonVariant = 'default' | 'primary' | 'ghost' | 'danger';

/** Footprint preset of a compact kit button. */
export type ButtonSize = 'sm' | 'md';

/** Inputs to {@link buttonClass}. */
export type ButtonClassOptions = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Square icon-only cell (`.sc-btn-icon`). */
  iconOnly?: boolean;
  /** Pressed / selected state. */
  active?: boolean;
  /** Busy state (keeps footprint stable). */
  loading?: boolean;
  /** Extra caller classes appended last. */
  class?: string;
};

/**
 * Build the `.sc-btn` class list for a kit button.
 *
 * @param options - Variant, size, and state flags.
 * @returns Space-separated class names, always rooted at `sc-btn`.
 */
export function buttonClass(options: ButtonClassOptions = {}): string {
  const variant = options.variant ?? 'default';
  const size = options.size ?? 'md';
  return [
    'sc-btn',
    variant === 'primary'
      ? 'sc-btn-primary'
      : variant === 'ghost'
        ? 'sc-btn-ghost'
        : variant === 'danger'
          ? 'sc-btn-danger'
          : '',
    size === 'sm' ? 'sc-btn-sm' : '',
    options.iconOnly ? 'sc-btn-icon' : '',
    options.active ? 'is-active' : '',
    options.loading ? 'is-loading' : '',
    options.class ?? '',
  ]
    .filter(Boolean)
    .join(' ');
}

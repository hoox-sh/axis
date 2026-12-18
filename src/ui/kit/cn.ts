// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * The kit's single class-merge helper.
 *
 * `clsx` handles conditionals/arrays; `tailwind-merge` resolves conflicting
 * Tailwind utilities so a caller's `class` always wins over a component
 * default. Keep this the only class-merge helper in the kit.
 *
 * @module ui/kit/cn
 */

import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merge conditional class inputs and resolve Tailwind conflicts.
 *
 * @param inputs - Class strings, arrays, objects, or falsy values.
 * @returns The merged class string.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

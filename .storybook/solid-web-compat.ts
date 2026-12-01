/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Storybook-only bridge for dependencies compiled against Solid 1.x.
 *
 * `lucide-solid`'s prebuilt ESM icons import `createComponent` and
 * `mergeProps` from `solid-js/web`. Storybook aliases the package to that
 * prebuilt barrel to avoid transforming ~1,600 raw `.jsx` modules, so this
 * module supplies the two symbols from Solid 2.0's core (`merge` is the
 * renamed `mergeProps`). The app build uses the package's `.jsx` source and
 * never hits this path.
 */

export { createComponent, merge as mergeProps } from 'solid-js';

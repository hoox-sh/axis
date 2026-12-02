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
 * One lazy panel's own loading boundary.
 *
 * The app shell wraps every lazy panel separately: a pending chunk renders
 * `null` here instead of blanking its siblings. Keep the fallback empty so a
 * late chunk never introduces layout shift; the panel's dock slot is already
 * reserved by its shell.
 *
 * @module ui/panels/PanelBoundary
 */

import { Loading, type ParentProps } from 'solid-js';
import type { JSX } from '@solidjs/web';

/** Empty fallback boundary for a single lazy panel. */
export function PanelBoundary(props: ParentProps): JSX.Element {
  return <Loading fallback={null}>{props.children}</Loading>;
}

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
 * Shipped pynescript wheel version — single source of truth.
 *
 * Keep in sync with the vendored wheel (`vendor/`, `public/vendor/`) and
 * `scripts/sync-pyne-wheel.sh`. Consumed by the About modal (display), the
 * engine prefetch list, and the Pyodide worker (wheel URL) so the displayed
 * version can never drift from the bundled wheel.
 */
export const PYNE_VERSION = '0.7.6';
export const PYNE_WHEEL_FILE = `pynescript-${PYNE_VERSION}-py3-none-any.whl`;

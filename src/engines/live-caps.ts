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
 * Reactive engine capabilities for the Scripts panel chip.
 *
 * Solid 2.0 async memo: the first read is `undefined` (`loadingValue`), an
 * engine switch keeps the previous capabilities visible while the next probe
 * is in flight (`isPending`), and a failed probe resolves to the catalog's
 * defaults — `getEngineCapabilities` never rejects, so no error surface is
 * needed here.
 *
 * @module engines/live-caps
 */

import { createMemo, isPending } from 'solid-js';

import type { EngineCapabilities } from '../plugins/types';
import { getEngineCapabilities } from './catalog';

/** Engine-capability accessors consumed by {@link IndicatorPanel}. */
export interface LiveCaps {
  /** Latest capabilities, or `undefined` during the first probe. */
  caps: () => EngineCapabilities | undefined;
  /** True while an engine switch is being probed. */
  pending: () => boolean;
}

/**
 * @param engineId - Reactive engine id (`''` falls back to the catalog default).
 * @param load - Capability probe; injectable for tests.
 */
export function createLiveCaps(
  engineId: () => string,
  load: (id?: string) => Promise<EngineCapabilities> = getEngineCapabilities,
): LiveCaps {
  const caps = createMemo<EngineCapabilities | undefined>(() => load(engineId() || undefined), {
    loadingValue: undefined,
  });
  return { caps, pending: createMemo(() => isPending(caps)) };
}

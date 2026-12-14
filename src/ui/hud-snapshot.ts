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
 * Reactive {@link HudSnapshot} for the current engine selection + telemetry.
 *
 * The scanline inspectors and the telemetry deck both derive the same
 * engine facts (product, runtime, exec mode, hop, endpoint) — one hook so
 * the two surfaces cannot drift.
 *
 * @module ui/hud-snapshot
 */

import { createMemo } from 'solid-js';
import { store } from '../store';
import { deriveHud, type HudSnapshot } from './hud-model';
import { getActiveEngineConfig } from '../plugins/active';

/** Memoized HUD snapshot — engine plugin, endpoint and live telemetry. */
export function useHudSnapshot(): () => HudSnapshot {
  return createMemo(() => {
    const engineId = store.engine || store.activePlugins?.engine || 'server';
    const cfg = getActiveEngineConfig();
    const tel = store.telemetry?.engine;
    return deriveHud({
      engineId,
      endpoint: store.endpoint || '',
      modeRaw: cfg['mode'],
      preferWs: cfg['preferWs'] !== false,
      engineTransport: tel?.transport,
      engineState: tel?.state,
      latencyMs: tel?.latencyMs ?? store.lastRunMs,
      detail: tel?.detail,
      error: tel?.error,
    });
  });
}

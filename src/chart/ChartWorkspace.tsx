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
 * Multi-chart workspace — grid of {@link ChartHost} slots driven by
 * `store.chartLayout` (1 / 2H / 2V / 4 / 6 / 8). Active slot gets drawings/HUD tools.
 *
 * @module chart/ChartWorkspace
 */

import { type Component, For, Show, createTrackedEffect, onSettled } from 'solid-js';
import { store, setActiveChartSlot } from '../store';
import { gridClassForMode } from './layout';
import { ChartHost } from './ChartHost';
import { setActiveSlotId } from './chart-registry';
import { hydrateSiblingSlots } from './hydrate-slots';
import { BarReplayControls } from '../ui/BarReplayControls';
import { onchainManagerState } from '../onchain/manager';
import { isPhoneViewport } from '../ui/responsive';

/** Root chart area for the main app shell (replaces bare ChartHost). */
export const ChartWorkspace: Component = (): JSX.Element => {
  // Keep registry active id aligned with store (boot + external loads)
  createTrackedEffect(() => {
    const id = store.chartLayout?.activeId;
    if (id) setActiveSlotId(id);
  });

  // A persisted multi-chart layout restores symbols but not the in-memory
  // slot bars: load every sibling cell up front so the whole grid paints,
  // instead of waiting for the user to focus each cell. Phones render one
  // cell at a time, so fetching the hidden ones would only waste data.
  onSettled(() => {
    if (!isPhoneViewport()) void hydrateSiblingSlots();
  });

  const mode = () => store.chartLayout?.mode || '1';
  // Mobile: force a single chart regardless of layout mode — other slots stay
  // preserved in store and can be re-activated via the slot switcher chip.
  const effMode = () => (isPhoneViewport() ? '1' : mode());
  const slots = () => store.chartLayout?.slots || [];
  const visibleSlots = () =>
    isPhoneViewport() ? slots().filter((s) => s.id === activeId()) : slots();
  const activeId = () => store.chartLayout?.activeId;
  /** Attached on-chain series count (price-pane overlays; subtle chrome only). */
  const onchainCount = () => onchainManagerState.series?.length ?? 0;

  const chartOnly = () => !!store.presentation?.chartOnly;

  return (
    <div
      class="flex-1 min-h-0 min-w-0 relative flex flex-col"
      data-axis-chart-workspace-wrap
      data-chart-only={chartOnly() ? '1' : '0'}
    >
      <div
        class={`flex-1 min-h-0 min-w-0 grid gap-px bg-[var(--color-border)] ${gridClassForMode(effMode())}`}
        data-axis-chart-workspace
        data-layout-mode={effMode()}
      >
        <For each={visibleSlots()}>
          {(slot) => {
            // Stable per-slot host: Solid reuses by list index; slot.id is the
            // PaneManager key. Layout mode changes that keep the same slot id
            // must not remount LWC (ChartHost only mounts once per host instance).
            const isActive = () => activeId() === slot.id;
            const slotTitle = () => {
              const n = onchainCount();
              const base = `${slot.symbol} · ${slot.interval}`;
              return n > 0 ? `${base} · onchain:${n}` : base;
            };
            return (
              <div
                class={`min-h-0 min-w-0 flex flex-col relative overflow-hidden bg-bg-base ${
                  visibleSlots().length > 1 && isActive()
                    ? 'shadow-[inset_2px_0_0_0_var(--color-accent)]'
                    : ''
                }`}
                data-chart-slot={slot.id}
                data-active={isActive() ? '1' : '0'}
                onPointerDown={() => {
                  if (!isActive()) {
                    try {
                      setActiveChartSlot(slot.id);
                    } catch {
                      /* store update must not kill workspace */
                    }
                  }
                }}
              >
                {/* Market title — sole top-left identity chip.
                    Price pane script badges sit on the same top row, offset right
                    of the drawing rail (see index.css). Bare "PRICE" suppressed.
                    When on-chain series are attached, append subtle · onchain:N. */}
                <div
                  class="absolute top-1 left-1.5 z-[32] pointer-events-none max-w-[min(100%-3rem,20rem)]"
                  data-axis-slot-badge
                >
                  <span
                    class={`axis-slot-badge tabular-nums !shadow-none ${
                      isActive()
                        ? 'is-active !bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)]'
                        : '!bg-transparent'
                    }`}
                    title={slotTitle()}
                  >
                    {slot.symbol}
                    <span class="axis-slot-tf">{slot.interval}</span>
                    <Show when={onchainCount() > 0}>
                      <span
                        class="axis-slot-onchain"
                        data-testid="axis-slot-onchain-count"
                        data-onchain-count={String(onchainCount())}
                      >
                        · onchain:{onchainCount()}
                      </span>
                    </Show>
                  </span>
                </div>
                <ChartHost
                  slotId={slot.id}
                  active={isActive()}
                  symbol={slot.symbol}
                  interval={slot.interval}
                />
              </div>
            );
          }}
        </For>
      </div>
      {/* Mobile slot switcher — multi-chart layouts collapse to one chart on
          phones; this chip row re-activates the hidden slots. */}
      <Show when={isPhoneViewport() && slots().length > 1}>
        <div class="axis-mobile-slot-switch" data-testid="axis-mobile-slot-switch">
          <For each={slots()}>
            {(slot) => (
              <button
                type="button"
                class={`axis-slot-badge ${activeId() === slot.id ? 'is-active' : ''}`}
                aria-pressed={(activeId() === slot.id) ? 'true' : 'false'}
                data-testid={`axis-mobile-slot-${slot.id}`}
                onClick={() => {
                  try {
                    setActiveChartSlot(slot.id);
                  } catch {
                    /* store update must not kill workspace */
                  }
                }}
              >
                {slot.symbol}
                <span class="axis-slot-tf">{slot.interval}</span>
              </button>
            )}
          </For>
        </div>
      </Show>
      {/* Shared replay strip — only paints when a session is active */}
      <BarReplayControls />
    </div>
  );
};

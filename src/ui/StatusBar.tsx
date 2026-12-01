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
 * Bottom instrument **scanline** + expandable telemetry deck.
 *
 * The scanline is always one fixed row: Live / Last / Compose chips on the
 * left, the app status message, the closed-trade figure, then bars · Dataset ·
 * Scripts / Panes and the telemetry chevron on the right. Chip density follows
 * `telemetry.hud.compact` / `telemetry.hud.diagnostics` (see ConnectionHud).
 *
 * The chevron expands a **deck above the row** — the same drawer grammar as
 * the System Logs strip: header row stays visible, body scrolls, viewport
 * clamped. The deck (`store.statusPanel.open`) carries the measured signal
 * path, run / paint latency, data depth and last-run / strategy cards.
 * Inspectors still open by click or keyboard only — never hover.
 *
 * Visibility of the whole strip is gated by panel chrome `statusbar`.
 *
 * @module ui/StatusBar
 */

import { type Component, Show, createMemo, createSignal, untrack } from 'solid-js';
import {
  store,
  isPanelOpen,
  setStore,
  persist,
  setStatusDeckOpen,
  toggleStatusDeck,
  clampRollingWindowBars,
  ROLLING_WINDOW_MIN,
  ROLLING_WINDOW_MAX,
} from '../store';
import { Icons } from './icons';
import type { RunResult } from '../indicators/runner';
import { buildStrategyReport, formatMoney } from '../results/strategy';
import { windowAxisFromMeta } from '../results/window-axis';
import { barPlane } from '../stores/bars';
import { ConnectionHud } from './ConnectionHud';
import { HooxLoader } from './HooxLoader';
import { formatBarCount } from './bar-count';
import { openStudioPage } from './studio/open-studio';
import { TelemetryDeck } from './status/TelemetryDeck';
import { overallHealth } from './status/status-metrics';
import { useDatasetBarCount } from './status/use-dataset-bars';

const STATUS_COLORS: Record<string, string> = {
  ready: 'text-accent-2',
  loading: 'text-orange',
  running: 'text-accent',
  error: 'text-red',
  connected: 'text-accent-2',
  disconnected: 'text-text-faint',
};

/** Fixed footer chrome under the workspace (when Status pane is open). */
export const StatusBar: Component = (): JSX.Element => {
  const datasetBars = useDatasetBarCount();
  const color = () => STATUS_COLORS[store.status] || 'text-text-dim';
  const [editingChart, setEditingChart] = createSignal(false);
  const [draft, setDraft] = createSignal('');
  let inputEl: HTMLInputElement | undefined;

  /** Deck open state — independent of chip density (`hud.compact`). */
  const expanded = () => !!store.statusPanel?.open;
  /** Compact chip set vs raw engine/path/source/stream/storage chips. */
  const compact = () => !!store.telemetry?.hud?.compact;
  /** One dot for the whole footer: worst plane + app status. */
  const health = createMemo(() => overallHealth(store.telemetry, store.status));

  const statusMessageVisible = () =>
    store.status === 'error' ||
    store.status === 'loading' ||
    store.status === 'running' ||
    (store.status === 'ready' && !!store.statusMessage);

  const scriptLabel = () => {
    const n = store.scripts.length;
    return `${n} Script${n === 1 ? '' : 's'}`;
  };
  const paneLabel = () => {
    const n = store.panes.length;
    return `${n} Pane${n === 1 ? '' : 's'}`;
  };

  const beginEdit = () => {
    setDraft(String(barPlane.length));
    setEditingChart(true);
    queueMicrotask(() => inputEl?.select());
  };

  const commitEdit = () => {
    if (!editingChart()) return;
    setEditingChart(false);
    const raw = Number(String(draft()).trim());
    if (!Number.isFinite(raw) || raw <= 0) return;
    const next = clampRollingWindowBars(Math.floor(raw));
    void (async () => {
      try {
        setStore('rollingWindowBars', next);
        persist();
        // Rolling-window change = new chart window = full reload.
        const { requestChartReload } = await import('../chart/reload');
        await requestChartReload('rolling-window');
      } catch {
        /* reload is best-effort */
      }
    })();
  };

  const strategySummary = createMemo(() => {
    const r = store.lastRun as RunResult | null;
    if (!r?.events?.length) return null;
    // Recompute on history reload / fill-mode prefs — not on every live tick path-update
    void store.chartDataGen;
    void store.strategyUi?.slippageNextOpen;
    const bars = untrack(() => store.bars);
    const rep = buildStrategyReport(r.events as never[], bars, {
      fillMode: store.strategyUi?.slippageNextOpen ? 'next_open' : 'close',
      // Window-relative `bar_index` belongs to the run that produced it.
      axis: windowAxisFromMeta(r.meta),
    });
    if (!rep.stats.trades) return null;
    return rep.stats;
  });

  return (
    <Show when={isPanelOpen('statusbar')}>
      <div
        class={["axis-statusbar-shell", { 'is-expanded': expanded() }]}
        data-expanded={expanded() ? '1' : '0'}
        data-testid="axis-statusbar-shell"
      >
        <Show when={expanded()}>
          <TelemetryDeck onClose={() => setStatusDeckOpen(false)} />
        </Show>

        <div
          class="axis-statusbar flex-shrink-0"
          data-testid="axis-statusbar"
          data-compact={compact() ? '1' : '0'}
          data-expanded={expanded() ? '1' : '0'}
          role="status"
        >
          <ConnectionHud />

          <Show when={statusMessageVisible()}>
            <span
              class={`axis-statusbar-message flex items-center gap-1 min-w-0 text-[11px] ${color()}`}
              data-testid="axis-status-message"
            >
              {(store.status === 'running' || store.status === 'loading') && (
                <HooxLoader size="xs" class="flex-shrink-0" />
              )}
              {store.status === 'error' && <Icons.alert class="text-red flex-shrink-0" />}
              <span class="truncate">{store.statusMessage}</span>
            </span>
          </Show>

          <span class="axis-statusbar-spacer" aria-hidden="true" />

          <Show when={strategySummary()}>
            {(stats) => (
              <span
                class={`axis-figure axis-statusbar-pnl text-[11px] font-mono tracking-tight tabular-nums flex-shrink-0 ${
                  stats().totalPnl >= 0 ? 'text-accent-2' : 'text-red'
                }`}
                title={`Closed trades from last run · ${stats().wins}W / ${stats().losses}L · max DD ${(
                  stats().maxDD * 100
                ).toFixed(1)}%`}
                data-testid="axis-statusbar-pnl"
              >
                {stats().trades} · {formatMoney(stats().totalPnl)}
              </span>
            )}
          </Show>

          <span
            class="axis-statusbar-counts axis-figure text-text-faint font-mono text-[11px] tracking-tight flex-shrink-0 tabular-nums inline-flex items-center gap-1.5"
            data-testid="axis-statusbar-counts"
          >
            <Show
              when={editingChart()}
              fallback={
                <button
                  type="button"
                  class="axis-statusbar-count hover:text-accent tabular-nums"
                  title={`Chart bars — click to edit display count (Rolling window, ${ROLLING_WINDOW_MIN}–${ROLLING_WINDOW_MAX})`}
                  data-testid="axis-statusbar-bars"
                  onClick={beginEdit}
                >
                  {barPlane.length.toLocaleString('en-US')} bars
                </button>
              }
            >
              <input
                ref={(el) => {
                  inputEl = el;
                }}
                type="number"
                class="sc-input h-5 w-20 px-1 py-0 text-[11px] font-mono tabular-nums"
                min={ROLLING_WINDOW_MIN}
                max={ROLLING_WINDOW_MAX}
                step={100}
                value={draft()}
                aria-label="Chart bars to display (Rolling window)"
                data-testid="axis-statusbar-bars-input"
                onInput={(e) => setDraft(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitEdit();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setEditingChart(false);
                  }
                }}
                onBlur={() => commitEdit()}
              />
            </Show>
            <span class="axis-statusbar-count-sep" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              class="axis-statusbar-count hover:text-accent tabular-nums"
              title="Bars in the Data Source Manager dataset — click to open the studio Data page"
              data-testid="axis-statusbar-dataset"
              onClick={() => openStudioPage('data')}
            >
              {formatBarCount(Math.max(datasetBars(), barPlane.length))} Dataset
            </button>
            <span class="axis-statusbar-count-sep" aria-hidden="true">
              ·
            </span>
            <span class="axis-statusbar-count" data-testid="axis-statusbar-scripts">
              {scriptLabel()}
            </span>
            <span class="axis-statusbar-count-sep" aria-hidden="true">
              /
            </span>
            <span class="axis-statusbar-count" data-testid="axis-statusbar-panes">
              {paneLabel()}
            </span>
          </span>

          <button
            type="button"
            class="axis-statusbar-expand"
            data-testid="axis-statusbar-expand"
            aria-expanded={(expanded()) ? 'true' : 'false'}
            aria-controls={expanded() ? 'axis-telemetry-deck' : undefined}
            aria-label={expanded() ? 'Collapse telemetry deck' : 'Expand telemetry deck'}
            title={
              expanded()
                ? 'Collapse telemetry (signal path · latency · data depth · last run)'
                : 'Expand telemetry (signal path · latency · data depth · last run)'
            }
            onClick={toggleStatusDeck}
          >
            <span class="axis-statusbar-health" data-state={health()} aria-hidden="true" />
            <span class="axis-statusbar-expand-label">Telemetry</span>
            <Show when={expanded()} fallback={<Icons.chevronUp size={12} aria-hidden="true" />}>
              <Icons.chevronDown size={12} aria-hidden="true" />
            </Show>
          </button>
        </div>
      </div>
    </Show>
  );
};

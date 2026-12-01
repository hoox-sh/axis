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
 * Solid **chart host** — mounts {@link PaneManager} for one layout slot.
 *
 * Used by {@link ChartWorkspace} (one instance per grid cell). Active slot
 * owns drawings + scale controls; inactive slots are view-only price/volume.
 *
 * @module chart/ChartHost
 */

import { type Component, Show, createMemo, createSignal, onCleanup, untrack, createTrackedEffect, onSettled } from 'solid-js';
import { chartDebug } from '../debug';
import { PaneManager } from './pane-manager';
import type { ChartType } from './chart-type';
import { applyLabelPrefsToChart } from './label-prefs';
import { ChartContextMenu } from './ChartContextMenu';
import { DrawingToolbar } from './DrawingToolbar';
import { PyneTableHud } from './PyneTableHud';
import { ChartScaleControls } from './ChartScaleControls';
import { ChartSettingsPanel } from '../ui/ChartSettingsPanel';
import { chartSettingsOpen, setChartSettingsOpen } from '../ui/chart-settings-state';
import { OnchainLegend } from '../ui/OnchainLegend';
import { VolumeProfileOverlay } from '../ui/VolumeProfileOverlay';
import { FootprintOverlay } from '../ui/FootprintOverlay';
import {
  store,
  setCrosshair,
  setCompareBars,
  setCompareLoadState,
  clearCompareBars,
  setDataSourcePanelOpen,
} from '../store';
import { loadSymbolData } from '../data/load-symbol';
import { HooxLoader } from '../ui/HooxLoader';
import { getChartReadiness, isChartReadinessBlocking } from './readiness';
import {
  DATA_PLANE_DOCS_URL,
  classifyDataPlaneNotice,
  type DataPlaneActionId,
} from '../ui/data-plane-notice';
import { barIndexAtTimeBinary, createRafCoalescer } from './heavy-data';
import {
  getManager,
  setManager,
  getDrawingLayer,
  setDrawingLayer,
  setDataToChart,
  applyDebugPinsToChart,
  clearScriptPaneLayers,
} from './manager-access';
import {
  getSlotBars,
  getSlotChartDataGen,
  getSlotManager,
  getActiveSlotId,
  setActiveSlotId,
  setSlotBars,
  setSlotManager,
  disposeSlotChart,
} from './chart-registry';
import { getVisibleBars, isReplayActive } from './bar-replay';
import { applyCompareOverlay, clearCompareOverlay, fetchCompareBars } from './compare-overlay';
import {
  applyOnchainOverlays,
  clearOnchainOverlays,
  type OnchainLineSpec,
} from './onchain-overlay';
import { applyOnchainEventMarkers, clearOnchainEventMarkers } from './onchain-events';
import { onchainManagerState } from '../onchain/manager';
import { seriesSeriesKey } from '../onchain/keys';
import { PLOT_PALETTE, RIGHT_PRICE_SCALE_WIDTH } from './series-factory';

import { reportUiError } from '../ui/boot-errors';
import { FirstRunHint } from '../ui/FirstRunHint';
import { pinChartSlot, unpinChartSlot } from '../streams/stream-live';
import './chart-chrome.css';
import { cleanupCollector } from '../store/cleanup-collector';

export {
  getManager,
  getDrawingLayer,
  setDataToChart,
  getActiveDrawingLayer,
  applyDebugPinsToChart,
  jumpToDebugPin,
} from './manager-access';

/** Helpers for consumers that need the scrubbed OHLCV prefix. */
export {
  getVisibleBars,
  isReplayActive,
  getReplayState,
  startReplaySession,
  stopReplaySession,
} from './bar-replay';

/** Bars to paint — full history, or prefix when bar replay is active. */
function barsForPaint(full: typeof store.bars) {
  return isReplayActive() ? getVisibleBars(full) : full;
}

/** Props for {@link ChartHost}: the multi-chart slot this cell renders and the series it shows. */
export interface ChartHostProps {
  /** Multi-chart slot id (unique PaneManager host key). */
  slotId?: string;
  /** Whether this slot is the active (focused) chart. */
  active?: boolean;
  symbol?: string;
  interval?: string;
}

/** Paint path that never throws into Solid effects. */
function safePaint(
  bars: typeof store.bars,
  opts: {
    fit?: boolean;
    clearMarkers?: boolean;
    clearScriptState?: boolean;
    manager?: PaneManager;
    slotId?: string;
    chartType?: ChartType;
  },
  context: string,
) {
  try {
    setDataToChart(bars, opts);
  } catch (err: unknown) {
    // setDataToChart already reports; keep a belt-and-suspenders boundary
    reportUiError(err, { source: 'chart', context, status: true });
  }
}

/** One chart cell: multi-pane LWC + optional drawing chrome when active. */
export const ChartHost: Component<ChartHostProps> = (props): JSX.Element => {
  let hostEl: HTMLElement | undefined;
  let panesEl: HTMLDivElement | undefined;
  const [contextHost, setContextHost] = createSignal<HTMLElement | undefined>(undefined);
  let localManager: PaneManager | undefined;
  /** HP-3: stacked GPU candle overlay disposer (active slot only). */

  /** False after host teardown — drops late rAF / RO callbacks. */
  let alive = true;
  /** Coalesced reflow handles (cancelled on unmount). */
  let reflowRaf = 0;
  /** Coalesce LWC crosshair → store (Data Window) to one update per frame. */
  const crosshairRaf = createRafCoalescer();
  /**
   * Reactive view of whether the user is currently panning/zooming the chart.
   * `manager.isRanging()` is imperative, so we poll it only when the host is
   * active. Overlay effects read this signal to suppress full series rewrites
   * during gestures and flush the latest state once the gesture ends.
   */
  const [isRanging, setIsRanging] = createSignal(false);

  const slotId = () => props.slotId || 'main';
  const isActive = () => props.active !== false;

  const scheduleReflow = () => {
    if (!alive) return;
    // Coalesce resize storms (panel chrome, RO, window) into one rAF tick.
    // Pane-manager ResizeObservers own per-chart sizing on the same tick, so
    // this stays a safety net — one frame, not two, so layers converge.
    if (reflowRaf) return;
    reflowRaf = requestAnimationFrame(() => {
      reflowRaf = 0;
      if (!alive) return;
      try {
        // Prefer the instance this host owns — avoids resizing a recreated
        // slot manager after unmount, and skips disposed globals.
        (localManager || getSlotManager(slotId()) || getManager())?.resizeAll();
      } catch (err: unknown) {
        reportUiError(err, {
          source: 'chart',
          context: 'Chart reflow failed',
          status: false,
          throttleMs: 5000,
        });
      }
    });
  };

  const cancelReflow = () => {
    if (reflowRaf) {
      cancelAnimationFrame(reflowRaf);
      reflowRaf = 0;
    }
  };

  const bars = createMemo(() => {
    const id = slotId();
    // Active slot mirrors store.bars for live ticks / runner
    if (isActive() && store.bars.length) return store.bars;
    return getSlotBars(id);
  });

  /**
   * Full-chart splash: generation readiness blocks even when bars exist (symbol
   * change must not flash the previous series). Empty-chart notices stay for
   * idle / error when readiness is already ready.
   */
  const bootHint = createMemo(() => {
    if (isActive() && isChartReadinessBlocking()) {
      const r = getChartReadiness();
      return {
        title: r.title || (r.phase === 'error' ? 'Chart failed to load' : 'Loading market data'),
        sentence: r.sentence || '',
        action: null as DataPlaneActionId | null,
        actionLabel: '',
        loading: r.phase !== 'error',
      };
    }
    if (bars().length > 0) return null;
    if (isActive() && (store.status === 'loading' || store.status === 'running')) {
      return {
        title: store.status === 'running' ? 'Running' : 'Loading market data',
        sentence: '',
        action: null as DataPlaneActionId | null,
        actionLabel: '',
        loading: true,
      };
    }
    if (!isActive()) {
      return {
        title: 'Empty chart',
        sentence: 'Focus this chart to load it.',
        action: null as DataPlaneActionId | null,
        actionLabel: '',
        loading: false,
      };
    }
    const notice = classifyDataPlaneNotice({
      status: store.status,
      message: store.statusMessage,
      symbol: props.symbol || store.symbol,
      interval: props.interval || store.interval,
    });
    return { ...notice, loading: false };
  });

  const chartInteractive = createMemo(() => bars().length > 0 && !isChartReadinessBlocking());

  const runNoticeAction = (action: DataPlaneActionId) => {
    const sym = props.symbol || store.symbol;
    const iv = props.interval || store.interval;
    if (action === 'open-data') {
      setDataSourcePanelOpen(true);
      return;
    }
    if (action === 'docs') {
      window.open(DATA_PLANE_DOCS_URL, '_blank', 'noopener,noreferrer');
      return;
    }
    void loadSymbolData(sym, iv, store.source);
  };

  onSettled(() => {
    const cleanups = cleanupCollector();
    if (!panesEl) return () => cleanups.dispose();
    const id = slotId();
    pinChartSlot(id);
    alive = true;
    if (isActive()) setActiveSlotId(id);

    let manager: PaneManager;
    try {
      manager = new PaneManager(panesEl, id === 'main' ? '' : id);
    } catch (err: unknown) {
      reportUiError(err, {
        source: 'chart',
        context: 'Chart mount failed',
        status: true,
      });
      return () => cleanups.dispose();
    }
    localManager = manager;
    setSlotManager(id, manager);
    if (isActive()) setManager(manager, id);
    chartDebug('host.mount', {
      slot: id,
      active: isActive(),
      panes: store.panes.length,
      bars: getSlotBars(id).length,
      symbol: props.symbol || store.symbol,
      interval: props.interval || store.interval,
    });

    for (const pane of store.panes) {
      try {
        manager.createPane(pane.id, pane.type, pane.label || pane.type, pane.height || undefined);
      } catch (err: unknown) {
        reportUiError(err, {
          source: 'chart',
          context: `Pane create failed (${pane.id})`,
          status: false,
        });
      }
    }
    // Apply persisted right-scale + series-name label prefs (chart [$] / [N])
    applyLabelPrefsToChart(manager);
    // Seed theme tokens onto newly created pane charts / host backgrounds
    try {
      manager.applyChartTheme?.();
    } catch {
      /* theme optional */
    }
    try {
      manager.syncTimeScales();
    } catch {
      /* sync optional */
    }
    try {
      manager.syncCrosshair((data) => {
        if (!alive || !isActive()) return;
        const t =
          data?.time != null && Number.isFinite(Number(data.time)) ? Number(data.time) : null;
        // Pointer left the chart: clear immediately so Data Window falls back
        if (t == null) {
          crosshairRaf.cancel();
          setCrosshair(null, null);
          return;
        }
        crosshairRaf.schedule(() => {
          if (!alive || !isActive()) return;
          const bl = bars();
          const barIndex = bl.length > 0 ? barIndexAtTimeBinary(bl, t) : null;
          setCrosshair(t, barIndex != null && barIndex >= 0 ? barIndex : null);
        });
      });
    } catch (err: unknown) {
      reportUiError(err, {
        source: 'chart',
        context: 'Crosshair sync failed',
        status: false,
      });
    }

    const existing = getSlotBars(id);
    if (existing.length) {
      if (isActive()) safePaint(existing, { fit: true }, 'Initial chart paint');
      else if (alive) {
        // Inactive: paint this manager without making it getManager().
        safePaint(
          existing,
          {
            fit: true,
            manager,
            slotId: id,
            chartType: store.chartLayout?.slots.find((s) => s.id === id)?.chartType,
          },
          'Inactive slot paint',
        );
      }
    } else if (isActive() && store.bars.length) {
      safePaint(store.bars, { fit: true }, 'Initial chart paint');
      setSlotBars(id, store.bars, false);
    }

    // Inactive empty slots stay on the empty hint until
    // {@link hydrateEmptyChartSlots} (grid grow) or focus/`axis-slot-activate`
    // fills them. Do not call `loadSymbolData` here — it writes the ACTIVE plane.

    let ro: ResizeObserver | undefined;
    if (hostEl && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        if (alive) scheduleReflow();
      });
      ro.observe(hostEl);
    }
    const onWin = () => {
      if (alive) scheduleReflow();
    };
    window.addEventListener('resize', onWin);
    window.addEventListener('axis-chart-reflow', onWin);

    // Mirror the imperative ranging flag into a signal on the gesture itself.
    // A 100ms poll on every slot was ~10 wakes/s while idle. Pointer events
    // cover pan/zoom; a 1s safety net catches a flag set outside the host.
    const syncRanging = () => {
      if (!localManager) return;
      try {
        const next = localManager.isRanging();
        if (next !== isRanging()) setIsRanging(next);
      } catch {
        /* ignore */
      }
    };
    hostEl?.addEventListener('pointerdown', syncRanging);
    hostEl?.addEventListener('pointerup', syncRanging);
    hostEl?.addEventListener('pointercancel', syncRanging);
    const rangingTimer = setInterval(syncRanging, 1000);

    cleanups.add(() => {
      ro?.disconnect();
      window.removeEventListener('resize', onWin);
      window.removeEventListener('axis-chart-reflow', onWin);
      hostEl?.removeEventListener('pointerdown', syncRanging);
      hostEl?.removeEventListener('pointerup', syncRanging);
      hostEl?.removeEventListener('pointercancel', syncRanging);
      clearInterval(rangingTimer);
      setIsRanging(false);
    });
    return () => cleanups.dispose();
  });

  // When this slot becomes active, register its manager as the global target
  createTrackedEffect(() => {
    const id = slotId();
    const active = isActive();
    if (!active) return;
    setActiveSlotId(id);
    const m = localManager || getSlotManager(id);
    if (m) setManager(m, id);
  });

  // Full history reloads for active slot (store.chartDataGen)
  createTrackedEffect(() => {
    if (!alive || !isActive()) return;
    const gen = store.chartDataGen;
    void gen;
    // setDataToChart paints via getManager() — require active binding
    if (!getManager()) return;
    untrack(() => {
      if (!alive || !store.bars.length) return;
      // Rebind OHLCV only — do NOT clear script overlays here.
      // load-symbol / DSM already clear+paint+reapply; a second fit:true wipe
      // after reapply left empty panes / 1–2 bar leftovers.
      safePaint(
        barsForPaint(store.bars),
        {
          fit: !isReplayActive(),
          clearMarkers: false,
          clearScriptState: false,
        },
        'Chart data reload',
      );
      setSlotBars(slotId(), store.bars, false);
    });
  });

  // Inactive slots: paint whenever their runtime bars change (grid grow, boot
  // hydrate, slot live append). The **first** paint must fit — a hydrated cell
  // that was never focused has no prior range to keep — and must be allowed to
  // create the candle series (the pane is created empty, so a missing series
  // used to make this effect bail and the cell stayed blank until focused).
  createTrackedEffect(() => {
    if (!alive || isActive()) return;
    const id = slotId();
    void getSlotChartDataGen(id);
    const bl = getSlotBars(id);
    const slotType = store.chartLayout?.slots.find((s) => s.id === id)?.chartType;
    const m = localManager || getSlotManager(id);
    if (!m || !bl.length) return;
    untrack(() => {
      if (!alive) return;
      const firstPaint = !m.getPane('price')?.series['candle'];
      safePaint(
        bl,
        {
          fit: firstPaint,
          clearMarkers: false,
          manager: m,
          slotId: id,
          chartType: slotType,
        },
        firstPaint ? 'Inactive slot first paint' : 'Inactive slot re-paint',
      );
    });
  });

  createTrackedEffect(() => {
    if (!alive || !isActive()) return;
    const type = store.chartType;
    void type;
    if (!getManager()) return;
    untrack(() => {
      if (!alive || !store.bars.length) return;
      safePaint(barsForPaint(store.bars), { fit: false, clearMarkers: false }, 'Chart type paint');
    });
  });

  createTrackedEffect(() => {
    void store.panelChrome;
    void store.chartLayout?.mode;
    scheduleReflow();
  });

  // Chart theme (preset / overrides) + document theme → re-apply LWC options
  createTrackedEffect(() => {
    const ct = store.chartTheme;
    void ct?.presetId;
    void JSON.stringify(ct?.overrides || {});
    void store.theme;
    untrack(() => {
      try {
        localManager?.applyChartTheme?.();
      } catch {
        /* theme optional */
      }
    });
  });

  createTrackedEffect(() => {
    if (!isActive()) return;
    const tool = store.drawingTool;
    try {
      const layer = getDrawingLayer();
      // setTool no-ops when unchanged — safe to call; preserves multi-click drafts
      // (trendline second anchor, channel third, …) across store re-syncs.
      layer?.setTool(tool);
    } catch (err: unknown) {
      reportUiError(err, {
        source: 'chart',
        context: 'Drawing tool apply failed',
        status: false,
      });
    }
  });

  // Pane corner badges track applied scripts (settings / eye / re-run / remove)
  createTrackedEffect(() => {
    if (!isActive()) return;
    void store.scripts;
    void store.panes;
    const mgr = getManager() || localManager;
    if (!mgr) return;
    untrack(() => {
      try {
        mgr.refreshBadges?.();
      } catch (err: unknown) {
        reportUiError(err, {
          source: 'chart',
          context: 'Pane badge refresh failed',
          status: false,
        });
      }
    });
  });

  // Debug pins from last-run logs (bar_index / time) — markers on price series
  createTrackedEffect(() => {
    if (!isActive()) return;
    void store.debugPinsEnabled;
    void store.lastRun;
    void store.chartDataGen;
    void store.bars.length;
    if (!getManager()) return;
    untrack(() => {
      try {
        applyDebugPinsToChart();
      } catch (err: unknown) {
        // applyDebugPinsToChart already reports; boundary for unexpected throws
        reportUiError(err, {
          source: 'chart',
          context: 'Debug pins effect failed',
          status: false,
        });
      }
    });
  });

  // Compare / second-symbol overlay (active slot only — multi-chart safe)
  createTrackedEffect(() => {
    if (!alive || !isActive()) return;
    const enabled = store.compare?.enabled;
    const mode = store.compare?.mode ?? 'percent';
    const normalizeMain = !!store.compare?.normalizeMain;
    const compareSym = store.compare?.symbol || '';
    const compareBars = store.compare?.bars || [];
    void store.compare?.gen;
    void store.chartDataGen;
    void store.bars.length;
    void store.lastValueNamesVisible;

    void isRanging();
    const mgr = localManager || getManager();
    if (!mgr) return;

    untrack(() => {
      if (!alive) return;
      if (isRanging()) return;
      try {
        if (!enabled || !compareSym || !compareBars.length || !store.bars.length) {
          clearCompareOverlay(mgr);
          return;
        }
        // Bar replay paints only the scrubbed prefix — the compare overlay
        // must not show the compared symbol's future (it would extend the
        // shared time scale past the replayed candles).
        const mainBars = isReplayActive() ? getVisibleBars(store.bars) : store.bars;
        applyCompareOverlay(mgr, {
          mainBars,
          compareBars,
          symbol: compareSym,
          mode,
          normalizeMain,
        });
      } catch (err: unknown) {
        reportUiError(err, {
          source: 'chart',
          context: 'Compare overlay failed',
          status: true,
        });
      }
    });
  });

  // On-chain scalar overlays (active slot only — multi-chart safe)
  createTrackedEffect(() => {
    if (!alive || !isActive()) return;
    // Track series rows + nested fields so point/visibility updates re-paint
    const tracked = onchainManagerState.series.map((s, i) => ({
      id: s.id,
      label: s.label,
      visible: s.visible,
      points: s.points,
      // Prefer manager palette color; fall back by index if missing
      color: s.color || PLOT_PALETTE[i % PLOT_PALETTE.length] || '#939fff',
    }));
    void store.chartDataGen;
    void store.lastValueLabelsVisible;
    void store.lastValueNamesVisible;

    void isRanging();
    const mgr = localManager || getManager();
    if (!mgr) return;

    untrack(() => {
      if (!alive) return;
      if (isRanging()) return;
      try {
        const lines: OnchainLineSpec[] = [];
        for (const att of tracked) {
          if (!att || att.visible === false) continue;
          const points = att.points;
          if (!Array.isArray(points) || !points.length) continue;
          const id = String(att.id || '').trim();
          if (!id) continue;
          lines.push({
            key: seriesSeriesKey(id),
            title: String(att.label || id),
            color: String(att.color || ''),
            points,
            visible: true,
          });
        }
        if (!lines.length) {
          clearOnchainOverlays(mgr);
          return;
        }
        applyOnchainOverlays(mgr, lines);
      } catch (err: unknown) {
        reportUiError(err, {
          source: 'chart',
          context: 'On-chain overlay failed',
          status: true,
        });
      }
    });
  });

  // On-chain event markers (active slot only — dedicated host series, not candle)
  createTrackedEffect(() => {
    if (!alive || !isActive()) return;
    // Manager may expose `events` / `eventsLoading` (sibling agent). Track via cast
    // until typed on OnchainManagerState — reading keeps the effect live.
    const mgrState = onchainManagerState as typeof onchainManagerState & {
      events?: Array<{
        time: number;
        type?: string;
        title?: string;
        severity?: string;
        price?: number;
      }>;
      eventsLoading?: boolean;
      eventsVisible?: boolean;
    };
    const events = mgrState.events;
    const eventsVisible = mgrState.eventsVisible !== false;
    void mgrState.events;
    void mgrState.eventsLoading;
    void mgrState.eventsVisible;
    void store.chartDataGen;
    void store.bars.length;

    void isRanging();
    const mgr = localManager || getManager();
    if (!mgr) return;

    untrack(() => {
      if (!alive) return;
      if (isRanging()) return;
      try {
        if (!events?.length || !eventsVisible) {
          clearOnchainEventMarkers(mgr);
          return;
        }
        applyOnchainEventMarkers(mgr, events);
      } catch (err: unknown) {
        reportUiError(err, {
          source: 'chart',
          context: 'On-chain event markers failed',
          status: true,
        });
      }
    });
  });

  // Refetch compare when main interval/source/history reloads while enabled
  createTrackedEffect(() => {
    if (!alive || !isActive()) return;
    if (!store.compare?.enabled) return;
    const sym = (store.compare.symbol || '').trim().toUpperCase();
    if (!sym) return;
    const interval = store.interval;
    const source = store.source;
    void store.historyBars;
    void store.chartDataGen;

    let cancelled = false;

    untrack(() => {
      if (!alive || !store.bars.length) return;
      if (sym === store.symbol.toUpperCase()) return;
      setCompareLoadState({ loading: true, error: null });
      void fetchCompareBars(sym, interval, source)
        .then((bars) => {
          if (cancelled || !alive) return;
          if (!store.compare.enabled || store.compare.symbol.toUpperCase() !== sym) return;
          setCompareBars(bars);
        })
        .catch((err: unknown) => {
          if (cancelled || !alive) return;
          const msg = err instanceof Error ? err.message : String(err);
          setCompareLoadState({ loading: false, error: msg });
          clearCompareBars();
        });
    });
    return () => {
      cancelled = true;
    };
  });

  onCleanup(() => {
    const id = slotId();
    const owned = localManager;
    chartDebug('host.unmount', { slot: id });
    alive = false;
    cancelReflow();
    crosshairRaf.cancel();
    try {
      unpinChartSlot(id);
    } catch {
      /* teardown must never break cleanup */
    }

    // Optional subsystems first (need live LWC charts).
    try {
      if (isActive() || getActiveSlotId() === id) {
        const layer = getDrawingLayer();
        if (layer) {
          try {
            layer.destroy();
          } catch {
            /* ignore */
          }
          setDrawingLayer(undefined, id);
        }
        // Script-only indicator layers hold RO + time-scale subs; drop with host
        try {
          clearScriptPaneLayers();
        } catch {
          /* ignore */
        }
      }
      try {
        clearCompareOverlay(owned);
      } catch {
        /* ignore */
      }
      try {
        clearOnchainOverlays(owned);
      } catch {
        /* ignore */
      }
    } catch {
      /* ignore */
    }

    // disposeSlotChart nulls the registry entry *before* calling dispose(), so
    // getSlotManager is already clean mid-teardown. Clear legacy/theme after.
    disposeSlotChart(id);
    // Drop getManager() module fallback when this host owned the active manager
    // (avoids zombie after activeSlotId is later cleared).
    if (getActiveSlotId() === id || isActive() || (owned != null && getManager() === owned)) {
      setManager(undefined, id);
    }
    localManager = undefined;
  });

  const chartAriaLabel = () => {
    const sym = props.symbol || store.symbol || 'chart';
    const iv = props.interval || store.interval || '';
    const n = bars().length;
    return n ? `Chart ${sym} ${iv}, ${n} bars` : `Chart ${sym} ${iv}, no data`;
  };

  return (
    <section
      ref={(el) => {
        hostEl = el;
        setContextHost(el);
      }}
      class="flex-1 flex flex-col min-h-0 min-w-0 relative bg-bg-base h-full"
      data-axis-chart-host
      data-slot={slotId()}
      data-active={isActive() ? '1' : '0'}
      aria-label={chartAriaLabel()}
    >
      <div
        ref={(el) => {
          panesEl = el;
        }}
        class="flex-1 flex flex-col min-h-0 min-w-0 w-full"
        data-axis-panes
      />
      <ChartContextMenu host={contextHost()} slotId={slotId()} />
      <Show when={isActive() && chartInteractive() && !store.presentation?.chartOnly}>
        <OnchainLegend />
      </Show>
      <Show when={isActive() && chartInteractive() && !store.presentation?.chartOnly}>
        <DrawingToolbar />
        <VolumeProfileOverlay />
        <FootprintOverlay />
        <ChartScaleControls />
        <Show when={chartSettingsOpen()}>
          <div
            class="absolute top-2 z-[16] pointer-events-auto"
            style={{ right: `${RIGHT_PRICE_SCALE_WIDTH + 8}px` }}
          >
            <ChartSettingsPanel open onClose={() => setChartSettingsOpen(false)} />
          </div>
        </Show>
      </Show>
      <Show when={isActive() && chartInteractive()}>
        <PyneTableHud />
      </Show>
      <Show when={isActive() && chartInteractive() && !store.presentation?.chartOnly}>
        <FirstRunHint />
      </Show>
      <Show when={bootHint()}>
        {(hint) => (
          <div
            class="axis-chart-boot"
            data-testid="axis-chart-boot"
            role="status"
            aria-live="polite"
            aria-busy={hint().loading ? 'true' : 'false'}
          >
            <Show when={hint().loading}>
              <div class="axis-chart-skel" aria-hidden="true" data-testid="axis-chart-skeleton">
                {[46, 72, 38, 88, 54, 66, 42, 80, 50, 70, 34, 60].map((h) => (
                  <span class="axis-chart-skel-bar" style={{ height: `${h}%` }} />
                ))}
              </div>
            </Show>
            <div class="axis-chart-boot-cluster !gap-2">
              <Show when={hint().loading}>
                <HooxLoader size={56} layout="icon" data-testid="axis-chart-boot-logo" />
              </Show>
              <Show when={!hint().loading}>
                <div
                  class="h-16 w-36 rounded-[var(--radius-panel)] border border-dashed border-[var(--color-border)]"
                  aria-hidden="true"
                  data-testid="axis-chart-empty-mark"
                />
              </Show>
              <div
                class="axis-chart-boot-title text-balance"
                data-tone={
                  (isActive() && store.status === 'error') || getChartReadiness().phase === 'error'
                    ? 'error'
                    : 'idle'
                }
              >
                {hint().title}
              </div>
              <Show when={hint().sentence}>
                <div class="axis-chart-boot-sub text-pretty max-w-[36ch]">{hint().sentence}</div>
              </Show>
              <Show when={hint().action} keyed>
                {(action) => (
                  <button
                    type="button"
                    class="sc-btn sc-btn-primary pointer-events-auto mt-2 min-h-11 px-4"
                    data-testid="axis-chart-notice-action"
                    onClick={() => runNoticeAction(action)}
                  >
                    {hint().actionLabel}
                  </button>
                )}
              </Show>
            </div>
          </div>
        )}
      </Show>
    </section>
  );
};

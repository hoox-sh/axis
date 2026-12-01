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
 * Imperative chart manager access without Solid UI imports.
 * Lets runner / streams / load-symbol work in unit tests without Lucide/Solid DOM.
 *
 * Also owns **drawing-layer wiring**: lazily creates {@link DrawingLayer} on the
 * price pane host (`#pane-price`) once the candle series exists, seeds it from
 * store prefs, and bridges layer callbacks back into the store.
 */

import type { PaneManager } from './pane-manager';
import { DrawingLayer } from './drawing-layer';
import { createPriceSeries, createVolumeSeries } from './series-factory';
import {
  mapBarsToPriceData,
  normalizeChartType,
  resetHeikinAshiCache,
  resetHaCacheHolder,
  lastBarDirection,
  type ChartType,
} from './chart-type';
import { heavyTimeScaleOptions, isHeavyBarLoad, isVeryHeavyBarLoad } from './heavy-data';
import { notePaintedCandleRange, filterValidCandleRows } from './series-sanitize';
import {
  formatPriceWithDecimals,
  priceFormatForDecimals,
  resolvePriceDecimals,
} from './price-precision';
import { store, setDrawings, setSelectedDrawingId, setDrawingTool, setCrosshair } from '../store';
import type { Bar, Drawing } from '../store/types';
import {
  debugPinsToMarkers,
  pinsFromLastRun,
  resolveDebugPinTarget,
  type DebugPin,
} from '../results/debug-pins';
import {
  getActiveManager,
  getActiveSlotId,
  getSlotDrawingLayer,
  setSlotDrawingLayer,
  setSlotManager,
} from './chart-registry';
import { reportUiError } from '../ui/boot-errors';
import { chartDebug } from '../debug';
import { resolvedPrefsForTool } from './drawings/tool-settings';
import { perfMeasureSync } from '../perf/telemetry';
import { rebaseLogicalRange } from './v1/invariants';
import {
  CHART_RIGHT_OFFSET,
  capChartRightOffset,
  showRecentLogicalRange,
  trimFutureOverhang,
} from './viewport';
import { getThemeManager } from '../theme';
import { drawingsForSymbol, mergeLayerDrawingsForSymbol } from './drawings/sync';

/**
 * User drawings visible on the active chart for the current symbol.
 * Includes untagged (legacy) drawings so pre-anchoring data still paints.
 */
export function visibleDrawingsForActiveSymbol(symbol: string = store.symbol): Drawing[] {
  return drawingsForSymbol(store.drawings, symbol, {
    includeUntagged: true,
  }) as Drawing[];
}

/**
 * Layer → store bridge: merge the layer’s list into the full multi-symbol store
 * so place/edit/clear on the active symbol never drops other symbols’ drawings.
 */
function onLayerDrawingsChange(list: Drawing[]) {
  const merged = mergeLayerDrawingsForSymbol(store.drawings, store.symbol, list, {
    includeUntagged: true,
  }) as Drawing[];
  setDrawings(merged);
}

/**
 * Full-history paint path: drop Pine script drawings, plot fills, and indicator
 * overlays so a symbol/interval change does not leave stale series on screen.
 * User drawings are re-synced separately (per-symbol filter).
 */
function clearChartScriptState(mgr: PaneManager, layer: DrawingLayer | undefined) {
  try {
    layer?.clearScriptDrawings?.();
  } catch {
    /* optional */
  }
  try {
    clearScriptPaneLayers();
  } catch {
    /* optional */
  }
  try {
    layer?.clearPlotFills?.();
  } catch {
    /* optional */
  }
  try {
    mgr.clearBarColors?.();
  } catch {
    /* optional */
  }
  try {
    mgr.clearShapeMarkers?.();
  } catch {
    /* optional */
  }
  try {
    mgr.clearTradeMarkers?.();
  } catch {
    /* optional */
  }
  try {
    if (typeof mgr.getAllPanes === 'function') {
      for (const p of mgr.getAllPanes()) {
        try {
          mgr.removeOverlays?.(p.id);
        } catch {
          /* ignore */
        }
      }
    } else {
      // Fallback when getAllPanes is missing (tests / older doubles)
      for (const id of ['price', 'volume', 'equity'] as const) {
        try {
          mgr.removeOverlays?.(id);
        } catch {
          /* ignore */
        }
      }
      for (const pane of store.panes || []) {
        if (!pane?.id) continue;
        try {
          mgr.removeOverlays?.(pane.id);
        } catch {
          /* ignore */
        }
      }
    }
  } catch {
    /* overlays optional */
  }
  try {
    mgr.hideEquityPane?.();
  } catch {
    /* equity optional */
  }
}

/**
 * Legacy module fallback when no multi-chart slot is active (unit tests).
 * Prefer active-slot registry via {@link getManager}.
 */
let manager: PaneManager | undefined;
let drawingLayer: DrawingLayer | undefined;
/** ThemeManager unregisters per chart slot (multi-chart safe). */
const priceSeriesThemeUnregs = new Map<string, () => void>();
/**
 * Full-history paint dedup, **per chart slot**.
 *
 * A single module-level signature skipped the second slot's paint whenever
 * the two slots happened to hold the same first/mid/last OHLCV — the slot
 * stayed blank. Keyed by the slot id so each chart has its own dedup state.
 */
const lastOhlcvPaintSig = new Map<string, string>();

function priceThemeKey(slotId?: string | null): string {
  return slotId || getActiveSlotId() || '__legacy__';
}

function clearPriceThemeUnreg(key: string): void {
  const unreg = priceSeriesThemeUnregs.get(key);
  if (!unreg) return;
  try {
    unreg();
  } catch {
    /* ignore */
  }
  priceSeriesThemeUnregs.delete(key);
}

/**
 * Active chart manager (multi-chart) or legacy singleton.
 * Never returns a disposed/stale legacy pointer while a multi-chart slot is
 * active — after slot teardown {@link getActiveManager} is undefined and we
 * must not fall through to a zombie `manager` ref.
 */
export function getManager(): PaneManager | undefined {
  const active = getActiveManager();
  if (active) return active;
  // Slot id set but manager already disposed (or not yet mounted)
  if (getActiveSlotId()) return undefined;
  return manager;
}

/**
 * Register the active chart manager and mirror it into the slot registry.
 *
 * @param m live PaneManager, or `undefined` on teardown
 * @param slotId slot to register under; defaults to the active slot id
 */
export function setManager(m: PaneManager | undefined, slotId?: string): void {
  const id = slotId || getActiveSlotId();
  if (id) setSlotManager(id, m);
  // Keep legacy pointer on active slot for tests / single-chart
  if (!id || id === getActiveSlotId()) {
    if (m === undefined && manager !== undefined) {
      // Active manager cleared — drop theme subscription so reapplyAll cannot
      // touch a series whose chart was removed.
      clearPriceThemeUnreg(priceThemeKey(id));
    }
    if (m !== manager) lastOhlcvPaintSig.delete(priceThemeKey(id));
    manager = m;
  }
}

/**
 * Imperative access to the price-pane drawing overlay (if created).
 * Prefers the active multi-chart registry entry; falls back to module ref
 * (ensureDrawingLayer race + unit tests without a slot id).
 */
export function getDrawingLayer(): DrawingLayer | undefined {
  const id = getActiveSlotId();
  if (id) return getSlotDrawingLayer(id) ?? drawingLayer;
  return drawingLayer;
}

/**
 * Script-only drawing layers for non-price panes (oscillator Y scale).
 * Keyed by pane id within the active chart slot.
 */
const scriptPaneLayers = new Map<string, DrawingLayer>();

/**
 * Ensure a script-only {@link DrawingLayer} on an indicator sub-pane so
 * `line.new` / labels use that pane’s price scale (overlay=false scripts).
 */
export function ensureScriptPaneLayer(paneId: string): DrawingLayer | undefined {
  if (!paneId || paneId === 'price' || paneId === 'volume') {
    return getDrawingLayer();
  }
  const mgr = getManager();
  if (!mgr) return scriptPaneLayers.get(paneId);
  const pane = mgr.getPane?.(paneId);
  if (!pane?.chart) return scriptPaneLayers.get(paneId);
  // Prefer first line overlay series as Y reference; fall back to any series
  const seriesMap = pane.series || {};
  const seriesKey =
    Object.keys(seriesMap).find((k) => k && !k.startsWith('_')) || Object.keys(seriesMap)[0];
  const series = seriesKey ? seriesMap[seriesKey] : undefined;
  const existing = scriptPaneLayers.get(paneId);
  if (existing) {
    // Refresh the Y reference + bar clock: overlay lines are replaced on every
    // full re-run (new series objects), so a cached layer would otherwise keep
    // projecting fills with a removed series scale and mislocate them.
    try {
      if (series) existing.setSeries(series as never);
      existing.setBarsProvider(() => store.bars as never);
    } catch {
      /* layer may be disposed */
    }
    return existing;
  }
  if (!series) return undefined;
  const paneElId = typeof mgr.paneDomId === 'function' ? mgr.paneDomId(paneId) : `pane-${paneId}`;
  const el = typeof document !== 'undefined' ? document.getElementById(paneElId) : null;
  if (!el || typeof document.createElementNS !== 'function') return undefined;
  try {
    const layer = new DrawingLayer(el, pane.chart, series as never, {
      scriptOnly: true,
    });
    layer.setHideDrawings(!!store.drawingUi?.hideDrawings);
    try {
      layer.setBarsProvider(() => store.bars as never);
    } catch {
      /* optional */
    }
    scriptPaneLayers.set(paneId, layer);
    return layer;
  } catch {
    return undefined;
  }
}

/** Hide/show user + Pine drawings on the price layer and every script pane. */
export function setHideDrawingsAll(on: boolean): void {
  getDrawingLayer()?.setHideDrawings(on);
  for (const layer of scriptPaneLayers.values()) {
    try {
      layer.setHideDrawings(on);
    } catch {
      /* disposed */
    }
  }
}

/** Drop script-only layers (history reload / pane destroy). */
export function clearScriptPaneLayers(): void {
  for (const layer of scriptPaneLayers.values()) {
    try {
      layer.destroy();
    } catch {
      /* ignore */
    }
  }
  scriptPaneLayers.clear();
}

/** Drop one script-only layer when its sub-pane is destroyed. */
export function clearScriptPaneLayer(paneId: string): void {
  if (!paneId) return;
  const layer = scriptPaneLayers.get(paneId);
  if (!layer) return;
  try {
    layer.destroy();
  } catch {
    /* ignore */
  }
  scriptPaneLayers.delete(paneId);
}

/** Replace or clear the module-local layer ref (e.g. on chart teardown). */
export function setDrawingLayer(layer: DrawingLayer | undefined, slotId?: string): void {
  const id = slotId || getActiveSlotId();
  if (id) setSlotDrawingLayer(id, layer);
  if (!id || id === getActiveSlotId()) {
    drawingLayer = layer;
  }
}

/**
 * Lazily construct {@link DrawingLayer} when chart infrastructure is ready.
 *
 * Preconditions (all required; silent no-op otherwise):
 * - `manager` set and price pane has a candle series
 * - DOM host `#pane-price` exists
 * - `document.createElementNS` available (skipped under minimal happy-dom)
 *
 * Wiring on create:
 * 1. Seed **symbol-filtered** user drawings + active tool from store
 * 2. `onChange` → {@link onLayerDrawingsChange} (merge into multi-symbol store)
 * 3. `barsProvider` → `store.bars` for magnet snap
 * 4. `symbolProvider` → `store.symbol` so new placements stamp `meta.symbol`
 * 5. Seed magnet / stay-in-mode / lock-all / hide + style prefs from store
 * 6. `onSelectionChange` → `setSelectedDrawingId` (toolbar style bar)
 * 7. `onToolChange` → `setDrawingTool` (layer auto-cursor after place when not stay-in-mode)
 *
 * Invoked from {@link setDataToChart} after OHLCV is applied so the overlay tracks reloads.
 */
function ensureDrawingLayer() {
  const mgr = getManager();
  if (!mgr || getDrawingLayer()) return;
  const pricePane = mgr.getPane('price');
  const candle = pricePane?.series['candle'];
  if (!pricePane || !candle) return;
  // Real PaneManager exposes paneDomId; test doubles often omit it.
  const paneElId = typeof mgr.paneDomId === 'function' ? mgr.paneDomId('price') : 'pane-price';
  const el = typeof document !== 'undefined' ? document.getElementById(paneElId) : null;
  if (!el) return;
  // happy-dom / minimal test envs may lack createElementNS
  if (typeof document.createElementNS !== 'function') return;

  try {
    const layer = new DrawingLayer(el, pricePane.chart, candle as never);
    // Geometry for the active symbol only (+ untagged legacy)
    layer.setDrawings(visibleDrawingsForActiveSymbol());
    layer.setTool(store.drawingTool);
    // Layer → store: merge per-symbol so other tickers keep their drawings
    layer.setOnChange((list) => onLayerDrawingsChange(list));
    // Magnet snap needs live OHLCV (weak/strong modes)
    layer.setBarsProvider(() => store.bars);
    // Anchor new placements to the active chart symbol
    layer.setSymbolProvider(() => store.symbol);
    // Interaction prefs (defaults match DrawingPrefs / DrawingUi when store partial)
    layer.setMagnet(store.drawingUi?.magnet ?? 'off');
    layer.setStayInMode(!!store.drawingUi?.stayInMode);
    layer.setLockAll(!!store.drawingUi?.lockAll);
    layer.setHideDrawings(!!store.drawingUi?.hideDrawings);
    const prefs = store.drawingPrefs;
    const toolPrefs = resolvedPrefsForTool(
      {
        color: prefs?.color ?? '#939fff',
        width: prefs?.width ?? 1.5,
        lineStyle: prefs?.lineStyle ?? 'solid',
        fillOpacity: prefs?.fillOpacity ?? 0.15,
        byKind: prefs?.byKind,
      },
      store.drawingTool,
    );
    layer.setStylePrefs({
      color: toolPrefs.color,
      width: toolPrefs.width,
      lineStyle: toolPrefs.lineStyle,
      fillOpacity: toolPrefs.fillOpacity,
      extendLeft: toolPrefs.extendLeft,
      extendRight: toolPrefs.extendRight,
      fontSize: toolPrefs.fontSize,
      showPrice: toolPrefs.showPrice,
      showPct: toolPrefs.showPct,
      showStats: toolPrefs.showStats,
      reverse: toolPrefs.reverse,
      arrowStart: toolPrefs.arrowStart,
      arrowEnd: toolPrefs.arrowEnd,
      rr: toolPrefs.rr,
      fibLevels: toolPrefs.fibLevels,
    });
    // Layer → store: selection + tool (toolbar style bar / afterPlace)
    layer.setOnSelectionChange((id) => setSelectedDrawingId(id));
    layer.setOnToolChange((tool) => setDrawingTool(tool));
    setDrawingLayer(layer);
  } catch {
    setDrawingLayer(undefined);
  }
}

/** Knobs for {@link setDataToChart}: fit, script-state clearing, and paint target. */
export type SetDataToChartOpts = {
  /** Reset viewport to fit all bars (full loads only; never live ticks). Default true. */
  fit?: boolean;
  /**
   * When true (default if `fit`), clear Pine overlays / script drawings before paint.
   * Set false on ChartHost chartDataGen rebinds so a second paint does not wipe
   * scripts that load-symbol already re-applied.
   */
  clearScriptState?: boolean;
  /** Clear trade markers before applying OHLCV. Default true for full loads. */
  clearMarkers?: boolean;
  /**
   * Paint this PaneManager without calling {@link setManager}. ChartHost
   * inactive 2h/2v/4 cells pass their own manager so the focused slot keeps
   * `getManager()`.
   */
  manager?: PaneManager;
  /** Paint-sig / theme key. Defaults to the active slot. */
  slotId?: string;
  /**
   * Chart type to paint. Defaults to `store.chartType` (the focused slot's).
   * Inactive cells pass their own slot type so a 4-grid with per-cell types
   * does not paint every cell as the focused one.
   */
  chartType?: ChartType;
};

/**
 * Fingerprint for full-history paint dedup.
 *
 * Samples evenly spaced OHLCV rows so a mid-history gap-fill correction
 * (same endpoints, changed middle) still repaints instead of hitting the
 * `skipSeries` fast path. One middle row was not enough: a correction
 * anywhere else in the window produced the same signature and the chart kept
 * the stale candle.
 */
export function ohlcvPaintSig(bars: Bar[], chartType: ChartType): string {
  const n = bars.length;
  if (!n) return `0|||${chartType}`;
  const fmt = (b: Bar | undefined): string =>
    b ? `${b.time}|${b.open}|${b.high}|${b.low}|${b.close}|${b.volume ?? ''}` : '';
  // Up to 9 probes: first, last and 7 evenly spaced interior rows.
  const probes: string[] = [];
  const count = Math.min(9, n);
  for (let i = 0; i < count; i++) {
    const idx = count === 1 ? 0 : Math.round((i * (n - 1)) / (count - 1));
    probes.push(fmt(bars[idx]));
  }
  return `${n}|${probes.join(';')}|${chartType}`;
}

/**
 * Apply price-scale decimal precision to the main price series (+ crosshair).
 * Mode from {@link store.priceScaleDecimals}; auto uses symbol + bars.
 */
export function applyPriceScaleDecimals(opts?: {
  bars?: typeof store.bars;
  symbol?: string;
  /** Paint this manager; defaults to the active slot. */
  manager?: PaneManager;
}): number {
  const mgr = opts?.manager ?? getManager();
  const pricePane = mgr?.getPane('price');
  const series = pricePane?.series['candle'];
  if (!series || !pricePane?.chart) return 2;

  const bars = opts?.bars ?? store.bars;
  const symbol = opts?.symbol ?? store.symbol;
  const decimals = resolvePriceDecimals(store.priceScaleDecimals, { bars, symbol });
  const fmt = priceFormatForDecimals(decimals);

  try {
    series.applyOptions({ priceFormat: fmt } as never);
  } catch {
    /* series disposed */
  }
  try {
    // Crosshair horizontal label uses localization.priceFormatter when set
    pricePane.chart.applyOptions({
      localization: {
        priceFormatter: (p: number) => formatPriceWithDecimals(p, decimals),
      },
    } as never);
  } catch {
    /* chart disposed */
  }
  return decimals;
}

/**
 * Ensure the price pane has a series matching `chartType`.
 * Swaps LWC series when the style changes; rebinds markers + drawing layer.
 * Creates the replacement before removing the old series so a failed create
 * never leaves the pane without a price series.
 */
export function ensurePriceSeries(
  chartType?: ChartType,
  target?: { manager?: PaneManager; slotId?: string; sidecar?: boolean },
): void {
  const mgr = target?.manager ?? getManager();
  if (!mgr) return;
  try {
    const type = normalizeChartType(chartType ?? store.chartType);
    const pricePane = mgr.getPane('price');
    if (!pricePane?.chart) return;

    const currentType = mgr.getPriceChartType();
    const existing = pricePane.series['candle'];
    if (existing && currentType === type) return;
    const themeKey = priceThemeKey(target?.slotId);

    // Create the replacement first — on throw the old series stays live.
    let next: ReturnType<typeof createPriceSeries>;
    try {
      next = createPriceSeries(pricePane.chart, type);
    } catch (err: unknown) {
      reportUiError(err, {
        source: 'chart',
        context: 'Price series create failed',
        status: false,
      });
      return;
    }

    // Drop markers plugin before removing the host series
    try {
      mgr.detachPriceMarkers();
    } catch {
      /* markers optional */
    }

    if (existing) {
      clearPriceThemeUnreg(themeKey);
      try {
        pricePane.chart.removeSeries(existing);
      } catch {
        /* ignore */
      }
      delete pricePane.series['candle'];
    }

    pricePane.series['candle'] = next;
    mgr.setPriceChartType(type);

    try {
      const unreg = getThemeManager().registerPriceSeries(pricePane.series['candle'], type);
      priceSeriesThemeUnregs.set(themeKey, unreg);
    } catch {
      priceSeriesThemeUnregs.delete(themeKey);
    }

    // Respect chart [N] last-value / name labels pref on the new series
    try {
      pricePane.series['candle'].applyOptions({
        lastValueVisible: store.lastValueLabelsVisible !== false,
      });
    } catch {
      /* ignore */
    }
    // Price scale decimals (auto from symbol/bars or fixed)
    try {
      applyPriceScaleDecimals({ manager: mgr });
    } catch {
      /* ignore */
    }

    // Drawing layer needs the new series for price ↔ Y. A sidecar paint
    // must not rebind the focused slot's overlay onto this chart.
    if (!target?.sidecar) {
      try {
        getDrawingLayer()?.setSeries(pricePane.series['candle'] as never);
      } catch {
        /* layer optional */
      }
    }

    // Re-attach markers onto the new host series
    try {
      mgr.reapplyPriceMarkers();
    } catch {
      /* markers optional */
    }
  } catch (err: unknown) {
    reportUiError(err, {
      source: 'chart',
      context: 'Price series ensure failed',
      status: false,
    });
  }
}

/**
 * Full OHLCV replace for history loads / symbol changes / chart-type switches.
 * Do **not** call this on every live tick — use PaneManager.appendBar instead.
 *
 * When `fit` is true (default — full loads / symbol change):
 * - Clears trade/shape/debug markers
 * - Clears Pine script drawings, plot fills, indicator overlays, equity
 * - Re-syncs **symbol-filtered** user drawings onto the layer
 * - Fits time scale + auto-scale via {@link PaneManager.afterDataReload}
 *
 * Series mutations are isolated: LWC failures are logged + status-bar surfaced
 * instead of bubbling through Solid effects (which would unmount the tree).
 */
function readLogicalRange(chart: {
  timeScale?: () => { getVisibleLogicalRange?: () => { from: number; to: number } | null };
}): { from: number; to: number } | null {
  try {
    const range = chart.timeScale?.().getVisibleLogicalRange?.() ?? null;
    if (!range || !Number.isFinite(range.from) || !Number.isFinite(range.to)) return null;
    return { from: range.from, to: range.to };
  } catch {
    return null;
  }
}

function writeLogicalRange(
  chart: {
    timeScale?: () => { setVisibleLogicalRange?: (range: { from: number; to: number }) => void };
  },
  range: { from: number; to: number } | null,
): void {
  if (!range) return;
  try {
    chart.timeScale?.().setVisibleLogicalRange?.(range);
  } catch {
    /* a mock scale may not restore */
  }
}

/** Bar times the candle series holds (for rebasing a preserved viewport). */
function readSeriesTimes(series: unknown): number[] | null {
  const api = series as { data?: () => readonly { time?: unknown }[] } | undefined;
  if (!api || typeof api.data !== 'function') return null;
  try {
    const rows = api.data();
    if (!Array.isArray(rows) || !rows.length) return null;
    const times: number[] = [];
    for (const row of rows) {
      const t = Number(row?.time);
      if (Number.isFinite(t)) times.push(t);
    }
    return times.length ? times : null;
  } catch {
    return null;
  }
}

/**
 * Paint OHLCV into the price and volume panes, then refresh price-scale
 * decimals, last-value labels, and the per-symbol drawing layer.
 *
 * Skips the LWC write when the paint signature is unchanged, and never throws
 * (failures are reported through `reportUiError`).
 *
 * @param bars full bar window for the target chart (unix seconds, quote currency)
 * @param opts paint target and clearing knobs; `fit` defaults to true
 */
export function setDataToChart(bars: Bar[], opts: SetDataToChartOpts = {}): void {
  perfMeasureSync('axis:setDataToChart', () => {
    const active = getManager();
    const mgr = opts.manager ?? active;
    if (!mgr) return;
    const sidecar = opts.manager != null && mgr !== active;
    try {
      const fit = opts.fit !== false;
      // G2: a non-fit full-window replace during pan/zoom spikes panFrame past
      // 50 ms. Live slides already defer via isRanging(); this is defense in depth
      // for any other fit:false caller (prefetch, etc.).
      if (
        !fit &&
        typeof (mgr as { isRanging?: () => boolean }).isRanging === 'function' &&
        (mgr as { isRanging: () => boolean }).isRanging()
      ) {
        return;
      }
      const clearMarkers = opts.clearMarkers !== false;
      // Clearing script state is opt-out when fitting (default clear on full loads)
      const clearScriptState = opts.clearScriptState !== undefined ? !!opts.clearScriptState : fit;
      const pricePane = mgr.getPane('price');
      const volPane = mgr.getPane('volume');
      // A slide or prefetch replace must not jump the viewport. `fit` loads
      // still call afterDataReload below.
      const keepRange = !fit && pricePane?.chart ? readLogicalRange(pricePane.chart) : null;
      const chartType = normalizeChartType(opts.chartType ?? store.chartType);

      if (clearMarkers) {
        try {
          mgr.clearTradeMarkers();
          mgr.clearShapeMarkers?.();
          mgr.clearDebugPinMarkers?.();
        } catch (err: unknown) {
          reportUiError(err, {
            source: 'chart',
            context: 'Clear markers failed',
            status: false,
          });
        }
      }

      // Full history replace (symbol / interval): wipe script visuals before paint
      if (clearScriptState) {
        const layer = sidecar
          ? opts.slotId
            ? getSlotDrawingLayer(opts.slotId)
            : undefined
          : getDrawingLayer();
        clearChartScriptState(mgr, layer);
        if (!sidecar) {
          // Drop selection that may point at a drawing not on the new symbol
          setSelectedDrawingId(null);
          try {
            getDrawingLayer()?.setSelectedId?.(null);
          } catch {
            /* optional */
          }
        }
      }

      ensurePriceSeries(chartType, { manager: mgr, slotId: opts.slotId, sidecar });

      const n = bars.length;
      const paintSig = ohlcvPaintSig(bars, chartType);
      const sigKey = priceThemeKey(opts.slotId);
      const skipSeries =
        paintSig === lastOhlcvPaintSig.get(sigKey) && !clearScriptState && clearMarkers === false;

      chartDebug('setData', {
        n,
        fit,
        clearMarkers,
        clearScriptState,
        skip: skipSeries,
        type: chartType,
        first: n ? bars[0]?.time : null,
        last: n ? bars[n - 1]?.time : null,
      });

      // Tune LWC conflation for this history size before the heavy setData paint.
      // Apply to every pane — indicator charts used to keep default 0.5px min
      // spacing and never precomputed, so 45k overlay series stayed janky.
      const tsHeavy = heavyTimeScaleOptions(n);
      const veryHeavy = isVeryHeavyBarLoad(n);
      try {
        const allPanes =
          typeof mgr.getAllPanes === 'function' ? mgr.getAllPanes() : [pricePane, volPane];
        for (const pane of allPanes) {
          if (!pane?.chart) continue;
          const isPrice = pane === pricePane || pane.id === 'price';
          pane.chart.timeScale().applyOptions({
            enableConflation: tsHeavy.enableConflation,
            conflationThresholdFactor: tsHeavy.conflationThresholdFactor,
            minBarSpacing: tsHeavy.minBarSpacing,
            precomputeConflationOnInit:
              isPrice || veryHeavy ? tsHeavy.precomputeConflationOnInit : false,
            precomputeConflationPriority: tsHeavy.precomputeConflationPriority,
          } as never);
        }
      } catch {
        /* conflation options optional on older mocks */
      }

      if (skipSeries) {
        if (fit) {
          const runFit = () => {
            try {
              if (typeof mgr.afterDataReload === 'function') mgr.afterDataReload();
              else if (pricePane?.chart) showRecentLogicalRange(pricePane.chart, n);
            } catch {
              /* fit optional */
            }
          };
          if (isHeavyBarLoad(n) && typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(runFit);
          } else {
            runFit();
          }
        }
        return;
      }
      lastOhlcvPaintSig.set(sigKey, paintSig);

      const holder = typeof mgr.getHaHolder === 'function' ? mgr.getHaHolder() : undefined;
      // Candle series: full setData via PaneManager (HA reset, sanitize, decimals, fit).
      // Fall back to inline painting for test doubles / managers without setCandleData.
      if (typeof mgr.setCandleData === 'function') {
        mgr.setCandleData(bars, chartType, { fit, clearMarkers, keepRange, holder });
      } else if (pricePane?.series['candle']) {
        // Full replace invalidates incremental HA live state (re-seeded by mapper
        // into this chart's holder, not the legacy global).
        if (chartType !== 'heikinashi') {
          resetHeikinAshiCache();
          resetHaCacheHolder(holder);
        }
        const data = mapBarsToPriceData(bars, chartType, holder);
        // Legacy global stays in sync for non-holder callers (tests / older doubles).
        if (chartType !== 'heikinashi') resetHeikinAshiCache();
        // Drop rows LWC cannot render (non-finite OHLC, bad time, duplicate times).
        // No clamping, no donor fill — bad rows are simply removed.
        const cleanData = filterValidCandleRows(
          data as Array<{
            time?: number;
            open?: number;
            high?: number;
            low?: number;
            close?: number;
          }>,
        );
        const prevCandleTimes = readSeriesTimes(pricePane.series['candle']);
        try {
          const nextCandleTimes = new Set<number>();
          for (const row of cleanData as Array<{ time?: unknown }>) {
            const t = Number(row?.time);
            if (Number.isFinite(t)) nextCandleTimes.add(t);
          }
          const prepare = mgr.prepareCoPaintedForCandleTimes;
          if (typeof prepare === 'function') prepare.call(mgr, nextCandleTimes);
          pricePane.series['candle'].setData(cleanData as never);
          const nextTimes = (cleanData as Array<{ time?: unknown }>).map((row) =>
            Number(row?.time),
          );
          capChartRightOffset(pricePane.chart);
          if (keepRange) {
            const trimmed =
              trimFutureOverhang(keepRange, prevCandleTimes?.length ?? nextTimes.length) ??
              keepRange;
            writeLogicalRange(
              pricePane.chart,
              rebaseLogicalRange(trimmed, prevCandleTimes, nextTimes, CHART_RIGHT_OFFSET) ??
                trimmed,
            );
          } else if (!fit) {
            showRecentLogicalRange(pricePane.chart, cleanData.length);
          }
          const times = data as Array<{ time?: unknown }>;
          const firstT = times.length ? times[0]?.time : undefined;
          const lastT = times.length ? times[times.length - 1]?.time : undefined;
          if (typeof firstT === 'number' && typeof lastT === 'number') {
            const candleTimes: number[] = [];
            for (const row of times) {
              const t = Number(row?.time);
              if (Number.isFinite(t)) candleTimes.push(t);
            }
            const perChart = mgr.notePaintedCandleRange;
            if (typeof perChart === 'function') {
              perChart.call(mgr, firstT, lastT, candleTimes);
            } else {
              notePaintedCandleRange(firstT, lastT);
            }
          }
        } catch (err: unknown) {
          const inner = err instanceof Error ? err.message : String(err);
          let seriesType = '?';
          try {
            seriesType = String(pricePane.series['candle']?.seriesType?.() || '?');
          } catch {
            /* ignore */
          }
          const firstT = (bars[0] as { time?: unknown } | undefined)?.time;
          const lastT = (bars[bars.length - 1] as { time?: unknown } | undefined)?.time;
          throw new Error(
            `candle setData failed: ${inner} (rows=${data.length}, dataLen=${bars.length}, ` +
              `chartType=${chartType}, seriesType=${seriesType}, range=${String(firstT)}..${String(lastT)})`,
            { cause: err },
          );
        }
        // Re-detect decimals after history lands (auto uses symbol + bars)
        try {
          applyPriceScaleDecimals({ bars, symbol: store.symbol });
        } catch {
          /* ignore */
        }
        // Baseline: base at first bar close so early range splits meaningfully
        if (chartType === 'baseline' && bars.length) {
          try {
            pricePane.series['candle'].applyOptions({
              baseValue: { type: 'price', price: bars[0]!.close },
            });
          } catch {
            /* baseline option optional */
          }
        }
        // Price-line tint: reuse painted HA datum (O(1)) instead of a second
        // full-history HA transform on 10k+ bars.
        let dir: 'up' | 'down' | null = null;
        if (chartType === 'heikinashi') {
          const lastPt = data.length ? data[data.length - 1] : null;
          if (lastPt && 'close' in lastPt) {
            dir = lastPt.close >= (lastPt as { open: number }).open ? 'up' : 'down';
          }
        } else {
          dir = lastBarDirection(bars, chartType);
        }
        if (dir) {
          try {
            const voidLike = getThemeManager().getVoidLike();
            pricePane.series['candle'].applyOptions({
              priceLineColor: dir === 'up' ? voidLike.up : voidLike.down,
            });
          } catch {
            /* price line tint optional */
          }
        }
        if (fit) {
          // Defer fit/layout work one frame so LWC can commit setData first
          const runFit = () => {
            try {
              if (typeof mgr.afterDataReload === 'function') {
                mgr.afterDataReload();
              } else {
                showRecentLogicalRange(pricePane.chart, cleanData.length);
              }
            } catch {
              /* fit optional */
            }
          };
          if (isHeavyBarLoad(bars.length) && typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(runFit);
          } else {
            runFit();
          }
        }
      }
      // Volume series: full setData via PaneManager. When the candle series
      // paint was skipped because the bar window is identical, the volume
      // window is identical too — avoid a second O(n) setData.
      if (!skipSeries) {
        if (volPane?.series['volume'] && typeof mgr.setVolumeData === 'function') {
          mgr.setVolumeData(bars, getThemeManager().getVolumeColors());
        } else if (volPane && !volPane.series['volume']) {
          volPane.series['volume'] = createVolumeSeries(volPane.chart);
        }
      }

      // Volume/indicator setData can reset local logical range — re-lock to price
      if (typeof mgr.alignTimeRangesFromPrice === 'function') {
        try {
          mgr.alignTimeRangesFromPrice();
        } catch {
          /* align optional */
        }
      }

      // Re-assert series name / last-value labels after series create/paint
      try {
        mgr.applyLastValueLabelsToAllSeries?.();
      } catch {
        /* optional */
      }

      // Ensure overlay exists after candle series is ready; re-sync **per-symbol**
      // user drawings (drawings only on the active multi-chart slot)
      if (!sidecar) {
        ensureDrawingLayer();
        try {
          getDrawingLayer()?.setDrawings(visibleDrawingsForActiveSymbol());
        } catch (err: unknown) {
          reportUiError(err, {
            source: 'chart',
            context: 'Drawing layer sync failed',
            status: false,
          });
        }
      }
    } catch (err: unknown) {
      reportUiError(err, {
        source: 'chart',
        context: 'Chart series update failed',
        status: true,
      });
    }
  });
}

/**
 * Apply or clear debug-pin markers on the active chart from `store.lastRun`.
 * No-op when manager is missing; clears markers when disabled or empty.
 */
export function applyDebugPinsToChart(enabled?: boolean): void {
  const mgr = getManager();
  if (!mgr) return;
  try {
    const on = enabled ?? !!store.debugPinsEnabled;
    if (!on || store.lastRun == null) {
      mgr.clearDebugPinMarkers?.();
      return;
    }
    const pins = pinsFromLastRun(store.lastRun, { bars: store.bars });
    const markers = debugPinsToMarkers(pins, store.bars);
    if (!markers.length) {
      mgr.clearDebugPinMarkers?.();
      return;
    }
    mgr.setDebugPinMarkers?.(markers);
  } catch (err: unknown) {
    reportUiError(err, {
      source: 'chart',
      context: 'Debug pin markers failed',
      status: false,
    });
  }
}

/**
 * Jump chart + Data Window crosshair to a debug pin / log bar.
 * Resolves barIndex ↔ time via `store.bars` when one side is missing.
 */
export function jumpToDebugPin(pin: Pick<DebugPin, 'time' | 'barIndex'> | null | undefined): void {
  if (pin == null) return;
  const { time, barIndex } = resolveDebugPinTarget(pin, store.bars);
  setCrosshair(time, barIndex);
  if (time != null && Number.isFinite(time)) {
    getManager()?.scrollToTime(time);
  }
}

/** Re-export toolbar singleton (DrawingLayer module active instance). */
export { getActiveDrawingLayer } from './drawing-layer';

/**
 * Pin the visible window to the newest bars.
 *
 * A full `setData` replace does not shift the preserved logical range, so
 * after a replay step (or any bar-appending full repaint) the viewport can
 * keep showing the old tip while the new bars pile up off-screen right.
 * Live appends shift the range via LWC's `shiftVisibleRangeOnNewBar`; a full
 * replace needs an explicit snap. Keeps the replay cursor at the right edge.
 */
export function snapChartToRecentBars(barCount: number): void {
  const mgr = getManager();
  const pricePane = mgr?.getPane('price');
  const chart = pricePane?.chart;
  if (chart) showRecentLogicalRange(chart as never, barCount);
}

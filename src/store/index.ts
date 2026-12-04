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
 * AXIS Solid store — createStore hydration, persistence, and mutation helpers.
 *
 * ## Lifecycle
 * 1. `DEFAULTS` seed the shape; `loadPersisted()` merges localStorage
 *    (`STORAGE_KEY`). Corrupt JSON is dropped (never throws on boot).
 * 2. Ephemeral fields are forced off on hydrate (live, logs, bars, lastRun,
 *    selection, open modals, presentation modes).
 * 3. `persist()` debounces a write that **omits** bars, lastRun, logs,
 *    crosshair, scriptSettings, selectedDrawingId, presentation, and full
 *    telemetry (only `telemetry.hud` is kept). QuotaExceededError degrades to
 *    slim write / in-memory only. Pending debounce flushes on beforeunload/pagehide.
 *
 * ## Data flow
 * - Chart / loaders call `loadBars` / `appendBar` / `setStatus` / telemetry helpers.
 * - UI panels use layout helpers (`setPanelOpen`, chrome, widths) and drawing
 *   helpers; panel open state is dual-written to legacy flat flags + `panelChrome`.
 * - Editor document body lives under `EDITOR_DOC_KEY` (separate from app JSON).
 *
 * Types: {@link ./types.ts}. Panel chrome shapes: `ui/panels/types`.
 */

import { createStore, reconcile, snapshot } from 'solid-js';
import { legacyStoreSetter } from './legacy-setter';
import { scheduleLiveFrame } from './live-frame';
import { shouldMarkNeedsRerun } from '../chart/live-guards';
import { resetAllEngineHoleHolds, resetEngineHoleHold } from '../indicators/engine-hole-state';
import type {
  AccountTier,
  AppState,
  Bar,
  CompareState,
  Indicator,
  OnchainState,
  Pane,
  ProviderSession,
  EditorMode,
  LogEntry,
  LogLevel,
  NotificationCategory,
  NotificationSettings,
  ToastEntry,
  Drawing,
  DrawingToolId,
  PlaneTelemetry,
  ConnState,
  TransportClass,
  TelemetryState,
  TopbarSettings,
  ExtrasState,
  ShortcutSlice,
  WatchlistFolder,
  WatchlistList,
  WatchlistState,
} from './types';
import type { ShortcutOverrides } from '../ui/shortcuts/types';
import { normalizeChord } from '../ui/shortcuts/keys';
import {
  DEFAULT_EDITOR_INTEL,
  EDITOR_INTEL_REV,
  readEditorIntel,
  type EditorIntelSettings,
} from '../editor/editor-intel';
import { idlePlane, pushSample } from '../ui/telemetry';
import {
  DEFAULT_PROVIDER,
  buildProviderSession,
  defaultStreamForSource as pairStreamForSource,
  hydrateProviderSession,
  persistProviderSession,
  marketsForVenue,
} from '../data/provider';
import { getDataManagerSelection } from '../data/data-manager-source';
import {
  defaultPanelChromeMap,
  isHoverSlideEligible,
  type PanelChrome,
  type PanelDock,
  type PanelId,
} from '../ui/panels/types';
import { clearPanelHoverSlideExpanded, setPanelHoverSlideExpanded } from '../ui/panels/hover-slide';
import type { PlotSample } from '../plugins/types';
import {
  chartOverlayGeometry,
  clampOverlayOpacity,
  DEFAULT_OVERLAY_OPACITY,
  defaultPanelPosition,
  getDefaultPanelChrome,
  isChartOverlayEligible,
  isFloatOnlyPanel,
  isManagedFloatablePanel,
  PANEL_IDS,
} from '../ui/panels/panel-manager';
import {
  defaultChartLayout,
  normalizeChartLayout,
  type ChartGridMode,
  type ChartLayoutState,
  type SavedChartLayout,
} from '../chart/layout';
import {
  getActiveSlotId,
  getSlotBars,
  setActiveSlotId,
  setSlotBars,
  removeSlotRuntime,
} from '../chart/chart-registry';
import { normalizeUserDrawings } from '../chart/drawings/normalize';
import { DEFAULT_CHART_TYPE, normalizeChartType, type ChartType } from '../chart/chart-type';
import { closedOhlcChanged, noteClosedRewrite } from '../chart/v1/invariants';
import { chartDebug, chartDebugSample } from '../debug';
import {
  defaultChartThemeState,
  hydrateChartTheme,
  withPreset,
  withTokenOverride,
  withBarColorTheme,
  applyThemeToDocument,
  getThemeManager,
  getTokenDef,
  canonicalTokenKey,
  tokensForGroup,
  attachBarTheme,
  barTokensEqual,
  barTokensFromState,
  captureCustomTheme,
  clampThemeName,
  detachBarThemeRef,
  hydrateBarColorThemes,
  hydrateSavedChartThemes,
  getBuiltinBarTheme,
  MAX_BAR_THEMES,
  MAX_SAVED_THEMES,
  newThemeId,
  nextThemeName,
  syncBarThemeIntoCharts,
  type BarColorTheme,
  type ChartThemeState,
  type SavedCustomTheme,
  type ThemeGroupId,
  type ThemeTokenValue,
} from '../theme';
import { beginRunEpoch, releaseRunStatus } from '../indicators/run-helpers';
import { getItem, removeItem, setItem } from '../utils/storage';
import { detectScriptKind } from '../indicators/script-meta';
import {
  buildStrategyReport,
  strategyStatsSnapshot,
  type StrategyStatsSnapshot,
} from '../results/strategy';
import { windowAxisFromMeta } from '../results/window-axis';
import {
  normalizePriceScaleDecimalsMode,
  resolvePriceDecimals,
  type PriceScaleDecimalsMode,
} from '../chart/price-precision';
import { commitPrice, resetPrice } from '../market/price-object';
import { resetCommitStore } from '../chart/commit-store';
import { saveRunResult, supportsRunResults } from '../storage/service';
import {
  captureSecretsFromBags,
  migratePlaintextSecrets,
  sanitizePluginsConfigForPersist,
} from '../storage/vault';
import { setPersistenceMode } from '../data/dataset-store';
import { onSinkError } from '../data/dataset-sinks';
import type { ResultMeta, RunResult, StoredRunResult } from '../plugins/types';
import { engineFamilyForText } from '../plugins/engine-family';
import { barPlane, setBarPlaneAppend, setBarPlaneFull, setBarPlaneTip } from '../stores/bars';
import { perfMark } from '../perf/telemetry';

// Stable ID generation — uses timestamp prefix + counter to survive reloads
let idCounter = 0;
const uid = () => `id_${Date.now()}_${++idCounter}`;

/** Public id generator for stable pane / script keys (chart apply path). */
export function newEntityId(): string {
  return uid();
}

/** Current AXIS app-state localStorage key. */
export const STORAGE_KEY = 'pynescript.axis.v1';
/** Older app-state keys — read once and write forward. */
export const LEGACY_STORAGE_KEYS = ['pynescript.axis.v2'] as const;

/**
 * Persisted-payload schema version (D21). Written by `buildPersistPayload`;
 * blobs predating it parse as version 0 and migrate forward. Bump when a
 * persisted shape changes incompatibly and extend {@link migratePersistedBag}.
 */
export const PERSIST_SCHEMA_VERSION = 1;

/**
 * Drop the removed synthetic source and stream from a persisted blob.
 * A saved `mock-walk` / `mock-poll` selection must not boot back into fake bars.
 */
function scrubRetiredMockDataPlane(bag: Record<string, unknown>): void {
  if (bag['source'] === 'mock-walk') bag['source'] = 'binance-rest';
  let sourceId =
    typeof bag['source'] === 'string' && bag['source'] ? bag['source'] : 'binance-rest';
  const plugins = bag['activePlugins'];
  if (plugins && typeof plugins === 'object' && !Array.isArray(plugins)) {
    const p = plugins as Record<string, unknown>;
    if (p['source'] === 'mock-walk') p['source'] = 'binance-rest';
    if (typeof p['source'] === 'string' && p['source']) sourceId = p['source'];
    if (p['stream'] === 'mock-poll') p['stream'] = pairStreamForSource(sourceId);
  }
  const live = bag['live'];
  if (live && typeof live === 'object' && !Array.isArray(live)) {
    const row = live as Record<string, unknown>;
    if (row['streamId'] === 'mock-poll') row['streamId'] = pairStreamForSource(sourceId);
  }
}

/**
 * Migrate a parsed (pre-validation) payload bag from `fromVersion` to
 * {@link PERSIST_SCHEMA_VERSION}. Runs before field hydration so migrations
 * see raw user data. Must never throw — unknown versions pass through and
 * per-field validators below coerce anything unexpected to defaults.
 */
export function migratePersistedBag(
  bag: Record<string, unknown>,
  fromVersion: number,
): Record<string, unknown> {
  try {
    if (!bag || typeof bag !== 'object' || Array.isArray(bag)) return bag;
    if (!Number.isFinite(fromVersion) || fromVersion < 0) return bag;
    if (fromVersion >= PERSIST_SCHEMA_VERSION) return bag;
    // v0 → v1: no shape renames yet. Secrets used to persist in plaintext
    // under pluginsConfig; they are stripped on write now and migrated to
    // the session vault on read (see storage/vault).
    return bag;
  } catch {
    return bag;
  }
}

/** Read the schema version of a parsed blob (missing → 0, legacy). */
export function persistedSchemaVersion(parsed: unknown): number {
  try {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return 0;
    const v = (parsed as Record<string, unknown>)['schemaVersion'];
    return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  } catch {
    return 0;
  }
}

/**
 * Run a hydrator defensively (D7): one malformed section falls back to its
 * default instead of voiding the whole blob.
 */
function safeHydrate<T>(label: string, fallback: T, fn: () => T): T {
  try {
    return fn();
  } catch {
    try {
      warnPersistOnce(`[axis] ignoring malformed persisted section: ${label}`);
    } catch {
      /* logging must never break hydrate */
    }
    return fallback;
  }
}

/** localStorage key for the docked/popout editor document body. */
export const EDITOR_DOC_KEY = 'pynescript.axis.editor.doc';
const DEFAULT_WATCHLIST = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'ADAUSDT',
  'DOGEUSDT',
];
const DEFAULT_WATCHLIST_ID = 'wl-main';

function cloneWatchlistLists(lists: WatchlistList[]): WatchlistList[] {
  return lists.map((l) => ({
    id: l.id,
    name: l.name,
    symbols: [...l.symbols],
    folderId: l.folderId ?? null,
  }));
}

function cloneWatchlistFolders(folders: WatchlistFolder[]): WatchlistFolder[] {
  return folders.map((f) => ({ id: f.id, name: f.name, collapsed: !!f.collapsed }));
}

function cloneWatchlistState(w: WatchlistState): WatchlistState {
  return {
    ...w,
    symbols: [...w.symbols],
    lists: cloneWatchlistLists(w.lists),
    folders: cloneWatchlistFolders(w.folders ?? []),
  };
}

function uniqueSymbols(raw: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of raw) {
    const v = s.toUpperCase().trim();
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}

function parseWatchlistList(raw: unknown, fallbackId: string): WatchlistList | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o['id'] === 'string' && o['id'].trim() ? o['id'].trim() : fallbackId;
  const name = typeof o['name'] === 'string' && o['name'].trim() ? o['name'].trim() : 'Watchlist';
  const symbols = Array.isArray(o['symbols'])
    ? uniqueSymbols(o['symbols'].filter((s): s is string => typeof s === 'string'))
    : [];
  const folderId =
    typeof o['folderId'] === 'string' && o['folderId'].trim() ? o['folderId'].trim() : null;
  return { id, name, symbols, folderId };
}

function parseWatchlistFolder(raw: unknown, fallbackId: string): WatchlistFolder | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o['id'] === 'string' && o['id'].trim() ? o['id'].trim() : fallbackId;
  const name = typeof o['name'] === 'string' && o['name'].trim() ? o['name'].trim() : 'Folder';
  return { id, name, collapsed: o['collapsed'] === true };
}

/**
 * Hydrate watchlist chrome + named lists.
 * Legacy payloads with only `symbols` become a single "Main" list.
 */
export function hydrateWatchlistState(raw: unknown): WatchlistState {
  const bag = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const open = typeof bag['open'] === 'boolean' ? bag['open'] : true;
  // Drawer width is bounded both ways (D8): absurd values from corrupt or
  // hand-edited blobs cannot push the layout off-screen.
  const width = clampPanelWidth(bag['width'], 280);
  const refreshSec = Math.min(120, Math.max(5, Number(bag['refreshSec']) || 15));

  const lists: WatchlistList[] = [];
  const seenIds = new Set<string>();
  if (Array.isArray(bag['lists'])) {
    bag['lists'].forEach((item, i) => {
      const parsed = parseWatchlistList(item, `wl-${i + 1}`);
      if (!parsed) return;
      let id = parsed.id;
      if (seenIds.has(id)) id = `${id}-${i}`;
      seenIds.add(id);
      lists.push({ ...parsed, id });
    });
  }

  const folders: WatchlistFolder[] = [];
  const seenFolderIds = new Set<string>();
  if (Array.isArray(bag['folders'])) {
    bag['folders'].forEach((item, i) => {
      const parsed = parseWatchlistFolder(item, `wf-${i + 1}`);
      if (!parsed) return;
      let id = parsed.id;
      if (seenFolderIds.has(id)) id = `${id}-${i}`;
      seenFolderIds.add(id);
      folders.push({ ...parsed, id });
    });
  }
  // Drop references to folders that no longer exist (hand-edited blobs).
  for (const list of lists) {
    if (list.folderId && !seenFolderIds.has(list.folderId)) list.folderId = null;
  }

  if (!lists.length) {
    const fromBag = Array.isArray(bag['symbols'])
      ? uniqueSymbols(bag['symbols'].filter((s): s is string => typeof s === 'string'))
      : [];
    lists.push({
      id: DEFAULT_WATCHLIST_ID,
      name: 'Main',
      symbols: fromBag.length ? fromBag : [...DEFAULT_WATCHLIST],
      folderId: null,
    });
  }

  const activeId =
    typeof bag['activeId'] === 'string' && lists.some((l) => l.id === bag['activeId'])
      ? bag['activeId']
      : lists[0]!.id;
  const active = lists.find((l) => l.id === activeId) ?? lists[0]!;
  return {
    open,
    width,
    refreshSec,
    lists,
    folders,
    activeId,
    symbols: [...active.symbols],
  };
}

/** Max ticker drag offset (px). One max-height band: never an overlay. */
export const TICKER_OFFSET_Y_MAX = 40;

/** Restore Extra chrome prefs; unknown shapes fall back to defaults. */
export function hydrateExtras(raw: unknown): ExtrasState {
  const base = DEFAULTS.extras;
  if (!raw || typeof raw !== 'object') {
    return {
      priceCard: { ...base.priceCard },
      ticker: { ...base.ticker, symbols: [] },
      alertOverlay: { ...base.alertOverlay },
    };
  }
  const bag = raw as Record<string, unknown>;
  const pc = (
    bag['priceCard'] && typeof bag['priceCard'] === 'object'
      ? (bag['priceCard'] as Record<string, unknown>)
      : {}
  ) as Record<string, unknown>;
  const ti = (
    bag['ticker'] && typeof bag['ticker'] === 'object'
      ? (bag['ticker'] as Record<string, unknown>)
      : {}
  ) as Record<string, unknown>;
  const ao = (
    bag['alertOverlay'] && typeof bag['alertOverlay'] === 'object'
      ? (bag['alertOverlay'] as Record<string, unknown>)
      : {}
  ) as Record<string, unknown>;
  const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
  const color = (v: unknown, fallback: string) =>
    typeof v === 'string' && HEX_COLOR_RE.test(v.trim()) ? v.trim() : fallback;
  return {
    priceCard: {
      enabled: typeof pc['enabled'] === 'boolean' ? pc['enabled'] : false,
      tickLength:
        typeof pc['tickLength'] === 'number' && Number.isFinite(pc['tickLength'])
          ? Math.min(100, Math.max(2, Math.round(pc['tickLength'])))
          : 20,
    },
    ticker: {
      enabled: typeof ti['enabled'] === 'boolean' ? ti['enabled'] : false,
      symbols: Array.isArray(ti['symbols'])
        ? [
            ...new Set(
              ti['symbols']
                .filter((s): s is string => typeof s === 'string' && !!s.trim())
                .map((s) => (s as string).trim()),
            ),
          ].slice(0, 20)
        : [],
      speed:
        typeof ti['speed'] === 'number' && Number.isFinite(ti['speed'])
          ? Math.min(3, Math.max(0.5, ti['speed']))
          : 1,
      direction: ti['direction'] === 'right' ? 'right' : 'left',
      showChange: typeof ti['showChange'] === 'boolean' ? ti['showChange'] : true,
      itemSpacing:
        typeof ti['itemSpacing'] === 'number' && Number.isFinite(ti['itemSpacing'])
          ? Math.min(3, Math.max(0, ti['itemSpacing']))
          : 1.5,
      bandHeight:
        typeof ti['bandHeight'] === 'number' && Number.isFinite(ti['bandHeight'])
          ? Math.min(40, Math.max(18, Math.round(ti['bandHeight'])))
          : 22,
      fontSize:
        typeof ti['fontSize'] === 'number' && Number.isFinite(ti['fontSize'])
          ? Math.min(16, Math.max(10, Math.round(ti['fontSize'])))
          : 11,
      opacity:
        typeof ti['opacity'] === 'number' && Number.isFinite(ti['opacity'])
          ? Math.min(1, Math.max(0.2, ti['opacity']))
          : 1,
      draggable: typeof ti['draggable'] === 'boolean' ? ti['draggable'] : true,
      offsetY:
        typeof ti['offsetY'] === 'number' && Number.isFinite(ti['offsetY'])
          ? Math.min(TICKER_OFFSET_Y_MAX, Math.max(0, Math.round(ti['offsetY'])))
          : 0,
    },
    alertOverlay: {
      enabled: typeof ao['enabled'] === 'boolean' ? ao['enabled'] : false,
      upColor: color(ao['upColor'], '#3DDC97'),
      downColor: color(ao['downColor'], '#F07178'),
    },
  };
}

/** True after a QuotaExceededError (or equivalent) blocked a durable write this session. */
let persistQuotaExceeded = false;
/** One-shot console warning for quota / private-mode write failures. */
let persistWriteWarned = false;

/** Default / clamp bounds for {@link AppState.historyBars}. */
export const HISTORY_BARS_DEFAULT = 10_000;
/** Lowest history depth the UI will persist. */
export const HISTORY_BARS_MIN = 50;
/** Hard ceiling on dataset depth (a 100k-bar backfill). */
export const HISTORY_BARS_MAX = 100_000;

/**
 * UI chrome scale bounds (percent of default density).
 * Declared early: {@link clampUiScale} runs during boot hydration
 * (`parsePersistedState` → `loadPersisted` at module load), so these must be
 * initialized before the store seeds — otherwise the TDZ throw is swallowed
 * by the parse try/catch and the stored key is wiped (full reset on reload).
 */
export const UI_SCALE_MIN = 0.8;
/** Densest chrome scale the slider allows. */
export const UI_SCALE_MAX = 1.3;
/** Slider increment; values snap to this step before persist. */
export const UI_SCALE_STEP = 0.05;

/** Valid {@link AppState.datasetPersistence} values. */
/** Durable defaults for Settings → Notifications (toast flood control). */
export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  enabled: true,
  levelMin: 'ok',
  categories: {
    run: true,
    data: true,
    stream: true,
    engine: true,
    scripts: true,
    workspace: true,
    system: true,
  },
  durationMs: 4000,
  maxVisible: 2,
  dedupeWindowMs: 5000,
};

const DATASET_PERSISTENCE_MODES = ['session', 'local', 'git', 'worker'] as const;
/** Hydrate the dataset persistence switch (invalid / missing → `local`). */
function hydrateDatasetPersistence(raw: unknown): 'session' | 'local' | 'git' | 'worker' {
  return DATASET_PERSISTENCE_MODES.includes(raw as never) ? (raw as never) : 'local';
}

/**
 * Default docked editor width = 30% of viewport.
 * Prefers 360–420px when the viewport can host that range; otherwise keeps
 * the 1…90% safety clamp so small viewports are not forced wide.
 * Used for factory defaults / layout reset — not for overwriting user prefs.
 */
export function defaultEditorWidthPx(viewportWidth?: number): number {
  const vw =
    typeof viewportWidth === 'number' && Number.isFinite(viewportWidth) && viewportWidth > 0
      ? viewportWidth
      : typeof window !== 'undefined' &&
          typeof window.innerWidth === 'number' &&
          Number.isFinite(window.innerWidth) &&
          window.innerWidth > 0
        ? window.innerWidth
        : 1280;
  const target = Math.round(vw * 0.3);
  const max = Math.max(1, Math.floor(vw * 0.9));
  const raw = Math.min(Math.max(target, 1), max);
  const prefMin = 360;
  const prefMax = 420;
  if (max < prefMin) return raw;
  return Math.min(Math.max(raw, prefMin), Math.min(prefMax, max));
}

/** Clamp history bar count into a safe range for REST kline APIs. */
export function clampHistoryBars(n: unknown): number {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v)) return HISTORY_BARS_DEFAULT;
  return Math.min(HISTORY_BARS_MAX, Math.max(HISTORY_BARS_MIN, Math.round(v)));
}

/**
 * Validate a persisted strategy commission model. Anything malformed collapses
 * to `null` (no commission) rather than silently charging a guessed fee.
 */
export function readCommissionModel(raw: unknown): AppState['strategyUi']['commission'] {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const type = rec['type'];
  const value = Number(rec['value']);
  if (type !== 'percent' && type !== 'cash_per_order' && type !== 'cash_per_contract') {
    return null;
  }
  if (!Number.isFinite(value) || value <= 0) return null;
  return { type, value };
}

/**
 * Rolling window (bars) — how many bars the chart holds and the engine sees.
 *
 * Distinct from {@link AppState.historyBars}, which is how much history to
 * *fetch*. The DSM can grow a dataset far past `historyBars`
 * (`DSM_MAX_BARS_PER_JOB` is 50k), and every one of those bars costs evaluate
 * time, encode time, and a full-size response envelope on each run. The rolling
 * window caps what the engine sees — and, since the chart and the engine share
 * one window, what the chart paints.
 *
 * The ceiling is {@link ROLLING_WINDOW_MAX} so the setting and the UI bounds
 * are the same number. Direct store writes may still reach
 * {@link HISTORY_BARS_MAX}; {@link chartWindowLimit} is the hard rail.
 * The engine's own 413 / `max_bars` handling stays as defence for untrusted
 * hosts — the client no longer pre-caps for a free tier.
 */
export const ROLLING_WINDOW_DEFAULT = 10_000;
/** Smallest rolling window the settings clamp accepts. */
export const ROLLING_WINDOW_MIN = 200;
/** Largest base rolling window the settings clamp accepts. */
export const ROLLING_WINDOW_MAX = 10_000;

/**
 * Hard ceiling for the chart window. The chart holds exactly the configured
 * rolling window; this rail only stops a direct store write from growing the
 * series without limit.
 */
export const ROLLING_WINDOW_GROWTH_MAX = 12_000;

/** Clamp a rolling-window value. `0`/absent → the default; negative → default. */
export function clampRollingWindowBars(n: unknown): number {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v)) return ROLLING_WINDOW_DEFAULT;
  const r = Math.round(v);
  if (r <= 0) return ROLLING_WINDOW_DEFAULT;
  return Math.min(ROLLING_WINDOW_MAX, Math.max(ROLLING_WINDOW_MIN, r));
}

/** Bounds for the durable watchlist drawer width (D8 — was lower-bounded only). */
export const WATCHLIST_WIDTH_MIN = 200;
/** Upper bound that still leaves chart room on a laptop viewport. */
export const WATCHLIST_WIDTH_MAX = 640;

/** Preferred telemetry-deck body height (px) — the viewport clamp is applied at render. */
export const STATUS_DECK_HEIGHT_DEFAULT = 420;
/** Smallest persisted deck height that still fits the four metric cards. */
export const STATUS_DECK_HEIGHT_MIN = 220;
/** Largest persisted deck height — leaves the chart a usable half-screen. */
export const STATUS_DECK_HEIGHT_MAX = 560;

/** Clamp a persisted telemetry-deck height. Absent/invalid → the default. */
export function clampStatusDeckHeight(n: unknown): number {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v) || v <= 0) return STATUS_DECK_HEIGHT_DEFAULT;
  return Math.min(STATUS_DECK_HEIGHT_MAX, Math.max(STATUS_DECK_HEIGHT_MIN, Math.round(v)));
}

/** Clamp a persisted drawer/panel width into usable bounds. */
export function clampPanelWidth(n: unknown, fallback: number): number {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(WATCHLIST_WIDTH_MAX, Math.max(WATCHLIST_WIDTH_MIN, Math.round(v)));
}

/**
 * Validate a market symbol from disk: uppercased alphanumerics + a small set
 * of separators, length-capped. Anything else falls back to the default so a
 * corrupt blob cannot poison venue requests (D8).
 */
export function hydrateMarketSymbol(raw: unknown): string {
  const v = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (!v || v.length > 32 || !/^[A-Z0-9._:\-/]+$/.test(v)) return DEFAULTS.symbol;
  return v;
}

/** Validate a persisted interval (`10s`, `15m`, `1h`, `1d`, …); else the default. */
export function hydrateInterval(raw: unknown): string {
  const v = typeof raw === 'string' ? raw.trim() : '';
  if (!v || v.length > 8 || !/^[0-9]+[smhdwM]$/.test(v)) return DEFAULTS.interval;
  return v;
}

/** Validate a persisted exchange id (lowercase alnum + dashes); else default. */
export function hydrateExchange(raw: unknown): string {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!v || v.length > 32 || !/^[a-z0-9][a-z0-9_-]*$/.test(v)) return DEFAULTS.exchange;
  return v;
}

/** Validate a plugin id from disk (non-empty string, length-capped); else fallback. */
export function hydratePluginId(raw: unknown, fallback: string): string {
  const v = typeof raw === 'string' ? raw.trim() : '';
  if (!v || v.length > 96) return fallback;
  return v;
}

/**
 * Sanitize a persisted pane list (D8): plain objects with string ids only,
 * numeric geometry clamped, capped length. Unknown entries are dropped.
 */
export function sanitizePersistedPanes(raw: unknown): Pane[] {
  if (!Array.isArray(raw)) return DEFAULTS.panes.map((p) => ({ ...p }));
  const out: Pane[] = [];
  const seen = new Set<string>();
  for (const item of raw.slice(0, 12)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const o = item as Record<string, unknown>;
    const id = typeof o['id'] === 'string' && o['id'].trim() ? o['id'].trim().slice(0, 64) : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const num = (v: unknown, fallback: number) =>
      typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    out.push({
      id,
      type: typeof o['type'] === 'string' ? (o['type'] as Pane['type']) : 'price',
      height: Math.min(2000, Math.max(0, num(o['height'], 0))),
      order: Math.min(100, Math.max(0, Math.round(num(o['order'], out.length)))),
      visible: o['visible'] !== false,
      label: typeof o['label'] === 'string' ? o['label'].slice(0, 80) : id,
    } as Pane);
  }
  return out.length ? out : DEFAULTS.panes.map((p) => ({ ...p }));
}

/**
 * Factory state used by `createStore` before hydration and by every reset
 * helper. Treat it as read-only: nested objects are cloned on seed because a
 * path update on a shared node would mutate these defaults.
 */
export const DEFAULTS: AppState = {
  schemaVersion: PERSIST_SCHEMA_VERSION,
  bars: [],
  chartDataGen: 0,
  chartType: DEFAULT_CHART_TYPE,
  priceScaleLabelsVisible: true,
  lastValueLabelsVisible: true,
  lastValueNamesVisible: true,
  priceScaleDecimals: 'auto',
  strategyUi: {
    slippageNextOpen: false,
    invertTradeLabels: false,
    exactOnCandle: true,
    commission: null,
  },
  symbol: 'BTCUSDT',
  interval: '15m',
  exchange: 'binance',
  historyBars: HISTORY_BARS_DEFAULT,
  rollingWindowBars: ROLLING_WINDOW_DEFAULT,
  autoload: true,
  datasetPersistence: 'local',
  source: 'binance-rest',
  engine: 'server',
  endpoint: 'https://pynescript.online',
  activePlugins: {
    source: 'binance-rest',
    stream: 'binance-ws',
    engine: 'server',
    storage: 'local',
  },
  provider: { ...DEFAULT_PROVIDER },
  pluginsConfig: {},
  scripts: [],
  panes: [
    { id: 'price', type: 'price', height: 0, order: 0, visible: true, label: 'Price' },
    { id: 'volume', type: 'volume', height: 120, order: 1, visible: true, label: 'Volume' },
  ],
  live: {
    active: false,
    needsRerun: false,
    lastBarTime: 0,
    streamId: 'binance-ws',
    preferAfterLoad: true,
    rerunOn: 'every-tick',
    feeds: {},
    scriptStatus: {},
  },
  theme: 'dark',
  chartTheme: defaultChartThemeState(),
  savedChartThemes: [],
  savedBarThemes: [],
  activeSavedThemeId: null,
  activeBarThemeId: null,
  uiScale: 1,
  // Ephemeral presentation — never hydrate as on
  presentation: { fullscreen: false, chartOnly: false },
  editor: { open: false, width: defaultEditorWidthPx(), mode: 'docked' },
  watchlist: hydrateWatchlistState({
    open: false,
    width: 280,
    symbols: [...DEFAULT_WATCHLIST],
    refreshSec: 15,
  }),
  extras: {
    priceCard: { enabled: false, tickLength: 20 },
    ticker: {
      enabled: false,
      symbols: [],
      speed: 1,
      direction: 'left',
      showChange: true,
      itemSpacing: 1.5,
      bandHeight: 22,
      fontSize: 11,
      opacity: 1,
      draggable: true,
      offsetY: 0,
    },
    alertOverlay: { enabled: false, upColor: '#3DDC97', downColor: '#F07178' },
  },
  indicatorPanel: { open: false, width: 224 },
  dataViewPanel: { open: false, width: 220 },
  layerPanel: { open: false, width: 220 },
  alertsPanel: { open: false, width: 280 },
  scriptSettings: { open: false, indicatorId: null },
  editorInputValues: {},
  editorStrategyProps: {},
  crosshair: { time: null, barIndex: null },
  resultsPanel: { open: false, height: 220 },
  resultsAutoOpen: true,
  tier: 'free',
  logsPanel: { open: false, height: 160 },
  statusPanel: { open: false, height: STATUS_DECK_HEIGHT_DEFAULT },
  profilerEnabled: false,
  inlineDebugEnabled: false,
  debugPinsEnabled: false,
  editorRulerEnabled: true,
  editorWrapEnabled: true,
  editorRightRail: 'off' as const,
  editorMinimapEnabled: false,
  editorFeatureBarEnabled: true,
  shortcuts: { overrides: {} },
  editorIntel: { ...DEFAULT_EDITOR_INTEL },
  stream: { status: 'disconnected' },
  status: 'ready',
  statusMessage: 'Ready.',
  preEval: {
    diagnostics: [],
    hasErrors: false,
    pending: false,
    source: '',
  },
  lastRunMs: null,
  lastRun: null,
  runResults: {},
  pineTablesLocation: {},
  resultsFocusId: null,
  newestRunId: null,
  indicatorSeries: {},
  logs: [],
  toasts: [],
  notifications: {
    ...DEFAULT_NOTIFICATIONS,
    categories: { ...DEFAULT_NOTIFICATIONS.categories },
  },
  // Drawing integration — mirrored to DrawingLayer via manager-access / toolbar
  drawingTool: 'cursor',
  drawings: [],
  drawingPrefs: {
    color: '#939fff',
    width: 1.5,
    lineStyle: 'solid',
    fillOpacity: 0.15,
    byKind: {},
  },
  drawingUi: {
    magnet: 'off',
    stayInMode: false,
    lastToolByGroup: {},
    hideDrawings: false,
    lockAll: false,
    toolbarDock: 'left',
    toolbarSlide: true,
    toolbarX: 8,
    toolbarY: 56,
    stylebarX: null,
    stylebarY: null,
  },
  // Ephemeral selection — reset on hydrate
  selectedDrawingId: null,
  telemetry: {
    source: idlePlane('binance-rest', 'Binance REST', 'rest'),
    stream: idlePlane('binance-ws', 'Binance WebSocket', 'ws'),
    engine: idlePlane('server', 'Server-Side', 'ws'),
    storage: idlePlane('local', 'Local', 'local'),
    // onchain?: optional 5th plane — created by health probe; never in DEFAULTS/hydrate
    runLatencySamples: [],
    lastTick: null,
    hud: { compact: true, overlay: false, diagnostics: false },
    // Privacy: never prompt to share error data unless the user opts in
    shareOnError: false,
  },
  errorShareOffer: null,
  panelChrome: defaultPanelChromeMap(),
  chartLayout: defaultChartLayout({
    symbol: 'BTCUSDT',
    interval: '15m',
    exchange: 'binance',
  }),
  savedLayouts: [],
  compare: {
    enabled: false,
    symbol: '',
    mode: 'percent',
    normalizeMain: false,
    bars: [],
    gen: 0,
    loading: false,
    error: null,
  },
  onchain: {
    lastProtocolSlug: '',
    lastProtocolName: '',
  },
  topbar: {
    brand: true,
    market: true,
    data: true,
    compute: true,
    layout: true,
    panels: true,
    panelsWatchlist: true,
    panelsEditor: true,
    panelsLibrary: true,
    panelsScripts: true,
    panelsInputs: true,
    panelsLayers: true,
    panelsDsm: true,
    panelsOnchain: true,
    panelsAlerts: true,
    panelsAi: true,
    panelsValues: true,
    panelsResults: true,
    panelsExtra: true,
    panelsScriptLogs: true,
    panelsSystemLogs: true,
    panelsStatus: true,
    system: true,
  },
};

/**
 * Prefer current key; fall back to older keys and write forward to {@link STORAGE_KEY}.
 * Never throws. Exported for tests (v2 → v1 migration).
 */
export function loadRawState(): string | null {
  const current = getItem(STORAGE_KEY);
  if (current) return current;
  for (const legacy of LEGACY_STORAGE_KEYS) {
    const raw = getItem(legacy);
    if (raw) {
      // Write-forward is best-effort: a quota failure still returns raw so
      // hydrate can proceed in-memory — same contract as before.
      setItem(STORAGE_KEY, raw);
      return raw;
    }
  }
  return null;
}

/**
 * Pure parse of a localStorage JSON blob into a safe AppState overlay.
 * Returns `null` on corrupt / non-object JSON. **Never throws.**
 *
 * Always forces ephemeral fields off (bars, lastRun, logs, live.active, …)
 * even if they were written by an older client.
 */
export function parsePersistedState(raw: string): Partial<AppState> | null {
  try {
    if (typeof raw !== 'string' || !raw) return null;
    const parsed: unknown = JSON.parse(raw);
    // Only plain objects are durable app state (not arrays / primitives / null)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const rawBag = parsed as Record<string, unknown> & Partial<AppState>;
    // Schema migration first (unknown versions pass through; validators
    // below coerce anything unexpected to defaults).
    const bag = migratePersistedBag(rawBag, persistedSchemaVersion(rawBag)) as Record<
      string,
      unknown
    > &
      Partial<AppState>;
    scrubRetiredMockDataPlane(bag);
    // Plaintext secrets from pre-vault blobs move to the session vault.
    // In-memory values stay for the running session; future persists strip them.
    migratePlaintextSecrets((bag as { pluginsConfig?: unknown }).pluginsConfig);
    const source = (typeof bag.source === 'string' && bag.source) || DEFAULTS.source;
    const engine = (typeof bag.engine === 'string' && bag.engine) || DEFAULTS.engine;
    const liveBag =
      bag.live && typeof bag.live === 'object' ? (bag.live as AppState['live']) : undefined;
    const pluginsBag =
      bag.activePlugins && typeof bag.activePlugins === 'object'
        ? (bag.activePlugins as AppState['activePlugins'])
        : undefined;
    const streamId =
      liveBag && typeof liveBag.streamId === 'string'
        ? liveBag.streamId
        : typeof pluginsBag?.stream === 'string'
          ? pluginsBag.stream
          : DEFAULTS.live.streamId;

    // Legacy combined VPS (IP or axis.hoox.sh-as-API) → dedicated Pro API origin.
    // axis.hoox.sh is now the CF Pages PWA; pyne lives at pynescript.online.
    const rawEndpoint =
      typeof bag.endpoint === 'string' && bag.endpoint.trim()
        ? bag.endpoint.trim()
        : DEFAULTS.endpoint;
    const endpoint =
      /^(https?:\/\/162\.254\.38\.194(:5002)?\/?|https:\/\/axis\.hoox\.sh\/?)$/i.test(rawEndpoint)
        ? 'https://pynescript.online'
        : rawEndpoint;

    const savedChartThemes = hydrateSavedChartThemes(
      (bag as { savedChartThemes?: unknown }).savedChartThemes,
    );
    const savedBarThemes = hydrateBarColorThemes(
      (bag as { savedBarThemes?: unknown }).savedBarThemes,
    );
    const chartThemeIds = new Set(savedChartThemes.map((theme) => theme.id));
    const barThemeIds = new Set(savedBarThemes.map((theme) => theme.id));
    const activeSavedThemeId =
      typeof bag.activeSavedThemeId === 'string' && chartThemeIds.has(bag.activeSavedThemeId)
        ? bag.activeSavedThemeId
        : null;
    const activeBarThemeId =
      typeof bag.activeBarThemeId === 'string' && barThemeIds.has(bag.activeBarThemeId)
        ? bag.activeBarThemeId
        : null;

    return {
      ...DEFAULTS,
      // No `...bag` spread: unknown/legacy keys are dropped (D8) and every
      // durable field below is validated with bounds. Ephemeral keys absent
      // here (status, stream, toasts, …) fall back to seed defaults.
      schemaVersion: PERSIST_SCHEMA_VERSION,
      endpoint,
      symbol: hydrateMarketSymbol(bag.symbol),
      interval: hydrateInterval(bag.interval),
      exchange: hydrateExchange(bag.exchange),
      source: hydratePluginId(bag.source, DEFAULTS.source),
      engine: hydratePluginId(bag.engine, DEFAULTS.engine),
      theme: bag.theme === 'light' || bag.theme === 'dark' ? bag.theme : DEFAULTS.theme,
      panes: safeHydrate(
        'panes',
        DEFAULTS.panes.map((p) => ({ ...p })),
        () => sanitizePersistedPanes(bag.panes),
      ),
      chartType: normalizeChartType(bag.chartType),
      priceScaleLabelsVisible:
        typeof bag.priceScaleLabelsVisible === 'boolean'
          ? bag.priceScaleLabelsVisible
          : DEFAULTS.priceScaleLabelsVisible,
      lastValueLabelsVisible:
        typeof bag.lastValueLabelsVisible === 'boolean'
          ? bag.lastValueLabelsVisible
          : DEFAULTS.lastValueLabelsVisible,
      lastValueNamesVisible:
        typeof bag.lastValueNamesVisible === 'boolean'
          ? bag.lastValueNamesVisible
          : DEFAULTS.lastValueNamesVisible,
      priceScaleDecimals: normalizePriceScaleDecimalsMode(
        (bag as { priceScaleDecimals?: unknown }).priceScaleDecimals,
      ),
      strategyUi: {
        ...DEFAULTS.strategyUi,
        ...(bag.strategyUi && typeof bag.strategyUi === 'object'
          ? {
              slippageNextOpen:
                typeof (bag.strategyUi as AppState['strategyUi']).slippageNextOpen === 'boolean'
                  ? (bag.strategyUi as AppState['strategyUi']).slippageNextOpen
                  : DEFAULTS.strategyUi.slippageNextOpen,
              invertTradeLabels:
                typeof (bag.strategyUi as AppState['strategyUi']).invertTradeLabels === 'boolean'
                  ? (bag.strategyUi as AppState['strategyUi']).invertTradeLabels
                  : DEFAULTS.strategyUi.invertTradeLabels,
              exactOnCandle:
                typeof (bag.strategyUi as AppState['strategyUi']).exactOnCandle === 'boolean'
                  ? (bag.strategyUi as AppState['strategyUi']).exactOnCandle
                  : DEFAULTS.strategyUi.exactOnCandle,
              commission: readCommissionModel(
                (bag.strategyUi as { commission?: unknown } | undefined)?.commission,
              ),
            }
          : {}),
      },
      historyBars: clampHistoryBars(
        bag.historyBars ?? (bag as { barLimit?: unknown }).barLimit ?? DEFAULTS.historyBars,
      ),
      rollingWindowBars: clampRollingWindowBars(
        bag.rollingWindowBars ?? DEFAULTS.rollingWindowBars,
      ),
      autoload: typeof bag.autoload === 'boolean' ? bag.autoload : true,
      datasetPersistence: hydrateDatasetPersistence(bag.datasetPersistence),
      live: {
        ...DEFAULTS.live,
        ...liveBag,
        // Never hydrate "live active" as running — user must re-enable
        active: false,
        // Feed/script subscription status is ephemeral — always start empty.
        feeds: {},
        scriptStatus: {},
        preferAfterLoad:
          typeof liveBag?.preferAfterLoad === 'boolean'
            ? liveBag.preferAfterLoad
            : DEFAULTS.live.preferAfterLoad,
        rerunOn: liveBag?.rerunOn === 'bar-close' ? 'bar-close' : 'every-tick',
      },
      editor: {
        ...DEFAULTS.editor,
        ...(bag.editor && typeof bag.editor === 'object' ? bag.editor : {}),
        // A persisted `popout` mode is always stale after reload (D11): the
        // detached window is gone, so boot docked. A live popout
        // re-announces itself through the editor-bridge `hello` handshake and
        // flips back to popout then.
        mode: 'docked' as EditorMode,
      },
      uiScale: clampUiScale(bag.uiScale ?? DEFAULTS.uiScale),
      // Chart theme: hydrate when present; else default and sync base from chrome theme.
      // Isolated (D7): a malformed theme falls back instead of voiding the blob.
      chartTheme: safeHydrate('chartTheme', defaultChartThemeState(), () => {
        if (bag.chartTheme != null) {
          return hydrateChartTheme(bag.chartTheme);
        }
        const chrome = bag.theme === 'light' || bag.theme === 'dark' ? bag.theme : null;
        if (chrome === 'light') return withPreset('void-light');
        if (chrome === 'dark') return withPreset('void-dark');
        return defaultChartThemeState();
      }),
      watchlist: safeHydrate('watchlist', hydrateWatchlistState(undefined), () =>
        hydrateWatchlistState(bag.watchlist),
      ),
      extras: safeHydrate('extras', hydrateExtras(undefined), () => hydrateExtras(bag.extras)),
      indicatorPanel: {
        ...DEFAULTS.indicatorPanel,
        ...(bag.indicatorPanel && typeof bag.indicatorPanel === 'object' ? bag.indicatorPanel : {}),
      },
      dataViewPanel: {
        ...DEFAULTS.dataViewPanel,
        ...(bag.dataViewPanel && typeof bag.dataViewPanel === 'object' ? bag.dataViewPanel : {}),
      },
      layerPanel: {
        ...DEFAULTS.layerPanel,
        ...(bag.layerPanel && typeof bag.layerPanel === 'object' ? bag.layerPanel : {}),
      },
      alertsPanel: {
        ...DEFAULTS.alertsPanel,
        ...(bag.alertsPanel && typeof bag.alertsPanel === 'object' ? bag.alertsPanel : {}),
      },
      editorInputValues:
        bag.editorInputValues && typeof bag.editorInputValues === 'object'
          ? (bag.editorInputValues as Record<string, unknown>)
          : DEFAULTS.editorInputValues,
      editorStrategyProps:
        (bag as { editorStrategyProps?: unknown }).editorStrategyProps &&
        typeof (bag as { editorStrategyProps?: unknown }).editorStrategyProps === 'object'
          ? (bag as { editorStrategyProps: Record<string, unknown> }).editorStrategyProps
          : DEFAULTS.editorStrategyProps,
      // Applied chart scripts (code + pane + colors) — durable so reopen re-paints
      scripts: safeHydrate('scripts', [], () => sanitizePersistedScripts(bag.scripts)),
      pineTablesLocation: safeHydrate('pineTablesLocation', {}, () =>
        hydratePineTablesLocation((bag as { pineTablesLocation?: unknown }).pineTablesLocation),
      ),
      // Ephemeral UI — never hydrate open modals / crosshair from disk
      scriptSettings: { open: false, indicatorId: null },
      crosshair: { time: null, barIndex: null },
      resultsPanel: {
        ...DEFAULTS.resultsPanel,
        ...(bag.resultsPanel && typeof bag.resultsPanel === 'object' ? bag.resultsPanel : {}),
      },
      resultsAutoOpen:
        typeof (bag as { resultsAutoOpen?: unknown }).resultsAutoOpen === 'boolean'
          ? (bag as { resultsAutoOpen: boolean }).resultsAutoOpen
          : DEFAULTS.resultsAutoOpen,
      tier:
        (bag as { tier?: unknown }).tier === 'pro' ||
        (bag as { tier?: unknown }).tier === 'self-hosted' ||
        (bag as { tier?: unknown }).tier === 'free'
          ? (bag as { tier: AccountTier }).tier
          : DEFAULTS.tier,
      logsPanel: {
        ...DEFAULTS.logsPanel,
        ...(bag.logsPanel && typeof bag.logsPanel === 'object' ? bag.logsPanel : {}),
        open: false,
      },
      statusPanel: {
        ...DEFAULTS.statusPanel,
        ...(bag.statusPanel && typeof bag.statusPanel === 'object' ? bag.statusPanel : {}),
        // The deck is a working surface, not a boot state: always start closed.
        open: false,
        height: clampStatusDeckHeight(
          (bag.statusPanel as AppState['statusPanel'] | undefined)?.height,
        ),
      },
      profilerEnabled: !!bag.profilerEnabled,
      inlineDebugEnabled: !!(bag as { inlineDebugEnabled?: boolean }).inlineDebugEnabled,
      debugPinsEnabled: !!(bag as { debugPinsEnabled?: boolean }).debugPinsEnabled,
      editorRulerEnabled:
        typeof (bag as { editorRulerEnabled?: boolean }).editorRulerEnabled === 'boolean'
          ? !!(bag as { editorRulerEnabled?: boolean }).editorRulerEnabled
          : DEFAULTS.editorRulerEnabled,
      shortcuts: safeHydrate('shortcuts', { overrides: {} }, () =>
        hydrateShortcuts((bag as { shortcuts?: unknown }).shortcuts),
      ),
      editorWrapEnabled:
        typeof (bag as { editorWrapEnabled?: boolean }).editorWrapEnabled === 'boolean'
          ? !!(bag as { editorWrapEnabled?: boolean }).editorWrapEnabled
          : DEFAULTS.editorWrapEnabled,
      ...(() => {
        const rail = hydrateEditorRightRail(bag);
        return {
          editorRightRail: rail,
          editorMinimapEnabled: rail === 'minimap',
        };
      })(),
      editorFeatureBarEnabled:
        typeof (bag as { editorFeatureBarEnabled?: boolean }).editorFeatureBarEnabled === 'boolean'
          ? !!(bag as { editorFeatureBarEnabled?: boolean }).editorFeatureBarEnabled
          : DEFAULTS.editorFeatureBarEnabled,
      editorIntel: safeHydrate('editorIntel', readEditorIntel(undefined), () =>
        readEditorIntel((bag as { editorIntel?: unknown }).editorIntel),
      ),
      activePlugins: {
        ...DEFAULTS.activePlugins,
        ...pluginsBag,
        source: pluginsBag?.source || source,
        engine: pluginsBag?.engine || engine,
        stream: typeof pluginsBag?.stream === 'string' ? pluginsBag.stream : streamId,
        storage: pluginsBag?.storage || DEFAULTS.activePlugins.storage,
      },
      provider: safeHydrate('provider', { ...DEFAULT_PROVIDER }, () =>
        hydrateProviderSession(
          (bag as { provider?: unknown }).provider,
          pluginsBag?.source || source,
          pluginsBag?.stream || streamId,
          (() => {
            const cfg = (bag as { pluginsConfig?: Record<string, unknown> }).pluginsConfig;
            const src = cfg?.['source:ccxt-rest'] as Record<string, unknown> | undefined;
            return typeof src?.['exchange'] === 'string' ? src['exchange'] : undefined;
          })(),
        ),
      ) as ProviderSession,
      pluginsConfig:
        bag.pluginsConfig && typeof bag.pluginsConfig === 'object'
          ? (bag.pluginsConfig as AppState['pluginsConfig'])
          : DEFAULTS.pluginsConfig,
      // Do not hydrate lastRun / runResults / logs / series cache / full telemetry / bars from storage
      lastRun: null,
      runResults: {},
      resultsFocusId: null,
      newestRunId: null,
      indicatorSeries: {},
      logs: [],
      bars: [],
      chartDataGen: 0,
      // Live editor pre-eval — always start clean
      preEval: {
        diagnostics: [],
        hasErrors: false,
        pending: false,
        source: '',
      },
      // Fresh planes only — never spread DEFAULTS.telemetry (shared with live store)
      // and never restore plane state from disk.
      telemetry: {
        source: idlePlane(
          pluginsBag?.source || source || DEFAULTS.activePlugins.source,
          'Source',
          'rest',
        ),
        stream: idlePlane(
          (typeof pluginsBag?.stream === 'string' ? pluginsBag.stream : streamId) ||
            DEFAULTS.live.streamId,
          'Stream',
          'ws',
        ),
        engine: idlePlane(
          pluginsBag?.engine || engine || DEFAULTS.activePlugins.engine,
          'Engine',
          'ws',
        ),
        storage: idlePlane(
          pluginsBag?.storage || DEFAULTS.activePlugins.storage,
          'Storage',
          'local',
        ),
        runLatencySamples: [],
        lastTick: null,
        hud: {
          compact: true,
          overlay: false,
          diagnostics: false,
          ...(bag.telemetry &&
          typeof bag.telemetry === 'object' &&
          (bag.telemetry as TelemetryState).hud &&
          typeof (bag.telemetry as TelemetryState).hud === 'object'
            ? (bag.telemetry as TelemetryState).hud
            : {}),
        },
        // Opt-in error share prompt — default false unless explicitly true
        shareOnError: !!(
          bag.telemetry &&
          typeof bag.telemetry === 'object' &&
          (bag.telemetry as TelemetryState).shareOnError === true
        ),
      },
      // Ephemeral error-share toast — never restore from disk
      errorShareOffer: null,
      // Ephemeral presentation modes — always start normal
      presentation: { fullscreen: false, chartOnly: false },
      // Drawing tool always starts as cursor; list normalized for dual legacy/style fields
      drawingTool: 'cursor',
      drawings: safeHydrate('drawings', [], () => normalizeUserDrawings(bag.drawings)) as Drawing[],

      drawingPrefs: safeHydrate('drawingPrefs', hydrateDrawingPrefs(undefined), () =>
        hydrateDrawingPrefs(bag.drawingPrefs),
      ),
      drawingUi: safeHydrate('drawingUi', { ...DEFAULTS.drawingUi }, () => ({
        ...DEFAULTS.drawingUi,
        ...(bag.drawingUi && typeof bag.drawingUi === 'object' ? bag.drawingUi : {}),
        lastToolByGroup:
          bag.drawingUi &&
          typeof bag.drawingUi === 'object' &&
          (bag.drawingUi as AppState['drawingUi']).lastToolByGroup &&
          typeof (bag.drawingUi as AppState['drawingUi']).lastToolByGroup === 'object'
            ? { ...(bag.drawingUi as AppState['drawingUi']).lastToolByGroup }
            : { ...DEFAULTS.drawingUi.lastToolByGroup },
      })),
      // Ephemeral selection — never hydrate from disk
      selectedDrawingId: null,
      panelChrome: safeHydrate('panelChrome', defaultPanelChromeMap(), () =>
        mergePanelChrome(bag.panelChrome, {
          // Bridge legacy open/width into chrome on first load
          watchlist: {
            open:
              bag.watchlist && typeof bag.watchlist === 'object'
                ? (bag.watchlist as AppState['watchlist']).open
                : DEFAULTS.watchlist.open,
            w:
              bag.watchlist && typeof bag.watchlist === 'object'
                ? (bag.watchlist as AppState['watchlist']).width
                : DEFAULTS.watchlist.width,
          },
          indicators: {
            open:
              bag.indicatorPanel && typeof bag.indicatorPanel === 'object'
                ? (bag.indicatorPanel as AppState['indicatorPanel']).open
                : DEFAULTS.indicatorPanel.open,
            w:
              bag.indicatorPanel && typeof bag.indicatorPanel === 'object'
                ? (bag.indicatorPanel as AppState['indicatorPanel']).width
                : DEFAULTS.indicatorPanel.width,
          },
          editor: {
            open:
              bag.editor && typeof bag.editor === 'object'
                ? (bag.editor as AppState['editor']).open
                : DEFAULTS.editor.open,
            w:
              bag.editor && typeof bag.editor === 'object'
                ? (bag.editor as AppState['editor']).width
                : DEFAULTS.editor.width,
            dock:
              bag.editor &&
              typeof bag.editor === 'object' &&
              (bag.editor as AppState['editor']).mode === 'popout'
                ? 'window'
                : 'right',
          },
          logs: {
            open: false,
            h:
              bag.logsPanel && typeof bag.logsPanel === 'object'
                ? (bag.logsPanel as AppState['logsPanel']).height
                : DEFAULTS.logsPanel.height,
          },
          dataview: {
            open:
              bag.dataViewPanel && typeof bag.dataViewPanel === 'object'
                ? !!(bag.dataViewPanel as AppState['dataViewPanel']).open
                : false,
            w:
              bag.dataViewPanel && typeof bag.dataViewPanel === 'object'
                ? (bag.dataViewPanel as AppState['dataViewPanel']).width
                : 240,
          },
          layers: {
            open:
              bag.layerPanel && typeof bag.layerPanel === 'object'
                ? !!(bag.layerPanel as AppState['layerPanel']).open
                : false,
            w:
              bag.layerPanel && typeof bag.layerPanel === 'object'
                ? (bag.layerPanel as AppState['layerPanel']).width
                : 240,
          },
          alerts: {
            open:
              bag.alertsPanel && typeof bag.alertsPanel === 'object'
                ? !!(bag.alertsPanel as AppState['alertsPanel']).open
                : false,
            w:
              bag.alertsPanel && typeof bag.alertsPanel === 'object'
                ? (bag.alertsPanel as AppState['alertsPanel']).width
                : 280,
          },
        }),
      ),
      chartLayout: safeHydrate(
        'chartLayout',
        defaultChartLayout({
          symbol: DEFAULTS.symbol,
          interval: DEFAULTS.interval,
          exchange: DEFAULTS.exchange,
        }),
        () =>
          normalizeChartLayout((bag as { chartLayout?: ChartLayoutState }).chartLayout, {
            symbol: hydrateMarketSymbol(bag.symbol),
            interval: hydrateInterval(bag.interval),
            exchange: hydrateExchange(bag.exchange),
            chartType: normalizeChartType(bag.chartType),
          }),
      ),
      savedLayouts: safeHydrate('savedLayouts', [], () =>
        Array.isArray((bag as { savedLayouts?: unknown }).savedLayouts)
          ? ((bag as { savedLayouts: SavedChartLayout[] }).savedLayouts || [])
              .filter((l) => l && typeof l === 'object' && typeof l.id === 'string')
              .slice(0, 40)
          : [],
      ),
      savedChartThemes,
      savedBarThemes,
      activeSavedThemeId,
      activeBarThemeId,
      compare: safeHydrate('compare', hydrateCompare(undefined), () => hydrateCompare(bag.compare)),
      onchain: safeHydrate('onchain', hydrateOnchain(undefined), () =>
        hydrateOnchain((bag as { onchain?: unknown }).onchain),
      ),
      topbar: safeHydrate('topbar', hydrateTopbar(undefined), () =>
        hydrateTopbar((bag as { topbar?: unknown }).topbar),
      ),
      notifications: safeHydrate('notifications', hydrateNotifications(undefined), () =>
        hydrateNotifications((bag as { notifications?: unknown }).notifications),
      ),
    };
  } catch {
    return null;
  }
}

/**
 * Normalize applied-script list from disk. Drops entries without id/code so
 * reopen cannot re-apply empty shells. Keeps paneId / colors / inputs.
 */
export function sanitizePersistedScripts(raw: unknown): Indicator[] {
  if (!Array.isArray(raw)) return [];
  const out: Indicator[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i];
    if (!s || typeof s !== 'object') continue;
    const o = s as Record<string, unknown>;
    const id = typeof o['id'] === 'string' ? o['id'].trim() : '';
    const code = typeof o['code'] === 'string' ? o['code'] : '';
    if (!id || !code.trim()) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    const name =
      typeof o['name'] === 'string' && o['name'].trim() ? o['name'].trim() : `Script ${i + 1}`;
    const paneId =
      typeof o['paneId'] === 'string' && o['paneId'].trim() ? o['paneId'].trim() : 'price';
    const plots: Record<string, { color: string; custom?: boolean }> = {};
    if (o['plots'] && typeof o['plots'] === 'object' && !Array.isArray(o['plots'])) {
      for (const [k, v] of Object.entries(o['plots'] as Record<string, unknown>)) {
        if (v && typeof v === 'object' && typeof (v as { color?: unknown }).color === 'string') {
          const entry: { color: string; custom?: boolean } = {
            color: String((v as { color: string }).color),
          };
          if ((v as { custom?: unknown }).custom === true) entry.custom = true;
          plots[k] = entry;
        }
      }
    }
    const item: Indicator = {
      id,
      name,
      code,
      paneId,
      visible: o['visible'] !== false,
      plots,
    };
    if (
      o['inputValues'] &&
      typeof o['inputValues'] === 'object' &&
      !Array.isArray(o['inputValues'])
    ) {
      item.inputValues = { ...(o['inputValues'] as Record<string, unknown>) };
    }
    if (
      o['strategyProps'] &&
      typeof o['strategyProps'] === 'object' &&
      !Array.isArray(o['strategyProps'])
    ) {
      item.strategyProps = { ...(o['strategyProps'] as Record<string, unknown>) };
    }
    out.push(item);
  }
  return out;
}

/**
 * Back up a corrupt blob to a capped sidecar key, then clear the source key
 * only when the backup landed (D6). A single `.corrupt` sidecar per source is
 * the cap — repeated corrupt boots overwrite it instead of growing storage.
 * When the backup itself fails (quota), the source key is kept so user state
 * is never silently deleted; boot still proceeds with defaults/legacy keys.
 *
 * @returns true when the source key was cleared (backed up or already empty)
 */
export function backupAndClearCorrupt(sourceKey: string, backupKey: string): boolean {
  const raw = getItem(sourceKey);
  if (!raw) return true;
  if (!setItem(backupKey, raw)) return false;
  removeItem(sourceKey);
  return true;
}

/**
 * Hydrate durable fields from localStorage. Corrupt JSON is backed up to a
 * capped sidecar key (never silently deleted) and never throws — boot always
 * gets defaults + any valid overlay.
 */
function loadPersisted(): Partial<AppState> {
  try {
    // Prefer v1 when it parses; if v1 is corrupt, try legacy keys before giving up.
    const current = getItem(STORAGE_KEY);
    if (current) {
      const overlay = parsePersistedState(current);
      if (overlay) return overlay;
      // Corrupt v1 — back it up (never silently delete user state) so the
      // failure is diagnosable, then fall through to legacy keys / defaults.
      warnPersistOnce(
        '[axis] stored app state failed to parse; moved to backup key and started with defaults',
      );
      backupAndClearCorrupt(STORAGE_KEY, `${STORAGE_KEY}.corrupt`);
    }
    for (const legacy of LEGACY_STORAGE_KEYS) {
      const raw = getItem(legacy);
      if (!raw) continue;
      const overlay = parsePersistedState(raw);
      if (overlay) {
        // Write-forward is best-effort: quota still hydrates in-memory.
        setItem(STORAGE_KEY, raw);
        return overlay;
      }
      // Corrupt legacy blobs get the same capped backup treatment (D6) —
      // previously they were removed unconditionally with no backup.
      warnPersistOnce(`[axis] legacy stored state ${legacy} failed to parse; moved to backup key`);
      backupAndClearCorrupt(legacy, `${legacy}.corrupt`);
    }
  } catch {
    /* localStorage / parse — fall through to defaults */
  }
  return {};
}

/** Whether the last durable write hit a storage quota error (session flag). */
export function isPersistQuotaExceeded(): boolean {
  return persistQuotaExceeded;
}

/** Test helper: clear the session quota flag. */
export function resetPersistQuotaFlag(): void {
  persistQuotaExceeded = false;
  persistWriteWarned = false;
}

/** Restore durable shortcut overrides; unknown shapes fall back to empty. */
function hydrateShortcuts(raw: unknown): ShortcutSlice {
  if (!raw || typeof raw !== 'object') return { overrides: {} };
  const bag = raw as { overrides?: unknown };
  if (!bag.overrides || typeof bag.overrides !== 'object') return { overrides: {} };
  const overrides: ShortcutOverrides = {};
  for (const [id, chord] of Object.entries(bag.overrides as Record<string, unknown>)) {
    if (chord === null) overrides[id] = null;
    else if (typeof chord === 'string' && chord.trim()) overrides[id] = chord.trim();
  }
  return { overrides };
}

/** Restore durable compare prefs; always clear bars / loading / error. */
function hydrateCompare(raw: unknown): CompareState {
  const base = { ...DEFAULTS.compare };
  if (!raw || typeof raw !== 'object') return base;
  const c = raw as Partial<CompareState>;
  return {
    enabled: !!c.enabled,
    symbol: typeof c.symbol === 'string' ? c.symbol.toUpperCase().trim() : '',
    mode: c.mode === 'absolute' ? 'absolute' : 'percent',
    normalizeMain: !!c.normalizeMain,
    bars: [],
    gen: 0,
    loading: false,
    error: null,
  };
}

/** Restore durable on-chain panel prefs (protocol slug/name only). */
function hydrateOnchain(raw: unknown): OnchainState {
  const base = { ...DEFAULTS.onchain };
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Partial<OnchainState>;
  return {
    lastProtocolSlug: typeof o.lastProtocolSlug === 'string' ? o.lastProtocolSlug : '',
    lastProtocolName: typeof o.lastProtocolName === 'string' ? o.lastProtocolName : '',
  };
}

/** Restore per-script Pine table locations (`chart` default, `bottom` opt-in). */
export function hydratePineTablesLocation(raw: unknown): Record<string, 'chart' | 'bottom'> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, 'chart' | 'bottom'> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const id = String(k || '').trim();
    if (!id || id.length > 128) continue;
    if (v === 'bottom') out[id] = 'bottom';
    else if (v === 'chart') out[id] = 'chart';
    // Unknown / legacy values coerce to chart (no bottom opt-in by default).
  }
  return out;
}

/** Restore drawing style prefs; `byKind` is a shallow map of per-tool extras. */
function hydrateDrawingPrefs(raw: unknown): AppState['drawingPrefs'] {
  const base: AppState['drawingPrefs'] = {
    ...DEFAULTS.drawingPrefs,
    byKind: { ...(DEFAULTS.drawingPrefs.byKind || {}) },
  };
  if (!raw || typeof raw !== 'object') return base;
  const p = raw as Partial<AppState['drawingPrefs']>;
  const next: AppState['drawingPrefs'] = {
    ...base,
    ...(typeof p.color === 'string' ? { color: p.color } : {}),
    ...(typeof p.width === 'number' && Number.isFinite(p.width) ? { width: p.width } : {}),
    ...(p.lineStyle === 'solid' || p.lineStyle === 'dashed' || p.lineStyle === 'dotted'
      ? { lineStyle: p.lineStyle }
      : {}),
    ...(typeof p.fillOpacity === 'number' && Number.isFinite(p.fillOpacity)
      ? { fillOpacity: p.fillOpacity }
      : {}),
  };
  if (p.byKind && typeof p.byKind === 'object' && !Array.isArray(p.byKind)) {
    next.byKind = { ...base.byKind, ...p.byKind };
  }
  return next;
}

/**
 * Restore topbar button visibility. Missing or non-boolean keys hydrate as
 * `true`, so a new button ships visible without a migration.
 */
export function hydrateTopbar(raw: unknown): TopbarSettings {
  const base = { ...DEFAULTS.topbar };
  if (!raw || typeof raw !== 'object') return base;
  const t = raw as Record<string, unknown>;
  const bool = (k: string) =>
    typeof t[k] === 'boolean' ? (t[k] as boolean) : base[k as keyof TopbarSettings];
  return {
    brand: bool('brand'),
    market: bool('market'),
    data: bool('data'),
    compute: bool('compute'),
    layout: bool('layout'),
    panels: bool('panels'),
    panelsWatchlist: bool('panelsWatchlist'),
    panelsEditor: bool('panelsEditor'),
    panelsLibrary: bool('panelsLibrary'),
    panelsScripts: bool('panelsScripts'),
    panelsInputs: bool('panelsInputs'),
    panelsLayers: bool('panelsLayers'),
    panelsDsm: bool('panelsDsm'),
    panelsOnchain: bool('panelsOnchain'),
    panelsAlerts: bool('panelsAlerts'),
    panelsAi: bool('panelsAi'),
    panelsValues: bool('panelsValues'),
    panelsResults: bool('panelsResults'),
    panelsExtra: bool('panelsExtra'),
    panelsScriptLogs: bool('panelsScriptLogs'),
    panelsSystemLogs: bool('panelsSystemLogs'),
    panelsStatus: bool('panelsStatus'),
    system: bool('system'),
  };
}

/** Restore durable notification prefs; unknown shapes fall back to defaults. */
export function hydrateNotifications(raw: unknown): NotificationSettings {
  const base = DEFAULT_NOTIFICATIONS;
  if (!raw || typeof raw !== 'object') {
    return { ...base, categories: { ...base.categories } };
  }
  const bag = raw as Partial<NotificationSettings> & Record<string, unknown>;
  const levels: LogLevel[] = ['info', 'ok', 'warn', 'error'];
  const levelMin: LogLevel =
    typeof bag.levelMin === 'string' && (levels as string[]).includes(bag.levelMin)
      ? (bag.levelMin as LogLevel)
      : base.levelMin;
  const num = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v)
      ? Math.min(max, Math.max(min, Math.round(v)))
      : fallback;
  const rawCats =
    bag.categories && typeof bag.categories === 'object'
      ? (bag.categories as Record<string, unknown>)
      : {};
  return {
    enabled: typeof bag.enabled === 'boolean' ? bag.enabled : base.enabled,
    levelMin,
    categories: {
      run: typeof rawCats['run'] === 'boolean' ? rawCats['run'] : true,
      data: typeof rawCats['data'] === 'boolean' ? rawCats['data'] : true,
      stream: typeof rawCats['stream'] === 'boolean' ? rawCats['stream'] : true,
      engine: typeof rawCats['engine'] === 'boolean' ? rawCats['engine'] : true,
      scripts: typeof rawCats['scripts'] === 'boolean' ? rawCats['scripts'] : true,
      workspace: typeof rawCats['workspace'] === 'boolean' ? rawCats['workspace'] : true,
      system: typeof rawCats['system'] === 'boolean' ? rawCats['system'] : true,
    },
    durationMs: num(bag.durationMs, base.durationMs, 1500, 30000),
    maxVisible: num(bag.maxVisible, base.maxVisible, 1, 6),
    dedupeWindowMs: num(bag.dedupeWindowMs, base.dedupeWindowMs, 0, 60000),
  };
}

function mergePanelChrome(
  raw: unknown,
  legacy: Partial<Record<PanelId, Partial<PanelChrome>>>,
): Record<PanelId, PanelChrome> {
  const base = defaultPanelChromeMap();
  const bag =
    raw && typeof raw === 'object'
      ? ({ ...(raw as Record<string, unknown>) } as Record<string, unknown>)
      : {};
  // Migrate pre-rename panel id `pinelogs` → `scriptlogs`
  if (bag['pinelogs'] && !bag['scriptlogs']) {
    bag['scriptlogs'] = bag['pinelogs'];
  }
  delete bag['pinelogs'];
  const src = bag as Partial<Record<PanelId, Partial<PanelChrome>>>;
  for (const id of Object.keys(base) as PanelId[]) {
    const fromDisk = src[id] || {};
    const fromLegacy = legacy[id] || {};
    const hoverSlideRaw =
      typeof fromDisk.hoverSlide === 'boolean'
        ? fromDisk.hoverSlide
        : typeof fromLegacy.hoverSlide === 'boolean'
          ? fromLegacy.hoverSlide
          : base[id].hoverSlide;
    const chartOverlayRaw =
      typeof fromDisk.chartOverlay === 'boolean'
        ? fromDisk.chartOverlay
        : typeof fromLegacy.chartOverlay === 'boolean'
          ? fromLegacy.chartOverlay
          : base[id].chartOverlay;
    const overlayOpacityRaw =
      fromDisk.overlayOpacity ?? fromLegacy.overlayOpacity ?? base[id].overlayOpacity;
    base[id] = {
      ...base[id],
      ...fromLegacy,
      ...fromDisk,
      open: typeof fromDisk.open === 'boolean' ? fromDisk.open : !!fromLegacy.open || base[id].open,
      dock: (fromDisk.dock || fromLegacy.dock || base[id].dock) as PanelDock,
      x: Number(fromDisk.x ?? fromLegacy.x ?? base[id].x) || base[id].x,
      y: Number(fromDisk.y ?? fromLegacy.y ?? base[id].y) || base[id].y,
      w: Number(fromDisk.w ?? fromLegacy.w ?? base[id].w) || base[id].w,
      h: Number(fromDisk.h ?? fromLegacy.h ?? base[id].h) || base[id].h,
      z: Number(fromDisk.z ?? fromLegacy.z ?? base[id].z) || base[id].z,
      hoverSlide: !!hoverSlideRaw,
      chartOverlay: !!chartOverlayRaw,
      overlayOpacity: clampOverlayOpacity(overlayOpacityRaw ?? DEFAULT_OVERLAY_OPACITY),
    };
  }
  return base;
}

function pairedStreamFor(sourceId: string): string {
  const under = sourceId === 'data-manager' ? getDataManagerSelection()?.sourceId : undefined;
  return pairStreamForSource(sourceId, under);
}

function ccxtExchangeFromBags(): string {
  const bags = store.pluginsConfig || {};
  const src = bags['source:ccxt-rest'] as Record<string, unknown> | undefined;
  const stm = bags['stream:ccxt-ws'] as Record<string, unknown> | undefined;
  return String(src?.['exchange'] || stm?.['exchange'] || '')
    .trim()
    .toLowerCase();
}

function syncProviderSession(): void {
  const sourceId = store.source || store.activePlugins?.source || DEFAULTS.source;
  const streamId = store.live?.streamId || store.activePlugins?.stream || DEFAULTS.live.streamId;
  const prev = store.provider;
  const ccxtExchange =
    sourceId === 'ccxt-rest' || streamId === 'ccxt-ws' ? ccxtExchangeFromBags() : '';
  const isCcxt = sourceId === 'ccxt-rest' || sourceId.startsWith('ccxt:');
  let gateway = prev?.gateway;
  if (isCcxt && (!gateway || gateway === 'direct')) gateway = 'pyne';
  if (!isCcxt && gateway === 'pyne' && prev?.sourceId === 'ccxt-rest') gateway = 'direct';
  const next = buildProviderSession(sourceId, streamId, {
    underlyingSourceId:
      sourceId === 'data-manager' ? getDataManagerSelection()?.sourceId : undefined,
    authMode: prev?.authMode,
    credentialId: prev?.credentialId,
    gateway,
    market: prev?.market,
    ccxtExchange: ccxtExchange || undefined,
  });
  const allowed = marketsForVenue(next.venue);
  if (!allowed.includes(next.market)) next.market = 'spot';
  setStore('provider', next);
  if (ccxtExchange) {
    setStore('exchange', ccxtExchange);
  } else if (
    next.venue !== 'generic' &&
    next.venue !== 'cache' &&
    next.venue !== 'upload' &&
    next.venue !== 'mock'
  ) {
    setStore('exchange', next.venue);
  }
}

/**
 * Select an active plugin and keep flat legacy fields + telemetry plane ids aligned.
 * Source changes re-pair the live stream so aggregators cannot mix venues.
 * Persists immediately. Engine switch resets engine telemetry (pyodide shows “connecting”).
 */
export function setActivePlugin(
  kind: 'source' | 'stream' | 'engine' | 'storage',
  id: string,
): void {
  // Retired synthetic ids are not selectable. Map them onto the real default.
  let next = id;
  if (kind === 'source' && next === 'mock-walk') next = DEFAULTS.source;
  if (kind === 'stream' && next === 'mock-poll') {
    const sourceId =
      store.source === 'mock-walk' ? DEFAULTS.source : store.source || DEFAULTS.source;
    next = pairedStreamFor(sourceId);
  }
  id = next;
  setStore('activePlugins', kind, id);
  if (kind === 'source') {
    setStore('source', id);
    const streamId = pairedStreamFor(id);
    setStore('activePlugins', 'stream', streamId);
    setStore('live', 'streamId', streamId);
    if (store.telemetry?.stream) {
      setStore('telemetry', 'stream', 'id', streamId);
    }
  }
  if (kind === 'engine') setStore('engine', id);
  if (kind === 'stream') setStore('live', 'streamId', id);
  // Keep telemetry plane ids in sync (names/transport refined by loaders)
  if (store.telemetry?.[kind]) {
    setStore('telemetry', kind, 'id', id);
    if (kind === 'stream' && !store.live.active) {
      setStore('telemetry', 'stream', 'state', 'idle');
    }
    if (kind === 'engine') {
      const family = engineFamilyForText(id);
      // Prefer idle/open state from loaders; reset error on switch
      setStore('telemetry', 'engine', 'state', family === 'pyodide' ? 'connecting' : 'idle');
      setStore('telemetry', 'engine', 'error', null);
      setStore(
        'telemetry',
        'engine',
        'detail',
        family === 'pyodide' ? 'select · will load ~20–30s' : undefined,
      );
      setStore(
        'telemetry',
        'engine',
        'transport',
        family === 'pyodide'
          ? 'local'
          : family === 'server'
            ? 'ws'
            : family === 'worker'
              ? 'rest'
              : store.telemetry.engine.transport,
      );
      // Seed Backend URL when switching to a worker engine if endpoint is empty or Flask loopback
      if (family === 'worker') {
        const ep = String(store.endpoint || '').trim();
        const isPw = engineFamilyForText(ep) === 'worker';
        const isLoop = !ep || /127\.0\.0\.1|localhost/i.test(ep) || ep.includes(':5002');
        if (!isPw && isLoop) {
          setStore('endpoint', 'https://pyne-worker.cryptolinx.workers.dev');
        } else if (!isPw && !ep) {
          setStore('endpoint', 'https://pyne-worker.cryptolinx.workers.dev');
        }
      }
    }
  }
  if (kind === 'source' || kind === 'stream') syncProviderSession();
  persist();
}

/**
 * Vault handle only — never secrets. Called from `putCredential` / `deleteCredential`.
 */
export function applyProviderVaultAuth(
  credentialId: string | undefined,
  authenticated: boolean,
): void {
  const prev = store.provider || DEFAULT_PROVIDER;
  const next: ProviderSession = {
    ...prev,
    authMode: authenticated ? 'authenticated' : 'public',
  };
  if (credentialId) next.credentialId = credentialId;
  else delete next.credentialId;
  // reconcile: Solid merge would keep a stale credentialId when the key is omitted
  setStore('provider', reconcile(next));
}

/**
 * Deep-ish seed for createStore so nested DEFAULTS objects (telemetry, live,
 * panels, …) are never shared with the live store. setStore path updates would
 * otherwise mutate DEFAULTS and poison parsePersistedState / reset helpers.
 */
function seedStoreState(overlay: Partial<AppState> | null | undefined): AppState {
  const base: AppState = {
    ...DEFAULTS,
    activePlugins: { ...DEFAULTS.activePlugins },
    live: { ...DEFAULTS.live, feeds: {}, scriptStatus: {} },
    editor: { ...DEFAULTS.editor },
    watchlist: cloneWatchlistState(DEFAULTS.watchlist),
    indicatorPanel: { ...DEFAULTS.indicatorPanel },
    dataViewPanel: { ...DEFAULTS.dataViewPanel },
    layerPanel: { ...DEFAULTS.layerPanel },
    alertsPanel: { ...DEFAULTS.alertsPanel },
    resultsPanel: { ...DEFAULTS.resultsPanel },
    logsPanel: { ...DEFAULTS.logsPanel },
    statusPanel: { ...DEFAULTS.statusPanel },
    scriptSettings: { ...DEFAULTS.scriptSettings },
    crosshair: { ...DEFAULTS.crosshair },
    preEval: { ...DEFAULTS.preEval, diagnostics: [] },
    presentation: { ...DEFAULTS.presentation },
    drawingPrefs: {
      ...DEFAULTS.drawingPrefs,
      byKind: { ...(DEFAULTS.drawingPrefs.byKind || {}) },
    },
    drawingUi: {
      ...DEFAULTS.drawingUi,
      lastToolByGroup: { ...DEFAULTS.drawingUi.lastToolByGroup },
    },
    strategyUi: { ...DEFAULTS.strategyUi },
    stream: { ...DEFAULTS.stream },
    shortcuts: { overrides: { ...DEFAULTS.shortcuts.overrides } },
    editorIntel: { ...DEFAULTS.editorIntel },
    compare: { ...DEFAULTS.compare, bars: [] },
    onchain: { ...DEFAULTS.onchain },
    // D9: topbar/extras were missing here, so the live store shared the
    // DEFAULTS object by reference — a setStore path update would mutate
    // DEFAULTS and poison parsePersistedState / reset helpers.
    topbar: { ...DEFAULTS.topbar },
    extras: {
      ...DEFAULTS.extras,
      priceCard: { ...DEFAULTS.extras.priceCard },
      ticker: {
        ...DEFAULTS.extras.ticker,
        symbols: [...DEFAULTS.extras.ticker.symbols],
      },
      alertOverlay: { ...DEFAULTS.extras.alertOverlay },
    },
    notifications: {
      ...DEFAULT_NOTIFICATIONS,
      categories: { ...DEFAULT_NOTIFICATIONS.categories },
    },
    chartTheme: defaultChartThemeState(),
    savedChartThemes: [],
    savedBarThemes: [],
    activeSavedThemeId: null,
    activeBarThemeId: null,
    panes: DEFAULTS.panes.map((p) => ({ ...p })),
    scripts: [],
    drawings: [],
    logs: [],
    toasts: [],
    bars: [],
    runResults: {},
    pineTablesLocation: {},
    indicatorSeries: {},
    editorInputValues: {},
    editorStrategyProps: {},
    pluginsConfig: {},
    provider: { ...DEFAULT_PROVIDER },
    savedLayouts: [],
    panelChrome: defaultPanelChromeMap(),
    chartLayout: defaultChartLayout({
      symbol: DEFAULTS.symbol,
      interval: DEFAULTS.interval,
      exchange: DEFAULTS.exchange,
    }),
    telemetry: {
      source: idlePlane('binance-rest', 'Binance REST', 'rest'),
      stream: idlePlane('binance-ws', 'Binance WebSocket', 'ws'),
      engine: idlePlane('server', 'Server-Side', 'ws'),
      storage: idlePlane('local', 'Local', 'local'),
      runLatencySamples: [],
      lastTick: null,
      hud: { compact: true, overlay: false, diagnostics: false },
      shareOnError: false,
    },
    errorShareOffer: null,
    selectedDrawingId: null,
    lastRun: null,
    lastRunMs: null,
    chartDataGen: 0,
  };
  if (!overlay) return base;
  // Overlay wins for top-level keys; nested bags from parsePersistedState are already fresh.
  return { ...base, ...overlay };
}

/**
 * Reactive app state + setter. Hydrated once at module load from localStorage.
 * Prefer domain helpers below for multi-field updates that must persist correctly.
 */
export const [store, setStoreRaw] = createStore<AppState>(seedStoreState(loadPersisted()));

/** Solid 1.x path-setter adapter — see `legacy-setter.ts`. */
export const setStore = legacyStoreSetter(setStoreRaw);

/** True when market-field changes should fetch OHLCV automatically (default on). */
export function isAutoloadEnabled(): boolean {
  return store.autoload !== false;
}

// Sync the DatasetStore sink with the persisted persistence switch (boot).
try {
  setPersistenceMode(store.datasetPersistence);
  onSinkError((mode, key, err) => {
    const msg = err instanceof Error ? err.message : String(err);
    appendLog('warn', `Dataset ${mode} write failed for ${key}: ${msg}`, 'dsm');
  });
} catch {
  /* dataset-store optional at boot */
}

// Apply theme + density as soon as the store hydrates (before first paint when possible)
{
  const chartTheme = store.chartTheme || defaultChartThemeState();
  try {
    applyThemeToDocument(chartTheme);
    const tm = getThemeManager();
    tm.setState(chartTheme);
  } catch {
    /* ignore */
  }
  if (typeof document !== 'undefined') {
    try {
      // Prefer chartTheme.base when present; fall back to chrome theme
      const base = chartTheme.base || store.theme || 'dark';
      document.documentElement.setAttribute('data-theme', base);
      applyUiScale(store.uiScale);
    } catch {
      /* ignore */
    }
  }
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;

/** True while a debounced {@link persist} write is scheduled. */
export function isPersistPending(): boolean {
  return persistTimer != null;
}

/**
 * Detect QuotaExceededError across browsers (DOMException name/code variants).
 */
export function isQuotaExceededError(err: unknown): boolean {
  if (err == null || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number; message?: string };
  if (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
    return true;
  }
  // Legacy WebKit / IE codes
  if (e.code === 22 || e.code === 1014) return true;
  if (typeof e.message === 'string' && /quota/i.test(e.message)) return true;
  return false;
}

/**
 * Build the durable JSON payload (omits bars, lastRun, logs, …).
 *
 * Avoids walking the full `unwrap(store)` tree (would deep-copy 10k–100k
 * bars + lastRun series). Only durable subtrees are unwrapped.
 */
function buildPersistPayload(opts?: { slim?: boolean }): Record<string, unknown> {
  const s = store;
  const compare = s.compare;
  const telemetry = s.telemetry;

  // Vault any plaintext secrets the running session holds in plugin bags
  // (legacy src/ui forms write straight into the store) before the payload
  // below strips them — reload in the same tab keeps working, localStorage
  // never carries secrets at rest (D1).
  try {
    captureSecretsFromBags(s.pluginsConfig);
  } catch {
    /* capture must never break persist */
  }

  const base: Record<string, unknown> = {
    schemaVersion: PERSIST_SCHEMA_VERSION,
    symbol: s.symbol,
    interval: s.interval,
    exchange: s.exchange,
    source: s.source,
    endpoint: s.endpoint,
    engine: s.engine,
    historyBars: s.historyBars,
    rollingWindowBars: s.rollingWindowBars,
    autoload: s.autoload !== false,
    datasetPersistence: s.datasetPersistence,
    theme: s.theme,
    chartType: s.chartType,
    chartTheme: snapshot(s.chartTheme),
    savedChartThemes: snapshot(s.savedChartThemes ?? []),
    savedBarThemes: snapshot(s.savedBarThemes ?? []),
    activeSavedThemeId: s.activeSavedThemeId ?? null,
    activeBarThemeId: s.activeBarThemeId ?? null,
    strategyUi: snapshot(s.strategyUi),
    uiScale: s.uiScale,
    editor: snapshot(s.editor),
    editorInputValues: snapshot(s.editorInputValues),
    editorStrategyProps: snapshot(s.editorStrategyProps),
    scripts: snapshot(s.scripts),
    pineTablesLocation: snapshot(s.pineTablesLocation ?? {}),
    panes: snapshot(s.panes),
    watchlist: snapshot(s.watchlist),
    extras: snapshot(s.extras),
    topbar: snapshot(s.topbar),
    onchain: snapshot(s.onchain),
    drawingUi: snapshot(s.drawingUi),
    indicatorPanel: snapshot(s.indicatorPanel),
    dataViewPanel: snapshot(s.dataViewPanel),
    layerPanel: snapshot(s.layerPanel),
    alertsPanel: snapshot(s.alertsPanel),
    resultsPanel: snapshot(s.resultsPanel),
    resultsAutoOpen: !!s.resultsAutoOpen,
    tier: s.tier,
    logsPanel: snapshot(s.logsPanel),
    statusPanel: snapshot(s.statusPanel),
    live: {
      streamId: s.live?.streamId,
      preferAfterLoad: s.live?.preferAfterLoad !== false,
      rerunOn: s.live?.rerunOn === 'bar-close' ? 'bar-close' : 'every-tick',
    },
    drawingTool: s.drawingTool,
    drawingPrefs: snapshot(s.drawingPrefs),
    profilerEnabled: s.profilerEnabled,
    inlineDebugEnabled: s.inlineDebugEnabled,
    debugPinsEnabled: s.debugPinsEnabled,
    editorRulerEnabled: s.editorRulerEnabled,
    editorWrapEnabled: s.editorWrapEnabled,
    editorRightRail: normalizeEditorRightRail(s.editorRightRail),
    editorMinimapEnabled: normalizeEditorRightRail(s.editorRightRail) === 'minimap',
    editorFeatureBarEnabled: s.editorFeatureBarEnabled,
    shortcuts: snapshot(s.shortcuts ?? { overrides: {} }),
    editorIntel: readEditorIntel(s.editorIntel),
    lastValueLabelsVisible: s.lastValueLabelsVisible,
    lastValueNamesVisible: s.lastValueNamesVisible,
    priceScaleLabelsVisible: s.priceScaleLabelsVisible,
    priceScaleDecimals: normalizePriceScaleDecimalsMode(s.priceScaleDecimals),
    activePlugins: snapshot(s.activePlugins),
    provider: persistProviderSession(s.provider || DEFAULT_PROVIDER),
    // Secrets (cloud apiKey, git token, agent key) are vaulted above and
    // stripped here — the durable payload never carries them (D1).
    pluginsConfig: sanitizePluginsConfigForPersist(
      snapshot(s.pluginsConfig) as Record<string, Record<string, unknown>>,
    ),
    compare: {
      enabled: !!compare?.enabled,
      symbol: (compare?.symbol || '').toUpperCase(),
      mode: compare?.mode === 'absolute' ? 'absolute' : 'percent',
      normalizeMain: !!compare?.normalizeMain,
    },
    telemetry: {
      hud: telemetry?.hud || DEFAULTS.telemetry.hud,
      shareOnError: telemetry?.shareOnError === true,
    },
    notifications: snapshot(s.notifications) ?? hydrateNotifications(undefined),
  };

  // Optional layout bags (may be undefined on older sessions)
  if (s.panelChrome != null) base['panelChrome'] = snapshot(s.panelChrome);
  const legacy = s as typeof s & { panelWindows?: unknown; dockLayout?: unknown };
  if (legacy['panelWindows'] != null) base['panelWindows'] = snapshot(legacy['panelWindows']);
  if (legacy['dockLayout'] != null) base['dockLayout'] = snapshot(legacy['dockLayout']);
  if (s.chartLayout != null) base['chartLayout'] = snapshot(s.chartLayout);

  if (opts?.slim) {
    base['drawings'] = [];
    base['savedLayouts'] = [];
  } else {
    base['drawings'] = snapshot(s.drawings);
    base['savedLayouts'] = snapshot(s.savedLayouts ?? []);
  }

  return base;
}

function warnPersistOnce(message: string): void {
  if (persistWriteWarned) return;
  persistWriteWarned = true;
  try {
    console.warn(message);
  } catch {
    /* ignore */
  }
}

function trySetItem(key: string, value: string): { ok: true } | { ok: false; err: unknown } {
  try {
    if (typeof localStorage === 'undefined' || localStorage == null) {
      return { ok: false, err: new Error('localStorage unavailable') };
    }
    localStorage.setItem(key, value);
    return { ok: true };
  } catch (err) {
    return { ok: false, err };
  }
}

/**
 * Debounced (~200ms) write of durable state to `STORAGE_KEY`.
 * Omits bars, lastRun, logs, chartDataGen, crosshair, scriptSettings,
 * selectedDrawingId, compare bars/loading, and full telemetry
 * (keeps only `telemetry.hud` + durable compare prefs).
 *
 * Uses {@link unwrap} so nested Solid store proxies serialize fully
 * (plain destructure can drop nested updates under some paths).
 *
 * Pending writes are flushed on `beforeunload` / `pagehide` so a tab close
 * does not drop the last debounced mutation.
 */
export function persist(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    flushPersist();
  }, 200);
}

/**
 * Immediate localStorage write (Settings save, tests, unload flush).
 * Never throws. Returns `true` on success, `false` on quota / private mode.
 *
 * On {@link QuotaExceededError}: drops legacy keys, retries; then writes a
 * slim payload (no drawings/savedLayouts). Session keeps working in memory.
 */
export function flushPersist(): boolean {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }

  let payload: Record<string, unknown>;
  try {
    payload = buildPersistPayload();
  } catch {
    return false;
  }

  let json: string;
  try {
    json = JSON.stringify(payload);
  } catch {
    return false;
  }

  let result = trySetItem(STORAGE_KEY, json);
  if (result.ok) {
    persistQuotaExceeded = false;
    return true;
  }

  if (isQuotaExceededError(result.err)) {
    // Free space from legacy keys and retry full payload
    for (const legacy of LEGACY_STORAGE_KEYS) {
      removeItem(legacy);
    }
    result = trySetItem(STORAGE_KEY, json);
    if (result.ok) {
      persistQuotaExceeded = false;
      return true;
    }

    // Slim payload (omit drawings + saved layouts)
    try {
      const slimJson = JSON.stringify(buildPersistPayload({ slim: true }));
      result = trySetItem(STORAGE_KEY, slimJson);
      if (result.ok) {
        persistQuotaExceeded = true;
        warnPersistOnce(
          '[axis] localStorage quota exceeded; persisted slim state (drawings/layouts omitted)',
        );
        return true;
      }
    } catch {
      /* fall through */
    }

    persistQuotaExceeded = true;
    warnPersistOnce(
      '[axis] localStorage quota exceeded; durable persist skipped this session (in-memory only)',
    );
    return false;
  }

  // private mode / SecurityError / missing localStorage
  warnPersistOnce('[axis] localStorage write failed; durable persist skipped this session');
  return false;
}

/**
 * Flush only when a debounced {@link persist} is pending.
 * Used by `beforeunload` / `pagehide` so the last write is not lost.
 * @returns `true` if a pending write was flushed successfully
 */
export function flushPersistIfPending(): boolean {
  if (persistTimer == null) return false;
  return flushPersist();
}

/** Register unload handlers so debounced persist does not lose the last write. */
function installPersistFlushOnExit(): void {
  if (typeof window === 'undefined') return;
  if (typeof window.addEventListener !== 'function') return;
  const onExit = () => {
    try {
      flushPersistIfPending();
    } catch {
      /* never block unload */
    }
  };
  try {
    window.addEventListener('beforeunload', onExit);
    window.addEventListener('pagehide', onExit);
  } catch {
    /* ignore */
  }
}

installPersistFlushOnExit();

const MAX_LOGS = 500;

/** Severity rank for level-floor + overflow comparisons. */
const LEVEL_RANK: Record<LogLevel, number> = { info: 0, ok: 1, warn: 2, error: 3 };

/**
 * Map a log `source` tag to a notification category for the
 * Settings → Notifications per-category toggles.
 */
export function notificationCategoryFor(source: string | undefined): NotificationCategory {
  const s = String(source || 'system').toLowerCase();
  if (/(^|[/:_-])(run|runner|replay|backtest|strategy)([/:_-]|$)/.test(s)) return 'run';
  if (
    /(^|[/:_-])(dsm|data|dataset|source|venue|symbol|bars|load|watchlist|compare|onchain)([/:_-]|$)/.test(
      s,
    )
  )
    return 'data';
  if (/(^|[/:_-])(stream|live|ws|socket|tick)([/:_-]|$)/.test(s)) return 'stream';
  if (/(^|[/:_-])(engine|pyodide|pyne|probe|endpoint|exec|compile)([/:_-]|$)/.test(s))
    return 'engine';
  if (
    /(^|[/:_-])(library|script|scripts|storage|plugin|plugins|git|mcp|import|export)([/:_-]|$)/.test(
      s,
    )
  )
    return 'scripts';
  if (
    /(^|[/:_-])(workspace|layout|snapshot|settings|theme|ui|topbar|screenshot|status|results)([/:_-]|$)/.test(
      s,
    )
  )
    return 'workspace';
  return 'system';
}

/** Raw log append without toast routing (notify() uses this to avoid loops). */
function isReconnectLog(message: string): boolean {
  return message.startsWith('Stream reconnecting');
}

function appendLogRaw(level: LogLevel, message: string, source = 'system') {
  const entry: LogEntry = {
    id: uid(),
    ts: Date.now(),
    level,
    message,
    source,
  };
  setStore('logs', (logs) => {
    const last = logs.length ? logs[logs.length - 1] : undefined;
    const sameBurst =
      !!last &&
      last.level === level &&
      (last.source || 'system') === source &&
      (last.message === message || (isReconnectLog(last.message) && isReconnectLog(message)));
    if (last && sameBurst) {
      const next = logs.slice();
      next[next.length - 1] = {
        ...last,
        ts: entry.ts,
        message,
        count: (last.count || 1) + 1,
      };
      return next;
    }
    const next = [...logs, entry];
    return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
  });
  return entry;
}

/**
 * Options for {@link notify}: origin tag, category override, and whether to
 * skip the toast and only write the system log.
 */
export interface NotifyOpts {
  /** Origin tag (same vocabulary as log sources). Default `'system'`. */
  source?: string;
  /** Override the derived category. */
  category?: NotificationCategory;
  /** Skip the toast and only write the system log. */
  logOnly?: boolean;
}

function pushToastEntry(level: LogLevel, message: string, source: string) {
  const prefs = store.notifications || DEFAULT_NOTIFICATIONS;
  const maxVisible = Math.min(6, Math.max(1, prefs.maxVisible || DEFAULT_NOTIFICATIONS.maxVisible));
  const now = Date.now();
  const windowMs = Math.max(0, prefs.dedupeWindowMs ?? DEFAULT_NOTIFICATIONS.dedupeWindowMs);

  // Dedupe: same message + level + source inside the window bumps ×N.
  if (windowMs > 0) {
    const dup = [...store.toasts]
      .reverse()
      .find((t) => t.message === message && t.level === level && (t.source || '') === source);
    if (dup && now - dup.ts < windowMs) {
      setStore(
        'toasts',
        (t: AppState['toasts'][number]) => t.id === dup.id,
        'count',
        (c: number) => (typeof c === 'number' ? c + 1 : 2),
      );
      setStore('toasts', (t: AppState['toasts'][number]) => t.id === dup.id, 'ts', now);
      return;
    }
  }

  const entry: ToastEntry = {
    id: uid(),
    ts: now,
    level,
    message,
    source,
    count: 1,
  };
  setStore('toasts', (toasts) => {
    const next = [...toasts, entry];
    while (next.length > maxVisible) {
      // Evict oldest lowest-severity toast first (info < ok < warn < error).
      let idx = 0;
      for (let i = 1; i < next.length; i++) {
        const cand = next[i];
        const best = next[idx];
        // Both indices are in bounds (`0 <= idx < i < next.length`), so this
        // guard is unreachable; it only satisfies `noUncheckedIndexedAccess`.
        if (!cand || !best) continue;
        if (LEVEL_RANK[cand.level] < LEVEL_RANK[best.level]) idx = i;
      }
      next.splice(idx, 1);
    }
    return next;
  });
}

/**
 * Single flood-control gate for toast routing (D19): global `enabled`,
 * `levelMin` floor, and per-category toggle. `notify` and `appendLog` share
 * it so the two paths cannot drift. Returns the resolved category when the
 * toast may show, else `null` (callers still write the system log entry).
 */
export function toastGate(
  level: LogLevel,
  source: string,
  categoryOverride?: NotificationCategory,
): NotificationCategory | null {
  const prefs = store.notifications || DEFAULT_NOTIFICATIONS;
  if (!prefs.enabled) return null;
  if (LEVEL_RANK[level] < LEVEL_RANK[prefs.levelMin || 'ok']) return null;
  const category = categoryOverride || notificationCategoryFor(source);
  if (prefs.categories && prefs.categories[category] === false) return null;
  return category;
}

/**
 * Raise a toast **and** write it to the system log strip.
 *
 * Flood control (Settings → Notifications): global `enabled`, per-category
 * toggle, `levelMin` floor, `dedupeWindowMs` coalescing (×N), and
 * `maxVisible` cap. When a toast is suppressed by prefs the system log
 * entry is still written.
 */
export function notify(level: LogLevel, message: string, opts?: NotifyOpts | string): void {
  const source = typeof opts === 'string' ? opts : opts?.source || 'system';
  const logOnly = typeof opts === 'object' && !!opts?.logOnly;
  const msg = String(message || '').trim();
  if (!msg) return;
  appendLogRaw(level, msg, source);
  if (logOnly) return;
  const category = typeof opts === 'object' ? opts?.category : undefined;
  if (!toastGate(level, source, category)) return;
  pushToastEntry(level, msg, source);
}

/** Dismiss one toast (auto-dismiss timer or close button). */
export function dismissToast(id: string): void {
  setStore('toasts', (toasts) => toasts.filter((t) => t.id !== id));
}

/** Clear all visible toasts (logs are kept). */
export function clearToasts(): void {
  setStore('toasts', []);
}

/**
 * Toast routing for {@link appendLog}: `true` forces a toast, `false` /
 * `'silent'` suppresses it, and the default `'auto'` toasts warn/error only.
 */
export interface AppendLogOpts {
  /**
   * - `true`: always raise a toast for this entry (subject to global
   *   enable + level floor + category toggle).
   * - `false` / `'silent'`: never toast.
   * - omitted (`'auto'`, default): warn/error entries toast, info/ok stay
   *   in the log strip only. Use {@link notify} for success toasts.
   */
  toast?: boolean | 'auto' | 'silent';
}

/**
 * Append a system log entry (ring buffer, max 500). Not persisted.
 *
 * warn/error entries also raise a toast by default (flood-controlled via
 * Settings → Notifications); pass `{ toast: false }` for noisy paths.
 */
export function appendLog(
  level: LogLevel,
  message: string,
  source?: string,
  opts?: AppendLogOpts,
): void {
  const src = source || 'system';
  const mode = opts?.toast ?? 'auto';
  if (mode === true) {
    notify(level, message, { source: src });
    return;
  }
  appendLogRaw(level, message, src);
  if (mode === false || mode === 'silent') return;
  if (level !== 'warn' && level !== 'error') return;
  if (!toastGate(level, src)) return;
  pushToastEntry(level, String(message || ''), src);
}

/** Clear in-memory system logs. */
export function clearLogs(): void {
  setStore('logs', []);
}

/**
 * Key for editor/ad-hoc runs that are not yet an applied indicator.
 * Used in {@link AppState.runResults} / {@link AppState.resultsFocusId}.
 */
export const EDITOR_RUN_KEY = '__editor__';

/**
 * Where a run payload goes: which script slot receives it, whether it becomes
 * the focused run in Results/Script logs, and whether to persist it durably.
 */
export type SetLastRunOpts = {
  /**
   * Applied indicator id, or omit / null for the docked editor document
   * ({@link EDITOR_RUN_KEY}).
   */
  scriptId?: string | null;
  /**
   * When true, show this run in Results and Script logs (user-initiated Run).
   * Silent live re-runs pass false: the per-script cache updates, the open
   * panels do not.
   */
  focus?: boolean;
  /**
   * When `'skip'`, do not persist this run to the storage backend. Used by
   * tests and by ephemeral re-runs where persistence would be wasteful
   * (e.g. silent live ticks that get re-rendered seconds later).
   *
   * Default: `'auto'` — persist when the active storage plugin supports
   * `saveResult` (fire-and-forget; UI never blocks on the backend).
   */
  persistence?: 'auto' | 'skip';
};

function applyLastRunMs(result: unknown) {
  if (result && typeof result === 'object' && result !== null && 'meta' in result) {
    const ms = (result as { meta?: { ms?: number } }).meta?.ms;
    if (typeof ms === 'number') setStore('lastRunMs', ms);
  }
}

/**
 * Snapshot a run for the open panels.
 * `setStore` merges objects and keeps the same node, so Results / Script logs
 * must not share that node with `runResults` — a later live tick would
 * rewrite the panels in place.
 */
function copyRunPayload(result: unknown): unknown {
  const raw = snapshot(result);
  if (Array.isArray(raw)) return raw.slice();
  if (raw != null && typeof raw === 'object') return { ...(raw as Record<string, unknown>) };
  return raw;
}

/**
 * Stable, semi-deterministic id for a single run.
 *
 * The seed mixes the script id, the engine-reported `startedAt`, and a hash of
 * the inputs snapshot — re-running the same script with the same inputs at the
 * same instant collapses to the same id, which lets the local storage plugin
 * dedup on `(scriptId, runId)`. A short random suffix is appended so two runs
 * inside the same millisecond with identical inputs still get distinct ids.
 */
function computeRunId(result: unknown, scriptId: string): string {
  const meta = readResultMeta(result);
  const seed = `${scriptId}:${meta.startedAt ?? 0}:${JSON.stringify(meta.inputs ?? {})}`;
  const digest = hashHex(seed);
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${digest}_${rand}`;
}

/**
 * Tiny non-cryptographic 32-bit hash (djb2-ish) rendered as 8 hex chars.
 * Stable across sessions; collisions are acceptable because we still append a
 * random suffix in {@link computeRunId}.
 */
function hashHex(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * Best-effort script kind for the meta payload. The runner always stamps the
 * Pine source on `result.meta.axisSource` via {@link withAxisSource}, so that
 * is the canonical input. We fall through to `'unknown'` when the runner did
 * not stamp the source (defensive — older payloads, tests).
 */
function detectRunScriptKind(result: unknown): ResultMeta['scriptKind'] {
  const source = readResultMeta(result).axisSource;
  if (typeof source === 'string' && source.trim()) {
    const kind = detectScriptKind(source);
    if (kind !== 'unknown') return kind;
  }
  return 'unknown';
}

/** Inputs snapshot persisted alongside the run (symbol / timeframe / params). */
function extractRunInputs(result: unknown): Record<string, unknown> {
  const meta = readResultMeta(result);
  return {
    symbol: meta.symbol ?? null,
    timeframe: meta.timeframe ?? null,
    inputs: meta.inputs ?? null,
  };
}

/**
 * Tolerant reader for the result `meta` bag — runners and engine plugins
 * type this loosely so we fall through to `{}` when the shape is missing.
 */
function readResultMeta(result: unknown): {
  ms?: number;
  startedAt?: number;
  inputs?: unknown;
  symbol?: unknown;
  timeframe?: unknown;
  axisSource?: unknown;
  deferred?: unknown;
  skipped?: unknown;
  superseded?: unknown;
} {
  if (result == null || typeof result !== 'object') return {};
  const m = (result as { meta?: Record<string, unknown> }).meta;
  return m && typeof m === 'object' ? m : {};
}

/**
 * Live ticks, deferred silent re-runs, and hidden skips must not fill the
 * Saved-runs store. Those payloads are in-memory only.
 */
function isEphemeralRunResult(result: unknown): boolean {
  const meta = readResultMeta(result);
  return meta.deferred === true || meta.skipped != null || meta.superseded === true;
}

/**
 * Build the {@link ResultMeta} that {@link saveRunResult} persists. Pure —
 * does not mutate the store or touch the backend.
 */
function buildResultMeta(result: unknown, scriptId: string): ResultMeta {
  const meta = readResultMeta(result);
  const startedAt =
    typeof meta.startedAt === 'number' && Number.isFinite(meta.startedAt)
      ? meta.startedAt
      : Date.now();
  const durationMs = typeof meta.ms === 'number' && Number.isFinite(meta.ms) ? meta.ms : 0;
  return {
    scriptId,
    runId: computeRunId(result, scriptId),
    startedAt,
    durationMs,
    scriptKind: detectRunScriptKind(result),
    label: undefined,
    inputs: extractRunInputs(result),
    stats: computeResultStatsSnapshot(result),
    schemaVersion: 1,
  };
}

/**
 * JSON-safe strategy stats snapshot for the Saved tab (rich rows without a
 * payload round-trip). Never throws — a malformed events bag persists as
 * `undefined` and the UI falls back to legacy shallow stats.
 */
function computeResultStatsSnapshot(result: unknown): StrategyStatsSnapshot | undefined {
  try {
    const events = (result as { events?: unknown } | null | undefined)?.events;
    if (!Array.isArray(events) || events.length === 0) return undefined;
    // Stats are derived from the same run payload, so resolve `bar_index`
    // against that run's window axis (no bars here — the axis carries the
    // time mapping, and events normally ship absolute times anyway).
    const meta = (result as { meta?: unknown } | null | undefined)?.meta;
    const rep = buildStrategyReport(events as never, undefined, {
      axis: windowAxisFromMeta(meta),
    });
    if (!rep.trades.length) return undefined;
    return strategyStatsSnapshot(rep.stats);
  } catch {
    return undefined;
  }
}

/** Serializes fire-and-forget saves so IDB FIFO trim cannot race itself. */
let persistTail: Promise<void> = Promise.resolve();

/**
 * Fire-and-forget save — UI never blocks on the storage backend. Errors are
 * logged via {@link appendLog} but never propagate, so a transient IDB failure
 * cannot crash an interactive run.
 */
function persistRunResult(stored: StoredRunResult, scriptId: string): void {
  if (typeof window === 'undefined') return;
  persistTail = persistTail
    .catch(() => undefined)
    .then(() =>
      saveRunResult(stored).catch((err: unknown) => {
        const message = err instanceof Error ? err.message : String(err);
        appendLog('warn', `Failed to persist run result for ${scriptId}: ${message}`, 'library');
      }),
    );
}

/** Drain queued run-result saves. Test-only. */
export function _flushRunResultPersistForTests(): Promise<void> {
  return persistTail;
}

/**
 * Store an indicator/strategy run payload for Results / Scriptlogs / Data View.
 *
 * Always writes {@link AppState.runResults}[scriptId].
 * Results and Script logs (`lastRun`) update only when `focus: true`
 * (a user-initiated Run) or when nothing is focused yet.
 * Silent and live re-runs refresh the per-script cache and leave the
 * open panels on the last published run.
 *
 * When `opts.persistence !== 'skip'` and the active storage plugin supports
 * {@link StoragePlugin.saveResult}, the run is also persisted to durable
 * storage via {@link saveRunResult}. The save is fire-and-forget — UI never
 * blocks on the backend, and any failure is logged via {@link appendLog}.
 *
 * @returns The {@link ResultMeta.runId} persisted for this run, or `null`
 *          when persistence was skipped (no in-memory run, or the caller
 *          passed `persistence: 'skip'`, or the active storage plugin does
 *          not implement `saveResult`). The id lets the UI link the in-memory
 *          run to its stored counterpart for restore / dedup flows.
 */
export function setLastRun(result: unknown, opts: SetLastRunOpts = {}): string | null {
  const id =
    typeof opts.scriptId === 'string' && opts.scriptId.trim()
      ? opts.scriptId.trim()
      : EDITOR_RUN_KEY;

  if (result == null) {
    const prev = { ...(store.runResults || {}) };
    if (id in prev) {
      delete prev[id];
      // reconcile replaces keys (plain setStore merges nested objects)
      setStore('runResults', reconcile(prev));
    }
    if (store.newestRunId === id) {
      setStore('newestRunId', Object.keys(prev)[0] ?? null);
    }
    if (store.resultsFocusId === id) {
      setResultsFocusId(Object.keys(prev).filter((k) => k !== id)[0] ?? null);
    }
    return null;
  }

  setStore('runResults', id, result as never);
  if (store.newestRunId !== id) setStore('newestRunId', id);

  // Open Results / Script logs stay on the last run the user published.
  // Live ticks pass focus:false so they cannot rewrite that view.
  const publish = opts.focus === true || store.resultsFocusId == null;
  if (publish) {
    setStore('resultsFocusId', id);
    setStore('lastRun', copyRunPayload(result) as never);
    applyLastRunMs(result);
  }

  // Persist (fire-and-forget) when the caller did not opt out and the active
  // backend supports `saveResult`. We always compute the meta eagerly so the
  // returned id is stable even if the backend has not flushed yet.
  // Silent live ticks pass `persistence: 'skip'` — without that, every-tick
  // re-runs would write a new Saved-run row about once a second.
  if (opts.persistence === 'skip') return null;
  if (isEphemeralRunResult(result)) return null;
  if (!supportsRunResults()) return null;

  const meta = buildResultMeta(result, id);
  const stored: StoredRunResult = {
    meta,
    result: isRunResult(result) ? result : { status: 'success', plots: [], events: [] },
  };
  persistRunResult(stored, id);
  return meta.runId;
}

/**
 * Type-guard for {@link RunResult} — checks the required status/plots/events
 * shape so the persisted payload matches the storage contract.
 */
function isRunResult(value: unknown): value is RunResult {
  if (value == null || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  return r['status'] === 'success' || r['status'] === 'error';
}

/**
 * UI selector — read in-memory cached runs grouped by `scriptId` for the
 * "Saved runs" tab in the Results modal. When `scriptId` is provided,
 * returns just that slot (single value, `undefined` when the slot is empty);
 * otherwise returns a snapshot of the full `runResults` bag.
 *
 * Backed by the in-memory cache only — the authoritative list of persisted
 * runs lives in storage (`listRunResults(scriptId)`). The store mirror here
 * is best-effort and reflects runs that the current session has executed;
 * previous-session runs only appear after a `loadRunResult` round-trip.
 */
export function runResultsByStorage(scriptId?: string | null): Record<string, unknown> | unknown {
  const bag = store.runResults || {};
  if (scriptId == null || !String(scriptId).trim()) return { ...bag };
  return bag[String(scriptId).trim()];
}

/**
 * Switch Results / Scriptlogs to a stored run (indicator id or
 * {@link EDITOR_RUN_KEY}). No-op if the key has no payload yet (still updates
 * focus so a later re-run fills the panel).
 */
export function setResultsFocusId(id: string | null): void {
  const key = id == null || !String(id).trim() ? null : String(id).trim();
  setStore('resultsFocusId', key);
  if (key == null) {
    setStore('lastRun', null);
    setStore('lastRunMs', null);
    return;
  }
  const payload = store.runResults?.[key] ?? null;
  setStore('lastRun', payload as never);
  if (payload) applyLastRunMs(payload);
  else setStore('lastRunMs', null);
}

/** One option for the Results / Scriptlogs script picker. */
export type RunResultOption = {
  id: string;
  label: string;
  /** True when a run payload is cached for this id. */
  hasResult: boolean;
};

/**
 * Scripts available in the Results/Scriptlogs dropdown: applied indicators
 * plus the editor run slot when present.
 */
export function listRunResultOptions(): RunResultOption[] {
  const results = store.runResults || {};
  const out: RunResultOption[] = [];
  const seen = new Set<string>();

  for (const ind of store.scripts || []) {
    if (!ind?.id) continue;
    seen.add(ind.id);
    out.push({
      id: ind.id,
      label: ind.name || ind.id,
      hasResult: ind.id in results,
    });
  }

  if (EDITOR_RUN_KEY in results || store.resultsFocusId === EDITOR_RUN_KEY) {
    out.unshift({
      id: EDITOR_RUN_KEY,
      label: 'Editor',
      hasResult: EDITOR_RUN_KEY in results,
    });
    seen.add(EDITOR_RUN_KEY);
  }

  // Orphan keys (indicator removed but result still cached)
  for (const key of Object.keys(results)) {
    if (seen.has(key)) continue;
    out.push({
      id: key,
      label: key === EDITOR_RUN_KEY ? 'Editor' : key,
      hasResult: true,
    });
  }

  return out;
}

function statusToLevel(status: AppState['status']): LogLevel {
  if (status === 'error') return 'error';
  if (status === 'ready' || status === 'connected') return 'ok';
  if (status === 'loading' || status === 'running') return 'info';
  return 'warn';
}

/**
 * Set high-level status + optional message (also appends a log when message given).
 *
 * Error/warn messages toast automatically (flood-controlled); pass
 * `{ toast: true }` to force a toast for success/info updates or
 * `{ toast: false }` to keep a noisy path log-only. `source` overrides the
 * log/toast origin tag (default is the status key) so toasts land in the
 * right Settings → Notifications category.
 */
export function setStatus(
  status: AppState['status'],
  message?: string,
  opts?: { toast?: boolean | 'auto' | 'silent'; source?: string },
): void {
  setStore('status', status);
  if (message !== undefined) {
    setStore('statusMessage', message);
    appendLog(statusToLevel(status), message, opts?.source || status, {
      toast: opts?.toast ?? 'auto',
    });
  }
}

/**
 * Update editor pre-eval state (parse/lint after Save / Run). Ephemeral — not persisted.
 * Used by {@link ../editor/preevaluate} to mark wrong code and gate Run.
 */
export function setPreEval(next: AppState['preEval']): void {
  setStore('preEval', next);
}

/**
 * Set an engine-owned feed subscription status (F-07). Ephemeral — the persist
 * payload allowlists only streamId/preferAfterLoad/rerunOn, so `feeds` never
 * reaches storage. Keyed by canonical series key.
 */
export function setFeedStatus(
  key: string,
  status: AppState['live']['feeds'][string]['status'],
  extra?: {
    have?: number;
    need?: number;
    message?: string;
    verified?: AppState['live']['feeds'][string]['verified'];
  },
): void {
  (() => {
    setStore('live', 'feeds', key, {
      key,
      status,
      ...(extra?.have !== undefined ? { have: extra.have } : {}),
      ...(extra?.need !== undefined ? { need: extra.need } : {}),
      ...(extra?.message !== undefined ? { message: extra.message } : {}),
      ...(extra?.verified !== undefined ? { verified: extra.verified } : {}),
      updatedAt: Date.now(),
    });
  })();
}

/** Drop a feed subscription entry (symbol switch, unsubscribe, release). */
export function clearFeedStatus(key: string): void {
  if (!(key in store.live.feeds)) return;
  const feeds = { ...store.live.feeds };
  delete feeds[key];
  // reconcile replaces keys (plain setStore merges nested objects)
  (() => {
    setStore('live', 'feeds', reconcile(feeds));
  })();
}

/**
 * Set a per-script runtime status by indicator id (F-07). Ephemeral — never
 * persisted. Rendered by the HUD and indicator rows.
 */
export function setScriptStatus(
  indicatorId: string,
  status: AppState['live']['scriptStatus'][string]['status'],
  message?: string,
  verified?: AppState['live']['scriptStatus'][string]['verified'],
): void {
  (() => {
    setStore('live', 'scriptStatus', indicatorId, {
      status,
      ...(message !== undefined ? { message } : {}),
      ...(verified !== undefined ? { verified } : {}),
      updatedAt: Date.now(),
    });
  })();
}

/** Drop a per-script runtime status entry. */
export function clearScriptStatus(indicatorId: string): void {
  if (!(indicatorId in store.live.scriptStatus)) return;
  const scriptStatus = { ...store.live.scriptStatus };
  delete scriptStatus[indicatorId];
  // reconcile replaces keys (plain setStore merges nested objects)
  (() => {
    setStore('live', 'scriptStatus', reconcile(scriptStatus));
  })();
}

/** True when pre-eval found errors and is not still pending. */
export function isScriptRunBlockedByPreEval(): boolean {
  const intel = readEditorIntel(store.editorIntel);
  if (!intel.preevalEnabled || !intel.preevalBlockRun) return false;
  const pe = store.preEval;
  if (!pe || pe.pending) return false;
  return !!pe.hasErrors;
}

/** Persist main price pane chart style (candles, bars, line, Heikin-Ashi, …). */
export function setChartType(type: ChartType | string): void {
  const t = normalizeChartType(type);
  setStore('chartType', t);
  // Keep active multi-chart slot in sync
  const layout = store.chartLayout;
  if (layout?.activeId) {
    const idx = layout.slots.findIndex((s) => s.id === layout.activeId);
    if (idx >= 0) setStore('chartLayout', 'slots', idx, 'chartType', t);
  }
  persist();
}

/* ── Multi-chart layouts ─────────────────────────────────────────── */

/**
 * Monotonic epoch for in-flight slot-refresh operations.
 * Incremented on every {@link restoreSlotBarsToActivePlane}; completions with a
 * stale epoch are ignored so rapid slot switches cannot race into the store.
 */
let slotRefreshEpoch = 0;

/**
 * After a focus switch restored another slot's history into the active plane,
 * rebind side planes: stop stale bar replay, restart live for the slot's
 * market, and silently re-run applied scripts so indicator values match THIS
 * chart's data (not the previously focused symbol).
 *
 * @param epoch - Generation token captured at call site; stale calls bail early.
 */
async function refreshAfterSlotBarsRestore(
  symbol: string,
  interval: string,
  epoch: number,
): Promise<void> {
  // Let ChartHost bind the newly active manager before paint-dependent work.
  await new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
  if (epoch !== slotRefreshEpoch) return;
  try {
    const replay = await import('../chart/bar-replay');
    if (replay.isReplayActive()) replay.stopReplaySession();
  } catch {
    /* replay optional */
  }
  if (epoch !== slotRefreshEpoch) return;
  try {
    if (store.live.active) {
      const { startLive } = await import('../streams/multiplex');
      startLive(store.live.streamId || '', symbol, interval);
    }
  } catch {
    /* live optional */
  }
  if (epoch !== slotRefreshEpoch) return;
  try {
    if (!store.scripts.some((s) => s.visible !== false && String(s.code || '').trim())) return;
    // A slot switch swaps the active chart manager: every series painted for
    // the previous cell is gone, so no hold (or good-paint mark) survives it,
    // and the re-run must not be deduped away by a matching bar window.
    resetAllEngineHoleHolds();
    const { reapplyChartScripts } = await import('../indicators/reapply');
    await reapplyChartScripts({ force: true });
  } catch {
    /* reapply optional */
  }
}

/**
 * Swap the active OHLCV plane to the focused slot's own cached history.
 *
 * Run / indicator evaluation reads `store.bars`, and results paint via the
 * now-active manager. Without this restore, adding the same indicator on each
 * grid cell computed every chart from whichever symbol was loaded last —
 * identical values across the layout.
 */
function restoreSlotBarsToActivePlane(slotId: string): void {
  const cached = getSlotBars(slotId);
  if (!cached.length || cached === store.bars) return;
  const epoch = ++slotRefreshEpoch;
  (() => {
    setStore('bars', cached);
    setBarPlaneFull(cached, { bumpGen: true });
    setStore('chartDataGen', (g) => (typeof g === 'number' ? g + 1 : 1));
  })();
  void refreshAfterSlotBarsRestore(store.symbol, store.interval, epoch).catch(() => {
    /* best effort — user can press Load / Run manually */
  });
}

/** Focus a grid slot — mirrors symbol/interval/chartType into flat store fields. */
export function setActiveChartSlot(slotId: string): void {
  ensureChartLayout();
  const layout = store.chartLayout;
  const slot = layout.slots.find((s) => s.id === slotId);
  if (!slot) return;
  const switched = layout.activeId !== slotId;
  setStore('chartLayout', 'activeId', slotId);
  setActiveSlotId(slotId);
  setStore('symbol', slot.symbol);
  setStore('interval', slot.interval);
  setStore('exchange', slot.exchange);
  setStore('chartType', normalizeChartType(slot.chartType));
  if (switched) restoreSlotBarsToActivePlane(slotId);
  persist();
  emitWindowEvent('axis-chart-reflow');
  // Auto-load history when focusing an empty slot
  emitWindowEvent('axis-slot-activate', { slotId });
  if (switched && store.live.active) {
    void import('../streams/slot-live-mux')
      .then((m) => m.syncSlotLiveMux())
      .catch(() => {
        /* best effort */
      });
  }
}

/** Change grid arrangement (1 / 2H / 2V / 4 / 6 / 8); preserves existing slots when possible. */
export function setChartGridMode(mode: ChartGridMode): void {
  ensureChartLayout();
  const prev = store.chartLayout;
  const next = normalizeChartLayout(
    { mode, activeId: prev.activeId, slots: prev.slots },
    {
      symbol: store.symbol,
      interval: store.interval,
      exchange: store.exchange,
      chartType: store.chartType,
    },
  );
  // Drop runtime for removed slots
  const keep = new Set(next.slots.map((s) => s.id));
  for (const s of prev.slots) {
    if (!keep.has(s.id)) removeSlotRuntime(s.id);
  }
  setStore('chartLayout', next);
  setActiveSlotId(next.activeId);
  const active = next.slots.find((s) => s.id === next.activeId) || next.slots[0]!;
  setStore('symbol', active.symbol);
  setStore('interval', active.interval);
  setStore('exchange', active.exchange);
  setStore('chartType', normalizeChartType(active.chartType));
  persist();
  emitWindowEvent('axis-chart-reflow');
  // Prefetch empty siblings without clobbering the active OHLCV / live plane.
  if (next.slots.length > 1) {
    void import('../chart/hydrate-slots')
      .then((m) => m.hydrateEmptyChartSlots())
      .catch(() => {
        /* best effort */
      });
  }
  if (store.live.active) {
    void import('../streams/slot-live-mux')
      .then((m) => m.syncSlotLiveMux())
      .catch(() => {
        /* best effort */
      });
  }
}

/** Update one slot's market fields (and flat store when it's active). */
export function updateChartSlot(
  slotId: string,
  patch: Partial<{ symbol: string; interval: string; exchange: string; chartType: ChartType }>,
): void {
  ensureChartLayout();
  const idx = store.chartLayout.slots.findIndex((s) => s.id === slotId);
  if (idx < 0) return;
  if (patch.symbol != null) {
    setStore('chartLayout', 'slots', idx, 'symbol', patch.symbol.toUpperCase());
  }
  if (patch.interval != null) setStore('chartLayout', 'slots', idx, 'interval', patch.interval);
  if (patch.exchange != null) setStore('chartLayout', 'slots', idx, 'exchange', patch.exchange);
  if (patch.chartType != null) {
    setStore('chartLayout', 'slots', idx, 'chartType', normalizeChartType(patch.chartType));
  }
  if (store.chartLayout.activeId === slotId) {
    if (patch.symbol != null) setStore('symbol', patch.symbol.toUpperCase());
    if (patch.interval != null) setStore('interval', patch.interval);
    if (patch.exchange != null) setStore('exchange', patch.exchange);
    if (patch.chartType != null) setStore('chartType', normalizeChartType(patch.chartType));
  }
  persist();
  if (store.live.active && (patch.symbol != null || patch.interval != null)) {
    void import('../streams/slot-live-mux')
      .then((m) => m.syncSlotLiveMux())
      .catch(() => {
        /* best effort */
      });
  }
}

/** Snapshot current grid (+ optional chrome) into savedLayouts. */
export function saveChartLayout(name: string): SavedChartLayout {
  ensureChartLayout();
  const id = `lay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const snap: SavedChartLayout = {
    id,
    name: (name || 'Layout').trim() || 'Layout',
    updatedAt: Date.now(),
    chartLayout: JSON.parse(JSON.stringify(store.chartLayout)) as ChartLayoutState,
    panelChrome: JSON.parse(JSON.stringify(store.panelChrome)) as typeof store.panelChrome,
    panes: store.panes.map((p) => ({ ...p })),
    theme: store.theme,
    uiScale: store.uiScale,
    historyBars: store.historyBars,
  };
  setStore('savedLayouts', (list) => [snap, ...(list || [])].slice(0, 40));
  persist();
  appendLog('ok', `Layout saved · ${snap.name}`, 'layout', { toast: true });
  return snap;
}

/** Restore a named layout by id. */
export function loadChartLayout(id: string): boolean {
  ensureChartLayout();
  const found = (store.savedLayouts || []).find((l) => l.id === id);
  if (!found) return false;
  const next = normalizeChartLayout(found.chartLayout, {
    symbol: store.symbol,
    interval: store.interval,
    exchange: store.exchange,
    chartType: store.chartType,
  });
  // Clear runtimes for slots that disappear
  const keep = new Set(next.slots.map((s) => s.id));
  for (const s of store.chartLayout.slots) {
    if (!keep.has(s.id)) removeSlotRuntime(s.id);
  }
  setStore('chartLayout', next);
  setActiveSlotId(next.activeId);
  const active = next.slots.find((s) => s.id === next.activeId) || next.slots[0]!;
  setStore('symbol', active.symbol);
  setStore('interval', active.interval);
  setStore('exchange', active.exchange);
  setStore('chartType', normalizeChartType(active.chartType));
  if (found.panelChrome) {
    setStore('panelChrome', found.panelChrome);
  }
  if (found.panes?.length) {
    setStore(
      'panes',
      found.panes.map((p) => ({ ...p })),
    );
  }
  const foundChartTheme = (found as { chartTheme?: unknown }).chartTheme;
  if (foundChartTheme != null) {
    const next = hydrateChartTheme(foundChartTheme);
    setStore('chartTheme', next);
    setStore('theme', next.base);
    setStore('activeSavedThemeId', null);
    setStore('activeBarThemeId', next.barThemeId ?? null);
    applyThemeToDocument(next);
    getThemeManager().setState(next);
  } else if (found.theme === 'dark' || found.theme === 'light') {
    setStore('theme', found.theme);
    const chartTheme = withPreset(found.theme === 'light' ? 'void-light' : 'void-dark');
    setStore('chartTheme', chartTheme);
    setStore('activeSavedThemeId', null);
    setStore('activeBarThemeId', null);
    applyThemeToDocument(chartTheme);
    getThemeManager().setState(chartTheme);
  }
  if (found.uiScale != null) {
    setUiScale(found.uiScale);
  }
  if (found.historyBars != null) {
    setStore('historyBars', clampHistoryBars(found.historyBars));
  }
  persist();
  appendLog('ok', `Layout loaded · ${found.name}`, 'layout', { toast: true });
  emitWindowEvent('axis-chart-reflow');
  if (next.slots.length > 1) {
    void import('../chart/hydrate-slots')
      .then((m) => m.hydrateEmptyChartSlots())
      .catch(() => {
        /* best effort */
      });
  }
  return true;
}

/** Safe CustomEvent for test DOMs without dispatchEvent. */
function emitWindowEvent(name: string, detail?: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  if (typeof window.dispatchEvent !== 'function') return;
  try {
    window.dispatchEvent(new CustomEvent(name, detail ? { detail } : undefined));
  } catch {
    /* ignore */
  }
}

/** Delete a saved layout by id. */
export function deleteChartLayout(id: string): void {
  setStore('savedLayouts', (list) => (list || []).filter((l) => l.id !== id));
  persist();
}

function ensureChartLayout() {
  if (!store.chartLayout?.slots?.length) {
    setStore(
      'chartLayout',
      defaultChartLayout({
        symbol: store.symbol,
        interval: store.interval,
        exchange: store.exchange,
        chartType: store.chartType,
      }),
    );
  }
}

// Boot: bind active multi-chart slot id for registry
if (typeof window !== 'undefined') {
  try {
    const id = store.chartLayout?.activeId;
    if (id) setActiveSlotId(id);
  } catch {
    /* ignore */
  }
}

/* ── Chart window ────────────────────────────────────────────────────────────
 *
 * One number: `rollingWindowBars`.
 *
 * | Count | Where | Meaning |
 * | --- | --- | --- |
 * | Dataset depth | `historyBars` | What the venues / DSM backfill into the dataset store. |
 * | Chart window | `rollingWindowBars` | The newest N bars the chart paints. |
 * | Engine window | `chartWindowEngineBars()` | The same window, rounded up to a chunk. |
 *
 * The chart holds exactly the newest N bars. There is no period anchoring, no
 * growth ceiling, and no auto-grow from panning: a new bar at a full window
 * drops the oldest bar, and changing the window is an explicit action that
 * reloads the chart (`chart/reload.ts`). Sealed values do not care that the
 * head moved — `chart/commit-store.ts` keeps them by bar time.
 */

/** How many bars the chart holds (Settings → Rolling window). */
function chartWindowBase(): number {
  const raw = Number(store.rollingWindowBars);
  if (!Number.isFinite(raw) || raw <= 0) return ROLLING_WINDOW_DEFAULT;
  return Math.max(1, Math.min(Math.round(raw), HISTORY_BARS_MAX));
}

/**
 * Kept for callers that used to re-anchor at a load. The window is a setting
 * now, so a load has nothing to plan.
 */
export function resetChartWindowPlan(
  _bars?: readonly Bar[],
  _interval = String(store.interval || '1m'),
): void {
  /* no-op: the chart window is `rollingWindowBars` */
}

/** Bars the chart currently paints. */
export function chartWindowLimit(): number {
  return chartWindowBase();
}

/** The window no longer grows; the ceiling is the window itself. */
export function chartWindowCeiling(): number {
  return chartWindowBase();
}

/**
 * Engine window depth. The chart window is fixed, so the engine gets exactly
 * the same depth — a live session never resubscribes as bars arrive.
 */
export function chartWindowEngineBars(): number {
  return chartWindowBase();
}

/**
 * A new bar on a full window always drops the head. Kept as a named result so
 * the append path and its debug log still describe the action.
 */
export function advanceChartWindowForAppend(
  _bars?: readonly Bar[],
  _newestSec?: number,
): 'grow' | 'reset' {
  return 'reset';
}

/**
 * Newest `chartWindowLimit()` bars of a series (no mutation).
 *
 * The tail is kept and the head is dropped: the live bar must always survive,
 * the oldest bar is the one that leaves the window.
 */
export function sliceToChartWindow(bars: readonly Bar[]): Bar[] {
  const limit = chartWindowLimit();
  if (!Array.isArray(bars)) return [];
  // No copy when the series already fits — the caller owns the array anyway and
  // copying a 10k-bar window on every paint is pure waste.
  return bars.length > limit ? bars.slice(bars.length - limit) : (bars as Bar[]);
}

/**
 * Merge chart bars into a dataset view by time.
 *
 * A chart bar the dataset is missing stays. At the same timestamp a closed
 * dataset bar beats a forming chart bar; otherwise the chart bar wins.
 */
export function mergeLiveTail(base: readonly Bar[], live: readonly Bar[]): Bar[] {
  if (!Array.isArray(base) || !base.length) return Array.isArray(live) ? live.slice() : [];
  if (!Array.isArray(live) || !live.length) return base as Bar[];
  const byTime = new Map<number, Bar>();
  for (const bar of base) {
    if (bar && Number.isFinite(bar.time)) byTime.set(bar.time, bar);
  }
  for (const bar of live) {
    if (!bar || !Number.isFinite(bar.time)) continue;
    const dataset = byTime.get(bar.time);
    if (!dataset) {
      byTime.set(bar.time, bar);
      continue;
    }
    const datasetClosed = dataset.closed === true;
    const chartForming = bar.closed !== true;
    if (!(datasetClosed && chartForming)) byTime.set(bar.time, bar);
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

/**
 * Update `store.bars` without bumping `chartDataGen` or persisting.
 * Used for DSM progressive slices so ChartHost does not re-fit the viewport.
 *
 * The chart window is enforced here, at the mutation boundary: no caller may
 * push the chart past the current anchored window, however it got its bars.
 */
export function setBarsQuiet(bars: Bar[]): void {
  const view = sliceToChartWindow(bars);
  (() => {
    setStore('bars', view);
    const slotId = getActiveSlotId() || store.chartLayout?.activeId;
    if (slotId) setSlotBars(slotId, view, false);
  })();
}

/**
 * Replace chart history (full load). Bumps `chartDataGen` so ChartHost
 * rebinds series data. Persists symbol/interval/exchange; bars themselves
 * are not written to localStorage.
 *
 * Pass the **full** fetched / cached dataset: this is the only place that
 * knows the anchored window (period boundary → base → growth ceiling) and
 * slices to it. Returns the painted view so callers hand the chart exactly
 * the bars the store holds.
 *
 * The period anchor can only reach past the base window when the dataset is
 * longer than it — raise Settings → Historical bars above the Rolling window
 * for TradingView-style extra bars.
 */
export function loadBars(bars: Bar[], symbol: string, interval: string, exchange: string): Bar[] {
  // A full load is a new dataset, not a patch: drop every sealed chart value.
  resetCommitStore();
  // Full load = new anchored dataset. Reset before slicing so a previous
  // grown window cannot leak into the new symbol/timeframe.
  resetChartWindowPlan(bars, interval);
  // The chart window is enforced here, at the mutation boundary: no caller may
  // push the chart past the current anchored window, however it got its bars.
  const view = sliceToChartWindow(bars);
  const instrumentChanged =
    store.symbol !== symbol || store.interval !== interval || store.exchange !== exchange;
  const marketChanged = store.symbol !== symbol || store.interval !== interval;
  // commitSymbol writes store.symbol before history arrives. Compare the bar
  // plane too, or the previous pair's last tick survives the batch.
  const seriesChanged =
    (!!barPlane.symbol && barPlane.symbol !== symbol) ||
    (!!barPlane.interval && barPlane.interval !== interval);
  // One reactive flush for Topbar + ChartHost + StatusBar (not 5 micro-updates)
  (() => {
    setStore('bars', view);
    perfMark('axis:loadBars:setStore');
    setBarPlaneFull(view, { symbol, interval, exchange, bumpGen: true });
    // One price for every surface, committed with the bars it describes.
    commitPriceFromTip(view, symbol);
    setStore('chartDataGen', (g) => (typeof g === 'number' ? g + 1 : 1));
    setStore('symbol', symbol);
    setStore('interval', interval);
    setStore('exchange', exchange);
    // Drop the previous instrument's last tick so the footer cannot keep
    // BTC's price after a switch to ETH (or a TF / venue change).
    if (instrumentChanged || seriesChanged) {
      frameTick = null;
      setStore('telemetry', 'lastTick', null);
    }
    // Previous symbol's plot cache must not stay on the new chart's badges.
    if (marketChanged) {
      indicatorSeriesMarket = null;
      setStore('indicatorSeries', reconcile({}));
    }
    // Mirror into active multi-chart slot + runtime bar cache
    const slotId = getActiveSlotId() || store.chartLayout?.activeId;
    if (slotId) {
      setSlotBars(slotId, view, true);
      const idx = store.chartLayout?.slots?.findIndex((s) => s.id === slotId) ?? -1;
      if (idx >= 0) {
        setStore('chartLayout', 'slots', idx, 'symbol', symbol);
        setStore('chartLayout', 'slots', idx, 'interval', interval);
        setStore('chartLayout', 'slots', idx, 'exchange', exchange);
      }
    }
  })();
  persist();
  if (marketChanged) {
    queueMicrotask(() => {
      void import('../chart/pane-badge').then((m) => m.refreshAllPaneBadges()).catch(() => {});
    });
  }
  return view;
}

/** Register an applied script on the chart; returns new indicator id. */
export function addIndicator(
  name: string,
  code: string,
  paneId: string,
  plots: Record<string, { color: string; custom?: boolean }>,
  inputValues?: Record<string, unknown>,
  strategyProps?: Record<string, unknown>,
): string {
  const id = uid();
  setStore('scripts', (s) => [
    ...s,
    {
      id,
      name,
      code,
      paneId,
      visible: true,
      plots,
      inputValues: inputValues ? { ...inputValues } : undefined,
      strategyProps: strategyProps ? { ...strategyProps } : undefined,
    },
  ]);
  persist();
  return id;
}

/**
 * Shallow value equality for a saved inputs / strategy bag.
 *
 * The apply path re-persists the same bag after every paint; a deep reference
 * change must not count as a content change or the chart guard would forget
 * its own paint immediately.
 */
function sameValueBag(
  a: Record<string, unknown> | undefined,
  b: Record<string, unknown> | undefined,
): boolean {
  if (a === b) return true;
  const keys = a ? Object.keys(a) : [];
  if (keys.length !== (b ? Object.keys(b).length : 0)) return false;
  for (const k of keys) if (!Object.is(a?.[k], b?.[k])) return false;
  return true;
}

/**
 * Patch an applied indicator (re-run replace path updates code / name / pane).
 * No-op when id is unknown.
 */
export function updateIndicator(
  id: string,
  patch: Partial<
    Pick<
      Indicator,
      'name' | 'code' | 'paneId' | 'plots' | 'inputValues' | 'strategyProps' | 'visible'
    >
  >,
): void {
  if (!id || !patch || !Object.keys(patch).length) return;
  // Code, visibility, inputs, and strategy props change what the chart is
  // supposed to show: a hold that was protecting the previous plots must not
  // survive the change (it would keep stale values up to the hold budget).
  // The apply path re-persists the same values after every paint, so only a
  // real content change resets the guard.
  const current = store.scripts.find((s) => s.id === id);
  const contentChanged =
    (patch.code !== undefined && patch.code !== current?.code) ||
    (patch.visible !== undefined && patch.visible !== current?.visible) ||
    (patch.inputValues !== undefined && !sameValueBag(patch.inputValues, current?.inputValues)) ||
    (patch.strategyProps !== undefined &&
      !sameValueBag(patch.strategyProps, current?.strategyProps));
  if (contentChanged) resetEngineHoleHold(id);
  let found = false;
  setStore('scripts', (s) =>
    s.map((ind) => {
      if (ind.id !== id) return ind;
      found = true;
      return { ...ind, ...patch };
    }),
  );
  if (found) persist();
}

/**
 * Reorder an applied script in the Scripts panel (`-1` up, `1` down).
 * The panel order is the user's stack order; panes keep their own ids.
 */
export function moveIndicator(id: string, delta: -1 | 1): boolean {
  const list = store.scripts;
  const i = list.findIndex((s) => s.id === id);
  if (i < 0) return false;
  const j = i + delta;
  if (j < 0 || j >= list.length) return false;
  const next = [...list];
  const tmp = next[i]!;
  next[i] = next[j]!;
  next[j] = tmp;
  setStore('scripts', next);
  persist();
  return true;
}

/** Remove an applied indicator from the store (caller should clear chart overlays). */
export function removeIndicator(id: string): void {
  setStore('scripts', (s) => s.filter((ind) => ind.id !== id));
  setStore('indicatorSeries', (cache) => {
    if (!cache || !(id in cache)) return cache;
    const next = { ...cache };
    delete next[id];
    return next;
  });
  // Drop cached run so Scriptlogs/Results cannot select a ghost script
  const nextResults: Record<string, unknown> = { ...(store.runResults || {}) };
  if (id in nextResults) {
    delete nextResults[id];
    setStore('runResults', reconcile(nextResults));
  }
  if ((store.pineTablesLocation || {})[id] != null) {
    const nextLoc = { ...((store.pineTablesLocation || {}) as Record<string, 'chart' | 'bottom'>) };
    delete nextLoc[id];
    setStore('pineTablesLocation', reconcile(nextLoc));
  }
  if (store.resultsFocusId === id) {
    setResultsFocusId(Object.keys(nextResults)[0] ?? null);
  }
  // Clear stuck Run button if a long/failed apply left status on "running".
  // Supersede the in-flight generation so chart apply no-ops, and release
  // interactive status ownership so the button cannot stay on Running….
  if (store.status === 'running') {
    beginRunEpoch();
    releaseRunStatus();
    setStatus('ready', 'Script removed');
  }
  persist();
}

/** Symbol/interval the cached plot samples were computed for. */
let indicatorSeriesMarket: { symbol: string; interval: string } | null = null;

/** True when cached plot samples belong to the chart on screen. */
export function indicatorSeriesMatchesChart(
  market: { symbol: string; interval: string } | null = indicatorSeriesMarket,
): boolean {
  if (!market) return false;
  return market.symbol === store.symbol && market.interval === store.interval;
}

export function clearIndicatorSeries(): void {
  indicatorSeriesMarket = null;
  setStore('indicatorSeries', reconcile({}));
}

/**
 * Cache last plot series for an applied indicator (cross-indicator sources).
 * Ephemeral — not written to localStorage.
 *
 * `market` is the symbol/interval the run started on. A late apply after a
 * switch must not write the previous instrument's values onto the new badges.
 */
export function setIndicatorSeries(
  id: string,
  payload: {
    name: string;
    series: Record<string, PlotSample[]>;
    titles?: Record<string, string>;
    /** Bar times the cached series is aligned to (see the cache type). */
    times?: number[];
  },
  market?: { symbol: string; interval: string },
): void {
  const symbol = market?.symbol ?? String(store.symbol || '');
  const interval = market?.interval ?? String(store.interval || '');
  if (symbol !== store.symbol || interval !== store.interval) return;
  if (!payload.series || Object.keys(payload.series).length === 0) {
    setStore('indicatorSeries', (cache) => {
      const next = { ...cache };
      delete next[id];
      return next;
    });
    return;
  }
  indicatorSeriesMarket = { symbol, interval };
  setStore('indicatorSeries', id, {
    name: payload.name,
    series: payload.series,
    titles: payload.titles,
    times: payload.times,
  });
}

/** Toggle indicator visibility (plot paint gated by ChartHost / runner). */
export function toggleIndicator(id: string): void {
  setStore('scripts', (s) =>
    s.map((ind) => (ind.id === id ? { ...ind, visible: !ind.visible } : ind)),
  );
  persist();
}

/** True when a script's Pine tables live in the bottom Tables panel. */
export function isPineTablesInBottom(scriptId: string | null | undefined): boolean {
  if (!scriptId) return false;
  return (store.pineTablesLocation || {})[scriptId] === 'bottom';
}

/**
 * Move a script's tables between the chart overlay and the bottom panel
 * (September 2026 TradingView parity: "Move tables to bottom/chart").
 * Opening the Tables panel when moving to bottom keeps the result visible.
 */
export function setPineTablesLocation(
  scriptId: string,
  location: 'chart' | 'bottom',
  opts?: { openPanel?: boolean },
): void {
  const id = String(scriptId || '').trim();
  if (!id) return;
  if (location === 'chart') {
    if ((store.pineTablesLocation || {})[id] == null) return;
    const next = { ...((store.pineTablesLocation || {}) as Record<string, 'chart' | 'bottom'>) };
    delete next[id];
    setStore('pineTablesLocation', reconcile(next));
  } else {
    if ((store.pineTablesLocation || {})[id] === 'bottom') {
      if (opts?.openPanel !== false) setPanelOpen('tables', true);
      return;
    }
    setStore('pineTablesLocation', id, 'bottom');
  }
  persist();
  if (location === 'bottom' && opts?.openPanel !== false) {
    try {
      setPanelOpen('tables', true);
    } catch {
      /* panel id registers below; placement still persists */
    }
  }
}

/** Override a single plot series color for an applied indicator (explicit panel pick). */
export function setIndicatorColor(id: string, plotName: string, color: string): void {
  setStore('scripts', (s) =>
    s.map((ind) =>
      ind.id === id
        ? {
            ...ind,
            plots: { ...ind.plots, [plotName]: { ...ind.plots[plotName], color, custom: true } },
          }
        : ind,
    ),
  );
  persist();
}

/** Override a single plot series line width (1-4). */
export function setIndicatorPlotWidth(id: string, plotName: string, width: number): void {
  setStore('scripts', (s) =>
    s.map((ind) => {
      const prev = ind.plots[plotName];
      // The panel only offers width control for plots it rendered, so the
      // entry is always present; the guard just makes the shape total.
      if (ind.id !== id || !prev) return ind;
      return {
        ...ind,
        plots: {
          ...ind.plots,
          [plotName]: {
            ...prev,
            width: Math.max(1, Math.min(4, Math.round(width))),
          },
        },
      };
    }),
  );
  persist();
}

/** Toggle a single plot series visibility. */
export function setIndicatorPlotVisible(id: string, plotName: string, visible: boolean): void {
  setStore('scripts', (s) =>
    s.map((ind) => {
      const prev = ind.plots[plotName];
      // Same as `setIndicatorPlotWidth`: the entry exists for rendered plots.
      if (ind.id !== id || !prev) return ind;
      return { ...ind, plots: { ...ind.plots, [plotName]: { ...prev, visible } } };
    }),
  );
  persist();
}

/**
 * Set (or clear, with `null`) a plot's panel line-type override.
 *
 * Pine `plot()` has no line-style argument — this is an AXIS platform
 * preference; the script's declared style (when the engine ships
 * `plot_meta.linestyle`) is the fallback. See `indicators/plot-prefs`.
 */
export function setIndicatorPlotLineStyle(
  id: string,
  plotName: string,
  linestyle: string | null,
): void {
  setStore('scripts', (s) =>
    s.map((ind) => {
      if (ind.id !== id) return ind;
      const prev = ind.plots[plotName];
      if (!prev) return ind;
      const next = { ...prev };
      if (linestyle) next.linestyle = linestyle;
      else delete next.linestyle;
      return { ...ind, plots: { ...ind.plots, [plotName]: next } };
    }),
  );
  persist();
}

/**
 * Set (or clear, with `null`) a plot's `display.*` override bitmask.
 *
 * Overrides the script's `plot(..., display=)` declaration for the pane,
 * Data Window, and price-scale targets. See `indicators/plot-prefs`.
 */
export function setIndicatorPlotDisplay(
  id: string,
  plotName: string,
  display: number | null,
): void {
  setStore('scripts', (s) =>
    s.map((ind) => {
      if (ind.id !== id) return ind;
      const prev = ind.plots[plotName];
      if (!prev) return ind;
      const next = { ...prev };
      if (display != null && Number.isFinite(display))
        next.display = Math.max(0, Math.trunc(display));
      else delete next.display;
      return { ...ind, plots: { ...ind.plots, [plotName]: next } };
    }),
  );
  persist();
}

/**
 * Append a chart pane and return its id.
 * Pass `opts.id` for a stable id (e.g. shared `'indicator'` sub-pane).
 * If that id already exists, updates label/height and returns it.
 */
export function addPane(
  type: Pane['type'],
  label?: string,
  opts?: { id?: string; height?: number },
): string {
  const preferred = opts?.id?.trim();
  if (preferred) {
    const existing = store.panes.find((p) => p.id === preferred);
    if (existing) {
      if (label && existing.label !== label) {
        setStore('panes', (p) =>
          p.map((pane) => (pane.id === preferred ? { ...pane, label } : pane)),
        );
        persist();
      }
      return preferred;
    }
  }
  const id = preferred || uid();
  const maxOrder = Math.max(...store.panes.map((p) => p.order), -1);
  const height = opts?.height != null ? opts.height : type === 'indicator' ? 140 : 120;
  setStore('panes', (p) => [...p, { id, type, height, order: maxOrder + 1, visible: true, label }]);
  persist();
  return id;
}

/** Drop a pane descriptor (caller destroys chart pane if needed). */
export function removePane(id: string): void {
  setStore('panes', (p) => p.filter((pane) => pane.id !== id));
  persist();
}

/** Set pane height in CSS px. */
export function resizePane(id: string, height: number): void {
  setStore('panes', (p) => p.map((pane) => (pane.id === id ? { ...pane, height } : pane)));
  persist();
}

/** Reorder panes by id list (sets `order` then sorts). */
export function reorderPanes(orderedIds: string[]): void {
  setStore('panes', (p) =>
    p
      .map((pane) => ({ ...pane, order: orderedIds.indexOf(pane.id) }))
      .sort((a, b) => a.order - b.order),
  );
  persist();
}

/**
 * Outcome of a live bar append — tells the paint layer what to do.
 *
 * - `ignored` — the bar was stale, out of order, or tried to reopen a closed
 *   candle. Nothing changed; the caller must not paint.
 * - `updated` — the forming tip was replaced in place (same open time).
 * - `appended` — a new bar was appended and the window still had room.
 * - `slid` — a new bar was appended **and** the window head moved: the chart
 *   series has to drop its oldest bar too, so the caller must do a full
 *   `setData` instead of an incremental `series.update`.
 */
export type BarAppendResult = 'ignored' | 'updated' | 'appended' | 'slid';

/**
 * Append or update the latest bar (live klines update the open bar in place).
 * Does not persist every tick — bars stay in memory only.
 *
 * **Immutable history.** Everything behind the tip is a closed candle and is
 * never rewritten: a late or out-of-order tick for an older bar is dropped
 * instead of being appended behind the tip (which would put the series out of
 * order and break every index-based zip downstream). The tip itself may only
 * be replaced by a bar for the same open time, a **closed** tip is never
 * reopened by a forming tick, and a closed tip's OHLC is never restated
 * (G0 — warn and `ignored`).
 *
 * **Hot path:** path-update the last index (no O(N) `slice()` clone) so Solid
 * and GC stay cheap on 10k–100k histories. Full array replace only when the
 * chart window slides (the head is dropped) or the series is empty.
 */
let readLiveRerunMode: () => 'every-tick' | 'bar-close' = () =>
  store.live?.rerunOn === 'bar-close' ? 'bar-close' : 'every-tick';

/** Multiplex installs the real cadence (engine caps + guest stream). */
export function setLiveRerunModeReader(fn: () => 'every-tick' | 'bar-close'): void {
  readLiveRerunMode = fn;
}

function markNeedsRerun(formingUpdate: boolean, closed: boolean): void {
  let mode: 'every-tick' | 'bar-close' = 'every-tick';
  try {
    mode = readLiveRerunMode();
  } catch {
    mode = 'every-tick';
  }
  if (!shouldMarkNeedsRerun({ mode, formingUpdate, closed })) return;
  if (!store.live.needsRerun) setStore('live', 'needsRerun', true);
}

export function appendBar(bar: Bar, via?: 'worker' | 'venue'): BarAppendResult {
  if (!bar || !Number.isFinite(bar.time)) {
    chartDebug('appendBar', {
      verdict: 'ignored',
      reason: 'bad-bar',
      time: bar?.time,
      close: bar?.close,
    });
    return 'ignored';
  }
  const b = store.bars;
  const n = b.length;
  if (n) {
    const tip = b[n - 1]!;
    if (bar.time < tip.time) {
      // Late tick for an already-closed candle — history is immutable.
      chartDebugSample(
        'appendBar',
        { verdict: 'ignored', reason: 'late-tick', time: bar.time, tipTime: tip.time },
        1000,
      );
      return 'ignored';
    }
    if (bar.time === tip.time) {
      // A closed tip stays closed: a stale forming tick must not reopen it.
      if (tip.closed && bar.closed !== true) {
        chartDebugSample(
          'appendBar',
          { verdict: 'ignored', reason: 'closed-tip-stale-tick', time: bar.time },
          1000,
        );
        return 'ignored';
      }
      if (tip.closed && bar.closed === true && closedOhlcChanged(tip, bar)) {
        noteClosedRewrite(bar.time, {
          dev: typeof import.meta !== 'undefined' && import.meta.env?.DEV === true,
        });
        // G0: a closed bar's OHLC is immutable. Warn and drop the restatement.
        chartDebug('appendBar', {
          verdict: 'ignored',
          reason: 'closed-ohlc-changed',
          time: bar.time,
          tip: { open: tip.open, high: tip.high, low: tip.low, close: tip.close },
          bar: { open: bar.open, high: bar.high, low: bar.low, close: bar.close },
        });
        return 'ignored';
      }
      // Degenerate venue/engine tick: a bar whose OHLC all collapse to one
      // price must not overwrite the forming candle's open/high/low. Preserve
      // the tip's range and only advance close (plus high/low extrema).
      const allEqual = bar.open === bar.high && bar.high === bar.low && bar.low === bar.close;
      const tipDegenerate = tip.open === tip.high && tip.high === tip.low && tip.low === tip.close;
      if (allEqual && !tipDegenerate) {
        bar = {
          ...bar,
          open: tip.open,
          high: Math.max(tip.high, bar.close),
          low: Math.min(tip.low, bar.close),
          close: bar.close,
        };
      }
      // Same open bar. Write the payload into the store via setStore so the
      // OHLC actually persists. unwrap() returns a deep copy — Object.assign on
      // it never reached store.bars, so live ticks never updated closed candles'
      // OHLC and a subsequent full setData painted stale (collapsed) values.
      const tipRef = snapshot(tip) as Bar;
      const payload = normalizeBarPayload(bar, tipRef);
      if (!payload) {
        chartDebug('appendBar', {
          verdict: 'ignored',
          reason: 'non-finite-ohlc',
          time: bar.time,
          tip: { open: tipRef.open, high: tipRef.high, low: tipRef.low, close: tipRef.close },
          bar: { open: bar.open, high: bar.high, low: bar.low, close: bar.close },
        });
        return 'ignored';
      }
      // Preserve the candle's open once it has started forming. A historical
      // close for the same bar updates high/low/close but must not move the
      // open — otherwise the candle's open jumps when the final close lands.
      if (!tipRef.closed && bar.closed === true) {
        payload.open = tipRef.open;
        chartDebug('appendBar', {
          verdict: 'updated',
          reason: 'preserve-open-on-close',
          time: bar.time,
          tipOpen: tipRef.open,
          payloadOpen: bar.open,
          finalOpen: payload.open,
        });
      }
      // Venue owns candle paint: when the engine (via: 'worker') updates a
      // forming tip, preserve venue's OHLC values. Engine deltas may have
      // slightly different values due to computation/rounding — overwriting
      // them causes candles to collapse / change OHLC on every engine tick.
      // Venue ticks (via: 'venue' or undefined) always overwrite — they are
      // the source of truth for forming candles.
      if (via === 'worker' && !tipRef.closed && bar.closed !== true) {
        payload.open = tipRef.open;
        payload.high = tipRef.high;
        payload.low = tipRef.low;
        payload.close = tipRef.close;
        chartDebug('appendBar', {
          verdict: 'updated',
          reason: 'preserve-venue-ohlc',
          time: bar.time,
          via: 'worker',
          tipOHLC: { open: tipRef.open, high: tipRef.high, low: tipRef.low, close: tipRef.close },
          engineOHLC: { open: bar.open, high: bar.high, low: bar.low, close: bar.close },
        });
      }
      // setStore triggers Solid fine-grained reactivity for this index — the
      // chart's series.update reads from the stream's bar, but full setData
      // (slide / engine merge) reads from store.bars and needs fresh OHLC.
      setStore('bars', n - 1, payload);
      frameTipIndex = n - 1;
      scheduleLiveFrame(flushLiveFrame);
      if (store.live.lastBarTime !== bar.time) {
        setStore('live', 'lastBarTime', bar.time);
      }
      // A forming tick must not dirty bar-close engines. A close flag on this
      // same bar still does — that is the candle close.
      markNeedsRerun(true, bar.closed === true);
      chartDebugSample(
        'appendBar',
        {
          verdict: 'updated',
          time: bar.time,
          ohlc: { open: payload.open, high: payload.high, low: payload.low, close: payload.close },
        },
        500,
      );
      return 'updated';
    }
  }

  // New-bar path: sanitize at the door, before any mutation. The previous
  // tip (which is about to be closed) is the only finite fallback for a
  // non-finite field. If a price field is non-finite and the tip fallback is
  // also non-finite/missing, the bar is unusable — reject it rather than
  // write a NaN or fabricated 0-priced candle into store.bars.
  const prevTip = n > 0 ? (snapshot(store.bars[n - 1]!) as Bar) : undefined;
  const sanitized = normalizeBarPayload(bar, prevTip);
  if (!sanitized) {
    chartDebug('appendBar', {
      verdict: 'ignored',
      reason: 'non-finite-ohlc',
      time: bar.time,
      bar: { open: bar.open, high: bar.high, low: bar.low, close: bar.close },
      tip: prevTip
        ? { open: prevTip.open, high: prevTip.high, low: prevTip.low, close: prevTip.close }
        : undefined,
    });
    return 'ignored';
  }
  bar = sanitized;

  // A new candle arriving closes the previous forming one: the live tip
  // becomes historical at the moment the next bar starts. Mark it closed so
  // indicators/alerts and the chart treat it as immutable history.
  if (n > 0) {
    const tipRef = snapshot(store.bars[n - 1]!) as Bar;
    if (tipRef && tipRef.closed !== true) {
      // setStore (not Object.assign on unwrap() copy) so the closed flag
      // actually persists in store.bars for subsequent reads.
      setStore('bars', n - 1, { ...tipRef, closed: true } as Bar);
    }
  }

  const limit = chartWindowLimit();
  let slide = false;
  if (n > 0 && n >= limit) {
    // A full window drops its head; there is no grow cycle any more.
    slide = true;
    chartDebug('window.slide', { time: bar.time, limit });
  }
  if (n === 0) {
    setStore('bars', [bar]);
    setBarPlaneAppend(bar, 0);
    frameTipIndex = 0;
  } else if (slide) {
    // Full window: keep the newest `limit - 1` bars and append the new one.
    // `unwrap` avoids reading every element through the store proxy — a bar
    // object is wrapped in its own proxy, so slicing the proxy allocates one
    // proxy per bar on every new candle. One copy, not two: the tail is
    // pushed into the sliced array instead of spread into a new one.
    const raw = snapshot(b) as Bar[];
    const next = raw.slice(n - (limit - 1));
    next.push(bar);
    frameTipIndex = next.length - 1;
    setStore('bars', next);
    setBarPlaneFull(next, { bumpGen: true });
    // Do NOT bump chartDataGen on a live slide: ChartHost's chartDataGen
    // effect responds with fit:true → the recent-bar viewport, which resets zoom/position
    // on every new candle. appendLiveBar already paints the slide with
    // fit:false via scheduleSlideReplace, so ChartHost does not need to
    // repaint here. chartDataGen stays for full loads (loadBars) only.
    // Keep the multi-chart slot cache in step: it holds the *same* array
    // reference, so a replaced array would leave the slot on the old window
    // and switching back would roll the chart back by one bar.
    const slotId = getActiveSlotId() || store.chartLayout?.activeId;
    if (slotId) setSlotBars(slotId, next, false);
  } else {
    // Append by index — Solid extends the array without copying prior bars.
    // Use the targeted plane append so we do not copy the whole window on
    // every live tick. If the plane has drifted (e.g. tests that set
    // store.bars directly without loadBars), fall back to a full replace.
    setStore('bars', n, bar);
    frameTipIndex = n;
    if (n === barPlane.length) {
      setBarPlaneAppend(bar, n);
    } else {
      setBarPlaneFull(snapshot(store.bars) as Bar[], { bumpGen: false });
    }
  }
  perfMark('axis:appendBar:store');
  // New candle: the previous tip is now history, so the price's previous close
  // moves with it. Same batch as the bar write.
  commitPriceFromTip(snapshot(store.bars) as Bar[], store.symbol);
  if (store.live.lastBarTime !== bar.time) {
    setStore('live', 'lastBarTime', bar.time);
  }
  // New candle (the previous tip just closed).
  markNeedsRerun(false, bar.closed === true);
  const verdict: BarAppendResult = slide ? 'slid' : 'appended';
  chartDebugSample(
    'appendBar',
    {
      verdict,
      time: bar.time,
      ohlc: { open: bar.open, high: bar.high, low: bar.low, close: bar.close },
      n: b.length + 1,
      limit,
    },
    500,
  );
  return verdict;
}

/** Sanitize a bar payload before it is written into `store.bars`. Only
 *  volume was sanitized before; now OHLC is too. A non-finite price field
 *  is replaced with the previous tip's value. If any price field is
 *  non-finite and the tip fallback is also non-finite/missing, the payload
 *  is unusable and `null` is returned — never a fabricated 0-priced bar.
 *
 *  Solid's store setter merges an object into the existing node, so every
 *  field has to be present — otherwise the previous value survives (a tick
 *  without a volume would keep the old volume).
 */
function normalizeBarPayload(bar: Bar, tip?: Bar): Bar | null {
  const tipField = (key: 'open' | 'high' | 'low' | 'close'): number | undefined =>
    tip && Number.isFinite(tip[key]) ? tip[key] : undefined;
  const pick = (value: unknown, fallback: number | undefined): number | null => {
    if (Number.isFinite(value as number)) return value as number;
    return fallback ?? null;
  };
  const open = pick(bar.open, tipField('open'));
  const high = pick(bar.high, tipField('high'));
  const low = pick(bar.low, tipField('low'));
  const close = pick(bar.close, tipField('close'));
  if (open === null || high === null || low === null || close === null) {
    return null;
  }
  return {
    time: bar.time,
    open,
    high,
    low,
    close,
    volume: Number.isFinite(bar.volume as number) ? (bar.volume as number) : 0,
    closed: bar.closed === true,
  };
}

/** Enable/disable live streaming preference (stream start/stop is elsewhere). */
export function setLive(active: boolean): void {
  setStore('live', 'active', active);
  persist();
}

/* ── Telemetry helpers (ephemeral Connection HUD) ───────────────── */

/** Telemetry plane keys under `store.telemetry` (onchain is optional / ephemeral). */
export type TelemetryPlane = keyof Pick<
  TelemetryState,
  'source' | 'stream' | 'engine' | 'storage' | 'onchain'
>;

/** Merge a partial update into one telemetry plane (ephemeral). */
export function setTelemetryPlane(
  plane: TelemetryPlane,
  patch: Partial<PlaneTelemetry> & { id?: string; name?: string; transport?: TransportClass },
): void {
  const cur =
    store.telemetry?.[plane] ||
    idlePlane(patch.id || String(plane), patch.name || String(plane), patch.transport || 'none');
  setStore('telemetry', plane, {
    ...cur,
    ...patch,
    id: patch.id ?? cur.id,
    name: patch.name ?? cur.name,
    transport: patch.transport ?? cur.transport,
  });
}

/** Set connection state on a plane; stamps `lastEventAt` unless overridden. */
export function setTelemetryState(
  plane: TelemetryPlane,
  state: ConnState,
  extra?: Partial<PlaneTelemetry>,
): void {
  setTelemetryPlane(plane, { state, ...extra, lastEventAt: extra?.lastEventAt ?? Date.now() });
}

/** Push a run-duration sample and mirror latency onto the engine plane. */
export function recordRunLatency(ms: number): void {
  if (!Number.isFinite(ms) || ms < 0) return;
  setStore('telemetry', 'runLatencySamples', (s) => pushSample(s || [], ms));
  setTelemetryPlane('engine', { latencyMs: ms, lastEventAt: Date.now() });
  setStore('lastRunMs', ms);
}

/** Fields of the tip bar, as of the last flush. Used to skip a no-op re-spread. */
let frameTipSnapshot: Bar | null = null;

/** Test-only probe: how often flushLiveFrame re-spread the tip, and which index. */
const liveFrameProbe = { tipWrites: 0, lastTipIndex: -1 };
/** @internal test hook — read the flush probe. */
export function _liveFrameProbeForTests(): { tipWrites: number; lastTipIndex: number } {
  return { ...liveFrameProbe };
}
/** @internal test hook — reset the flush probe. */
export function _resetLiveFrameProbeForTests(): void {
  liveFrameProbe.tipWrites = 0;
  liveFrameProbe.lastTipIndex = -1;
}

/** Shallow compare of the fields a tip re-spread would write. */
function sameBarFields(a: Bar, b: Bar): boolean {
  return (
    a.time === b.time &&
    a.open === b.open &&
    a.high === b.high &&
    a.low === b.low &&
    a.close === b.close &&
    a.volume === b.volume &&
    (a.closed === true) === (b.closed === true)
  );
}

/** Tip index waiting for this frame's Solid commit. Null when none. */
let frameTipIndex: number | null = null;
/** Latest quote tick waiting for this frame's Solid commit. */
let frameTick: {
  time: number;
  price: number;
  dir: 'up' | 'down' | 'flat';
  at: number;
  symbol: string;
} | null = null;

/**
 * Publish the price of the bar the chart is showing to the single price
 * object. Called in the same batch as the tip write (live frame, new candle,
 * full load) so every surface reads exactly the candle's close — never a tick
 * that the chart has not painted.
 */
function commitPriceFromTip(bars: readonly Bar[], symbol: string): void {
  const n = bars.length;
  const tip = n > 0 ? bars[n - 1] : undefined;
  const close = Number(tip?.close);
  if (!Number.isFinite(close)) {
    resetPrice(symbol);
    return;
  }
  const prev = n > 1 ? bars[n - 2] : undefined;
  commitPrice({
    symbol,
    value: close,
    prevClose: prev ? Number(prev.close) : Number.NaN,
    decimals: resolvePriceDecimals(store.priceScaleDecimals, { symbol, bars }),
    barTime: Number(tip?.time),
    live: tip?.closed !== true,
  });
}

function flushLiveFrame(): void {
  const tip = frameTipIndex;
  const tick = frameTick;
  frameTipIndex = null;
  frameTick = null;
  if (tip != null && tip >= 0 && tip < store.bars.length && store.bars[tip]) {
    const cur = snapshot(store.bars[tip]) as Bar;
    // Compare-and-skip: if no field changed since the last flush, spreading
    // the tip again writes nothing new — skip the store write and the plane.
    if (!frameTipSnapshot || !sameBarFields(frameTipSnapshot, cur)) {
      setStore('bars', tip, { ...cur });
      setBarPlaneTip(snapshot(store.bars[tip]) as Bar);
      liveFrameProbe.tipWrites += 1;
      liveFrameProbe.lastTipIndex = tip;
      frameTipSnapshot = { ...cur };
      commitPriceFromTip(snapshot(store.bars) as Bar[], store.symbol);
    }
  }
  if (tick && (tick.symbol == null || tick.symbol === store.symbol)) {
    setStore('telemetry', 'lastTick', tick);
    setTelemetryPlane('stream', { lastEventAt: tick.at });
  }
}

/** Drop the footer price immediately (symbol / interval switch, before history). */
export function clearLastTick(): void {
  frameTick = null;
  if (store.telemetry?.lastTick) setStore('telemetry', 'lastTick', null);
}

/** Record last live tick price/time and bump stream `lastEventAt`. */
export function noteTick(price: number, time: number, symbol: string = store.symbol): void {
  // A tick for a previous pair must not overwrite the current Last.
  if (symbol !== store.symbol) return;
  const prevTick = frameTick ?? store.telemetry?.lastTick;
  // Direction is only meaningful within the same symbol stream.
  let dir: 'up' | 'down' | 'flat' = 'flat';
  if (prevTick != null && (prevTick.symbol === undefined || prevTick.symbol === symbol)) {
    const prev = prevTick.price;
    if (price > prev) dir = 'up';
    else if (price < prev) dir = 'down';
  }
  frameTick = { time, price, dir, at: Date.now(), symbol };
  scheduleLiveFrame(flushLiveFrame);
}

/** Flip dark/light theme and update chart theme + `data-theme` on `<html>`. */
export function toggleTheme(): void {
  const next = store.theme === 'dark' ? 'light' : 'dark';
  setStore('theme', next);
  const presetId = next === 'light' ? 'void-light' : 'void-dark';
  const chartTheme = withPreset(presetId);
  (() => {
    setStore('chartTheme', chartTheme);
    setStore('activeSavedThemeId', null);
    setStore('activeBarThemeId', null);
  })();
  applyThemeToDocument(chartTheme);
  getThemeManager().setState(chartTheme);
  persist();
}

/** Apply a named chart theme preset (void-dark, void-light, classic, …). */
export function setChartThemePreset(presetId: string): void {
  const chartTheme = withPreset(presetId);
  (() => {
    setStore('chartTheme', chartTheme);
    setStore('theme', chartTheme.base);
    setStore('activeSavedThemeId', null);
    setStore('activeBarThemeId', null);
  })();
  applyThemeToDocument(chartTheme);
  getThemeManager().setState(chartTheme);
  persist();
}

/** Override one chart theme token (supports aliases like chart.bg_color). */
export function setChartThemeToken(key: string, value: ThemeTokenValue): void {
  const next = withTokenOverride(store.chartTheme || defaultChartThemeState(), key, value);
  const barEdit = getTokenDef(key)?.group === 'bar';
  (() => {
    setStore('chartTheme', next);
    // keep chrome theme base in sync
    setStore('theme', next.base);
    if (barEdit) setStore('activeBarThemeId', null);
  })();
  applyThemeToDocument(next);
  getThemeManager().setState(next);
  persist();
}

/** Replace full chart theme state (from picker / import / layout restore). */
export function setChartThemeState(state: ChartThemeState): void {
  const next = hydrateChartTheme(state);
  setStore('chartTheme', next);
  setStore('theme', next.base);
  applyThemeToDocument(next);
  getThemeManager().setState(next);
  persist();
}

/** Reset overrides by re-applying the void preset for the current chrome theme. */
export function resetChartTheme(): void {
  setChartThemePreset(store.theme === 'light' ? 'void-light' : 'void-dark');
}

/**
 * Drop one token override, restoring the active preset / base value.
 * No-op when the token has no override.
 */
export function resetChartThemeToken(key: string): void {
  const canon = canonicalTokenKey(key);
  const state = store.chartTheme || defaultChartThemeState();
  const overrides = state.overrides || {};
  if (!(canon in overrides)) return;
  const next = { ...overrides };
  delete next[canon];
  const emptyCustom = state.presetId === 'custom' && Object.keys(next).length === 0;
  const barEdit = getTokenDef(canon)?.group === 'bar';
  if (barEdit) setStore('activeBarThemeId', null);
  setChartThemeState({
    ...state,
    presetId: emptyCustom ? (state.base === 'light' ? 'void-light' : 'void-dark') : state.presetId,
    overrides: next,
    ...(barEdit ? { barThemeId: null } : {}),
  });
}

/**
 * Drop every override in a catalog group, restoring preset values.
 * No-op when the group has no overrides.
 */
export function resetChartThemeGroup(group: ThemeGroupId): void {
  const state = store.chartTheme || defaultChartThemeState();
  const overrides = state.overrides || {};
  const keys = new Set(tokensForGroup(group).map((def) => def.key));
  const next: typeof overrides = {};
  let changed = false;
  for (const [key, value] of Object.entries(overrides)) {
    if (keys.has(key)) changed = true;
    else next[key] = value;
  }
  if (!changed) return;
  const emptyCustom = state.presetId === 'custom' && Object.keys(next).length === 0;
  const barEdit = group === 'bar';
  if (barEdit) setStore('activeBarThemeId', null);
  setChartThemeState({
    ...state,
    presetId: emptyCustom ? (state.base === 'light' ? 'void-light' : 'void-dark') : state.presetId,
    overrides: next,
    ...(barEdit ? { barThemeId: null } : {}),
  });
}

/**
 * Outcome of a theme-library rename: success, an empty name, a name already
 * taken by another entry, or an id that no longer exists.
 */
export type ThemeLibraryWrite = 'ok' | 'empty' | 'duplicate' | 'missing';

function paintChartTheme(next: ChartThemeState) {
  applyThemeToDocument(next);
  getThemeManager().setState(next);
}

function upsertByName<T extends { id: string; name: string }>(
  list: readonly T[],
  name: string,
  id: string,
  item: T,
  limit: number,
): T[] {
  const without = list.filter(
    (row) => row.id !== id && row.name.toLowerCase() !== name.toLowerCase(),
  );
  return [item, ...without].slice(0, limit);
}

/**
 * Save the live chart as a named theme, including its bar coloring.
 * A matching name replaces that theme.
 */
export function saveCustomTheme(name: string): SavedCustomTheme {
  const trimmed = clampThemeName(name) || nextThemeName(store.savedChartThemes || [], 'Theme');
  const existing = (store.savedChartThemes || []).find(
    (theme) => theme.name.toLowerCase() === trimmed.toLowerCase(),
  );
  const item = captureCustomTheme({
    id: existing?.id ?? newThemeId('thm'),
    name: trimmed,
    state: store.chartTheme || defaultChartThemeState(),
    barThemes: store.savedBarThemes || [],
    activeBarThemeId: store.activeBarThemeId,
    previousBar: existing?.barTheme ?? null,
  });
  (() => {
    setStore('savedChartThemes', (list) =>
      upsertByName(list || [], item.name, item.id, item, MAX_SAVED_THEMES),
    );
    setStore('activeSavedThemeId', item.id);
    setStore('chartTheme', 'barThemeId', item.barTheme.refId);
    setStore('activeBarThemeId', item.barTheme.refId);
  })();
  persist();
  appendLog('ok', `Theme saved · ${item.name}`, 'theme', { toast: true });
  return item;
}

/** Write the live chart, including its bar coloring, over a saved theme. */
export function updateCustomTheme(id: string): boolean {
  const prev = (store.savedChartThemes || []).find((theme) => theme.id === id);
  if (!prev) return false;
  const item = captureCustomTheme({
    id: prev.id,
    name: prev.name,
    state: store.chartTheme || defaultChartThemeState(),
    barThemes: store.savedBarThemes || [],
    activeBarThemeId: store.activeBarThemeId,
    previousBar: prev.barTheme,
  });
  (() => {
    setStore('savedChartThemes', (list) =>
      (list || []).map((theme) => (theme.id === id ? item : theme)),
    );
    setStore('activeSavedThemeId', item.id);
    setStore('chartTheme', 'barThemeId', item.barTheme.refId);
    setStore('activeBarThemeId', item.barTheme.refId);
  })();
  persist();
  appendLog('ok', `Theme updated · ${item.name}`, 'theme', { toast: true });
  return true;
}

/**
 * Rename a saved chart theme, keeping its generated bar-coloring name in sync
 * when that name was derived from the theme name. Persists on success.
 *
 * @param id - Saved theme id.
 * @param name - New display name; trimmed and length-clamped.
 * @returns `'empty'`, `'missing'`, `'duplicate'`, or `'ok'`.
 */
export function renameCustomTheme(id: string, name: string): ThemeLibraryWrite {
  const trimmed = clampThemeName(name);
  if (!trimmed) return 'empty';
  const list = store.savedChartThemes || [];
  const prev = list.find((theme) => theme.id === id);
  if (!prev) return 'missing';
  if (list.some((theme) => theme.id !== id && theme.name.toLowerCase() === trimmed.toLowerCase())) {
    return 'duplicate';
  }
  const barName =
    prev.barTheme.refId == null && prev.barTheme.name === `${prev.name} bars`
      ? `${trimmed} bars`
      : prev.barTheme.name;
  setStore('savedChartThemes', (rows) =>
    (rows || []).map((theme) =>
      theme.id === id
        ? {
            ...theme,
            name: trimmed,
            barTheme: { ...theme.barTheme, name: barName },
            updatedAt: Date.now(),
          }
        : theme,
    ),
  );
  persist();
  return 'ok';
}

/**
 * Remove a saved chart theme from the library and clear the active-theme id
 * when it pointed at that entry. The theme's bar coloring is left untouched.
 */
export function deleteCustomTheme(id: string): void {
  (() => {
    setStore('savedChartThemes', (list) => (list || []).filter((theme) => theme.id !== id));
    if (store.activeSavedThemeId === id) setStore('activeSavedThemeId', null);
  })();
  persist();
}

/** Apply a saved theme, including the bar coloring stored inside it. */
export function applyCustomTheme(id: string): boolean {
  const found = (store.savedChartThemes || []).find((theme) => theme.id === id);
  if (!found) return false;
  const painted = withBarColorTheme(
    hydrateChartTheme(found.theme),
    found.barTheme.tokens,
    found.barTheme.refId,
  );
  const lib = found.barTheme.refId
    ? (store.savedBarThemes || []).find((bar) => bar.id === found.barTheme.refId)
    : undefined;
  const linked = lib && barTokensEqual(barTokensFromState(painted), lib.tokens) ? lib.id : null;
  (() => {
    setStore(
      'chartTheme',
      linked === painted.barThemeId ? painted : { ...painted, barThemeId: linked },
    );
    setStore('theme', painted.base);
    setStore('activeSavedThemeId', found.id);
    setStore('activeBarThemeId', linked);
  })();
  paintChartTheme(store.chartTheme);
  persist();
  appendLog('ok', `Theme applied · ${found.name}`, 'theme', { toast: true });
  return true;
}

/**
 * Save the live bar colors on their own.
 * When a chart theme is selected, that palette is stored inside it too.
 * A matching name replaces the library entry and every theme that links it.
 */
export function saveBarColorTheme(name: string): BarColorTheme {
  const trimmed = clampThemeName(name) || nextThemeName(store.savedBarThemes || [], 'Bars');
  const existing = (store.savedBarThemes || []).find(
    (bar) => bar.name.toLowerCase() === trimmed.toLowerCase(),
  );
  const item: BarColorTheme = {
    id: existing?.id ?? newThemeId('bar'),
    name: trimmed,
    tokens: barTokensFromState(store.chartTheme),
    updatedAt: Date.now(),
  };
  const activeId = store.activeSavedThemeId;
  (() => {
    setStore('savedBarThemes', (list) =>
      upsertByName(list || [], item.name, item.id, item, MAX_BAR_THEMES),
    );
    setStore('savedChartThemes', (list) => {
      const synced = syncBarThemeIntoCharts(list || [], item);
      if (!activeId) return synced;
      return synced.map((theme) => (theme.id === activeId ? attachBarTheme(theme, item) : theme));
    });
    setStore('activeBarThemeId', item.id);
    setStore('chartTheme', 'barThemeId', item.id);
  })();
  persist();
  appendLog('ok', `Bar coloring saved · ${item.name}`, 'theme', { toast: true });
  return item;
}

/** Replace a library bar coloring with the live bars, and themes that use it. */
export function updateBarColorTheme(id: string): boolean {
  const prev = (store.savedBarThemes || []).find((bar) => bar.id === id);
  if (!prev) return false;
  const item: BarColorTheme = {
    ...prev,
    tokens: barTokensFromState(store.chartTheme),
    updatedAt: Date.now(),
  };
  (() => {
    setStore('savedBarThemes', (list) => (list || []).map((bar) => (bar.id === id ? item : bar)));
    setStore('savedChartThemes', (list) => syncBarThemeIntoCharts(list || [], item));
    setStore('activeBarThemeId', item.id);
    setStore('chartTheme', 'barThemeId', item.id);
  })();
  persist();
  appendLog('ok', `Bar coloring updated · ${item.name}`, 'theme', { toast: true });
  return true;
}

/**
 * Rename a standalone bar coloring and propagate the new name into every saved
 * chart theme that links it. Persists on success.
 *
 * @param id - Bar-theme id.
 * @param name - New display name; trimmed and length-clamped.
 * @returns `'empty'`, `'missing'`, `'duplicate'`, or `'ok'`.
 */
export function renameBarColorTheme(id: string, name: string): ThemeLibraryWrite {
  const trimmed = clampThemeName(name);
  if (!trimmed) return 'empty';
  const list = store.savedBarThemes || [];
  const prev = list.find((bar) => bar.id === id);
  if (!prev) return 'missing';
  if (list.some((bar) => bar.id !== id && bar.name.toLowerCase() === trimmed.toLowerCase())) {
    return 'duplicate';
  }
  const item: BarColorTheme = {
    ...prev,
    name: trimmed,
    tokens: { ...prev.tokens },
    updatedAt: Date.now(),
  };
  (() => {
    setStore('savedBarThemes', (rows) => (rows || []).map((bar) => (bar.id === id ? item : bar)));
    setStore('savedChartThemes', (rows) => syncBarThemeIntoCharts(rows || [], item));
  })();
  persist();
  return 'ok';
}

/**
 * Remove a standalone bar coloring, detach its reference from saved chart
 * themes, and clear it from the active chart theme. The bar tokens themselves
 * stay on the chart.
 */
export function deleteBarColorTheme(id: string): void {
  (() => {
    setStore('savedBarThemes', (list) => (list || []).filter((bar) => bar.id !== id));
    setStore('savedChartThemes', (list) => detachBarThemeRef(list || [], id));
    if (store.activeBarThemeId === id) setStore('activeBarThemeId', null);
    if (store.chartTheme?.barThemeId === id) setStore('chartTheme', 'barThemeId', null);
  })();
  persist();
}

/**
 * Put a saved bar coloring on the chart.
 * The selected chart theme stores that coloring as its own.
 */
export function applyBarColorTheme(id: string): boolean {
  const bar = (store.savedBarThemes || []).find((item) => item.id === id) || getBuiltinBarTheme(id);
  if (!bar) return false;
  const painted = withBarColorTheme(
    store.chartTheme || defaultChartThemeState(),
    bar.tokens,
    bar.id,
  );
  const activeId = store.activeSavedThemeId;
  (() => {
    setStore('chartTheme', painted);
    setStore('theme', painted.base);
    setStore('activeBarThemeId', bar.id);
    if (activeId) {
      setStore('savedChartThemes', (list) =>
        (list || []).map((theme) => (theme.id === activeId ? attachBarTheme(theme, bar) : theme)),
      );
    }
  })();
  paintChartTheme(painted);
  persist();
  return true;
}

/** UI chrome scale bounds (percent of default density) — see top-of-file decl. */
/** Clamp/snap UI scale into [UI_SCALE_MIN, UI_SCALE_MAX] at UI_SCALE_STEP. */
export function clampUiScale(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return 1;
  // Snap to step for stable storage / slider
  const stepped = Math.round(n / UI_SCALE_STEP) * UI_SCALE_STEP;
  return Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, Math.round(stepped * 100) / 100));
}

/** Write CSS custom properties used by chrome density. */
export function applyUiScale(scale?: number): number {
  const s = clampUiScale(scale ?? store.uiScale ?? 1);
  if (typeof document === 'undefined') return s;
  const root = document.documentElement;
  // Guard incomplete test DOMs (happy-dom/jsdom stubs without CSSOM)
  if (!root?.style || typeof root.style.setProperty !== 'function') return s;
  root.style.setProperty('--ui-scale', String(s));
  root.setAttribute('data-ui-scale', s.toFixed(2));
  // Base 13px · rem/em chrome tracks this; chart canvas stays independent
  root.style.fontSize = `${(13 * s).toFixed(3)}px`;
  return s;
}

/** Persist + apply UI scale (live preview friendly). */
export function setUiScale(raw: number): void {
  const s = clampUiScale(raw);
  setStore('uiScale', s);
  applyUiScale(s);
  persist();
}

/* ── Presentation (fullscreen / chart-only) ─────────────────────── */

/** Sync browser Fullscreen API state into the store (ephemeral). */
export function setPresentationFullscreen(on: boolean): void {
  if (store.presentation?.fullscreen === !!on) return;
  setStore('presentation', 'fullscreen', !!on);
}

/** Hide or restore workspace chrome (topbar / docks / status). Ephemeral. */
export function setChartOnly(on: boolean): void {
  if (store.presentation?.chartOnly === !!on) return;
  setStore('presentation', 'chartOnly', !!on);
}

/** Toggle chart-only presentation (chart fills the shell). */
export function toggleChartOnly(): void {
  setChartOnly(!store.presentation?.chartOnly);
}

/**
 * Workspace chrome presets. Panel open state is what persists, so the last
 * layout is the one the user left on screen.
 * - `trader` — chart and the status row
 * - `operator` — watchlist, editor, and system logs as well
 */
export function applyShellLayout(kind: 'trader' | 'operator'): void {
  const operator = kind === 'operator';
  setChartOnly(false);
  setPanelOpen('watchlist', operator);
  setPanelOpen('editor', operator);
  setPanelOpen('logs', operator);
  setPanelOpen('statusbar', true);
}

/** Exit chart-only (and report previous state). */
export function exitChartOnly(): boolean {
  const was = !!store.presentation?.chartOnly;
  if (was) setChartOnly(false);
  return was;
}

/**
 * Reset workspace chrome to factory defaults without touching market data,
 * scripts, plugins, endpoint, drawings, or watchlist symbols.
 *
 * Restores: panel docks/open/geometry, side-panel widths/heights, UI scale,
 * HUD layout prefs, drawing toolbar chrome (tool → cursor), pane visibility.
 */
export function resetUiLayout(): void {
  ensurePanelChrome();
  // Fresh maps/arrays — DEFAULTS nested objects are shared with the live store
  // (shallow-spread at createStore) and must not be read back as “defaults”.
  const chrome = defaultPanelChromeMap();
  setStore('panelChrome', reconcile(chrome));

  setStore('editor', 'open', chrome.editor.open);
  setStore('editor', 'width', chrome.editor.w);
  setStore('editor', 'mode', 'docked');
  setStore('watchlist', 'open', chrome.watchlist.open);
  setStore('watchlist', 'width', chrome.watchlist.w);
  setStore('indicatorPanel', 'open', chrome.indicators.open);
  setStore('indicatorPanel', 'width', chrome.indicators.w);
  setStore('dataViewPanel', 'open', chrome.dataview.open);
  setStore('dataViewPanel', 'width', chrome.dataview.w);
  setStore('layerPanel', 'open', chrome.layers.open);
  setStore('layerPanel', 'width', chrome.layers.w);
  setStore('alertsPanel', 'open', chrome.alerts.open);
  setStore('alertsPanel', 'width', chrome.alerts.w);
  setStore('logsPanel', 'open', chrome.logs.open);
  setStore('logsPanel', 'height', chrome.logs.h);
  setStore('statusPanel', 'open', false);
  setStore('statusPanel', 'height', STATUS_DECK_HEIGHT_DEFAULT);

  setStore('uiScale', 1);
  applyUiScale(1);
  // Leave browser fullscreen alone (user OS gesture); clear chart-only chrome hide
  setStore('presentation', 'chartOnly', false);

  setStore('telemetry', 'hud', 'compact', true);
  setStore('telemetry', 'hud', 'overlay', false);
  setStore('telemetry', 'hud', 'diagnostics', false);

  setStore('drawingTool', 'cursor');
  setStore('selectedDrawingId', null);
  setStore('drawingUi', 'magnet', 'off');
  setStore('drawingUi', 'stayInMode', false);
  setStore('drawingUi', 'hideDrawings', false);
  setStore('drawingUi', 'lockAll', false);
  setStore('drawingUi', 'lastToolByGroup', reconcile({}));
  setStore('drawingUi', 'toolbarSlide', true);

  // Chart pane strip (price + volume) — restore heights/visibility
  setStore(
    'panes',
    reconcile([
      { id: 'price', type: 'price' as const, height: 0, order: 0, visible: true, label: 'Price' },
      {
        id: 'volume',
        type: 'volume' as const,
        height: 120,
        order: 1,
        visible: true,
        label: 'Volume',
      },
    ]),
  );

  flushPersist();
  appendLog('ok', 'UI layout reset to defaults', 'ui');
  setStatus('ready', 'UI layout reset to defaults', { toast: true, source: 'ui' });
}

/* ── Layout helpers ─────────────────────────────────────────────── */

/** Clamp and persist docked editor width (px); mirrors panelChrome.editor.w. Min 1px (border). */
export function setEditorWidth(width: number): void {
  const w = Math.min(Math.max(width, 1), Math.floor(window.innerWidth * 0.9));
  setStore('editor', 'width', w);
  ensurePanelChrome();
  setStore('panelChrome', 'editor', 'w', w);
  persist();
}

/** Clamp and persist watchlist width (px). Min 1px (border). */
export function setWatchlistWidth(width: number): void {
  const w = Math.min(Math.max(width, 1), Math.floor(window.innerWidth * 0.9));
  setStore('watchlist', 'width', w);
  ensurePanelChrome();
  setStore('panelChrome', 'watchlist', 'w', w);
  persist();
}

/** Clamp and persist indicator panel width (px). Min 1px (border). */
export function setIndicatorWidth(width: number): void {
  const w = Math.min(Math.max(width, 1), Math.floor(window.innerWidth * 0.9));
  setStore('indicatorPanel', 'width', w);
  ensurePanelChrome();
  setStore('panelChrome', 'indicators', 'w', w);
  persist();
}

/**
 * Docked vs popout editor mode. Popout closes docked chrome and sets
 * `panelChrome.editor.dock = 'window'`; docked restores dock=right.
 */
export function setEditorMode(mode: EditorMode): void {
  setStore('editor', 'mode', mode);
  if (mode === 'popout') {
    setStore('editor', 'open', false);
    ensurePanelChrome();
    setStore('panelChrome', 'editor', 'open', false);
    setStore('panelChrome', 'editor', 'dock', 'window');
  } else {
    ensurePanelChrome();
    setStore('panelChrome', 'editor', 'dock', 'right');
  }
  persist();
}

/** Open/close indicators panel (panelChrome + legacy flag). */
export function setIndicatorPanelOpen(open: boolean): void {
  setPanelOpen('indicators', open);
}

/** Toggle indicators panel visibility. */
export function toggleIndicatorPanel(): void {
  setPanelOpen('indicators', !isPanelOpen('indicators'));
}

/** Open/close Data Window panel. */
export function setDataViewPanelOpen(open: boolean): void {
  setPanelOpen('dataview', open);
}

/** Toggle Data Window panel visibility. */
export function toggleDataViewPanel(): void {
  setPanelOpen('dataview', !isPanelOpen('dataview'));
}

/** Open/close bottom Tables panel (Pine `table.*` in September 2026 mode). */
export function setTablesPanelOpen(open: boolean): void {
  setPanelOpen('tables', open);
}

/** Toggle bottom Tables panel visibility. */
export function toggleTablesPanel(): void {
  setPanelOpen('tables', !isPanelOpen('tables'));
}

/** Open/close Layers (drawings) panel — docks left as a slide-in column. */
export function setLayerPanelOpen(open: boolean): void {
  setPanelOpen('layers', open);
  if (open) setPanelDock('layers', 'left');
}

/** Toggle Layers panel — left slide-in when opening. */
export function toggleLayerPanel(): void {
  const next = !isPanelOpen('layers');
  setPanelOpen('layers', next);
  if (next) setPanelDock('layers', 'left');
}

/** Open/close Alerts panel. */
export function setAlertsPanelOpen(open: boolean): void {
  setPanelOpen('alerts', open);
}

/** Toggle Alerts panel visibility. */
export function toggleAlertsPanel(): void {
  setPanelOpen('alerts', !isPanelOpen('alerts'));
}

/** Open/close System Logs panel (app / transport telemetry). */
export function setSystemLogsPanelOpen(open: boolean): void {
  setPanelOpen('logs', open);
}

/** Toggle System Logs panel visibility. */
export function toggleSystemLogsPanel(): void {
  setPanelOpen('logs', !isPanelOpen('logs'));
}

/** Open/close Status bar pane (connection HUD + status message). */
export function setStatusBarPanelOpen(open: boolean): void {
  setPanelOpen('statusbar', open);
}

/** Toggle Status bar pane visibility. */
export function toggleStatusBarPanel(): void {
  setPanelOpen('statusbar', !isPanelOpen('statusbar'));
}

/**
 * Open/close the **telemetry deck** above the status scanline. Persisted
 * (height only survives reloads — the deck itself always boots closed).
 */
export function setStatusDeckOpen(open: boolean): void {
  if (!!store.statusPanel?.open === !!open) return;
  setStore('statusPanel', 'open', !!open);
  persist();
}

/** Toggle the telemetry deck (status-bar chevron). */
export function toggleStatusDeck(): void {
  setStatusDeckOpen(!store.statusPanel?.open);
}

/** Open/close Script Library panel. */
export function setLibraryPanelOpen(open: boolean): void {
  setPanelOpen('library', open);
}

/** Toggle Script Library panel visibility. */
export function toggleLibraryPanel(): void {
  setPanelOpen('library', !isPanelOpen('library'));
}

/** Open/close Data Source Manager panel. */
export function setDataSourcePanelOpen(open: boolean): void {
  setPanelOpen('datasource', open);
}

/** Toggle Data Source Manager panel visibility. */
export function toggleDataSourcePanel(): void {
  setPanelOpen('datasource', !isPanelOpen('datasource'));
}

/** Open/close On-Chain (DefiLlama TVL) panel. */
export function setOnchainPanelOpen(open: boolean): void {
  setPanelOpen('onchain', open);
}

/** Toggle On-Chain panel visibility. */
export function toggleOnchainPanel(): void {
  setPanelOpen('onchain', !isPanelOpen('onchain'));
}

/** Open/close the PYNE Agent panel. */
export function setAgentPanelOpen(open: boolean): void {
  setPanelOpen('agent', open);
}

/** Toggle the PYNE Agent panel. */
export function toggleAgentPanel(): void {
  setPanelOpen('agent', !isPanelOpen('agent'));
}

/** Persist last on-chain protocol slug (search/use recall). */
export function setOnchainLastProtocolSlug(slug: string): void {
  setStore('onchain', 'lastProtocolSlug', typeof slug === 'string' ? slug : '');
  persist();
}

/** Persist last on-chain protocol display name. */
export function setOnchainLastProtocolName(name: string): void {
  setStore('onchain', 'lastProtocolName', typeof name === 'string' ? name : '');
  persist();
}

/** Set last protocol slug + name together (persisted). */
export function setOnchainLastProtocol(slug: string, name: string): void {
  setStore('onchain', {
    lastProtocolSlug: typeof slug === 'string' ? slug : '',
    lastProtocolName: typeof name === 'string' ? name : '',
  });
  persist();
}

/** Enable/disable editor profiler mode (persisted). */
export function setProfilerEnabled(on: boolean): void {
  setStore('profilerEnabled', !!on);
  persist();
}

/** Toggle editor profiler mode. */
export function toggleProfilerEnabled(): void {
  setStore('profilerEnabled', !store.profilerEnabled);
  persist();
}

/** Enable/disable inline debug decorations (persisted). */
export function setInlineDebugEnabled(on: boolean): void {
  setStore('inlineDebugEnabled', !!on);
  persist();
}

/**
 * Toggle inline debug mode (end-of-line log/error chips from last run).
 * Surfaces a short status tip so the menu hover how-to is mirrored on toggle.
 */
export function toggleInlineDebugEnabled(): void {
  const next = !store.inlineDebugEnabled;
  setStore('inlineDebugEnabled', next);
  persist();
  if (!next) {
    setStatus('ready', 'Inline debug off');
    return;
  }
  if (store.lastRun == null) {
    setStatus(
      'ready',
      'Inline debug on — Run a script with log.* (or fix errors) to see end-of-line chips',
    );
    return;
  }
  setStatus(
    'ready',
    'Inline debug on — chips on source lines from last run (click pin-able chips to jump chart)',
  );
}

/** Enable/disable chart pins from last-run logs with bar_index/time. */
export function setDebugPinsEnabled(on: boolean): void {
  setStore('debugPinsEnabled', !!on);
  persist();
}

/**
 * Toggle chart debug pins (markers on bars referenced by logs + editor 📍 gutter).
 * Alt-P also toggles this (editor overflow menu + global when focus is outside CM).
 */
export function toggleDebugPinsEnabled(): void {
  const next = !store.debugPinsEnabled;
  setStore('debugPinsEnabled', next);
  persist();
  if (!next) {
    setStatus('ready', 'Chart pins off');
    return;
  }
  if (store.lastRun == null) {
    setStatus(
      'ready',
      'Chart pins on — Run with log.info("…", bar_index) so pins can attach to bars',
    );
    return;
  }
  setStatus(
    'ready',
    'Chart pins on — markers on the chart + 📍 gutter; click to jump (needs bar_index or time in logs)',
  );
}

/** Enable/disable editor column ruler (persisted; default on). */
export function setEditorRulerEnabled(on: boolean): void {
  setStore('editorRulerEnabled', !!on);
  persist();
}

/** Toggle the 80-column recommended line-length ruler in the Pine editor. */
export function toggleEditorRulerEnabled(): void {
  setStore('editorRulerEnabled', !store.editorRulerEnabled);
  persist();
}

/** Set a keyboard shortcut override (chord string) or clear it (`null`). */
export function setShortcutOverride(id: string, chord: string | null): void {
  if (chord != null) {
    try {
      // Canonicalize + reject modifier-only / empty chords before persist.
      chord = normalizeChord(chord);
    } catch {
      return;
    }
  }
  setStore('shortcuts', 'overrides', id, chord);
  persist();
}

/** Clear all keyboard shortcut overrides back to defaults. */
export function resetShortcuts(): void {
  setStore('shortcuts', 'overrides', reconcile({}));
  persist();
}

/** Enable/disable soft line wrap in the Pine editor (persisted; default on). */
export function setEditorWrapEnabled(on: boolean): void {
  setStore('editorWrapEnabled', !!on);
  persist();
}

/** Toggle soft line wrap in the Pine editor. */
export function toggleEditorWrapEnabled(): void {
  setStore('editorWrapEnabled', !store.editorWrapEnabled);
  persist();
}

/** Normalize a persisted / incoming right-rail mode. */
export function normalizeEditorRightRail(raw: unknown): 'off' | 'minimap' | 'outline' {
  return raw === 'minimap' || raw === 'outline' || raw === 'off' ? raw : 'off';
}

/**
 * Hydrate right-rail mode from a persisted bag.
 * Prefers `editorRightRail`; falls back to legacy `editorMinimapEnabled`.
 */
export function hydrateEditorRightRail(bag: unknown): 'off' | 'minimap' | 'outline' {
  const rec = bag && typeof bag === 'object' ? (bag as Record<string, unknown>) : {};
  if (
    rec['editorRightRail'] === 'minimap' ||
    rec['editorRightRail'] === 'outline' ||
    rec['editorRightRail'] === 'off'
  ) {
    return rec['editorRightRail'];
  }
  if (typeof rec['editorMinimapEnabled'] === 'boolean') {
    return rec['editorMinimapEnabled'] ? 'minimap' : 'off';
  }
  return DEFAULTS.editorRightRail;
}

/** Set the editor right rail (`off` | `minimap` | `outline`). Persisted. */
export function setEditorRightRail(mode: 'off' | 'minimap' | 'outline'): void {
  const next = normalizeEditorRightRail(mode);
  setStore('editorRightRail', next);
  setStore('editorMinimapEnabled', next === 'minimap');
  persist();
}

/** Show/hide the interactive minimap (sets rail to minimap or off). */
export function setEditorMinimapEnabled(on: boolean): void {
  setEditorRightRail(on ? 'minimap' : 'off');
}

/** Toggle the interactive minimap; turns off the outline when enabling. */
export function toggleEditorMinimapEnabled(): void {
  setEditorRightRail(store.editorRightRail === 'minimap' ? 'off' : 'minimap');
}

/** Toggle the function/type outline rail; turns off the minimap when enabling. */
export function toggleEditorOutlineEnabled(): void {
  setEditorRightRail(store.editorRightRail === 'outline' ? 'off' : 'outline');
}

/** Show/hide the function outline rail. */
export function setEditorOutlineEnabled(on: boolean): void {
  setEditorRightRail(on ? 'outline' : 'off');
}

/** Show/hide the Language Feature Bar above the editor status strip (persisted; default on). */
export function setEditorFeatureBarEnabled(on: boolean): void {
  setStore('editorFeatureBarEnabled', !!on);
  persist();
}

/** Toggle the Language Feature Bar above the editor status strip. */
export function toggleEditorFeatureBarEnabled(): void {
  setStore('editorFeatureBarEnabled', !store.editorFeatureBarEnabled);
  persist();
}

/** Normalized editor intelligence bag (defaults filled). */
export function getEditorIntel(): EditorIntelSettings {
  return readEditorIntel(store.editorIntel);
}

/** Replace the editor intelligence bag and persist. */
export function setEditorIntel(next: EditorIntelSettings | Record<string, unknown>): void {
  setStore('editorIntel', readEditorIntel(next));
  persist();
}

const PREEVAL_GEN_KEYS: (keyof EditorIntelSettings)[] = [
  'preevalEnabled',
  'preevalTypos',
  'preevalVersionWarn',
  'preevalStudyWarn',
  'preevalSecurityWarn',
  'preevalDuplicateDecl',
  'preevalV6Kwargs',
  'preevalLocal',
  'preevalRemote',
];

/** Merge a partial editor-intel patch and persist. */
export function patchEditorIntel(partial: Partial<EditorIntelSettings>): void {
  const prev = readEditorIntel(store.editorIntel);
  // Always merge the normalized bag — spreading the Solid store proxy can
  // yield `{}` or all-undefined and persist a dead all-off intel bag.
  const next = readEditorIntel({ ...prev, ...partial, rev: EDITOR_INTEL_REV });
  setStore('editorIntel', next);
  persist();
  const genChanged = PREEVAL_GEN_KEYS.some((k) => prev[k] !== next[k]);
  if (!genChanged) return;
  const source = store.preEval?.source || '';
  if (!next.preevalEnabled) {
    setPreEval({
      diagnostics: [],
      hasErrors: false,
      pending: false,
      source,
    });
    return;
  }
  if (!source) return;
  void import('../editor/preevaluate')
    .then((m) => m.runPreevalNow(source))
    .catch(() => {
      /* editor optional */
    });
}

/** Restore factory editor-intelligence defaults. */
export function resetEditorIntel(): void {
  const prev = readEditorIntel(store.editorIntel);
  setStore('editorIntel', { ...DEFAULT_EDITOR_INTEL });
  persist();
  const next = DEFAULT_EDITOR_INTEL;
  const genChanged = PREEVAL_GEN_KEYS.some((k) => prev[k] !== next[k]);
  if (!genChanged) return;
  const source = store.preEval?.source || '';
  void import('../editor/preevaluate')
    .then((m) => m.runPreevalNow(source))
    .catch(() => {
      /* editor optional */
    });
}

/* ── Panel chrome (dock / float / window) ───────────────────────── */

/** Read panel chrome (dock/geometry); falls back to defaults if missing. */
export function getPanelChrome(id: PanelId): PanelChrome {
  return store.panelChrome?.[id] || defaultPanelChromeMap()[id];
}

/**
 * Whether a panel should render. ORs `panelChrome[id].open` with the
 * legacy flat open flag (and for editor, ignores open when mode is popout).
 */
export function isPanelOpen(id: PanelId): boolean {
  const chromeOpen = !!store.panelChrome?.[id]?.open;
  switch (id) {
    case 'watchlist':
      return !!store.watchlist.open || chromeOpen;
    case 'editor':
      return (!!store.editor.open && store.editor.mode !== 'popout') || chromeOpen;
    case 'indicators':
      return !!store.indicatorPanel.open || chromeOpen;
    case 'logs':
      // Visibility of the System Logs strip (topbar). Body expand uses
      // `logsPanel.open` separately so collapse does not hide the strip.
      return chromeOpen;
    case 'scriptlogs':
    case 'tables':
    case 'statusbar':
    case 'library':
    case 'datasource':
    case 'onchain':
    case 'quote':
    case 'agent':
    case 'time':
    case 'price':
      // Chrome-only (no legacy flat flag)
      return chromeOpen;
    case 'dataview':
      return !!store.dataViewPanel.open || chromeOpen;
    case 'layers':
      return !!store.layerPanel.open || chromeOpen;
    case 'alerts':
      return !!store.alertsPanel.open || chromeOpen;
    default: {
      // Exhaustiveness guard for future PanelId values
      const _exhaustive: never = id;
      void _exhaustive;
      return chromeOpen;
    }
  }
}

function syncLegacyOpen(id: PanelId, open: boolean) {
  if (id === 'watchlist') setStore('watchlist', 'open', open);
  else if (id === 'editor') setStore('editor', 'open', open);
  else if (id === 'indicators') setStore('indicatorPanel', 'open', open);
  else if (id === 'logs') setStore('logsPanel', 'open', open);
  else if (id === 'dataview') setStore('dataViewPanel', 'open', open);
  else if (id === 'layers') setStore('layerPanel', 'open', open);
  else if (id === 'alerts') setStore('alertsPanel', 'open', open);
}

/** Open/close a panel; dual-writes panelChrome and legacy flat flags. */
export function setPanelOpen(id: PanelId, open: boolean): void {
  ensurePanelChrome();
  setStore('panelChrome', id, 'open', open);
  syncLegacyOpen(id, open);
  // Opening onto a shared side column stacks panels; rebalance flex heights
  if (open) {
    const dock = getPanelChrome(id).dock;
    if (dock === 'left' || dock === 'right') {
      rebalanceDockStack(dock);
    }
  }
  persist();
}

/** Stable stack order when several panels share left/right/bottom. */
const DOCK_STACK_IDS: PanelId[] = [
  'watchlist',
  'layers',
  'dataview',
  'tables',
  'indicators',
  'alerts',
  'library',
  'datasource',
  'onchain',
  'quote',
  'agent',
  'editor',
  'logs',
  'scriptlogs',
  'statusbar',
];

/** Open panel ids currently assigned to a side dock (stack order). */
function openIdsOnDock(dock: PanelDock): PanelId[] {
  if (dock === 'float' || dock === 'window') return [];
  return DOCK_STACK_IDS.filter((pid) => {
    if (!isPanelOpen(pid)) return false;
    const c = store.panelChrome?.[pid];
    if (!c || c.dock !== dock) return false;
    // Chart-overlay panels do not occupy the dock column
    if (c.chartOverlay && isChartOverlayEligible(dock)) return false;
    return true;
  });
}

/**
 * Side docks lay out side-by-side (independent widths). Height weights are
 * equalized for chrome bookkeeping; shells use height:100% of the strip.
 */
function rebalanceDockStack(dock: PanelDock) {
  if (dock !== 'left' && dock !== 'right') return;
  const ids = openIdsOnDock(dock);
  if (ids.length < 2) return;
  const weight = 100;
  for (const pid of ids) {
    setStore('panelChrome', pid, 'h', weight);
  }
}

/** Mirror one panel’s width into legacy layout fields. */
function mirrorPanelWidth(id: PanelId, w: number) {
  setStore('panelChrome', id, 'w', w);
  if (id === 'watchlist') setStore('watchlist', 'width', w);
  if (id === 'indicators') setStore('indicatorPanel', 'width', w);
  if (id === 'editor') setStore('editor', 'width', w);
  if (id === 'dataview') setStore('dataViewPanel', 'width', w);
  if (id === 'layers') setStore('layerPanel', 'width', w);
  if (id === 'alerts') setStore('alertsPanel', 'width', w);
}

/**
 * Change panel dock target. Editor `window` sets popout mode; other docks
 * set docked. Float/window bump z-index. Side docks keep independent widths
 * (side-by-side strip).
 */
export function setPanelDock(id: PanelId, dock: PanelDock): void {
  ensurePanelChrome();
  // Float-only panels (time / price extras) never leave the float window —
  // coerces workspace restores, MCP calls, and stray menu paths.
  const target = isFloatOnlyPanel(id) && dock !== 'float' ? 'float' : dock;
  const prev = getPanelChrome(id).dock;
  setStore('panelChrome', id, 'dock', target);
  if (target === 'window' && id === 'editor') {
    setStore('editor', 'mode', 'popout');
  } else if (id === 'editor' && target !== 'window') {
    setStore('editor', 'mode', 'docked');
  }
  if (target === 'float' || target === 'window') {
    bumpPanelZ(id);
    // Hover-slide only applies when docked
    clearPanelHoverSlideExpanded(id);
  } else {
    // Do not force-match peer widths — each panel keeps its own w
    rebalanceDockStack(target);
    // Re-arm collapsed peek when hover-slide is on
    if (getPanelChrome(id).hoverSlide && isHoverSlideEligible(target)) {
      setPanelHoverSlideExpanded(id, false);
    } else {
      clearPanelHoverSlideExpanded(id);
    }
  }
  if (prev !== target && (prev === 'left' || prev === 'right' || prev === 'bottom')) {
    rebalanceDockStack(prev);
  }
  persist();
}

/**
 * Enable/disable **hover slide** for a panel (docked only).
 * When enabled, the panel collapses to a peek strip and expands on pointer
 * enter / collapses on leave. Preference is persisted on panel chrome.
 */
export function setPanelHoverSlide(id: PanelId, enabled: boolean): void {
  ensurePanelChrome();
  const on = !!enabled;
  setStore('panelChrome', id, 'hoverSlide', on);
  const dock = getPanelChrome(id).dock;
  if (on && isHoverSlideEligible(dock) && isPanelOpen(id)) {
    // Start collapsed so the chart gains space until the user hovers
    setPanelHoverSlideExpanded(id, false);
  } else {
    clearPanelHoverSlideExpanded(id);
  }
  persist();
  // Chart reflow (best-effort — skip when window is partial, e.g. unit tests)
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.dispatchEvent === 'function' &&
      typeof CustomEvent === 'function'
    ) {
      window.dispatchEvent(new CustomEvent('axis-chart-reflow'));
    }
  } catch {
    /* ignore */
  }
}

/** Toggle {@link setPanelHoverSlide} for a panel. */
export function togglePanelHoverSlide(id: PanelId): boolean {
  const next = !getPanelChrome(id).hoverSlide;
  setPanelHoverSlide(id, next);
  return next;
}

/** Read hover-slide preference (false when unset). */
export function isPanelHoverSlide(id: PanelId): boolean {
  return !!getPanelChrome(id).hoverSlide;
}

function requestPanelChartReflow() {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.dispatchEvent === 'function' &&
      typeof CustomEvent === 'function'
    ) {
      window.dispatchEvent(new CustomEvent('axis-chart-reflow'));
    }
  } catch {
    /* ignore — partial window in unit tests */
  }
}

/**
 * Reset one panel to factory dock, size, position, and flags.
 * Keeps the current open/closed state so an open shell does not vanish.
 * Fixed app-shell strips (logs / statusbar) only restore size flags.
 */
export function resetPanelToDefault(id: PanelId): void {
  ensurePanelChrome();
  const def = getDefaultPanelChrome(id);
  const keepOpen = isPanelOpen(id);
  const pos = defaultPanelPosition(id);
  setStore('panelChrome', id, {
    open: keepOpen,
    dock: def.dock,
    x: pos.x,
    y: pos.y,
    w: def.w,
    h: def.h,
    z: def.z,
    hoverSlide: !!def.hoverSlide,
    chartOverlay: !!def.chartOverlay,
    overlayOpacity: clampOverlayOpacity(def.overlayOpacity ?? DEFAULT_OVERLAY_OPACITY),
  });
  // Mirror legacy layout fields
  mirrorPanelWidth(id, def.w);
  if (id === 'logs') setStore('logsPanel', 'height', def.h);
  if (id === 'statusbar') setStore('statusPanel', 'height', STATUS_DECK_HEIGHT_DEFAULT);
  if (id === 'editor' && def.dock !== 'window') {
    setStore('editor', 'mode', 'docked');
  }
  syncLegacyOpen(id, keepOpen);
  clearPanelHoverSlideExpanded(id);
  if (def.dock === 'left' || def.dock === 'right') {
    rebalanceDockStack(def.dock);
  }
  persist();
  requestPanelChartReflow();
}

/**
 * Enable/disable **chart overlay** for one panel.
 * When on and docked left/right/bottom, the panel sits on the chart inner
 * edge (dock-shaped, plot does not shrink). Overlay-off panels stay on the
 * outer frame. Float/window docks are always free overlays.
 */
export function setPanelChartOverlay(id: PanelId, enabled: boolean): void {
  ensurePanelChrome();
  if (!isManagedFloatablePanel(id)) return;
  const on = !!enabled;
  const cur = getPanelChrome(id);
  setStore('panelChrome', id, 'chartOverlay', on);
  if (on) {
    // Seed edge geometry when entering overlay from a layout dock
    if (isChartOverlayEligible(cur.dock)) {
      const vw = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 800;
      const geo = chartOverlayGeometry({ ...cur, chartOverlay: true }, vw, vh);
      setStore('panelChrome', id, 'x', geo.x);
      setStore('panelChrome', id, 'y', geo.y);
      if (cur.dock === 'bottom') {
        setStore('panelChrome', id, 'h', geo.h);
      } else {
        setStore('panelChrome', id, 'w', geo.w);
      }
      bumpPanelZ(id);
    }
    clearPanelHoverSlideExpanded(id);
  } else if (isChartOverlayEligible(cur.dock)) {
    // Returning to layout dock — rebalance peers
    rebalanceDockStack(cur.dock);
    if (cur.hoverSlide) {
      setPanelHoverSlideExpanded(id, false);
    }
  }
  persist();
  requestPanelChartReflow();
}

/** Toggle {@link setPanelChartOverlay} for a panel. */
export function togglePanelChartOverlay(id: PanelId): boolean {
  const next = !getPanelChrome(id).chartOverlay;
  setPanelChartOverlay(id, next);
  return next;
}

/** Read chart-overlay preference (false when unset). */
export function isPanelChartOverlay(id: PanelId): boolean {
  return !!getPanelChrome(id).chartOverlay;
}

/** Overlay panel opacity (0.25–1), default 75%. */
export function getPanelOverlayOpacity(id: PanelId): number {
  return clampOverlayOpacity(getPanelChrome(id).overlayOpacity ?? DEFAULT_OVERLAY_OPACITY);
}

/** Persist overlay opacity for a panel (clamped 0.25–1). */
export function setPanelOverlayOpacity(id: PanelId, opacity: number): void {
  ensurePanelChrome();
  if (!isManagedFloatablePanel(id)) return;
  setStore('panelChrome', id, 'overlayOpacity', clampOverlayOpacity(opacity));
  persist();
}

/**
 * Main panel-manager bulk control: set chart overlay on/off for **all**
 * managed floatable panels (every dock option / panel id).
 *
 * When `enabled` is true, edge-docked panels overlay the chart inner edges
 * and the plot goes full width. When false, they return to outer dock columns.
 */
export function setAllPanelsChartOverlay(enabled: boolean): void {
  ensurePanelChrome();
  const on = !!enabled;
  for (const id of PANEL_IDS) {
    if (!isManagedFloatablePanel(id) || isFloatOnlyPanel(id)) continue;
    const cur = getPanelChrome(id);
    // Always write the flag so float panels keep preference for later docks
    setStore('panelChrome', id, 'chartOverlay', on);
    if (on && isChartOverlayEligible(cur.dock) && isPanelOpen(id)) {
      bumpPanelZ(id);
      clearPanelHoverSlideExpanded(id);
    } else if (!on && isChartOverlayEligible(cur.dock)) {
      rebalanceDockStack(cur.dock);
    }
  }
  persist();
  requestPanelChartReflow();
}

/** True when every managed dockable panel has chart overlay enabled. */
export function isAllPanelsChartOverlay(): boolean {
  return PANEL_IDS.filter((id) => isManagedFloatablePanel(id) && !isFloatOnlyPanel(id)).every(
    (id) => !!getPanelChrome(id).chartOverlay,
  );
}

/**
 * Update float geometry and mirror width/height into legacy layout fields.
 * Left/right: each panel’s width is independent (side-by-side dock strip).
 *
 * @param opts.persist - set false while dragging to avoid localStorage thrash
 */
export function setPanelGeometry(
  id: PanelId,
  geo: Partial<Pick<PanelChrome, 'x' | 'y' | 'w' | 'h'>>,
  opts?: { persist?: boolean },
): void {
  ensurePanelChrome();
  if (geo.x != null) setStore('panelChrome', id, 'x', Math.round(geo.x));
  if (geo.y != null) setStore('panelChrome', id, 'y', Math.round(geo.y));
  if (geo.w != null) {
    const w = Math.max(1, Math.round(geo.w));
    mirrorPanelWidth(id, w);
  }
  if (geo.h != null) {
    const h = Math.max(1, Math.round(geo.h));
    setStore('panelChrome', id, 'h', h);
    if (id === 'logs') setStore('logsPanel', 'height', h);
  }
  if (opts?.persist !== false) persist();
}

/** Bring a floating panel above peers by incrementing its z. */
export function bumpPanelZ(id: PanelId): void {
  ensurePanelChrome();
  const maxZ = Math.max(
    20,
    ...Object.values(store.panelChrome || {}).map((p) => Number(p?.z) || 20),
  );
  setStore('panelChrome', id, 'z', maxZ + 1);
}

function ensurePanelChrome() {
  if (!store.panelChrome || !store.panelChrome.watchlist) {
    setStore('panelChrome', defaultPanelChromeMap());
    return;
  }
  // Fill missing PanelIds (e.g. new panels after upgrade) without clobbering geometry
  const defaults = defaultPanelChromeMap();
  for (const id of Object.keys(defaults) as PanelId[]) {
    if (!store.panelChrome[id]) {
      setStore('panelChrome', id, defaults[id]);
    }
  }
}

/** Open/close watchlist panel. */
export function setWatchlistOpen(open: boolean): void {
  setPanelOpen('watchlist', open);
}

/** Open/close docked editor panel. */
export function setEditorOpen(open: boolean): void {
  setPanelOpen('editor', open);
}

/**
 * Open Script Settings modal.
 * @param indicatorId applied indicator id, or `null` for the editor document.
 */
export function openScriptSettings(indicatorId: string | null = null): void {
  setStore('scriptSettings', { open: true, indicatorId });
}

/** Close Script Settings modal (ephemeral — not persisted). */
export function closeScriptSettings(): void {
  setStore('scriptSettings', { open: false, indicatorId: null });
}

/** Ephemeral — do not persist every crosshair move. */
export function setCrosshair(time: number | null, barIndex: number | null = null): void {
  const cur = store.crosshair;
  if (cur?.time === time && cur?.barIndex === barIndex) return;
  setStore('crosshair', { time, barIndex });
}

/** Persist price-scale decimal mode (`auto` or 0–8). */
export function setPriceScaleDecimals(mode: PriceScaleDecimalsMode | unknown): void {
  setStore('priceScaleDecimals', normalizePriceScaleDecimalsMode(mode));
  persist();
}

/** Persist input overrides for the docked editor document (not yet applied). */
export function setEditorInputValues(values: Record<string, unknown>): void {
  setStore('editorInputValues', values);
  persist();
}

/** Persist input overrides on an applied indicator. */
export function setIndicatorInputValues(id: string, values: Record<string, unknown>): void {
  updateIndicator(id, { inputValues: { ...values } });
}

/** Persist Strategy Properties overrides for the docked editor document. */
export function setEditorStrategyProps(values: Record<string, unknown>): void {
  setStore('editorStrategyProps', values);
  persist();
}

/** Persist Strategy Properties overrides on an applied strategy script. */
export function setIndicatorStrategyProps(id: string, values: Record<string, unknown>): void {
  updateIndicator(id, { strategyProps: { ...values } });
}

/** Show/hide a chart pane (store only; ChartHost/manager apply visibility). */
export function setPaneVisible(id: string, visible: boolean): void {
  setStore('panes', (p) => p.map((pane) => (pane.id === id ? { ...pane, visible } : pane)));
  persist();
}

function ensureWatchlistLists(): WatchlistList[] {
  const lists = store.watchlist.lists;
  if (Array.isArray(lists) && lists.length) return lists;
  const symbols = uniqueSymbols(store.watchlist.symbols || []);
  return [
    {
      id: store.watchlist.activeId || DEFAULT_WATCHLIST_ID,
      name: 'Main',
      symbols,
      folderId: null,
    },
  ];
}

/** Folder list, tolerant of pre-folder persisted payloads. */
function ensureWatchlistFolders(): WatchlistFolder[] {
  const folders = store.watchlist.folders;
  return Array.isArray(folders) ? folders : [];
}

/** Move one item past its next same-group neighbor. Returns the same array when it cannot move. */
function moveInGroup<T extends { id: string }>(
  items: readonly T[],
  id: string,
  delta: -1 | 1,
  sameGroup: (a: T, b: T) => boolean,
): T[] | null {
  const i = items.findIndex((item) => item.id === id);
  if (i < 0) return null;
  let j = i + delta;
  while (j >= 0 && j < items.length && !sameGroup(items[i]!, items[j]!)) j += delta;
  if (j < 0 || j >= items.length) return null;
  const next = [...items];
  const tmp = next[i]!;
  next[i] = next[j]!;
  next[j] = tmp;
  return next;
}

const sameListFolder = (a: WatchlistList, b: WatchlistList): boolean =>
  (a.folderId ?? null) === (b.folderId ?? null);

function writeActiveWatchlistSymbols(next: string[]) {
  const lists = ensureWatchlistLists();
  const activeId = lists.some((l) => l.id === store.watchlist.activeId)
    ? store.watchlist.activeId
    : lists[0]!.id;
  setStore('watchlist', 'symbols', next);
  setStore('watchlist', 'activeId', activeId);
  setStore(
    'watchlist',
    'lists',
    lists.map((l) => (l.id === activeId ? { ...l, symbols: next } : l)),
  );
}

/** Append a unique uppercase symbol to the active watchlist. */
export function addWatchlistSymbol(symbol: string): void {
  const sym = symbol.toUpperCase().trim();
  if (!sym || store.watchlist.symbols.includes(sym)) return;
  writeActiveWatchlistSymbols([...store.watchlist.symbols, sym]);
  persist();
}

/** Remove a symbol from the active watchlist. */
export function removeWatchlistSymbol(symbol: string): void {
  writeActiveWatchlistSymbols(store.watchlist.symbols.filter((x) => x !== symbol));
  persist();
}

/** Watchlist live-quote poll interval (seconds), clamped 5–120. */
export function setWatchlistRefreshSec(sec: number): void {
  const n = Math.min(120, Math.max(5, Math.round(Number(sec) || 15)));
  setStore('watchlist', 'refreshSec', n);
  persist();
}

function nextWatchlistName(lists: WatchlistList[]): string {
  const used = new Set(lists.map((l) => l.name.toLowerCase()));
  let n = lists.length + 1;
  let label = `Watchlist ${n}`;
  while (used.has(label.toLowerCase())) {
    n += 1;
    label = `Watchlist ${n}`;
  }
  return label;
}

/** Switch the active named watchlist (quotes follow `symbols`). */
export function setActiveWatchlist(id: string): void {
  const lists = ensureWatchlistLists();
  const next = lists.find((l) => l.id === id);
  if (!next) return;
  setStore('watchlist', 'lists', lists);
  setStore('watchlist', 'activeId', next.id);
  setStore('watchlist', 'symbols', [...next.symbols]);
  persist();
}

/**
 * Create a named watchlist and switch to it.
 * Empty `symbols` starts a blank list; omit to copy nothing.
 * `folderId` places the list inside a folder (null = root).
 */
export function createWatchlist(
  name?: string,
  symbols?: string[],
  folderId?: string | null,
): string {
  const lists = ensureWatchlistLists();
  const id = `wl_${Date.now().toString(36)}_${++idCounter}`;
  const label = (name || '').trim() || nextWatchlistName(lists);
  const nextSymbols = uniqueSymbols(symbols ?? []);
  const folder = folderId ? ensureWatchlistFolders().find((f) => f.id === folderId) : null;
  const list: WatchlistList = {
    id,
    name: label,
    symbols: nextSymbols,
    folderId: folder?.id ?? null,
  };
  setStore('watchlist', 'lists', [...lists, list]);
  setStore('watchlist', 'activeId', id);
  setStore('watchlist', 'symbols', [...nextSymbols]);
  persist();
  return id;
}

/** Rename a watchlist. Empty names are ignored. */
export function renameWatchlist(id: string, name: string): void {
  const label = name.trim();
  if (!label) return;
  const lists = ensureWatchlistLists();
  if (!lists.some((l) => l.id === id)) return;
  setStore(
    'watchlist',
    'lists',
    lists.map((l) => (l.id === id ? { ...l, name: label } : l)),
  );
  persist();
}

/** Duplicate a list (default: active) and switch to the copy. */
export function duplicateWatchlist(id?: string): string | null {
  const lists = ensureWatchlistLists();
  const src = lists.find((l) => l.id === (id || store.watchlist.activeId));
  if (!src) return null;
  return createWatchlist(`${src.name} copy`, src.symbols, src.folderId ?? null);
}

/**
 * Delete a named watchlist. Refuses to delete the last list.
 * Switches to a neighbor when the active list is removed.
 */
export function deleteWatchlist(id: string): boolean {
  const lists = ensureWatchlistLists();
  if (lists.length <= 1) return false;
  const idx = lists.findIndex((l) => l.id === id);
  if (idx < 0) return false;
  const nextLists = lists.filter((l) => l.id !== id);
  const fallback = nextLists[Math.max(0, idx - 1)]!;
  const activeId = store.watchlist.activeId === id ? fallback.id : store.watchlist.activeId;
  const active = nextLists.find((l) => l.id === activeId) ?? fallback;
  setStore('watchlist', 'lists', nextLists);
  setStore('watchlist', 'activeId', active.id);
  setStore('watchlist', 'symbols', [...active.symbols]);
  persist();
  return true;
}

/* ── Watchlist folders ───────────────────────────────────────────── */

function nextFolderName(folders: WatchlistFolder[]): string {
  const used = new Set(folders.map((f) => f.name.toLowerCase()));
  let n = folders.length + 1;
  let label = `Folder ${n}`;
  while (used.has(label.toLowerCase())) {
    n += 1;
    label = `Folder ${n}`;
  }
  return label;
}

/** Create a folder for grouping lists. Returns its id. */
export function createWatchlistFolder(name?: string): string {
  const folders = ensureWatchlistFolders();
  const id = `wf_${Date.now().toString(36)}_${++idCounter}`;
  const label = (name || '').trim() || nextFolderName(folders);
  setStore('watchlist', 'folders', [...folders, { id, name: label, collapsed: false }]);
  persist();
  return id;
}

/** Rename a folder. Empty names are ignored. */
export function renameWatchlistFolder(id: string, name: string): void {
  const label = name.trim();
  if (!label) return;
  const folders = ensureWatchlistFolders();
  if (!folders.some((f) => f.id === id)) return;
  setStore(
    'watchlist',
    'folders',
    folders.map((f) => (f.id === id ? { ...f, name: label } : f)),
  );
  persist();
}

/** Persist a folder's collapsed state in the manager tree. */
export function setWatchlistFolderCollapsed(id: string, collapsed: boolean): void {
  const folders = ensureWatchlistFolders();
  if (!folders.some((f) => f.id === id)) return;
  setStore(
    'watchlist',
    'folders',
    folders.map((f) => (f.id === id ? { ...f, collapsed: !!collapsed } : f)),
  );
  persist();
}

/**
 * Remove a folder. Its lists move back to the root — lists are never deleted
 * with a folder.
 */
export function deleteWatchlistFolder(id: string): boolean {
  const folders = ensureWatchlistFolders();
  if (!folders.some((f) => f.id === id)) return false;
  const lists = ensureWatchlistLists().map((l) =>
    (l.folderId ?? null) === id ? { ...l, folderId: null } : l,
  );
  setStore(
    'watchlist',
    'folders',
    folders.filter((f) => f.id !== id),
  );
  setStore('watchlist', 'lists', lists);
  persist();
  return true;
}

/** Move a list into a folder (`null` = root). */
export function moveWatchlistToFolder(listId: string, folderId: string | null): boolean {
  const lists = ensureWatchlistLists();
  if (!lists.some((l) => l.id === listId)) return false;
  const target = folderId ? ensureWatchlistFolders().find((f) => f.id === folderId) : null;
  if (folderId && !target) return false;
  setStore(
    'watchlist',
    'lists',
    lists.map((l) => (l.id === listId ? { ...l, folderId: target?.id ?? null } : l)),
  );
  persist();
  return true;
}

/** Reorder a list among its siblings (same folder / root). */
export function moveWatchlist(listId: string, delta: -1 | 1): boolean {
  const lists = ensureWatchlistLists();
  const next = moveInGroup(lists, listId, delta, sameListFolder);
  if (!next) return false;
  setStore('watchlist', 'lists', next);
  persist();
  return true;
}

/** Reorder a folder in the manager tree. */
export function moveWatchlistFolder(folderId: string, delta: -1 | 1): boolean {
  const folders = ensureWatchlistFolders();
  const next = moveInGroup(folders, folderId, delta, () => true);
  if (!next) return false;
  setStore('watchlist', 'folders', next);
  persist();
  return true;
}

/* ── Watchlist symbol actions ────────────────────────────────────── */

/** Move a symbol up/down inside the active list. */
export function moveWatchlistSymbol(symbol: string, delta: -1 | 1): boolean {
  const syms = store.watchlist.symbols.slice();
  const i = syms.indexOf(symbol);
  if (i < 0) return false;
  const j = i + delta;
  if (j < 0 || j >= syms.length) return false;
  const tmp = syms[i]!;
  syms[i] = syms[j]!;
  syms[j] = tmp;
  writeActiveWatchlistSymbols(syms);
  persist();
  return true;
}

/** Sort the active list alphabetically. */
export function sortWatchlistSymbols(): void {
  const next = [...store.watchlist.symbols].sort((a, b) => a.localeCompare(b));
  writeActiveWatchlistSymbols(next);
  persist();
}

/** Remove every symbol from the active list. */
export function clearWatchlistSymbols(): void {
  if (!store.watchlist.symbols.length) return;
  writeActiveWatchlistSymbols([]);
  persist();
}

/** Move a symbol from the active list into another list (deduped). */
export function moveWatchlistSymbolToList(symbol: string, targetListId: string): boolean {
  const lists = ensureWatchlistLists();
  const activeId = lists.some((l) => l.id === store.watchlist.activeId)
    ? store.watchlist.activeId
    : lists[0]!.id;
  if (targetListId === activeId) return false;
  const target = lists.find((l) => l.id === targetListId);
  if (!target) return false;
  const sym = symbol.toUpperCase().trim();
  if (!sym) return false;
  const active = lists.find((l) => l.id === activeId);
  if (!active?.symbols.includes(sym)) return false;
  const nextActive = active.symbols.filter((s) => s !== sym);
  const nextTarget = uniqueSymbols([...target.symbols, sym]);
  setStore('watchlist', 'symbols', nextActive);
  setStore(
    'watchlist',
    'lists',
    lists.map((l) =>
      l.id === activeId
        ? { ...l, symbols: nextActive }
        : l.id === targetListId
          ? { ...l, symbols: nextTarget }
          : l,
    ),
  );
  persist();
  return true;
}

/* ── Compare overlay ─────────────────────────────────────────────── */

/**
 * Enable/disable second-symbol compare. Clearing disables and drops bars.
 * Does not fetch — ChartHost / CompareSymbolControl own loading.
 */
export function setCompareEnabled(enabled: boolean): void {
  setStore('compare', 'enabled', !!enabled);
  if (!enabled) {
    setStore('compare', 'bars', []);
    setStore('compare', 'error', null);
    setStore('compare', 'loading', false);
    setStore('compare', 'gen', (g) => (typeof g === 'number' ? g + 1 : 1));
  }
  persist();
}

/** Update compare ticker (uppercased). Does not auto-fetch. */
export function setCompareSymbol(symbol: string): void {
  setStore('compare', 'symbol', (symbol || '').toUpperCase().trim());
  persist();
}

/** percent = % from first common bar; absolute = raw close on left scale. */
export function setCompareMode(mode: 'percent' | 'absolute'): void {
  setStore('compare', 'mode', mode === 'absolute' ? 'absolute' : 'percent');
  persist();
}

/** Dual-% mode: also paint main closes as percent when mode is percent. */
export function setCompareNormalizeMain(on: boolean): void {
  setStore('compare', 'normalizeMain', !!on);
  persist();
}

/**
 * Replace ephemeral compare bars (after fetch). Bumps `compare.gen`.
 * Not persisted.
 */
export function setCompareBars(bars: Bar[]): void {
  setStore('compare', 'bars', bars);
  setStore('compare', 'loading', false);
  setStore('compare', 'error', null);
  setStore('compare', 'gen', (g) => (typeof g === 'number' ? g + 1 : 1));
}

/** Mark compare fetch in flight / failed. */
export function setCompareLoadState(state: { loading?: boolean; error?: string | null }): void {
  if (state.loading !== undefined) setStore('compare', 'loading', state.loading);
  if (state.error !== undefined) setStore('compare', 'error', state.error);
}

/** Clear compare series data without toggling the enabled pref. */
export function clearCompareBars(): void {
  setStore('compare', 'bars', []);
  setStore('compare', 'loading', false);
  setStore('compare', 'error', null);
  setStore('compare', 'gen', (g) => (typeof g === 'number' ? g + 1 : 1));
}

/** Persist editor document body under `EDITOR_DOC_KEY` (separate from app JSON). */
export function saveEditorDoc(doc: string): void {
  setItem(EDITOR_DOC_KEY, doc);
}

/** Load editor document body from localStorage (empty string if missing). */
export function loadEditorDoc(): string {
  return getItem(EDITOR_DOC_KEY) || '';
}

/**
 * Set the active drawing tool (cursor or place tool).
 * Persisted so the toolbar restores; layer may call this after place when stay-in-mode is off.
 */
export function setDrawingTool(tool: DrawingToolId): void {
  setStore('drawingTool', tool);
  // tool choice is session-ish; still persist so toolbar restores
  persist();
}

/**
 * Replace the full user-drawing list (layer `onChange` merge, imports, clear paths).
 * Persisted. Does not touch Pine script drawings.
 * Prefer layer `onChange` / symbol-scoped helpers so multi-symbol drawings stay intact.
 */
export function setDrawings(drawings: Drawing[]): void {
  setStore('drawings', drawings);
  persist();
}

/**
 * Empty **all** user drawings and persist.
 * Prefer {@link clearDrawingsForSymbol} for toolbar clear (keeps other symbols).
 */
export function clearDrawings(): void {
  setStore('drawings', []);
  persist();
}

/** Merge strategy UI prefs (fill model, marker labels) and persist. */
export function setStrategyUi(patch: Partial<AppState['strategyUi']>): void {
  setStore('strategyUi', {
    ...DEFAULTS.strategyUi,
    ...(store.strategyUi || {}),
    ...patch,
  });
  persist();
}

/**
 * Remove drawings for one symbol (and untagged legacy when clearing the active view).
 * Other symbols’ drawings are preserved.
 */
export function clearDrawingsForSymbol(symbol: string = store.symbol): void {
  const want = String(symbol || '')
    .trim()
    .toUpperCase();
  if (!want) {
    clearDrawings();
    return;
  }
  setStore(
    'drawings',
    store.drawings.filter((d) => {
      const s =
        d.meta?.symbol != null && d.meta.symbol !== ''
          ? String(d.meta.symbol).trim().toUpperCase()
          : null;
      // Untagged show on every symbol view — clear them with the active clear
      if (s == null) return false;
      return s !== want;
    }),
  );
  if (store.selectedDrawingId) {
    const still = store.drawings.some((d) => d.id === store.selectedDrawingId);
    if (!still) setStore('selectedDrawingId', null);
  }
  persist();
}

/**
 * Sync store drawings from the layer after a layer-owned delete path.
 * Selection is cleared on the layer side; this only writes the remaining list.
 */
export function deleteSelectedDrawing(current: Drawing[]): void {
  setStore('drawings', current);
  persist();
}

/** Remove one user drawing by id (Layers panel / external). */
export function deleteDrawing(id: string): void {
  setStore(
    'drawings',
    store.drawings.filter((d) => d.id !== id),
  );
  if (store.selectedDrawingId === id) setStore('selectedDrawingId', null);
  persist();
}

/**
 * Selection for the style bar / hit-test / Layers panel. Ephemeral — not persisted.
 * Wired from layer `onSelectionChange`.
 */
export function setSelectedDrawingId(id: string | null): void {
  setStore('selectedDrawingId', id);
}

/**
 * Merge default stroke/fill prefs for new placements (and toolbar when no selection).
 * `byKind` is deep-merged per kind so one tool update does not wipe others.
 */
export function setDrawingPrefs(patch: Partial<AppState['drawingPrefs']>): void {
  const prev = store.drawingPrefs;
  const next: AppState['drawingPrefs'] = { ...prev, ...patch };
  if (patch.byKind && typeof patch.byKind === 'object') {
    const merged: NonNullable<AppState['drawingPrefs']['byKind']> = {
      ...(prev.byKind || {}),
    };
    for (const key of Object.keys(patch.byKind)) {
      const kind = key as keyof typeof patch.byKind;
      merged[kind] = { ...(prev.byKind?.[kind] || {}), ...(patch.byKind[kind] || {}) };
    }
    next.byKind = merged;
  }
  setStore('drawingPrefs', next);
  persist();
}

/**
 * Merge toolbar interaction prefs (magnet, stay-in-mode, lock-all, hide, lastToolByGroup).
 * `lastToolByGroup` is deep-merged so one group update does not wipe others.
 */
export function setDrawingUi(patch: Partial<AppState['drawingUi']>): void {
  const next = { ...store.drawingUi, ...patch };
  if (patch.lastToolByGroup) {
    next.lastToolByGroup = { ...store.drawingUi.lastToolByGroup, ...patch.lastToolByGroup };
  }
  setStore('drawingUi', next);
  persist();
}

/**
 * Shallow-merge a patch onto one user drawing by id (style bar dual-field updates).
 * Callers should dual-write legacy + `style` when changing paint props (see DrawingToolbar).
 */
export function patchDrawing(id: string, patch: Partial<Drawing>): void {
  setStore(
    'drawings',
    store.drawings.map((d) => (d.id === id ? ({ ...d, ...patch } as Drawing) : d)),
  );
  persist();
}

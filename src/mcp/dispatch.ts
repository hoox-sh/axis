/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Execute an MCP app-plane capability against the live Solid store / host hooks.
 *
 * @module mcp/dispatch
 */

import {
  store,
  setStore,
  persist,
  flushPersist,
  loadEditorDoc,
  saveEditorDoc,
  addIndicator,
  updateIndicator,
  addWatchlistSymbol,
  removeWatchlistSymbol,
  createWatchlist,
  renameWatchlist,
  deleteWatchlist,
  setActiveWatchlist,
  setPanelOpen,
  setPanelDock,
  setChartGridMode,
  setChartType,
  setChartThemePreset,
  toggleTheme,
  setUiScale,
  clampUiScale,
  clampHistoryBars,
  setLive,
  setStatus,
  setDrawingTool,
  setDrawings,
  deleteDrawing,
  patchDrawing,
  clearDrawings,
  clearDrawingsForSymbol,
  appendLog,
  clearLogs,
  applyUiScale,
  setActivePlugin,
  setEditorOpen,
  loadChartLayout,
  saveChartLayout,
  deleteChartLayout,
  setChartOnly,
} from '../store';
import { loadSymbolData, reloadChart } from '../data/load-symbol';
import { startLive, stopLive } from '../streams/multiplex';
import { syncLiveToPreference } from '../streams/multiplex';
import { defaultStreamForSource } from '../streams/catalog';
import { WATCHLIST_INTERVALS } from '../data/watchlist-tickers';
import { runFromEditor } from '../indicators/run-target';
import { reapplyChartScripts } from '../indicators/reapply';
import { detachIndicatorFromChart } from '../indicators/detach';
import { setScriptChartVisible } from '../indicators/visibility';
import { createAlert, loadAlerts } from '../alerts';
import { removeAlert, upsertAlert } from '../alerts/storage';
import type { Alert, AlertCreateInput, AlertKind } from '../alerts/types';
import { listScripts, readScript, writeScript, removeScript } from '../storage/service';
import {
  applyWorkspaceSnapshot,
  buildWorkspaceSnapshot,
  parseSnapshotJson,
} from '../storage/workspace-snapshot';
import { applyThemeToDocument } from '../theme';
import { captureScreenshot, loadScreenshotOptions } from '../chart/screenshot';
import { zoomChartBy, panChartBy, resetChartZoom } from '../chart/keymap-actions';
import { registry } from '../plugins/registry';
import { PANEL_IDS } from '../ui/panels/panel-manager';
import type { PanelDock, PanelId } from '../ui/panels/types';
import { fireShortcutById } from '../ui/shortcuts/runtime';
import type { DrawingToolId } from '../chart/drawing-types';
import type { Drawing as StoreDrawing } from '../store/types';
import type { ChartPoint, DrawingKind } from '../chart/drawings/types';
import { TOOL_SPECS, ALL_DRAWING_TOOLS } from '../chart/drawings/defaults';
import { DRAWING_LIST_MAX, normalizeDrawing } from '../chart/drawings/normalize';
import { drawingsForSymbol, newDrawingId } from '../chart/drawings/sync';
import { getEngine } from '../engines/catalog';
import { APP_CAPABILITIES, findCapability, SETTABLE_PATHS } from './catalog';
import { runPaletteCommand, listPaletteCommandIds } from './commands';
import { fetchWithTimeout } from '../utils/fetch-timeout';
import { resolveCloudConfig } from '../storage/cloud-config';

import { buildAppSnapshot, buildSettingsSnapshot, barSummary } from './snapshot';
import {
  chartBarsView,
  chartLagView,
  enginePlaneView,
  engineRepairView,
  engineFlushView,
  engineSeriesView,
  engineTickView,
  resultsTipsView,
  streamPlaneView,
  streamResetView,
} from './live';
import { getByPath, McpInvokeError } from './protocol';
import { isSecureCloudEndpoint } from '../storage/cloud-config';
import { axisDebugLogStats, clearAxisDebugLog, isAxisDebug, readAxisDebugLog } from '../debug';
import type { ChartGridMode } from '../chart/layout';
import type { ChartType } from '../chart/chart-type';
import { isRecord, readJsonRecord } from '../utils/validate';

/**
 * Hooks the live app injects so dispatch can read or run the editor without importing Solid
 * UI at module load; every field is optional except the read path, which falls back to the
 * persisted editor document.
 */
export interface McpHostHooks {
  getEditorDoc: () => string;
  setEditorDoc?: (doc: string) => void;
  runEditor?: () => Promise<unknown>;
}

let hooks: McpHostHooks = { getEditorDoc: () => loadEditorDoc() };

/**
 * Merges host hooks over the current set, letting the app supply live editor access without
 * clearing hooks other callers already registered.
 *
 * @param next Subset of {@link McpHostHooks} to override; omitted keys keep their current value.
 */
export function setMcpHostHooks(next: Partial<McpHostHooks>): void {
  hooks = { ...hooks, ...next };
}

function rec(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : v == null ? fallback : String(v);
}

/** Integer payload field clamped to [min, max] (`def` when absent/invalid). */
function int(v: unknown, min: number, max: number, def: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

/** `results.get` tail cap — a full `lastRun` column is ~10k cells. */
const RESULT_TAIL_DEFAULT = 5;
const RESULT_TAIL_MAX = 2_000;

/**
 * Per-bar series / event-list keys that are safe to tail. Metadata arrays
 * (`plotKeys`, `inputs`, `meta.*`) are deliberately absent: trimming them
 * would break the key↔column mapping instead of shrinking the payload.
 */
const TAIL_ARRAY_KEYS = [
  'plots',
  'bar_times',
  'times',
  'events',
  'drawings',
  'logs',
  'trades',
  'orders',
  'fills',
  'equity',
  'drawdown',
  'openTrades',
  'closedTrades',
  'tradeLabels',
  'signals',
] as const;

/** Keep the last `tail` cells of one column (flat or column-of-columns). */
function tailColumn(column: unknown, tail: number): unknown {
  if (!Array.isArray(column)) return column;
  if (column.some((row) => Array.isArray(row))) {
    return column.map((row) => tailColumn(row, tail));
  }
  return column.length > tail ? column.slice(-tail) : column.slice();
}

/** Tail-cap a run payload's series/event arrays; metadata keeps its shape. */
function capRunArrays(run: unknown, tail: number): Record<string, unknown> {
  const src = rec(run);
  const out: Record<string, unknown> = { ...src };
  for (const key of TAIL_ARRAY_KEYS) {
    if (Array.isArray(src[key])) out[key] = tailColumn(src[key], tail);
  }
  const series = src['series'];
  if (series && typeof series === 'object' && !Array.isArray(series)) {
    const next: Record<string, unknown> = {};
    for (const [key, column] of Object.entries(series as Record<string, unknown>)) {
      next[key] = tailColumn(column, tail);
    }
    out['series'] = next;
  }
  const strategy = src['strategy'];
  if (strategy && typeof strategy === 'object' && !Array.isArray(strategy)) {
    out['strategy'] = capRunArrays(strategy, tail);
  }
  return out;
}

function fail(code: string, message: string): never {
  throw new McpInvokeError(code, message);
}

/**
 * Window CustomEvents an MCP agent may dispatch (F5). Any same-origin script
 * can already call `window.dispatchEvent` directly, so this allowlist locks
 * the *agent contract* to UI affordances the app actually listens for —
 * arbitrary `axis-*` names are rejected instead of broadcast blindly.
 */
const MCP_ALLOWED_EVENTS = new Set([
  'axis-menu',
  'axis-chart-reflow',
  'axis-chart-scale',
  'axis-drawing-cancel-draft',
  'axis-editor-goto-line',
  'axis-editor-convert-v6',
  'axis-editor-save-library',
  'axis-editor-git-push',
  'axis-editor-git-pull',
  'axis-editor-run',
  'axis-editor-show-logs',
  'axis-agent-insert-script',
  'axis-agent-open-script',
  'axis-results-tab',
  'axis-open-settings',
  'axis-open-studio',
  'axis-slot-activate',
  'axis-shortcuts-open',
  'axis-shortcut-fired',
  'axis-library-command',
  'axis-escape',
  'axis-watchlist-alert',
]);

function assertMcpEventName(name: string): string {
  if (!MCP_ALLOWED_EVENTS.has(name)) {
    fail('EVENT_DENIED', `event not allowlisted: ${name || '(empty)'}`);
  }
  return name;
}

/**
 * MCP-safe alert view (F4): webhook URLs often carry tokens (`?key=…`), so
 * the secret itself never leaves the app plane. Callers get the destination
 * host plus presence flags; full URLs stay in local storage only.
 */
function sanitizeAlertForMcp(a: Alert): Record<string, unknown> {
  const hostOf = (url: string | undefined): string | null => {
    if (!url) return null;
    try {
      return new URL(url).host || null;
    } catch {
      return null;
    }
  };
  return {
    id: a.id,
    name: a.name,
    enabled: a.enabled,
    symbol: a.symbol,
    kind: a.kind,
    interval: a.interval ?? null,
    cooldownMs: a.cooldownMs ?? null,
    notifyBrowser: a.notifyBrowser !== false,
    lastFiredAt: a.lastFiredAt ?? null,
    createdAt: a.createdAt,
    params: { ...(a.params ?? {}) },
    webhookHost: hostOf(a.webhookUrl),
    hasWebhook: Boolean(a.webhookUrl),
    l2WebhookHost: hostOf(a.l2WebhookUrl),
    hasL2Webhook: Boolean(a.l2WebhookUrl),
  };
}

/** Drawing kinds an agent may place (cursor/eraser are tools, not drawings). */
function assertPlaceableKind(kind: unknown): DrawingKind {
  if (typeof kind !== 'string' || !(kind in TOOL_SPECS) || kind === 'cursor' || kind === 'eraser') {
    fail('BAD_KIND', `Unknown drawing kind: ${String(kind)}`);
  }
  return kind as DrawingKind;
}

function assertDrawingPoint(p: unknown): ChartPoint {
  const r = rec(p);
  const time = Number(r['time']);
  const price = Number(r['price']);
  if (!Number.isFinite(time) || !Number.isFinite(price)) {
    fail('BAD_POINT', 'Each point needs finite numeric {time, price}');
  }
  return { time, price };
}

/** Settings keys an agent may read/write. Secrets (API keys, tokens) are never exposed. */
const SETTABLE_SETTINGS = new Set([
  'endpoint',
  'engine',
  'interval',
  'historyBars',
  'refreshSec',
  'live.preferAfterLoad',
  'live.rerunOn',
  'uiScale',
  'autoload',
  'priceScaleLabelsVisible',
  'lastValueLabelsVisible',
  'lastValueNamesVisible',
  'strategyUi.slippageNextOpen',
  'strategyUi.invertTradeLabels',
  'strategyUi.exactOnCandle',
  'telemetry.hudCompact',
  'telemetry.shareOnError',
]);

function assertSettingKey(key: unknown): string {
  const k = str(key);
  if (!SETTABLE_SETTINGS.has(k)) {
    fail('SETTING_DENIED', `Setting not allowlisted (secrets excluded): ${k}`);
  }
  return k;
}

function editorDoc(): string {
  try {
    const fromHook = hooks.getEditorDoc?.();
    if (typeof fromHook === 'string' && fromHook.length) return fromHook;
  } catch {
    /* hook optional */
  }
  return loadEditorDoc();
}

function writeEditorDoc(doc: string): void {
  saveEditorDoc(doc);
  hooks.setEditorDoc?.(doc);
}

async function canvasPng(canvas: HTMLCanvasElement): Promise<{ mimeType: string; data: string }> {
  const url = canvas.toDataURL('image/png');
  const data = url.split(',')[1] || '';
  return { mimeType: 'image/png', data };
}

function isPanelId(v: string): v is PanelId {
  return (PANEL_IDS as readonly string[]).includes(v);
}

function startLiveNow(): void {
  const streamId = store.live?.streamId || defaultStreamForSource(store.source);
  startLive(streamId, store.symbol, store.interval);
}

/**
 * Call-site policy for {@link invokeCapability}: the bridge and in-page host disagree on
 * whether a mutating capability may run, so the decision is passed in rather than inferred.
 */
export interface InvokeCapabilityOpts {
  /**
   * Must be true to run capabilities marked `mutates` (F22). The Worker
   * bridge passes true (its frames arrive over an authenticated agent
   * session); the in-page host passes false so any same-origin script
   * reaching `window.__AXIS_MCP__` gets read-only access. Defaults to true
   * for direct/programmatic callers (tests, internal flows).
   */
  allowMutations?: boolean;
}

/**
 * Runs one MCP app-plane capability against the live store. `capability` must be advertised
 * in `APP_CAPABILITIES`; `payload` is untrusted and each branch validates the fields it
 * reads, so a malformed body fails with a coded error instead of partially mutating state.
 * The returned value is plain JSON — the bridge serializes it into the invoke response.
 *
 * @param capability Capability id, e.g. `app.set`, `chart.get`, `engine.tick`.
 * @param payload Untrusted capability body; coerced to a record, defaults to `{}`.
 * @param opts Mutation policy — see {@link InvokeCapabilityOpts}; `allowMutations: false`
 * makes every `mutates` capability fail.
 * @returns The capability's JSON-serializable result (an object, snapshot slice, or `null`).
 * @throws {McpInvokeError} With a stable code such as `UNKNOWN_CAPABILITY`, `PATH_DENIED`,
 * `MUTATION_DENIED`, `NOT_FOUND`, or `BAD_*` when validation fails. An error thrown deeper in
 * a capability propagates unchanged; the bridge maps it to `APP_ERROR`.
 * @example Read-only dispatch from the in-page host:
 * ```ts
 * await invokeCapability('chart.get', {}, { allowMutations: false });
 * ```
 */
export async function invokeCapability(
  capability: string,
  payload: unknown = {},
  opts: InvokeCapabilityOpts = {},
): Promise<unknown> {
  const spec = findCapability(capability);
  if (!spec && capability !== 'app.capabilities') {
    fail('UNKNOWN_CAPABILITY', `Unknown capability: ${capability}`);
  }
  if (spec?.mutates && opts.allowMutations === false) {
    fail('MUTATION_DENIED', `Capability mutates state; in-page invoke is read-only: ${capability}`);
  }
  const p = rec(payload);

  switch (capability) {
    case 'app.capabilities':
      return {
        capabilities: APP_CAPABILITIES,
        commands: listPaletteCommandIds(),
      };
    case 'app.snapshot':
      return buildAppSnapshot({ includeBars: p['includeBars'] === true });
    case 'app.get': {
      const snap = buildAppSnapshot({ includeBars: p['includeBars'] === true });
      const path = str(p['path']);
      return path ? getByPath(snap, path) : snap;
    }
    case 'app.set': {
      const path = str(p['path']);
      if (!SETTABLE_PATHS.has(path)) fail('PATH_DENIED', `Path not allowlisted: ${path}`);
      return applySettable(path, p['value']);
    }
    case 'app.command': {
      const id = str(p['id']);
      if (!id) fail('NO_ID', 'command id required');
      const ok = await runPaletteCommand(id);
      if (!ok) fail('UNKNOWN_COMMAND', `No palette command: ${id}`);
      return { ok: true, id };
    }
    case 'app.shortcut': {
      const id = str(p['id']);
      if (!id) fail('NO_ID', 'shortcut id required');
      const ok = fireShortcutById(id);
      if (!ok) fail('UNKNOWN_SHORTCUT', `No shortcut action: ${id}`);
      return { ok: true, id };
    }
    case 'app.event': {
      const name = str(p['name']);
      assertMcpEventName(name);
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent(name, { detail: p['detail'] }));
      }
      return { ok: true, name };
    }

    case 'app.tab.list': {
      const cfg = resolveCloudConfig();
      if (!cfg.apiKey) fail('NO_API_KEY', 'Worker API key not configured');
      const res = await fetchWithTimeout(
        `${cfg.endpoint.replace(/\/$/, '')}/api/mcp/bridge/tabs`,
        { headers: { Authorization: `Bearer ${cfg.apiKey}`, Accept: 'application/json' } },
        { timeoutMs: 10_000 },
      );
      if (!res.ok) {
        const body = await readJsonRecord(res);
        const error = isRecord(body['error']) ? body['error'] : {};
        const code = typeof error['code'] === 'string' ? error['code'] : '';
        const message = typeof error['message'] === 'string' ? error['message'] : '';
        fail(code || 'FETCH_FAILED', message || `HTTP ${res.status}`);
      }
      return res.json();
    }
    case 'app.tab.switch': {
      const tabId = str(p['tabId']);
      if (!tabId) fail('NO_TAB_ID', 'tabId required');
      const cfg = resolveCloudConfig();
      if (!cfg.apiKey) fail('NO_API_KEY', 'Worker API key not configured');
      const res = await fetchWithTimeout(
        `${cfg.endpoint.replace(/\/$/, '')}/api/mcp/bridge/select-tab`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ tabId }),
        },
        { timeoutMs: 10_000 },
      );
      if (!res.ok) {
        const body = await readJsonRecord(res);
        const error = isRecord(body['error']) ? body['error'] : {};
        const code = typeof error['code'] === 'string' ? error['code'] : '';
        const message = typeof error['message'] === 'string' ? error['message'] : '';
        fail(code || 'FETCH_FAILED', message || `HTTP ${res.status}`);
      }
      return res.json();
    }

    case 'chart.get': {
      const { chartReadinessSnapshot } = await import('../chart/readiness');
      return {
        symbol: store.symbol,
        interval: store.interval,
        exchange: store.exchange,
        source: store.source,
        chartType: store.chartType,
        layout: store.chartLayout,
        live: store.live,
        // F23: summaries only — no full buildAppSnapshot for a bar strip.
        bars: barSummary(store.bars || []),
        readiness: chartReadinessSnapshot(),
      };
    }
    case 'chart.set': {
      if (p['symbol']) setStore('symbol', str(p['symbol']).toUpperCase());
      if (p['interval']) setStore('interval', str(p['interval']));
      if (p['exchange']) setStore('exchange', str(p['exchange']));
      if (p['source']) setStore('source', str(p['source']));
      if (p['chartType']) setChartType(str(p['chartType']) as ChartType);
      persist();
      return { symbol: store.symbol, interval: store.interval, chartType: store.chartType };
    }
    case 'chart.load': {
      const symbol = str(p['symbol'] || store.symbol).toUpperCase();
      const interval = str(p['interval'] || store.interval);
      const source = str(p['source'] || store.source);
      if (p['symbol']) setStore('symbol', symbol);
      if (p['interval']) setStore('interval', interval);
      persist();
      const ok = await loadSymbolData(symbol, interval, source);
      return { ok, symbol: store.symbol, interval: store.interval, bars: store.bars.length };
    }
    case 'chart.reload': {
      const ok = await reloadChart();
      return { ok, bars: store.bars.length };
    }
    case 'chart.live': {
      const on = p['active'] === undefined ? !store.live.active : Boolean(p['active']);
      if (on) startLiveNow();
      else stopLive();
      setLive(on);
      return { active: store.live.active };
    }
    case 'chart.layout': {
      const op = str(p['op'] || (p['mode'] ? 'grid' : 'get'));
      if (op === 'get') return store.chartLayout;
      if (op === 'grid' || p['mode']) {
        setChartGridMode(str(p['mode']) as ChartGridMode);
        return store.chartLayout;
      }
      if (op === 'save') return saveChartLayout(str(p['name'] || 'Untitled'));
      if (op === 'load') return { ok: loadChartLayout(str(p['id'])) };
      if (op === 'delete') {
        deleteChartLayout(str(p['id']));
        return { ok: true };
      }
      fail('BAD_OP', `Unknown layout op: ${op}`);
      break;
    }
    case 'chart.theme': {
      if (p['presetId']) setChartThemePreset(str(p['presetId']));
      return { presetId: store.chartTheme?.presetId };
    }
    case 'chart.type': {
      if (p['type']) setChartType(str(p['type']) as ChartType);
      return { chartType: store.chartType };
    }
    case 'chart.screenshot': {
      const opts = { ...loadScreenshotOptions() };
      if (p['scope'] === 'price' || p['scope'] === 'panes' || p['scope'] === 'workspace')
        opts.scope = p['scope'];
      if (p['scale'] === 1 || p['scale'] === 2) opts.scale = p['scale'];
      const canvas = await captureScreenshot(opts);
      return canvasPng(canvas);
    }
    case 'chart.zoom': {
      const op = str(p['op'] || p['action'] || 'in');
      if (op === 'in') zoomChartBy(typeof p['delta'] === 'number' ? p['delta'] : 0.2);
      else if (op === 'out') zoomChartBy(typeof p['delta'] === 'number' ? p['delta'] : -0.2);
      else if (op === 'reset') resetChartZoom();
      else if (op === 'pan') panChartBy(typeof p['bars'] === 'number' ? p['bars'] : 1);
      else fail('BAD_OP', `Unknown zoom op: ${op}`);
      return { ok: true, op };
    }
    case 'chart.bars':
      return chartBarsView(p);
    case 'chart.lag':
      return chartLagView(p);

    case 'editor.get':
      return { doc: editorDoc(), open: store.editor.open, mode: store.editor.mode };
    case 'editor.set': {
      const doc = str(p['doc']);
      writeEditorDoc(doc);
      if (p['open'] !== false) setEditorOpen(true);
      return { chars: doc.length };
    }
    case 'editor.run': {
      const doc = str(p['doc']) || editorDoc();
      if (!doc.trim()) fail('EMPTY', 'editor document is empty');
      if (hooks.runEditor && !p['doc']) {
        const result = await hooks.runEditor();
        return { ok: true, result: result ?? store.lastRun };
      }
      const result = await runFromEditor(doc, {
        mode: 'auto',
        inputs: store.editorInputValues || {},
      });
      return { ok: true, result };
    }
    case 'editor.diagnostics':
      return {
        preEval: store.preEval,
        profilerEnabled: store.profilerEnabled,
        inlineDebugEnabled: store.inlineDebugEnabled,
      };

    case 'indicators.list':
      return (store.scripts || []).map((s) => ({
        id: s.id,
        name: s.name,
        visible: s.visible,
        paneId: s.paneId,
        codeChars: s.code?.length ?? 0,
      }));
    case 'indicators.add': {
      const code = str(p['code']);
      const name = str(p['name'] || 'Script');
      if (!code.trim()) fail('EMPTY', 'code required');
      const id = addIndicator(name, code, str(p['paneId'] || 'price') || 'price', {});
      return { id };
    }
    case 'indicators.remove': {
      const id = str(p['id']);
      if (!id) fail('NO_ID', 'id required');
      if (!store.scripts.some((s) => s.id === id)) fail('NOT_FOUND', `No indicator: ${id}`);
      // Full UI path: clears chart overlays, destroys emptied sub-panes,
      // sweeps orphan indicator panes, then removes + persists.
      detachIndicatorFromChart(id);
      return { ok: true, id };
    }
    case 'indicators.update': {
      const id = str(p['id']);
      if (!id) fail('NO_ID', 'id required');
      if (!store.scripts.some((s) => s.id === id)) fail('NOT_FOUND', `No indicator: ${id}`);
      const patch: Parameters<typeof updateIndicator>[1] = {};
      if (p['name'] !== undefined) patch.name = str(p['name']);
      if (p['code'] !== undefined) patch.code = str(p['code']);
      if (p['inputValues'] !== undefined) patch.inputValues = rec(p['inputValues']);
      if (Object.keys(patch).length > 0) updateIndicator(id, patch);
      // Visibility goes through the chart-synced path (clears plots / re-runs).
      // NOTE: code changes do not auto-run — follow with indicators.run.
      let visible: boolean | undefined;
      if (p['visible'] !== undefined) visible = setScriptChartVisible(id, Boolean(p['visible']));
      return { ok: true, id, ...(visible !== undefined ? { visible } : {}) };
    }
    case 'indicators.run': {
      // An explicit run must re-evaluate even when the bar window has not
      // moved — otherwise a preceding `indicators.update` (inputs / code)
      // silently never reaches the chart until the next bar.
      const reapplied = await reapplyChartScripts({ force: true });
      return {
        ok: true,
        count: store.scripts.filter((s) => s.visible).length,
        /** Scripts that actually re-ran (0 = the bar window had not changed). */
        reapplied,
      };
    }

    case 'alerts.list':
      return loadAlerts().map(sanitizeAlertForMcp);
    case 'alerts.create': {
      const input: AlertCreateInput = {
        name: str(p['name'] || 'Alert'),
        symbol: str(p['symbol'] || store.symbol),
        kind: (str(p['kind'] || 'price_cross') as AlertKind) || 'price_cross',
        params: rec(p['params']),
      };
      if (p['interval']) input.interval = str(p['interval']);
      if (p['webhookUrl']) input.webhookUrl = str(p['webhookUrl']);
      if (typeof p['enabled'] === 'boolean') input.enabled = p['enabled'];
      return sanitizeAlertForMcp(createAlert(input));
    }
    case 'alerts.update': {
      const id = str(p['id']);
      const existing = loadAlerts().find((a) => a.id === id);
      if (!existing) fail('NOT_FOUND', `alert ${id}`);
      const next: Alert = { ...existing, ...rec(p['patch']), id };
      upsertAlert(next);
      return sanitizeAlertForMcp(next);
    }
    case 'alerts.remove': {
      const id = str(p['id']);
      return { ok: removeAlert(id), id };
    }

    case 'watchlist.get':
      return {
        activeId: store.watchlist.activeId,
        symbols: [...store.watchlist.symbols],
        lists: store.watchlist.lists,
      };
    case 'watchlist.add': {
      const symbol = str(p['symbol']).toUpperCase();
      if (!symbol) fail('NO_SYMBOL', 'symbol required');
      addWatchlistSymbol(symbol);
      return { symbols: [...store.watchlist.symbols] };
    }
    case 'watchlist.remove': {
      removeWatchlistSymbol(str(p['symbol']).toUpperCase());
      return { symbols: [...store.watchlist.symbols] };
    }
    case 'watchlist.lists': {
      const op = str(p['op']);
      if (op === 'create')
        return {
          id: createWatchlist(
            str(p['name']),
            Array.isArray(p['symbols']) ? (p['symbols'] as string[]) : undefined,
          ),
        };
      if (op === 'rename') {
        renameWatchlist(str(p['id']), str(p['name']));
        return { ok: true };
      }
      if (op === 'delete') return { ok: deleteWatchlist(str(p['id'])) };
      if (op === 'select') {
        setActiveWatchlist(str(p['id']));
        return { activeId: store.watchlist.activeId };
      }
      return { lists: store.watchlist.lists, activeId: store.watchlist.activeId };
    }

    case 'library.list':
      return await listScripts(str(p['prefix']) || undefined);
    case 'library.read':
      return await readScript(str(p['id']));
    case 'library.write': {
      const doc = await writeScript({
        id: str(p['id']) || `s_${Date.now().toString(36)}`,
        name: str(p['name'] || 'Untitled'),
        content: str(p['content']),
        description: p['description'] != null ? str(p['description']) : undefined,
      });
      return doc;
    }
    case 'library.remove': {
      await removeScript(str(p['id']));
      return { ok: true };
    }

    case 'results.get': {
      // A raw `lastRun` carries full plot columns (~10k cells each), which made
      // an MCP read dump 30k lines. `tail` keeps the newest cells; metadata
      // (`plotKeys`, `meta`, `inputs`) keeps its shape.
      const tail = int(p['tail'], 1, RESULT_TAIL_MAX, RESULT_TAIL_DEFAULT);
      return {
        lastRun: capRunArrays(store.lastRun, tail),
        resultsFocusId: store.resultsFocusId,
        newestRunId: store.newestRunId,
        strategyUi: store.strategyUi,
        tail,
      };
    }
    case 'results.tips':
      return resultsTipsView();
    case 'logs.get': {
      const source = str(p['source']);
      const level = str(p['level']);
      if (level && !['info', 'ok', 'warn', 'error'].includes(level)) {
        fail('BAD_LEVEL', 'level must be info|ok|warn|error');
      }
      const entries = store.logs.filter(
        (l) => (!source || (l.source || 'system') === source) && (!level || l.level === level),
      );
      return entries.slice(-(typeof p['limit'] === 'number' ? p['limit'] : 50));
    }
    case 'logs.debug.get': {
      // Rotating localStorage ring written by axis:chart / axis:engine when
      // VITE_AXIS_DEBUG or localStorage.axis.debug is on.
      const maxCharsRaw = typeof p['maxChars'] === 'number' ? p['maxChars'] : 120_000;
      const maxChars = Math.max(4_000, Math.min(Math.floor(maxCharsRaw), 250_000));
      const stats = axisDebugLogStats();
      const full = readAxisDebugLog();
      const truncated = full.length > maxChars;
      const text = truncated ? full.slice(full.length - maxChars) : full;
      return {
        enabled: isAxisDebug(),
        stats,
        truncated,
        maxChars,
        text,
      };
    }
    case 'logs.append': {
      appendLog(
        (str(p['level'] || 'info') as 'info' | 'ok' | 'warn' | 'error') || 'info',
        str(p['message']),
        str(p['source'] || 'mcp'),
      );
      return { ok: true };
    }
    case 'logs.clear': {
      clearLogs();
      return { ok: true };
    }
    case 'logs.debug.clear': {
      clearAxisDebugLog();
      return { ok: true, stats: axisDebugLogStats() };
    }

    case 'panels.get': {
      const out: Record<string, unknown> = {};
      for (const id of PANEL_IDS) {
        out[id] = { open: store.panelChrome?.[id]?.open, dock: store.panelChrome?.[id]?.dock };
      }
      return out;
    }
    case 'panels.set': {
      const id = str(p['id']);
      if (!isPanelId(id)) fail('BAD_PANEL', `Unknown panel: ${id}`);
      if (typeof p['open'] === 'boolean') setPanelOpen(id, p['open']);
      if (p['dock']) setPanelDock(id, str(p['dock']) as PanelDock);
      if (p['chartOnly'] === true || p['chartOnly'] === false)
        setChartOnly(Boolean(p['chartOnly']));
      return { id, open: store.panelChrome?.[id]?.open, dock: store.panelChrome?.[id]?.dock };
    }

    case 'plugins.list':
      return {
        registry: registry.summary(),
        active: store.activePlugins,
        source: store.source,
        engine: store.engine,
        stream: store.live?.streamId,
      };
    case 'plugins.activate': {
      const kind = str(p['kind']);
      const id = str(p['id']);
      if (!id) fail('NO_ID', 'plugin id required');
      if (kind !== 'source' && kind !== 'stream' && kind !== 'engine' && kind !== 'storage') {
        fail('BAD_KIND', 'kind must be source|stream|engine|storage');
      }
      setActivePlugin(kind, id);
      return { active: store.activePlugins };
    }

    case 'theme.get':
      return {
        theme: store.theme,
        chartPreset: store.chartTheme?.presetId,
        uiScale: store.uiScale,
      };
    case 'theme.set': {
      if (p['theme'] === 'dark' || p['theme'] === 'light') {
        setStore('theme', p['theme']);
        applyThemeToDocument(store.chartTheme);
      } else if (p['toggle']) toggleTheme();
      if (p['presetId']) setChartThemePreset(str(p['presetId']));
      if (typeof p['uiScale'] === 'number') setUiScale(p['uiScale']);
      persist();
      return {
        theme: store.theme,
        chartPreset: store.chartTheme?.presetId,
        uiScale: store.uiScale,
      };
    }

    case 'workspace.export':
      return buildWorkspaceSnapshot(store, { includeBars: p['includeBars'] === true });
    case 'workspace.import': {
      const raw = typeof p['json'] === 'string' ? p['json'] : JSON.stringify(p['snapshot'] ?? p);
      const snap = parseSnapshotJson(raw);
      applyWorkspaceSnapshot(snap, {
        assign(fields) {
          if (fields.symbol) setStore('symbol', fields.symbol);
          if (fields.interval) setStore('interval', fields.interval);
          if (fields.exchange) setStore('exchange', fields.exchange);
          if (fields.chartType) setChartType(fields.chartType);
          if (fields.chartLayout) setStore('chartLayout', fields.chartLayout);
          if (fields.panes) setStore('panes', fields.panes);
          if (fields.drawings) setStore('drawings', fields.drawings);
          if (fields.theme === 'dark' || fields.theme === 'light') setStore('theme', fields.theme);
          if (typeof fields.uiScale === 'number') setUiScale(fields.uiScale);
        },
        applyTheme: () => applyThemeToDocument(store.chartTheme),
        applyUiScale: (n) => applyUiScale(n),
      });
      persist();
      return { ok: true, symbol: store.symbol, interval: store.interval };
    }

    case 'drawings.list': {
      const symbol = str(p['symbol']);
      if (symbol) {
        return drawingsForSymbol(store.drawings, symbol, { includeUntagged: true });
      }
      return store.drawings;
    }
    case 'drawings.add': {
      const kind = assertPlaceableKind(p['kind']);
      const rawPoints = Array.isArray(p['points']) ? p['points'] : [];
      if (!rawPoints.length) fail('NO_POINTS', 'points (non-empty {time, price}[]) required');
      if (store.drawings.length >= DRAWING_LIST_MAX) {
        fail('LIMIT', `Drawing list is full (${DRAWING_LIST_MAX}) — remove some first`);
      }
      const symbol = str(p['symbol'] || store.symbol).toUpperCase();
      const drawing = normalizeDrawing({
        id: str(p['id']) || newDrawingId(),
        kind,
        points: rawPoints.map(assertDrawingPoint),
        style: rec(p['style']),
        meta: { ...rec(p['meta']), symbol },
      });
      if (!drawing) fail('BAD_DRAWING', 'Drawing failed validation (kind/points/style)');
      if (store.drawings.some((d) => d.id === drawing.id)) {
        drawing.id = newDrawingId();
      }
      // Dual-shaped output: `normalizeDrawing` attaches the legacy mirrors
      // (`color`, `price`/`time`, `p1`/`p2`, `text`) the store's discriminated
      // `Drawing` union types per kind — same shape the store hydrate path stores.
      setDrawings([...store.drawings, drawing as StoreDrawing]);
      return { id: drawing.id, kind: drawing.kind, points: drawing.points };
    }
    case 'drawings.update': {
      const id = str(p['id']);
      if (!id) fail('NO_ID', 'drawing id required');
      const current = store.drawings.find((d) => d.id === id);
      if (!current) fail('NOT_FOUND', `No drawing: ${id}`);
      if (p['kind'] !== undefined && str(p['kind']) !== current.kind) {
        fail('KIND_IMMUTABLE', 'Drawing kind cannot change — remove and re-add instead');
      }
      const raw: Record<string, unknown> = { ...current, id, kind: current.kind };
      let touched = false;
      if (p['points'] !== undefined) {
        const rawPoints = Array.isArray(p['points']) ? p['points'] : [];
        if (!rawPoints.length) fail('NO_POINTS', 'points must be a non-empty array');
        raw['points'] = rawPoints.map(assertDrawingPoint);
        touched = true;
      }
      if (p['style'] !== undefined) {
        raw['style'] = { ...rec(current.style), ...rec(p['style']) };
        touched = true;
      }
      if (p['meta'] !== undefined) {
        raw['meta'] = { ...rec(current.meta), ...rec(p['meta']) };
        touched = true;
      }
      if (p['visible'] !== undefined) {
        raw['visible'] = Boolean(p['visible']);
        touched = true;
      }
      if (!touched) fail('EMPTY_PATCH', 'Nothing to update');
      const merged = normalizeDrawing(raw);
      if (!merged) fail('BAD_DRAWING', 'Updated drawing failed validation');
      // Same dual shape as `drawings.add` above.
      patchDrawing(id, merged as StoreDrawing);
      return { id, kind: merged.kind, points: merged.points };
    }
    case 'drawings.remove': {
      const id = str(p['id']);
      if (!id) fail('NO_ID', 'drawing id required');
      if (!store.drawings.some((d) => d.id === id)) fail('NOT_FOUND', `No drawing: ${id}`);
      deleteDrawing(id);
      return { ok: true, id };
    }
    case 'drawings.clear': {
      if (p['symbol']) clearDrawingsForSymbol(str(p['symbol']));
      else clearDrawings();
      return { count: store.drawings.length };
    }
    case 'drawings.tool': {
      const tool = str(p['tool'] || p['id']);
      if (!tool) fail('NO_TOOL', 'drawing tool required (e.g. cursor, trend, fib)');
      if (!(ALL_DRAWING_TOOLS as readonly string[]).includes(tool)) {
        fail('BAD_TOOL', `Unknown drawing tool: ${tool}`);
      }
      setDrawingTool(tool as DrawingToolId);
      return { tool: store.drawingTool };
    }

    case 'settings.get': {
      const key = str(p['key']);
      const all = buildSettingsSnapshot();
      return key ? getByPath(all, key) : all;
    }
    case 'settings.set': {
      const patch = rec(p['settings'] ?? p['patch'] ?? payload);
      const keys = Object.keys(patch);
      if (!keys.length) fail('EMPTY_PATCH', 'settings object required');
      const updated: string[] = [];
      let chartDirty = false;
      for (const key of keys) {
        assertSettingKey(key);
        const v = patch[key];
        switch (key) {
          case 'endpoint': {
            const ep = str(v).trim();
            if (!ep) fail('BAD_VALUE', 'endpoint must be a non-empty URL');
            // F5: never point the cloud backend at cleartext http (except
            // loopback dev) — the Bearer key would travel unencrypted.
            if (!isSecureCloudEndpoint(ep)) {
              fail('BAD_VALUE', 'endpoint must be https (http is allowed only for localhost)');
            }
            setStore('endpoint', ep);
            break;
          }
          case 'engine': {
            const id = str(v).trim();
            if (!getEngine(id)) fail('UNKNOWN_ENGINE', `No engine: ${id}`);
            setActivePlugin('engine', id);
            break;
          }
          case 'interval': {
            const iv = str(v).trim();
            if (!(WATCHLIST_INTERVALS as readonly string[]).includes(iv)) {
              fail(
                'BAD_INTERVAL',
                `interval must be one of ${(WATCHLIST_INTERVALS as readonly string[]).join(', ')}`,
              );
            }
            if (iv !== store.interval) {
              setStore('interval', iv);
              chartDirty = true;
            }
            break;
          }
          case 'historyBars': {
            const n = clampHistoryBars(v);
            if (n !== store.historyBars) {
              setStore('historyBars', n);
              chartDirty = true;
            }
            break;
          }
          case 'refreshSec':
            setStore(
              'watchlist',
              'refreshSec',
              Math.min(120, Math.max(5, Math.round(Number(v) || 15))),
            );
            break;
          case 'live.preferAfterLoad':
            setStore('live', 'preferAfterLoad', Boolean(v));
            syncLiveToPreference();
            break;
          case 'live.rerunOn': {
            const mode = str(v);
            if (mode !== 'every-tick' && mode !== 'bar-close') {
              fail('BAD_VALUE', 'live.rerunOn must be every-tick or bar-close');
            }
            setStore('live', 'rerunOn', mode);
            syncLiveToPreference();
            break;
          }
          case 'uiScale': {
            const s = clampUiScale(v);
            setUiScale(s);
            applyUiScale(s);
            break;
          }
          case 'autoload':
            setStore('autoload', Boolean(v));
            break;
          case 'priceScaleLabelsVisible':
            setStore('priceScaleLabelsVisible', Boolean(v));
            break;
          case 'lastValueLabelsVisible':
            setStore('lastValueLabelsVisible', Boolean(v));
            break;
          case 'lastValueNamesVisible':
            setStore('lastValueNamesVisible', Boolean(v));
            break;
          case 'strategyUi.slippageNextOpen':
          case 'strategyUi.invertTradeLabels':
          case 'strategyUi.exactOnCandle': {
            const field = key.split('.')[1] as
              'slippageNextOpen' | 'invertTradeLabels' | 'exactOnCandle';
            setStore('strategyUi', {
              slippageNextOpen: !!store.strategyUi?.slippageNextOpen,
              invertTradeLabels: !!store.strategyUi?.invertTradeLabels,
              exactOnCandle: store.strategyUi?.exactOnCandle !== false,
              [field]: Boolean(v),
            });
            break;
          }
          case 'telemetry.hudCompact':
            setStore('telemetry', 'hud', 'compact', Boolean(v));
            break;
          case 'telemetry.shareOnError':
            setStore('telemetry', 'shareOnError', Boolean(v));
            break;
          default:
            fail('SETTING_DENIED', `Setting not allowlisted: ${key}`);
        }
        updated.push(key);
      }
      flushPersist();
      let bars = store.bars.length;
      let reloaded = false;
      if (chartDirty && store.symbol) {
        reloaded = await loadSymbolData(store.symbol, store.interval, store.source);
        bars = store.bars.length;
      }
      setStatus('ready', `Settings saved · ${store.interval} · ${store.historyBars} bars (MCP)`);
      return { ok: true, updated, reloaded, bars };
    }

    case 'engine.get':
      return enginePlaneView();
    case 'engine.series':
      return engineSeriesView(p);
    case 'engine.tick':
      return engineTickView(p);
    case 'engine.repair':
      return engineRepairView(p);
    case 'engine.flush':
      return engineFlushView(p);

    case 'stream.get':
      return streamPlaneView();
    case 'stream.reset':
      return streamResetView(p);

    case 'status.get':
      return {
        status: store.status,
        statusMessage: store.statusMessage,
        telemetry: store.telemetry,
      };

    default:
      fail('UNKNOWN_CAPABILITY', `Unknown capability: ${capability}`);
  }
  return null;
}

function applySettable(path: string, value: unknown): unknown {
  // F23: return the targeted value — never a full buildAppSnapshot per set.
  switch (path) {
    case 'symbol':
      setStore('symbol', str(value).toUpperCase());
      persist();
      return store.symbol;
    case 'interval':
      setStore('interval', str(value));
      persist();
      return store.interval;
    case 'source':
      setStore('source', str(value));
      persist();
      return store.source;
    case 'engine':
      setStore('engine', str(value));
      persist();
      return store.engine;
    case 'exchange':
      setStore('exchange', str(value));
      persist();
      return store.exchange;
    case 'theme':
      if (value === 'dark' || value === 'light') setStore('theme', value);
      applyThemeToDocument(store.chartTheme);
      persist();
      return store.theme;
    case 'chartType':
      setChartType(str(value) as ChartType);
      persist();
      return store.chartType;
    case 'uiScale':
      setUiScale(Number(value));
      persist();
      return store.uiScale;
    case 'live.active':
      if (value) startLiveNow();
      else stopLive();
      setLive(Boolean(value));
      persist();
      return store.live.active;
    case 'live.preferAfterLoad':
      setStore('live', 'preferAfterLoad', Boolean(value));
      persist();
      return store.live.preferAfterLoad;
    case 'editor.doc':
      writeEditorDoc(str(value));
      persist();
      return editorDoc();
    case 'editor.open':
      setEditorOpen(Boolean(value));
      persist();
      return store.editor.open;
    case 'watchlist.open':
      // Route through setPanelOpen (D12) so panelChrome and the legacy flat
      // flag stay dual-written like every other panel toggle.
      setPanelOpen('watchlist', Boolean(value));
      persist();
      return store.watchlist?.open ?? null;
    default:
      fail('PATH_DENIED', path);
  }
  return null;
}

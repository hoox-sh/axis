/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Solid store mutators + localStorage persist/hydrate.
 * Guards setActivePlugin, logs, lastRun, and persist round-trip on AXIS key.
 */

import './setup';
import { describe, expect, it, beforeEach } from 'bun:test';
import { reconcile } from 'solid-js';
import {
  store,
  setStore,
  persist,
  flushPersist,
  flushPersistIfPending,
  isPersistPending,
  isPersistQuotaExceeded,
  resetPersistQuotaFlag,
  isQuotaExceededError,
  parsePersistedState,
  loadRawState,
  setActivePlugin,
  appendLog,
  clearLogs,
  notify,
  dismissToast,
  clearToasts,
  hydrateNotifications,
  notificationCategoryFor,
  DEFAULT_NOTIFICATIONS,
  setLastRun,
  setStatus,
  setProfilerEnabled,
  toggleProfilerEnabled,
  setDebugPinsEnabled,
  toggleDebugPinsEnabled,
  loadBars,
  addIndicator,
  removeIndicator,
  toggleIndicator,
  setIndicatorColor,
  setIndicatorPlotWidth,
  setIndicatorPlotLineStyle,
  setIndicatorPlotDisplay,
  setIndicatorPlotVisible,
  setIndicatorSeries,
  addPane,
  removePane,
  resizePane,
  reorderPanes,
  appendBar,
  noteTick,
  recordRunLatency,
  setLive,
  toggleTheme,
  resetUiLayout,
  applyShellLayout,
  setChartGridMode,
  saveChartLayout,
  loadChartLayout,
  saveCustomTheme,
  saveBarColorTheme,
  applyCustomTheme,
  applyBarColorTheme,
  updateBarColorTheme,
  deleteBarColorTheme,
  setChartThemeToken,
  setChartThemePreset,
  resetChartThemeToken,
  resetChartThemeGroup,
  setActiveChartSlot,
  setEditorWidth,
  defaultEditorWidthPx,
  setPanelDock,
  setPanelOpen,
  getPanelChrome,
  setWatchlistWidth,
  setIndicatorWidth,
  setEditorOpen,
  setEditorMode,
  setWatchlistOpen,
  setIndicatorPanelOpen,
  toggleIndicatorPanel,
  addWatchlistSymbol,
  removeWatchlistSymbol,
  setWatchlistRefreshSec,
  hydrateWatchlistState,
  setActiveWatchlist,
  createWatchlist,
  renameWatchlist,
  duplicateWatchlist,
  deleteWatchlist,
  createWatchlistFolder,
  renameWatchlistFolder,
  deleteWatchlistFolder,
  moveWatchlistToFolder,
  moveWatchlist,
  moveWatchlistFolder,
  setWatchlistFolderCollapsed,
  moveWatchlistSymbol,
  moveWatchlistSymbolToList,
  sortWatchlistSymbols,
  clearWatchlistSymbols,
  moveIndicator,
  saveEditorDoc,
  loadEditorDoc,
  setDrawingTool,
  setDrawings,
  setDrawingPrefs,
  clearDrawings,
  deleteSelectedDrawing,
  STORAGE_KEY,
  LEGACY_STORAGE_KEYS,
  EDITOR_DOC_KEY,
  clampHistoryBars,
  HISTORY_BARS_DEFAULT,
  HISTORY_BARS_MIN,
  HISTORY_BARS_MAX,
  isAutoloadEnabled,
} from '../src/store';
import { defaultChartThemeState } from '../src/theme';
import { SAMPLE_BARS, makeBars, sampleBars } from './fixtures/bars';
import { getSlotBars, setSlotBars } from '../src/chart/chart-registry';

function resetStoreBasics() {
  clearLogs();
  clearToasts();
  setStore('notifications', {
    ...DEFAULT_NOTIFICATIONS,
    categories: { ...DEFAULT_NOTIFICATIONS.categories },
  });
  setStore('bars', []);
  setStore('scripts', []);
  setStore('panes', [
    { id: 'price', type: 'price', height: 0, order: 0, visible: true, label: 'Price' },
    { id: 'volume', type: 'volume', height: 120, order: 1, visible: true, label: 'Volume' },
  ]);
  setStore('symbol', 'BTCUSDT');
  setStore('interval', '1d');
  setStore('exchange', 'binance');
  setStore('source', 'binance-rest');
  setStore('engine', 'server');
  setStore('activePlugins', {
    source: 'binance-rest',
    stream: 'binance-ws',
    engine: 'server',
    storage: 'local',
  });
  setStore('live', { active: false, needsRerun: false, lastBarTime: 0, streamId: 'binance-ws' });
  setStore('theme', 'dark');
  setStore('chartTheme', defaultChartThemeState());
  setStore('savedChartThemes', []);
  setStore('savedBarThemes', []);
  setStore('activeSavedThemeId', null);
  setStore('activeBarThemeId', null);
  setStore('editor', { open: true, width: 460, mode: 'docked' });
  setStore('watchlist', {
    open: true,
    width: 200,
    symbols: ['BTCUSDT'],
    refreshSec: 15,
    lists: [{ id: 'wl-main', name: 'Main', symbols: ['BTCUSDT'], folderId: null }],
    folders: [],
    activeId: 'wl-main',
  });
  setStore('status', 'ready');
  setStore('statusMessage', 'Ready.');
  setStore('lastRun', null);
  setStore('lastRunMs', null);
  setStore('resultsFocusId', null);
  setStore('runResults', {});
  setStore('drawingTool', 'cursor');
  setStore('drawings', []);
  setStore('drawingPrefs', {
    color: '#939fff',
    width: 1.5,
    lineStyle: 'solid',
    fillOpacity: 0.15,
    byKind: {},
  });
  setStore('lastValueNamesVisible', true);
  setStore('autoload', true);
  localStorage.removeItem(STORAGE_KEY);
}

beforeEach(() => {
  resetStoreBasics();
  resetPersistQuotaFlag();
});

describe('setActivePlugin', () => {
  it('syncs flat fields for source/engine/stream', () => {
    setActivePlugin('source', 'okx-rest');
    expect(store.source).toBe('okx-rest');
    expect(store.activePlugins.source).toBe('okx-rest');
    expect(store.live.streamId).toBe('okx-ws');

    setActivePlugin('source', 'mock-walk');
    expect(store.source).toBe('binance-rest');
    expect(store.activePlugins.source).toBe('binance-rest');

    setActivePlugin('engine', 'pyodide');
    expect(store.engine).toBe('pyodide');
    expect(store.activePlugins.engine).toBe('pyodide');

    setActivePlugin('stream', 'mock-poll');
    expect(store.live.streamId).toBe('binance-ws');
    expect(store.activePlugins.stream).toBe('binance-ws');

    setActivePlugin('storage', 'cloud');
    expect(store.activePlugins.storage).toBe('cloud');
  });
});

describe('logs and status', () => {
  it('appendLog and clearLogs', () => {
    appendLog('info', 'hello', 'test');
    expect(store.logs.length).toBeGreaterThanOrEqual(1);
    expect(store.logs[store.logs.length - 1].message).toBe('hello');
    clearLogs();
    expect(store.logs).toEqual([]);
  });

  it('setStatus writes message and logs', () => {
    clearLogs();
    setStatus('error', 'boom');
    expect(store.status).toBe('error');
    expect(store.statusMessage).toBe('boom');
    expect(store.logs.some((l) => l.message === 'boom')).toBe(true);
  });
});

describe('toasts and notifications', () => {
  beforeEach(() => {
    clearLogs();
    clearToasts();
    setStore('notifications', {
      ...DEFAULT_NOTIFICATIONS,
      categories: { ...DEFAULT_NOTIFICATIONS.categories },
    });
  });

  it('notify writes a system log and raises a toast', () => {
    notify('ok', 'Run finished', { source: 'run' });
    expect(store.logs.some((l) => l.message === 'Run finished')).toBe(true);
    expect(store.toasts.length).toBe(1);
    expect(store.toasts[0]!.message).toBe('Run finished');
    expect(store.toasts[0]!.source).toBe('run');
  });

  it('appendLog auto-toasts warn/error but not info/ok', () => {
    appendLog('info', 'quiet info', 'system');
    appendLog('ok', 'quiet ok', 'system');
    expect(store.toasts.length).toBe(0);
    appendLog('warn', 'loud warn', 'system');
    appendLog('error', 'loud error', 'system');
    expect(store.toasts.length).toBe(2);
    // logs still record everything
    expect(store.logs.length).toBe(4);
  });

  it('appendLog toast opt-out stays log-only', () => {
    appendLog('error', 'silent boom', 'system', { toast: false });
    expect(store.logs.some((l) => l.message === 'silent boom')).toBe(true);
    expect(store.toasts.length).toBe(0);
  });

  it('collapses a reconnect burst into one log line and does not toast it', () => {
    appendLog('warn', 'Stream reconnecting · attempt 1/8', 'stream', { toast: false });
    appendLog('warn', 'Stream reconnecting · attempt 2/8', 'stream', { toast: false });
    const rows = store.logs.filter((l) => l.message.startsWith('Stream reconnecting'));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.message).toContain('attempt 2/8');
    expect(rows[0]!.count).toBe(2);
    expect(store.toasts.length).toBe(0);
  });

  it('dedupes repeats into ×N and caps visible toasts', () => {
    setStore('notifications', 'dedupeWindowMs', 60000);
    setStore('notifications', 'maxVisible', 2);
    notify('ok', 'same message', { source: 'run' });
    notify('ok', 'same message', { source: 'run' });
    expect(store.toasts.length).toBe(1);
    expect(store.toasts[0]!.count).toBe(2);
    notify('ok', 'second', { source: 'run' });
    notify('ok', 'third', { source: 'run' });
    expect(store.toasts.length).toBe(2);
  });

  it('respects master switch, level floor, and category toggles', () => {
    setStore('notifications', 'enabled', false);
    notify('error', 'muted', { source: 'run' });
    expect(store.toasts.length).toBe(0);
    expect(store.logs.some((l) => l.message === 'muted')).toBe(true);

    setStore('notifications', 'enabled', true);
    setStore('notifications', 'levelMin', 'error');
    notify('ok', 'below floor', { source: 'run' });
    expect(store.toasts.length).toBe(0);

    setStore('notifications', 'levelMin', 'info');
    setStore('notifications', 'categories', 'run', false);
    notify('ok', 'category off', { source: 'run' });
    expect(store.toasts.length).toBe(0);
  });

  it('dismissToast removes one toast, clearToasts removes all', () => {
    notify('ok', 'one', { source: 'run' });
    notify('ok', 'two', { source: 'run' });
    const id = store.toasts[0]!.id;
    dismissToast(id);
    expect(store.toasts.some((t) => t.id === id)).toBe(false);
    clearToasts();
    expect(store.toasts).toEqual([]);
  });

  it('notificationCategoryFor maps sources to categories', () => {
    expect(notificationCategoryFor('run')).toBe('run');
    expect(notificationCategoryFor('stream')).toBe('stream');
    expect(notificationCategoryFor('dsm')).toBe('data');
    expect(notificationCategoryFor('library')).toBe('scripts');
    expect(notificationCategoryFor('settings')).toBe('workspace');
    expect(notificationCategoryFor('nope-unknown')).toBe('system');
  });

  it('hydrateNotifications falls back to defaults on junk', () => {
    const d = hydrateNotifications(undefined);
    expect(d.enabled).toBe(true);
    expect(d.categories.run).toBe(true);
    const junk = hydrateNotifications({ levelMin: 'everything', maxVisible: 99 } as never);
    expect(junk.levelMin).toBe(DEFAULT_NOTIFICATIONS.levelMin);
    expect(junk.maxVisible).toBe(6);
  });

  it('persists notification prefs round-trip', () => {
    setStore('notifications', 'levelMin', 'warn');
    setStore('notifications', 'categories', 'stream', false);
    flushPersist();
    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    const overlay = parsePersistedState(raw!);
    expect(overlay?.notifications?.levelMin).toBe('warn');
    expect(overlay?.notifications?.categories?.stream).toBe(false);
  });

  it('setLastRun captures meta.ms', () => {
    setLastRun({ status: 'success', plots: [], events: [], meta: { ms: 42.5 } }, { focus: true });
    expect(store.lastRunMs).toBe(42.5);
  });
});

describe('profilerEnabled', () => {
  it('setProfilerEnabled and toggleProfilerEnabled', () => {
    setProfilerEnabled(false);
    expect(store.profilerEnabled).toBe(false);
    setProfilerEnabled(true);
    expect(store.profilerEnabled).toBe(true);
    toggleProfilerEnabled();
    expect(store.profilerEnabled).toBe(false);
    toggleProfilerEnabled();
    expect(store.profilerEnabled).toBe(true);
  });

  it('persists profilerEnabled flag', async () => {
    setProfilerEnabled(true);
    flushPersist();
    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!);
    expect(parsed.profilerEnabled).toBe(true);
  });
});

describe('debugPinsEnabled', () => {
  it('setDebugPinsEnabled and toggleDebugPinsEnabled', () => {
    setDebugPinsEnabled(false);
    expect(store.debugPinsEnabled).toBe(false);
    setDebugPinsEnabled(true);
    expect(store.debugPinsEnabled).toBe(true);
    toggleDebugPinsEnabled();
    expect(store.debugPinsEnabled).toBe(false);
    toggleDebugPinsEnabled();
    expect(store.debugPinsEnabled).toBe(true);
  });

  it('persists debugPinsEnabled flag', () => {
    setDebugPinsEnabled(true);
    flushPersist();
    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!).debugPinsEnabled).toBe(true);
  });
});

describe('telemetry', () => {
  it('loadBars bumps chartDataGen without changing on appendBar', () => {
    const g0 = store.chartDataGen;
    loadBars(sampleBars(), 'ETHUSDT', '1h', 'binance');
    expect(store.chartDataGen).toBe(g0 + 1);
    const g1 = store.chartDataGen;
    appendBar({ time: 9_999_999, open: 1, high: 1, low: 1, close: 1 });
    expect(store.chartDataGen).toBe(g1);
  });

  it('noteTick and recordRunLatency update telemetry', () => {
    noteTick(100, 1);
    expect(store.telemetry.lastTick?.price).toBe(100);
    noteTick(101, 2);
    expect(store.telemetry.lastTick?.dir).toBe('up');
    recordRunLatency(55);
    expect(store.telemetry.engine.latencyMs).toBe(55);
    expect(store.telemetry.runLatencySamples.at(-1)).toBe(55);
  });

  it('drops a noteTick for a different symbol', () => {
    setStore('symbol', 'BTCUSDT');
    noteTick(75128, 1, 'BTCUSDT');
    expect(store.telemetry.lastTick?.price).toBe(75128);
    noteTick(3000, 2, 'ETHUSDT');
    expect(store.telemetry.lastTick?.price).toBe(75128);
    expect(store.telemetry.lastTick?.symbol).toBe('BTCUSDT');
  });

  it('loadBars on a new symbol clears lastTick', () => {
    setStore('symbol', 'BTCUSDT');
    noteTick(75128, 1, 'BTCUSDT');
    expect(store.telemetry.lastTick?.price).toBe(75128);
    loadBars(sampleBars(), 'ETHUSDT', '1h', 'binance');
    expect(store.symbol).toBe('ETHUSDT');
    expect(store.telemetry.lastTick).toBeNull();
  });

  it('loadBars on a new interval clears lastTick', () => {
    setStore('symbol', 'BTCUSDT');
    setStore('interval', '1m');
    noteTick(75128, 1, 'BTCUSDT');
    expect(store.telemetry.lastTick?.price).toBe(75128);
    loadBars(sampleBars(), 'BTCUSDT', '1h', 'binance');
    expect(store.interval).toBe('1h');
    expect(store.telemetry.lastTick).toBeNull();
  });
});

describe('bars and indicators', () => {
  it('loadBars sets symbol/interval/exchange', () => {
    loadBars(sampleBars(), 'ETHUSDT', '1h', 'binance');
    expect(store.bars).toHaveLength(SAMPLE_BARS.length);
    expect(store.symbol).toBe('ETHUSDT');
    expect(store.interval).toBe('1h');
  });

  it('appendBar updates same time then appends new', () => {
    loadBars(sampleBars(), 'BTCUSDT', '1d', 'binance');
    const last = store.bars[store.bars.length - 1];
    appendBar({ ...last, close: 999 });
    expect(store.bars[store.bars.length - 1].close).toBe(999);
    expect(store.live.needsRerun).toBe(true);

    appendBar({
      time: last.time + 100,
      open: 1,
      high: 1,
      low: 1,
      close: 1,
      volume: 1,
    });
    expect(store.bars[store.bars.length - 1].time).toBe(last.time + 100);
  });

  it('indicator CRUD', () => {
    const id = addIndicator('RSI', 'plot(1)', 'price', { RSI: { color: '#f00' } });
    expect(store.scripts.some((s) => s.id === id)).toBe(true);
    toggleIndicator(id);
    expect(store.scripts.find((s) => s.id === id)?.visible).toBe(false);
    setIndicatorColor(id, 'RSI', '#0f0');
    expect(store.scripts.find((s) => s.id === id)?.plots.RSI.color).toBe('#0f0');
    // Explicit panel picks carry provenance so re-runs keep them
    expect(store.scripts.find((s) => s.id === id)?.plots.RSI.custom).toBe(true);
    removeIndicator(id);
    expect(store.scripts.some((s) => s.id === id)).toBe(false);
  });

  it('setIndicatorPlotWidth clamps 1-4 and updates plot', () => {
    const id = addIndicator('EMA', 'plot(close)', 'price', {
      EMA: { color: '#f00', custom: true },
    });
    setIndicatorPlotWidth(id, 'EMA', 3);
    expect(store.scripts.find((s) => s.id === id)?.plots.EMA.width).toBe(3);
    // Clamp above 4
    setIndicatorPlotWidth(id, 'EMA', 10);
    expect(store.scripts.find((s) => s.id === id)?.plots.EMA.width).toBe(4);
    // Clamp below 1
    setIndicatorPlotWidth(id, 'EMA', 0);
    expect(store.scripts.find((s) => s.id === id)?.plots.EMA.width).toBe(1);
    // Non-integer rounds
    setIndicatorPlotWidth(id, 'EMA', 2.7);
    expect(store.scripts.find((s) => s.id === id)?.plots.EMA.width).toBe(3);
    // Preserves existing color and custom flag
    const plot = store.scripts.find((s) => s.id === id)?.plots.EMA;
    expect(plot?.color).toBe('#f00');
    expect(plot?.custom).toBe(true);
    removeIndicator(id);
  });

  it('setIndicatorPlotLineStyle sets and clears the panel override', () => {
    const id = addIndicator('EMA', 'plot(close)', 'price', {
      EMA: { color: '#f00', width: 2, custom: true, pine: { linestyle: 'dashed' } },
    });
    setIndicatorPlotLineStyle(id, 'EMA', 'dotted');
    let plot = store.scripts.find((s) => s.id === id)?.plots.EMA;
    expect(plot?.linestyle).toBe('dotted');
    // Pine declaration is kept for the reset hint
    expect(plot?.pine?.linestyle).toBe('dashed');
    // Width/color untouched
    expect(plot?.width).toBe(2);
    expect(plot?.color).toBe('#f00');
    // null clears the override (falls back to Pine)
    setIndicatorPlotLineStyle(id, 'EMA', null);
    plot = store.scripts.find((s) => s.id === id)?.plots.EMA;
    expect(plot?.linestyle).toBeUndefined();
    expect(plot?.pine?.linestyle).toBe('dashed');
    removeIndicator(id);
  });

  it('setIndicatorPlotDisplay stores a mask and clears back to Pine', () => {
    const id = addIndicator('RSI', 'plot(close)', 'price', {
      RSI: { color: '#0f0', custom: true, pine: { display: 15 } },
    });
    // pane | data_window, no price scale
    setIndicatorPlotDisplay(id, 'RSI', 3);
    let plot = store.scripts.find((s) => s.id === id)?.plots.RSI;
    expect(plot?.display).toBe(3);
    expect(plot?.pine?.display).toBe(15);
    // Non-finite is ignored (keeps the previous mask)
    setIndicatorPlotDisplay(id, 'RSI', Number.NaN);
    plot = store.scripts.find((s) => s.id === id)?.plots.RSI;
    expect(plot?.display).toBeUndefined();
    // Negative masks clamp to 0 (hidden)
    setIndicatorPlotDisplay(id, 'RSI', -5);
    plot = store.scripts.find((s) => s.id === id)?.plots.RSI;
    expect(plot?.display).toBe(0);
    setIndicatorPlotDisplay(id, 'RSI', null);
    plot = store.scripts.find((s) => s.id === id)?.plots.RSI;
    expect(plot?.display).toBeUndefined();
    removeIndicator(id);
  });

  it('setIndicatorPlotVisible toggles plot visibility', () => {
    const id = addIndicator('MACD', 'plot(close)', 'price', {
      MACD: { color: '#0f0', width: 2, custom: true },
    });
    // Default visible
    expect(store.scripts.find((s) => s.id === id)?.plots.MACD.visible).toBeUndefined();
    // Hide
    setIndicatorPlotVisible(id, 'MACD', false);
    expect(store.scripts.find((s) => s.id === id)?.plots.MACD.visible).toBe(false);
    // Show
    setIndicatorPlotVisible(id, 'MACD', true);
    expect(store.scripts.find((s) => s.id === id)?.plots.MACD.visible).toBe(true);
    // Preserves existing color and width
    const plot = store.scripts.find((s) => s.id === id)?.plots.MACD;
    expect(plot?.color).toBe('#0f0');
    expect(plot?.width).toBe(2);
    removeIndicator(id);
  });
});

describe('panes', () => {
  it('add/remove/resize/reorder', () => {
    const id = addPane('indicator', 'Ind');
    expect(store.panes.some((p) => p.id === id)).toBe(true);
    resizePane(id, 200);
    expect(store.panes.find((p) => p.id === id)?.height).toBe(200);
    const ids = store.panes.map((p) => p.id).reverse();
    reorderPanes(ids);
    expect(store.panes[0].id).toBe(ids[0]);
    removePane(id);
    expect(store.panes.some((p) => p.id === id)).toBe(false);
  });
});

describe('layout helpers', () => {
  it('clamps widths and toggles editor/watchlist', () => {
    setEditorWidth(100);
    expect(store.editor.width).toBe(100);
    setEditorWidth(0);
    expect(store.editor.width).toBe(1);
    setEditorWidth(99999);
    expect(store.editor.width).toBeLessThanOrEqual(Math.floor(1280 * 0.9));

    setWatchlistWidth(50);
    expect(store.watchlist.width).toBe(50);
    setWatchlistWidth(0);
    expect(store.watchlist.width).toBe(1);
    setIndicatorWidth(50);
    expect(store.indicatorPanel.width).toBe(50);
    setIndicatorWidth(0);
    expect(store.indicatorPanel.width).toBe(1);

    setEditorOpen(false);
    expect(store.editor.open).toBe(false);
    setEditorMode('popout');
    expect(store.editor.mode).toBe('popout');
    expect(store.editor.open).toBe(false);
    setWatchlistOpen(false);
    expect(store.watchlist.open).toBe(false);

    setIndicatorPanelOpen(false);
    expect(store.indicatorPanel.open).toBe(false);
    toggleIndicatorPanel();
    expect(store.indicatorPanel.open).toBe(true);
    toggleIndicatorPanel();
    expect(store.indicatorPanel.open).toBe(false);
  });

  it('watchlist symbols and refresh clamp', () => {
    addWatchlistSymbol('ethusdt');
    expect(store.watchlist.symbols).toContain('ETHUSDT');
    expect(store.watchlist.lists[0]!.symbols).toContain('ETHUSDT');
    addWatchlistSymbol('ETHUSDT'); // no-op duplicate
    removeWatchlistSymbol('ETHUSDT');
    expect(store.watchlist.symbols).not.toContain('ETHUSDT');
    expect(store.watchlist.lists[0]!.symbols).not.toContain('ETHUSDT');

    setWatchlistRefreshSec(1);
    expect(store.watchlist.refreshSec).toBe(5);
    setWatchlistRefreshSec(999);
    expect(store.watchlist.refreshSec).toBe(120);
  });

  it('named watchlists create, switch, rename, duplicate, delete', () => {
    const id = createWatchlist('Alts', ['SOLUSDT']);
    expect(store.watchlist.activeId).toBe(id);
    expect(store.watchlist.symbols).toEqual(['SOLUSDT']);
    expect(store.watchlist.lists.some((l) => l.name === 'Alts')).toBe(true);

    setActiveWatchlist('wl-main');
    expect(store.watchlist.activeId).toBe('wl-main');
    expect(store.watchlist.symbols).toEqual(['BTCUSDT']);

    addWatchlistSymbol('ETHUSDT');
    expect(store.watchlist.lists.find((l) => l.id === 'wl-main')!.symbols).toContain('ETHUSDT');
    expect(store.watchlist.lists.find((l) => l.id === id)!.symbols).toEqual(['SOLUSDT']);

    renameWatchlist(id, 'Solana');
    expect(store.watchlist.lists.find((l) => l.id === id)!.name).toBe('Solana');

    const copyId = duplicateWatchlist(id);
    expect(copyId).toBeTruthy();
    expect(store.watchlist.activeId).toBe(copyId);
    expect(store.watchlist.symbols).toEqual(['SOLUSDT']);

    expect(deleteWatchlist('wl-main')).toBe(true);
    expect(store.watchlist.lists.some((l) => l.id === 'wl-main')).toBe(false);
    expect(deleteWatchlist(store.watchlist.lists[0]!.id)).toBe(true);
    // last list is protected
    expect(deleteWatchlist(store.watchlist.activeId)).toBe(false);
    expect(store.watchlist.lists.length).toBe(1);
  });

  it('watchlist folders group, reorder, and dissolve back to the root', () => {
    const alts = createWatchlist('Alts', ['ETHUSDT']);
    const majors = createWatchlist('Majors', ['BTCUSDT']);
    const folderId = createWatchlistFolder('Crypto');
    expect(store.watchlist.folders.map((f) => f.name)).toContain('Crypto');

    renameWatchlistFolder(folderId, 'Digital');
    expect(store.watchlist.folders.find((f) => f.id === folderId)!.name).toBe('Digital');
    setWatchlistFolderCollapsed(folderId, true);
    expect(store.watchlist.folders.find((f) => f.id === folderId)!.collapsed).toBe(true);

    expect(moveWatchlistToFolder(alts, folderId)).toBe(true);
    expect(moveWatchlistToFolder(majors, folderId)).toBe(true);
    expect(store.watchlist.lists.find((l) => l.id === alts)!.folderId).toBe(folderId);
    expect(store.watchlist.lists.find((l) => l.id === majors)!.folderId).toBe(folderId);

    const before = store.watchlist.lists.map((l) => l.id);
    expect(moveWatchlist(majors, -1)).toBe(true);
    const after = store.watchlist.lists.map((l) => l.id);
    expect(after.indexOf(majors)).toBeLessThan(after.indexOf(alts));
    expect(after).not.toEqual(before);

    // Moving out of the folder does not disturb the root list.
    expect(moveWatchlistToFolder(majors, null)).toBe(true);
    expect(store.watchlist.lists.find((l) => l.id === majors)!.folderId).toBe(null);

    // Deleting a folder keeps its lists and returns them to the root.
    expect(deleteWatchlistFolder(folderId)).toBe(true);
    expect(store.watchlist.folders.some((f) => f.id === folderId)).toBe(false);
    expect(store.watchlist.lists.find((l) => l.id === alts)!.folderId).toBe(null);
    expect(store.watchlist.lists.some((l) => l.id === alts)).toBe(true);

    expect(moveWatchlistToFolder(alts, 'missing')).toBe(false);
  });

  it('watchlist folder order can be changed', () => {
    const a = createWatchlistFolder('A');
    const b = createWatchlistFolder('B');
    const before = store.watchlist.folders.map((f) => f.id);
    expect(moveWatchlistFolder(b, -1)).toBe(true);
    const after = store.watchlist.folders.map((f) => f.id);
    expect(after.indexOf(b)).toBeLessThan(after.indexOf(a));
    expect(after).not.toEqual(before);
    expect(moveWatchlistFolder(a, -1)).toBe(true);
    expect(moveWatchlistFolder(a, -1)).toBe(false);
  });

  it('symbol actions reorder, sort, move between lists, and clear', () => {
    setActiveWatchlist('wl-main');
    addWatchlistSymbol('ETHUSDT');
    addWatchlistSymbol('SOLUSDT');
    expect(store.watchlist.symbols).toEqual(['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);

    expect(moveWatchlistSymbol('SOLUSDT', -1)).toBe(true);
    expect(store.watchlist.symbols).toEqual(['BTCUSDT', 'SOLUSDT', 'ETHUSDT']);
    expect(moveWatchlistSymbol('BTCUSDT', -1)).toBe(false);
    expect(moveWatchlistSymbol('NOPE', 1)).toBe(false);

    sortWatchlistSymbols();
    expect(store.watchlist.symbols).toEqual(['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);

    const target = createWatchlist('Target', []);
    setActiveWatchlist('wl-main');
    expect(moveWatchlistSymbolToList('ETHUSDT', target)).toBe(true);
    expect(store.watchlist.symbols).toEqual(['BTCUSDT', 'SOLUSDT']);
    expect(store.watchlist.lists.find((l) => l.id === target)!.symbols).toEqual(['ETHUSDT']);
    expect(moveWatchlistSymbolToList('ETHUSDT', target)).toBe(false);
    expect(moveWatchlistSymbolToList('BTCUSDT', 'wl-main')).toBe(false);

    clearWatchlistSymbols();
    expect(store.watchlist.symbols).toEqual([]);
    expect(store.watchlist.lists.find((l) => l.id === 'wl-main')!.symbols).toEqual([]);
  });

  it('reorders applied scripts', () => {
    const script = (id: string, name: string) => ({
      id,
      name,
      code: `indicator("${name}")`,
      paneId: 'price',
      visible: true,
      plots: {},
    });
    setStore('scripts', [script('a', 'A'), script('b', 'B'), script('c', 'C')]);
    expect(moveIndicator('a', 1)).toBe(true);
    expect(store.scripts.map((s) => s.id)).toEqual(['b', 'a', 'c']);
    expect(moveIndicator('b', -1)).toBe(false);
    expect(moveIndicator('missing', 1)).toBe(false);
    expect(store.scripts.map((s) => s.id)).toEqual(['b', 'a', 'c']);
  });

  it('hydrates folders and drops invalid list folder ids', () => {
    const hydrated = hydrateWatchlistState({
      activeId: 'a',
      lists: [
        { id: 'a', name: 'A', symbols: ['BTCUSDT'], folderId: 'f1' },
        { id: 'b', name: 'B', symbols: ['ETHUSDT'], folderId: 'missing' },
      ],
      folders: [{ id: 'f1', name: 'F', collapsed: true }],
    });
    expect(hydrated.folders).toEqual([{ id: 'f1', name: 'F', collapsed: true }]);
    expect(hydrated.lists.find((l) => l.id === 'a')!.folderId).toBe('f1');
    expect(hydrated.lists.find((l) => l.id === 'b')!.folderId).toBe(null);
    expect(hydrated.symbols).toEqual(['BTCUSDT']);
  });

  it('theme toggle', () => {
    const before = store.theme;
    toggleTheme();
    expect(store.theme).not.toBe(before);
    toggleTheme();
    expect(store.theme).toBe(before);
  });

  it('resets a single token and a token group without touching peers', () => {
    setChartThemePreset('void-dark');
    setChartThemeToken('chart.bg_color', '#112233');
    setChartThemeToken('bar.up.color', '#abcdef');
    setChartThemeToken('grid.vert', '#101010');
    expect(store.chartTheme.overrides['chart.bg_color']).toBe('#112233');
    expect(store.chartTheme.overrides['bar.up.color']).toBe('#abcdef');
    expect(store.chartTheme.overrides['grid.vert']).toBe('#101010');

    resetChartThemeToken('chart.bg_color');
    expect(store.chartTheme.overrides['chart.bg_color']).toBeUndefined();
    expect(store.chartTheme.overrides['bar.up.color']).toBe('#abcdef');
    expect(store.chartTheme.overrides['grid.vert']).toBe('#101010');

    resetChartThemeGroup('bar');
    expect(store.chartTheme.overrides['bar.up.color']).toBeUndefined();
    expect(store.chartTheme.overrides['grid.vert']).toBe('#101010');

    // No-op when the group is already clean.
    resetChartThemeGroup('bar');
    expect(store.chartTheme.overrides['grid.vert']).toBe('#101010');

    resetChartThemeToken('grid.vert');
    expect(store.chartTheme.presetId).toBe('void-dark');
    expect(Object.keys(store.chartTheme.overrides)).toHaveLength(0);
  });

  it('saves a named theme with a separate bar coloring inside it', () => {
    setChartThemeToken('chart.bg_color', '#112233');
    setChartThemeToken('bar.up.color', '#3ddc97');
    const mint = saveBarColorTheme('Mint');
    const night = saveCustomTheme('Night');
    expect(night.barTheme.refId).toBe(mint.id);
    expect(night.barTheme.name).toBe('Mint');
    expect(night.theme.overrides['chart.bg_color']).toBe('#112233');
    expect(store.activeSavedThemeId).toBe(night.id);
    expect(store.activeBarThemeId).toBe(mint.id);

    setChartThemeToken('bar.up.color', '#abcdef');
    expect(store.activeBarThemeId).toBeNull();
    expect(store.activeSavedThemeId).toBe(night.id);
    expect(store.chartTheme.overrides['chart.bg_color']).toBe('#112233');

    expect(applyCustomTheme(night.id)).toBe(true);
    expect(store.chartTheme.overrides['bar.up.color']).toBe('#3ddc97');
    expect(store.chartTheme.overrides['chart.bg_color']).toBe('#112233');
    expect(store.activeBarThemeId).toBe(mint.id);

    const rose = saveBarColorTheme('Rose');
    expect(store.savedChartThemes.find((theme) => theme.id === night.id)?.barTheme.refId).toBe(
      rose.id,
    );
    const day = saveCustomTheme('Day');
    expect(day.barTheme.refId).toBe(rose.id);

    setChartThemePreset('void-dark');
    expect(store.activeSavedThemeId).toBeNull();
    expect(applyCustomTheme(night.id)).toBe(true);
    setChartThemeToken('bar.down.color', '#111111');
    expect(updateBarColorTheme(rose.id)).toBe(true);
    const nightAfter = store.savedChartThemes.find((theme) => theme.id === night.id);
    const dayAfter = store.savedChartThemes.find((theme) => theme.id === day.id);
    expect(nightAfter?.barTheme.tokens['bar.down.color']).toBe('#111111');
    expect(dayAfter?.barTheme.refId).toBe(rose.id);
    expect(dayAfter?.barTheme.tokens['bar.down.color']).toBe('#111111');

    deleteBarColorTheme(rose.id);
    const detached = store.savedChartThemes.find((theme) => theme.id === night.id);
    expect(detached?.barTheme.refId).toBeNull();
    expect(detached?.barTheme.tokens['bar.down.color']).toBe('#111111');
    expect(store.chartTheme.overrides['chart.bg_color']).toBe('#112233');

    expect(flushPersist()).toBe(true);
    const parsed = parsePersistedState(localStorage.getItem(STORAGE_KEY) || '');
    expect(parsed?.savedChartThemes?.map((theme) => theme.name).sort()).toEqual(['Day', 'Night']);
    expect(parsed?.savedBarThemes?.some((bar) => bar.name === 'Mint')).toBe(true);
    expect(parsed?.savedBarThemes?.some((bar) => bar.name === 'Rose')).toBe(false);
    expect(parsed?.savedChartThemes?.find((theme) => theme.name === 'Night')?.barTheme.name).toBe(
      'Rose',
    );
  });

  it('chart grid mode and saved layouts', () => {
    setChartGridMode('2h');
    expect(store.chartLayout.mode).toBe('2h');
    expect(store.chartLayout.slots.length).toBe(2);
    const second = store.chartLayout.slots[1]!;
    setActiveChartSlot(second.id);
    expect(store.chartLayout.activeId).toBe(second.id);
    expect(store.symbol).toBe(second.symbol);

    const snap = saveChartLayout('Test 2H');
    expect(store.savedLayouts.some((l) => l.id === snap.id)).toBe(true);

    setChartGridMode('1');
    expect(store.chartLayout.slots.length).toBe(1);
    expect(loadChartLayout(snap.id)).toBe(true);
    expect(store.chartLayout.mode).toBe('2h');
    expect(store.chartLayout.slots.length).toBe(2);
  });

  it('focusing a slot restores its own cached bars into the active plane', () => {
    setChartGridMode('2h');
    const slotA = store.chartLayout.slots[0]!;
    const slotB = store.chartLayout.slots[1]!;

    // Slot A active: load BTC history (mirrors into slot A runtime)
    setActiveChartSlot(slotA.id);
    const btc = makeBars(6, 1_700_000_000, 86_400);
    loadBars(btc, 'BTCUSDT', '1d', 'binance');
    expect(getSlotBars(slotA.id)).toBe(btc);

    // Slot B has its own cached history (e.g. loaded earlier in the session)
    const eth = makeBars(9, 1_700_100_000, 3_600);
    setSlotBars(slotB.id, eth, true);

    // Focus slot B — Run/indicators must evaluate THIS slot's data
    const genBefore = store.chartDataGen;
    setActiveChartSlot(slotB.id);
    expect(store.chartLayout.activeId).toBe(slotB.id);
    expect(store.symbol).toBe(slotB.symbol || 'ETHUSDT');
    expect(store.bars).toBe(eth);
    expect(store.bars.length).toBe(9);
    expect(store.chartDataGen).toBe(genBefore + 1);

    // Switching back restores slot A's history
    setActiveChartSlot(slotA.id);
    expect(store.bars).toBe(btc);
  });

  it('rapid slot switches do not leave stale bars in the active plane', async () => {
    setChartGridMode('2h');
    const slotA = store.chartLayout.slots[0]!;
    const slotB = store.chartLayout.slots[1]!;

    setActiveChartSlot(slotA.id);
    const btc = makeBars(6, 1_700_000_000, 86_400);
    loadBars(btc, 'BTCUSDT', '1d', 'binance');

    const eth = makeBars(9, 1_700_100_000, 3_600);
    setSlotBars(slotB.id, eth, true);

    // Rapid A → B → A — the last write must win after async refresh settles
    setActiveChartSlot(slotB.id);
    setActiveChartSlot(slotA.id);

    // Allow refreshAfterSlotBarsRestore rAF callbacks to fire. Poll for
    // the condition — a fixed sleep flakes under full-suite CPU load.
    const deadline = Date.now() + 2000;
    while (store.bars !== btc && Date.now() < deadline) {
      await new Promise<void>((r) => setTimeout(r, 10));
    }

    expect(store.bars).toBe(btc);
    expect(store.symbol).toBe('BTCUSDT');
    expect(store.chartLayout.activeId).toBe(slotA.id);
  });

  it('resetUiLayout restores docks and scale without clearing market data', () => {
    setStore('symbol', 'ETHUSDT');
    setStore('uiScale', 1.2);
    setStore('editor', 'width', 320);
    setPanelDock('editor', 'left');
    setPanelOpen('layers', true);
    setPanelDock('layers', 'left');
    setStore('watchlist', 'symbols', ['BTCUSDT', 'CUSTOMUSDT']);

    resetUiLayout();

    expect(store.symbol).toBe('ETHUSDT');
    expect(store.uiScale).toBe(1);
    expect(store.editor.open).toBe(false);
    expect(store.watchlist.open).toBe(false);
    expect(store.panelChrome.logs.open).toBe(false);
    expect(store.panelChrome.statusbar.open).toBe(true);
    expect(store.editor.width).toBe(defaultEditorWidthPx());
    expect(store.editor.mode).toBe('docked');
    expect(getPanelChrome('editor').dock).toBe('right');
    expect(getPanelChrome('watchlist').dock).toBe('left');
    expect(getPanelChrome('layers').open).toBe(false);
    expect(store.watchlist.symbols).toContain('CUSTOMUSDT');
    expect(store.drawingTool).toBe('cursor');
  });

  it('applyShellLayout opens the operator docks and trader closes them', () => {
    applyShellLayout('operator');
    expect(store.editor.open).toBe(true);
    expect(store.watchlist.open).toBe(true);
    expect(store.panelChrome.logs.open).toBe(true);
    applyShellLayout('trader');
    expect(store.editor.open).toBe(false);
    expect(store.watchlist.open).toBe(false);
    expect(store.panelChrome.logs.open).toBe(false);
    expect(store.panelChrome.statusbar.open).toBe(true);
  });

  it('setLive', () => {
    setLive(true);
    expect(store.live.active).toBe(true);
  });
});

describe('autoload', () => {
  it('defaults true; hydrate false stays false; persist payload includes autoload', () => {
    expect(store.autoload).toBe(true);
    expect(isAutoloadEnabled()).toBe(true);
    const missing = parsePersistedState(JSON.stringify({ symbol: 'BTCUSDT' }));
    expect(missing?.autoload).toBe(true);
    const off = parsePersistedState(JSON.stringify({ autoload: false }));
    expect(off?.autoload).toBe(false);

    setStore('autoload', false);
    expect(isAutoloadEnabled()).toBe(false);
    expect(flushPersist()).toBe(true);
    const bag = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { autoload?: boolean };
    expect(bag.autoload).toBe(false);

    setStore('autoload', true);
    expect(isAutoloadEnabled()).toBe(true);
    expect(flushPersist()).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).autoload).toBe(true);
  });
});

describe('historyBars', () => {
  it('clampHistoryBars enforces bounds', () => {
    expect(clampHistoryBars(undefined)).toBe(HISTORY_BARS_DEFAULT);
    expect(clampHistoryBars(10)).toBe(HISTORY_BARS_MIN);
    expect(clampHistoryBars(999_999)).toBe(HISTORY_BARS_MAX);
    expect(clampHistoryBars(750.6)).toBe(751);
  });

  it('persists historyBars', () => {
    setStore('historyBars', clampHistoryBars(1000));
    flushPersist();
    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!);
    expect(parsed.historyBars).toBe(1000);
  });
});

describe('editor doc + drawings', () => {
  it('save/load editor doc', () => {
    saveEditorDoc('plot(close)');
    expect(loadEditorDoc()).toBe('plot(close)');
    expect(localStorage.getItem(EDITOR_DOC_KEY)).toBe('plot(close)');
  });

  it('drawings set/clear/delete', () => {
    setDrawingTool('trend');
    expect(store.drawingTool).toBe('trend');
    const d = [{ id: 'd1' }] as never[];
    setDrawings(d);
    expect(store.drawings).toHaveLength(1);
    deleteSelectedDrawing([]);
    expect(store.drawings).toEqual([]);
    setDrawings(d);
    clearDrawings();
    expect(store.drawings).toEqual([]);
  });

  it('setDrawingPrefs deep-merges byKind per tool', () => {
    setDrawingPrefs({ color: '#ffffff', byKind: { trend: { extendRight: true } } });
    setDrawingPrefs({ byKind: { fib: { reverse: true }, trend: { extendLeft: true } } });
    expect(store.drawingPrefs.color).toBe('#ffffff');
    expect(store.drawingPrefs.byKind?.trend?.extendRight).toBe(true);
    expect(store.drawingPrefs.byKind?.trend?.extendLeft).toBe(true);
    expect(store.drawingPrefs.byKind?.fib?.reverse).toBe(true);
  });
});

describe('persist', () => {
  it('writes AXIS key without bars/logs/lastRun', async () => {
    loadBars(makeBars(3), 'BTCUSDT', '1d', 'binance');
    appendLog('info', 'x');
    setLastRun({ status: 'success', plots: [], events: [] }, { focus: true });
    setStore('symbol', 'SOLUSDT');
    persist();
    await new Promise((r) => setTimeout(r, 250));
    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!);
    expect(parsed.symbol).toBe('SOLUSDT');
    expect(parsed.bars).toBeUndefined();
    expect(parsed.logs).toBeUndefined();
    expect(parsed.lastRun).toBeUndefined();
  });

  it('never persists bars, lastRun, logs, indicatorSeries, chartDataGen, selectedDrawingId', () => {
    loadBars(makeBars(5), 'BTCUSDT', '1d', 'binance');
    appendLog('error', 'ephemeral log');
    setLastRun({ status: 'success', plots: [{ name: 'x' }], events: [] }, { focus: true });
    setIndicatorSeries('ind1', {
      name: 'RSI',
      series: { RSI: [1, 2, 3] },
    });
    setStore('selectedDrawingId', 'draw-1');
    setStore('chartDataGen', 99);
    setStore('crosshair', { time: 123, barIndex: 4 });
    setStore('scriptSettings', { open: true, indicatorId: 'ind1' });

    expect(flushPersist()).toBe(true);
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY)!);

    expect(parsed.bars).toBeUndefined();
    expect(parsed.lastRun).toBeUndefined();
    expect(parsed.logs).toBeUndefined();
    expect(parsed.indicatorSeries).toBeUndefined();
    expect(parsed.chartDataGen).toBeUndefined();
    expect(parsed.selectedDrawingId).toBeUndefined();
    expect(parsed.crosshair).toBeUndefined();
    expect(parsed.scriptSettings).toBeUndefined();
    // Only the share-on-error pref persists from telemetry — no hud layout
    // slice, no planes.
    expect(parsed.telemetry?.source).toBeUndefined();
    expect(parsed.telemetry?.hud).toBeUndefined();
    expect(parsed.telemetry?.shareOnError).toBe(false);
    // In-memory still holds ephemeral data
    expect(store.bars.length).toBe(5);
    expect(store.logs.length).toBeGreaterThan(0);
    expect(store.lastRun).toBeTruthy();
  });

  it('flushPersist writes immediately (settings save path)', () => {
    setStore('endpoint', 'http://127.0.0.1:5002');
    setStore('interval', '15m');
    setStore('uiScale', 1.15);
    setStore('live', 'rerunOn', 'bar-close');
    setStore(
      'pluginsConfig',
      'engine:server',
      reconcile({
        endpoint: 'http://127.0.0.1:5002',
        mode: 'compile',
        preferWs: true,
      }),
    );
    expect(flushPersist()).toBe(true);
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(parsed.endpoint).toBe('http://127.0.0.1:5002');
    expect(parsed.interval).toBe('15m');
    expect(parsed.uiScale).toBe(1.15);
    expect(parsed.live.rerunOn).toBe('bar-close');
    expect(parsed.pluginsConfig['engine:server']).toEqual({
      endpoint: 'http://127.0.0.1:5002',
      mode: 'compile',
      preferWs: true,
    });
  });

  it('settings-like batch keeps mode when overwriting engine config', () => {
    setStore('pluginsConfig', 'engine:server', {
      endpoint: 'http://old:5002',
      mode: 'interpret',
      preferWs: false,
      stale: true,
    });
    // Mimic SettingsDialog: snapshot then write mode=compile via reconcile replace
    const nextMode = 'compile';
    const nextEndpoint = 'http://127.0.0.1:5002';
    setStore('endpoint', nextEndpoint);
    setStore(
      'pluginsConfig',
      'engine:server',
      reconcile({
        endpoint: nextEndpoint,
        mode: nextMode,
        preferWs: true,
      }),
    );
    flushPersist();
    const cfg = store.pluginsConfig['engine:server'];
    expect(cfg.mode).toBe('compile');
    expect(cfg.endpoint).toBe('http://127.0.0.1:5002');
    expect(cfg.preferWs).toBe(true);
    expect(cfg.stale).toBeUndefined();
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(parsed.pluginsConfig['engine:server'].mode).toBe('compile');
  });

  it('flushPersistIfPending only writes when debounce is pending', async () => {
    setStore('symbol', 'PENDING1');
    expect(isPersistPending()).toBe(false);
    expect(flushPersistIfPending()).toBe(false);

    persist();
    expect(isPersistPending()).toBe(true);
    expect(flushPersistIfPending()).toBe(true);
    expect(isPersistPending()).toBe(false);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).symbol).toBe('PENDING1');

    // Second call with nothing pending is a no-op
    setStore('symbol', 'PENDING2');
    expect(flushPersistIfPending()).toBe(false);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).symbol).toBe('PENDING1');
  });
});

describe('parsePersistedState / corrupt hydrate', () => {
  it('returns null on corrupt JSON without throwing', () => {
    expect(() => parsePersistedState('{not json')).not.toThrow();
    expect(parsePersistedState('{not json')).toBeNull();
    expect(parsePersistedState('')).toBeNull();
    expect(parsePersistedState('null')).toBeNull();
    expect(parsePersistedState('[]')).toBeNull();
    expect(parsePersistedState('"string"')).toBeNull();
    expect(parsePersistedState('42')).toBeNull();
  });

  it('strips ephemeral fields even if present in the blob', () => {
    const raw = JSON.stringify({
      symbol: 'ETHUSDT',
      bars: [{ time: 1, open: 1, high: 1, low: 1, close: 1 }],
      lastRun: { status: 'success' },
      logs: [{ id: '1', message: 'x' }],
      live: { active: true, streamId: 'mock-poll' },
      selectedDrawingId: 'd1',
      indicatorSeries: { a: {} },
      chartDataGen: 9,
      telemetry: {
        source: { id: 'x', state: 'open' },
        hud: { compact: true, overlay: false },
      },
    });
    const overlay = parsePersistedState(raw);
    expect(overlay).toBeTruthy();
    expect(overlay!.symbol).toBe('ETHUSDT');
    expect(overlay!.bars).toEqual([]);
    expect(overlay!.lastRun).toBeNull();
    expect(overlay!.logs).toEqual([]);
    expect(overlay!.live?.active).toBe(false);
    expect(overlay!.live?.streamId).toBe('binance-ws');
    expect(overlay!.selectedDrawingId).toBeNull();
    expect(overlay!.indicatorSeries).toEqual({});
    expect(overlay!.chartDataGen).toBe(0);
    // Stale hud prefs from an older payload are ignored, not restored.
    expect((overlay!.telemetry as Record<string, unknown>)['hud']).toBeUndefined();
    expect(overlay!.telemetry?.shareOnError).toBe(false);
    // Full plane telemetry is not restored from disk
    expect(overlay!.telemetry?.source?.state).not.toBe('open');
  });

  it('loadRawState write-forwards v2 → v1', () => {
    localStorage.removeItem(STORAGE_KEY);
    const legacyKey = LEGACY_STORAGE_KEYS[0];
    const blob = JSON.stringify({ symbol: 'DOGEUSDT', engine: 'pyodide' });
    localStorage.setItem(legacyKey, blob);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    const raw = loadRawState();
    expect(raw).toBe(blob);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(blob);
  });

  it('parsePersistedState accepts a v2-shaped payload', () => {
    const overlay = parsePersistedState(
      JSON.stringify({
        symbol: 'SOLUSDT',
        interval: '4h',
        engine: 'pyodide',
        activePlugins: { engine: 'pyodide', source: 'mock-walk' },
      }),
    );
    expect(overlay?.symbol).toBe('SOLUSDT');
    expect(overlay?.interval).toBe('4h');
    expect(overlay?.activePlugins?.engine).toBe('pyodide');
    expect(overlay?.engine).toBe('pyodide');
  });

  it('hydrateWatchlistState migrates a legacy symbols-only payload', () => {
    const legacy = hydrateWatchlistState({
      open: true,
      width: 240,
      symbols: ['btcusdt', 'ETHUSDT', 'BTCUSDT'],
      refreshSec: 9,
    });
    expect(legacy.lists.length).toBe(1);
    expect(legacy.lists[0]!.name).toBe('Main');
    expect(legacy.symbols).toEqual(['BTCUSDT', 'ETHUSDT']);
    expect(legacy.activeId).toBe(legacy.lists[0]!.id);
    expect(legacy.refreshSec).toBe(9);
  });

  it('hydrateWatchlistState restores named lists and activeId', () => {
    const next = hydrateWatchlistState({
      lists: [
        { id: 'a', name: 'Majors', symbols: ['BTCUSDT'] },
        { id: 'b', name: 'Alts', symbols: ['SOLUSDT', 'ADAUSDT'] },
      ],
      activeId: 'b',
    });
    expect(next.activeId).toBe('b');
    expect(next.symbols).toEqual(['SOLUSDT', 'ADAUSDT']);
    expect(next.lists.map((l) => l.name)).toEqual(['Majors', 'Alts']);
  });

  it('parsePersistedState keeps named watchlists', () => {
    const overlay = parsePersistedState(
      JSON.stringify({
        watchlist: {
          lists: [{ id: 'x', name: 'Bag', symbols: ['LINKUSDT'] }],
          activeId: 'x',
        },
      }),
    );
    expect(overlay?.watchlist?.activeId).toBe('x');
    expect(overlay?.watchlist?.symbols).toEqual(['LINKUSDT']);
    expect(overlay?.watchlist?.lists[0]?.name).toBe('Bag');
  });

  it('parsePersistedState keeps lastValueNamesVisible false; missing key defaults true', () => {
    const off = parsePersistedState(JSON.stringify({ lastValueNamesVisible: false }));
    expect(off?.lastValueNamesVisible).toBe(false);
    const missing = parsePersistedState(JSON.stringify({ symbol: 'BTCUSDT' }));
    expect(missing?.lastValueNamesVisible).toBe(true);
    setStore('lastValueNamesVisible', false);
    expect(flushPersist()).toBe(true);
    const bag = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as {
      lastValueNamesVisible?: boolean;
    };
    expect(bag.lastValueNamesVisible).toBe(false);
    setStore('lastValueNamesVisible', true);
  });
});

describe('QuotaExceededError handling', () => {
  it('isQuotaExceededError recognizes common shapes', () => {
    expect(isQuotaExceededError(null)).toBe(false);
    expect(isQuotaExceededError({ name: 'QuotaExceededError' })).toBe(true);
    expect(isQuotaExceededError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' })).toBe(true);
    expect(isQuotaExceededError({ code: 22 })).toBe(true);
    expect(isQuotaExceededError({ code: 1014 })).toBe(true);
    expect(isQuotaExceededError({ message: 'Quota exceeded' })).toBe(true);
    expect(isQuotaExceededError({ name: 'TypeError' })).toBe(false);
  });

  it('flushPersist returns false and never throws when setItem always fails', () => {
    const orig = localStorage.setItem.bind(localStorage);
    localStorage.setItem = () => {
      const err = new DOMException('quota', 'QuotaExceededError');
      throw err;
    };
    try {
      setStore('symbol', 'QUOTA1');
      expect(() => flushPersist()).not.toThrow();
      expect(flushPersist()).toBe(false);
      expect(isPersistQuotaExceeded()).toBe(true);
      // App state still works in memory
      expect(store.symbol).toBe('QUOTA1');
    } finally {
      localStorage.setItem = orig;
    }
  });

  it('flushPersist retries slim payload after quota on full write', () => {
    const orig = localStorage.setItem.bind(localStorage);
    let calls = 0;
    localStorage.setItem = (key: string, value: string) => {
      calls++;
      // Fail full payloads that include drawings; allow slim (empty drawings)
      if (calls <= 2) {
        // 1st full + 2nd full after legacy cleanup
        const err = new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        throw err;
      }
      orig(key, value);
    };
    try {
      setDrawings([{ id: 'd-heavy' }] as never[]);
      setStore('symbol', 'SLIMOK');
      const ok = flushPersist();
      expect(ok).toBe(true);
      expect(isPersistQuotaExceeded()).toBe(true);
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
      expect(parsed.symbol).toBe('SLIMOK');
      expect(parsed.drawings).toEqual([]);
      // In-memory drawings preserved
      expect(store.drawings).toHaveLength(1);
    } finally {
      localStorage.setItem = orig;
    }
  });

  it('parsePersistedState strips ephemeral fields even with nested objects', () => {
    const raw = JSON.stringify({
      symbol: 'ETHUSDT',
      bars: [{ time: 1, open: 1, high: 1, low: 1, close: 1 }],
      lastRun: { status: 'success', plots: [{ name: 'x' }], events: [] },
      logs: [{ id: '1', message: 'x' }],
      live: { active: true, streamId: 'mock-poll' },
      selectedDrawingId: 'd1',
      indicatorSeries: { a: {} },
      chartDataGen: 9,
      telemetry: {
        source: { id: 'x', state: 'open' },
        hud: { compact: true, overlay: false },
      },
    });
    const overlay = parsePersistedState(raw);
    expect(overlay).toBeTruthy();
    expect(overlay!.symbol).toBe('ETHUSDT');
    expect(overlay!.bars).toEqual([]);
    expect(overlay!.lastRun).toBeNull();
    expect(overlay!.logs).toEqual([]);
    expect(overlay!.live?.active).toBe(false);
    expect(overlay!.live?.streamId).toBe('binance-ws');
    expect(overlay!.selectedDrawingId).toBeNull();
    expect(overlay!.indicatorSeries).toEqual({});
    expect(overlay!.chartDataGen).toBe(0);
    // Stale hud prefs from an older payload are ignored, not restored.
    expect((overlay!.telemetry as Record<string, unknown>)['hud']).toBeUndefined();
    expect(overlay!.telemetry?.shareOnError).toBe(false);
    expect(overlay!.telemetry?.source?.state).not.toBe('open');
  });

  it('QuotaExceededError handles DOMException with code 22', () => {
    expect(isQuotaExceededError({ code: 22 })).toBe(true);
    expect(isQuotaExceededError({ code: 1014 })).toBe(true);
    expect(isQuotaExceededError({ name: 'QuotaExceededError', code: 22 })).toBe(true);
  });
});

describe('setActivePlugin edge cases', () => {
  it('sets all flat fields correctly', () => {
    setActivePlugin('source', 'binance-rest');
    setActivePlugin('engine', 'pyodide');
    setActivePlugin('stream', 'binance-ws');
    setActivePlugin('storage', 'cloud');
    expect(store.source).toBe('binance-rest');
    expect(store.engine).toBe('pyodide');
    expect(store.live.streamId).toBe('binance-ws');
    expect(store.activePlugins.storage).toBe('cloud');
  });

  it('clears fields when called with empty strings', () => {
    setActivePlugin('source', '');
    setActivePlugin('engine', '');
    setActivePlugin('stream', '');
    setActivePlugin('storage', '');
    expect(store.source).toBe('');
    expect(store.engine).toBe('');
    expect(store.live.streamId).toBe('');
    expect(store.activePlugins.storage).toBe('');
  });
});

describe('loadBars edge cases', () => {
  it('handles empty bars array', () => {
    loadBars([], 'TEST', '1d', 'binance');
    expect(store.bars).toEqual([]);
    expect(store.symbol).toBe('TEST');
  });

  it('handles single bar', () => {
    loadBars([{ time: 1, open: 1, high: 1, low: 1, close: 1 }], 'TEST', '1d', 'binance');
    expect(store.bars).toHaveLength(1);
    expect(store.bars[0].close).toBe(1);
  });
});

describe('addIndicator / removeIndicator edge cases', () => {
  it('addIndicator with valid plot config', () => {
    const id = addIndicator('RSI', 'plot(close)', 'price', { RSI: { color: '#f00' } });
    expect(store.scripts.some((s) => s.id === id)).toBe(true);
    expect(store.scripts.find((s) => s.id === id)?.plots.RSI.color).toBe('#f00');
  });

  it('removeIndicator non-existent id is a no-op', () => {
    removeIndicator('non-existent-id');
    expect(store.scripts.length).toBe(0);
  });
});

describe('pineTablesLocation (September 2026 bottom tables)', () => {
  it('hydrates only chart/bottom values', async () => {
    const { hydratePineTablesLocation } = await import('../src/store/index');
    expect(
      hydratePineTablesLocation({ a: 'bottom', b: 'chart', c: 'elsewhere', '': 'bottom' }),
    ).toEqual({
      a: 'bottom',
      b: 'chart',
    });
    expect(hydratePineTablesLocation(null)).toEqual({});
  });

  it('moves tables to bottom and back, then drops on remove', async () => {
    const mod = await import('../src/store/index');
    const id = mod.addIndicator('Tbl', 'indicator("t")', 'price', {});
    expect(mod.isPineTablesInBottom(id)).toBe(false);
    mod.setPineTablesLocation(id, 'bottom', { openPanel: false });
    expect(mod.isPineTablesInBottom(id)).toBe(true);
    expect(mod.store.pineTablesLocation[id]).toBe('bottom');
    mod.setPineTablesLocation(id, 'chart', { openPanel: false });
    expect(mod.isPineTablesInBottom(id)).toBe(false);
    expect(id in mod.store.pineTablesLocation).toBe(false);
    mod.setPineTablesLocation(id, 'bottom', { openPanel: false });
    mod.removeIndicator(id);
    expect(id in mod.store.pineTablesLocation).toBe(false);
  });

  it('persists pineTablesLocation round-trip', () => {
    const mod2 = { pineTablesLocation: { s1: 'bottom' } };
    const overlay = parsePersistedState(JSON.stringify({ ...mod2, scripts: [] }));
    expect(overlay?.pineTablesLocation).toEqual({ s1: 'bottom' });
  });
});

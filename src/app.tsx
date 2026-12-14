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
 * Main AXIS product shell (Solid root when not in editor-popout view).
 *
 * ## Layout
 * Topbar → flex row (left dock | chart | right dock) → bottom dock → system
 * logs → status bar. Dock columns are portal hosts: open panels stack
 * **one below the other** on the same side. Overlay: studio pages
 * (Runtime, Wire, Settings, Workers, Plugins), script settings,
 * command palette (⌘K), panel drag ghost.
 *
 * ## Boot (`onMount`)
 * - Theme + UI scale; restore dynamic plugins; optional default symbol load
 * - Prefetch / idle-warm Pyodide assets
 * - Subscribe to editor-bridge (popout run/doc/reattach) and panel window bridge
 *
 * ## Drag-and-drop
 * Dropping `.pyne` / `.pine` / `.pinescript` files anywhere on the shell saves
 * them to the active script library and opens the first file in the editor.
 *
 * Built-ins register at module load (`registerBuiltins`) before first paint.
 */

import {
  type Component,
  createSignal,
  Show,
  Errored,
  lazy,
  createTrackedEffect,
  onSettled,
} from 'solid-js';
import { Topbar } from './ui/Topbar';
import { StatusBar } from './ui/StatusBar';
import { ShortcutHub } from './ui/shortcuts/Hub';
import { ShortcutFeedback } from './ui/shortcuts/Feedback';
import { ChartWorkspace } from './chart/ChartWorkspace';
import { IndicatorPanel } from './indicators/IndicatorPanel';
import type { SettingsTabId, StudioPageId } from './ui/studio';
import { isSettingsTabId } from './ui/studio';
import { createStudioRouter, OPEN_STUDIO_EVENT } from './ui/studio/open-studio';
import { CachedDatasetsModal } from './ui/CachedDatasetsModal';
import { cachedDatasetsOpen, closeCachedDatasets } from './ui/datasets-open';
import { SystemLogs } from './ui/SystemLogs';
import { AgentPanel } from './ui/AgentPanel';
import { errorFallback } from './ui/ErrorFallback';
import { ErrorShareToast } from './ui/ErrorShareToast';
import { Toasts } from './ui/Toasts';
import { CurrentPriceCard } from './ui/extras/CurrentPriceCard';
import { FullscreenAlert } from './ui/extras/FullscreenAlert';
import { UpdateBanner } from './ui/UpdateBanner';
import { reportUiError } from './ui/boot-errors';
import { registerBuiltins } from './plugins/bootstrap';
import { restoreInstalledPlugins } from './plugins/loader';

// Heavy / rarely-open UI — split out of the first paint graph
const EditorPane = lazy(() =>
  import('./editor/EditorPane').then((m) => ({ default: m.EditorPane })),
);
const StudioHost = lazy(() =>
  import('./ui/studio/StudioHost').then((m) => ({ default: m.StudioHost })),
);
const ScriptSettingsModal = lazy(() =>
  import('./ui/ScriptSettingsModal').then((m) => ({ default: m.ScriptSettingsModal })),
);
const AlertsPanel = lazy(() =>
  import('./ui/AlertsPanel').then((m) => ({ default: m.AlertsPanel })),
);
const LibraryPanel = lazy(() =>
  import('./ui/ScriptLibraryPanel').then((m) => ({ default: m.LibraryPanel })),
);
const DataSourceManagerPanel = lazy(() =>
  import('./ui/DataSourceManagerPanel').then((m) => ({ default: m.DataSourceManagerPanel })),
);
const OnChainPanel = lazy(() =>
  import('./ui/OnChainPanel').then((m) => ({ default: m.OnChainPanel })),
);
const CommandPalette = lazy(() =>
  import('./ui/CommandPalette').then((m) => ({ default: m.CommandPalette })),
);
const AboutModal = lazy(() => import('./ui/AboutModal').then((m) => ({ default: m.AboutModal })));
// Venue Manager modal — open state lives in ui/venue-manager-signals so the
// Topbar / Settings entries and the first-run auto-open share one instance.
// The checker chunk (venue-checker + sources catalog) loads with the modal.
const VenueManagerPanel = lazy(() =>
  import('./ui/VenueManagerPanel').then((m) => ({ default: m.VenueManagerPanel })),
);
// Watchlist is a dock panel with its own quote lifecycle: nothing to run while closed.
const Watchlist = lazy(() => import('./ui/Watchlist').then((m) => ({ default: m.Watchlist })));
// Dock panels render nothing while closed — load them when they open.
const LayerPanel = lazy(() => import('./ui/LayerPanel').then((m) => ({ default: m.LayerPanel })));
const DataViewPanel = lazy(() =>
  import('./ui/DataViewPanel').then((m) => ({ default: m.DataViewPanel })),
);
const TablesPanel = lazy(() =>
  import('./ui/TablesPanel').then((m) => ({ default: m.TablesPanel })),
);
const QuotePanel = lazy(() => import('./ui/QuotePanel').then((m) => ({ default: m.QuotePanel })));
const TimePanel = lazy(() => import('./ui/TimePanel').then((m) => ({ default: m.TimePanel })));
const PricePanel = lazy(() => import('./ui/PricePanel').then((m) => ({ default: m.PricePanel })));
// Results is a full studio overlay: only needed after a run opens it.
const ResultsModal = lazy(() =>
  import('./ui/ResultsModal').then((m) => ({ default: m.ResultsModal })),
);

// Ensure built-in source/stream/engine plugins are registered before first paint.
registerBuiltins();
import { installUiEffects } from './ui/effects';
import { installResultsTabRelay } from './ui/results/tab-request';
import {
  store,
  setEditorOpen,
  setEditorMode,
  setWatchlistOpen,
  saveEditorDoc,
  appendLog,
  applyUiScale,
  setStatus,
  isAutoloadEnabled,
  isPanelOpen,
} from './store';
import { PanelDragOverlay, installPanelWindowBridge } from './ui/panels/FloatableShell';
import { ChartOverlayHost, DockColumn, FloatRoot } from './ui/panels/DockColumn';
import { PanelBoundary } from './ui/panels/PanelBoundary';
import { MobileHeader, MobileTabBar, MobileOverlays } from './ui/mobile/MobileShell';
import './ui/shell-chrome.css';
import { isPhoneViewport } from './ui/responsive';
import {
  bridgeSubscribe,
  bridgePublish,
  writeSharedDoc,
  readSharedDoc,
} from './editor/editor-bridge';
import { loadSymbolData } from './data/load-symbol';
import { prefetchPyodideAssets, preloadPyodide } from './engines/catalog';
import { filterPyneFiles } from './storage/import-pyne-files';
import { importAndOpenPyneFiles } from './storage/import-pyne-open';
import { isTauriShell } from './desktop/is-tauri';
import { applyThemeToDocument } from './theme';
import { formatChartTitle } from './ui/document-title';
import { priceView } from './market/price-object';
import { barPlane } from './stores/bars';
import { installPresentationControls, setPresentationRoot } from './ui/presentation';
import { StorageChangePrompt } from './ui/StorageChangePrompt';
import { startMcpHost } from './mcp';
import { engineFamilyForText } from './plugins/engine-family';
import { cleanupCollector } from './store/cleanup-collector';

/** Primary charting workspace component mounted by `index.tsx`. */
export const App: Component = (): JSX.Element => {
  const studio = createStudioRouter();
  const studioPage = studio.page;
  const [settingsTab, setSettingsTab] = createSignal<SettingsTabId>('general');
  const openStudio = (page: StudioPageId) => {
    studio.open(page);
  };
  const openStudioHome = () => openStudio('settings');
  const openSettings = (tab: SettingsTabId = 'general') => {
    setSettingsTab(tab);
    openStudio('settings');
  };
  /** Shared props for the mobile chrome (header / tab bar / overlays). */
  const mobileChrome = () => ({
    onOpenStudio: openStudioHome,
    onOpenStudioPage: (page: StudioPageId) => openStudio(page),
    studioOpen: () => studioPage() !== null,
    editorRef,
  });
  const [catalogTick, setCatalogTick] = createSignal(0);
  /** File drag-over highlight for .pine drop-to-library. */
  const [pineDropActive, setPineDropActive] = createSignal(false);

  // Shared mutable ref — PyneEditor / TabbedEditor populate on mount
  const editorRef: {
    getDoc: () => string;
    setDoc?: (doc: string) => void;
    loadLibraryDoc?: (doc: string, name?: string, libraryId?: string) => void;
    loadLibraryDocs?: (docs: Array<{ content: string; name?: string; libraryId?: string }>) => void;
    isUnsaved?: () => boolean;
    ensureSavedForRun?: () => Promise<{ ok: boolean; doc: string }>;
  } = {
    getDoc: () => '',
  };

  // Tab title tracks the last close (live path-updates included).
  // Read from the narrow bar plane instead of the full store.bars array so
  // the effect only re-runs on tip/length changes, not every store mutation.
  let pendingTitle = '';
  let titleRaf = 0;
  const flushTitle = () => {
    titleRaf = 0;
    if (typeof document !== 'undefined' && document.title !== pendingTitle) {
      document.title = pendingTitle;
    }
  };
  createTrackedEffect(() => {
    // One price object feeds the title, the HUD, the panels, and the mobile
    // header. Nothing here re-derives a price from bars + tick + stream state.
    const price = priceView();
    const symbol = price.symbol || store.symbol;
    const nextTitle = formatChartTitle({
      symbol,
      price: price.value,
      prevClose: price.prevClose,
      decimals: price.decimals,
    });
    pendingTitle = nextTitle;
    if (!titleRaf && typeof requestAnimationFrame === 'function') {
      titleRaf = requestAnimationFrame(flushTitle);
    } else if (!titleRaf) {
      flushTitle();
    }
  });

  onSettled(() => {
    const cleanups = cleanupCollector();
    // Full chrome + chart CSS vars (not only data-theme)
    applyThemeToDocument(store.chartTheme);
    applyUiScale(store.uiScale);
    installUiEffects();
    // Records `axis-results-tab` requests even while the lazy overlay is unmounted.
    installResultsTabRelay();
    // Fullscreen API + chart-only shortcuts (F11 / Shift+F / Esc)
    const unsubPresentation = installPresentationControls();
    appendLog(
      'ok',
      `AXIS ready · scale ${Math.round((store.uiScale || 1) * 100)}% · void chrome`,
      'boot',
    );
    restoreInstalledPlugins()
      .then(() => setCatalogTick((n) => n + 1))
      .catch((err: unknown) => {
        reportUiError(err, {
          source: 'plugins',
          context: 'Plugin restore failed',
          status: true,
        });
      });
    // Auto-load default symbol so the chart is not an empty void on first paint.
    // Live stream is on by default (`preferAfterLoad`); Load starts it, and if
    // bars are already in memory we sync immediately. Autoload off + empty
    // bars leaves the chart empty until the user clicks Load.
    if (!barPlane.length && store.source !== 'csv-upload') {
      if (isAutoloadEnabled()) {
        void loadSymbolData(store.symbol, store.interval, store.source).catch((err: unknown) => {
          reportUiError(err, {
            source: 'data',
            context: 'Initial symbol load failed',
            status: true,
          });
        });
      }
    } else if (store.live.preferAfterLoad) {
      void import('./streams/multiplex')
        .then(({ syncLiveToPreference }) => syncLiveToPreference())
        .catch(() => {
          /* live optional at boot */
        });
    }
    // Pyodide: only warm when selected (or user switches later via Workers Manager).
    // Avoid ~14MB download contention on server-engine boots.
    if (
      engineFamilyForText(store.engine || '') === 'pyodide' ||
      engineFamilyForText(store.activePlugins?.engine || '') === 'pyodide'
    ) {
      prefetchPyodideAssets();
      void preloadPyodide();
    }
    bridgePublish({ type: 'hello', role: 'main' });

    // A reloaded main window always boots docked (D11): a persisted `popout`
    // mode is stale (the detached window is gone) and parse already forces
    // `docked`. If a live popout is still out there it re-announces through
    // the `hello` handshake below, which flips back to popout then — until
    // that handshake, the docked editor stays hidden to avoid a double view.
    if (store.editor.mode !== 'docked') {
      setEditorMode('docked');
    }

    const unsub = bridgeSubscribe((msg) => {
      if (msg.type === 'popout-opened') {
        setEditorMode('popout');
      }
      if (msg.type === 'popout-closed') {
        setEditorMode('docked');
        setEditorOpen(true);
        // Restore doc from shared storage
        const doc = readSharedDoc();
        if (doc && editorRef.setDoc) editorRef.setDoc(doc);
      }
      if (msg.type === 'run') {
        // External editor requested a run — execute on main (has chart + bars)
        void import('./indicators/run-target')
          .then(({ runFromEditor }) =>
            runFromEditor(msg.doc, {
              mode: 'auto',
              inputs: store.editorInputValues || {},
            }),
          )
          .then((result) => {
            bridgePublish({
              type: 'run-status',
              status: result?.status || 'done',
              message: result?.error || store.statusMessage,
            });
          })
          .catch((err: unknown) => {
            const message = err instanceof Error ? err.message : String(err);
            reportUiError(err, {
              source: 'run',
              context: 'Popout run failed',
              status: true,
            });
            bridgePublish({
              type: 'run-status',
              status: 'error',
              message,
            });
          });
      }
      if (msg.type === 'doc') {
        saveEditorDoc(msg.doc);
        if (store.editor.mode === 'docked' && editorRef.setDoc) {
          if (msg.doc !== editorRef.getDoc()) editorRef.setDoc(msg.doc);
        }
      }
      if (msg.type === 'reattach') {
        setEditorMode('docked');
        setEditorOpen(true);
        const doc = readSharedDoc();
        if (doc && editorRef.setDoc) editorRef.setDoc(doc);
      }
      if (msg.type === 'hello' && msg.role === 'editor') {
        setEditorMode('popout');
        // Push current doc if main still has it
        const doc = editorRef.getDoc() || readSharedDoc();
        if (doc) writeSharedDoc(doc);
      }
    });

    const unsubPanelWin = installPanelWindowBridge();
    const stopMcp = startMcpHost({
      getEditorDoc: () => editorRef.getDoc() || '',
      setEditorDoc: (doc) => editorRef.setDoc?.(doc),
      runEditor: async () => {
        const { runFromEditor } = await import('./indicators/run-target');
        const doc = editorRef.getDoc() || '';
        if (!doc.trim()) return null;
        return runFromEditor(doc, {
          mode: 'auto',
          inputs: store.editorInputValues || {},
        });
      },
    });

    // Shortcut Hub → open Settings (Mod-,). Callers that point at a specific
    // control (the MCP key) pass `detail.tab` so the user lands on it.
    const onOpenSettingsEvent = (ev: Event) => {
      const tab = (ev as CustomEvent<{ tab?: SettingsTabId }>).detail?.tab;
      openSettings(isSettingsTabId(tab) ? tab : 'general');
    };
    window.addEventListener('axis-open-settings', onOpenSettingsEvent);
    const onOpenStudioEvent = (ev: Event) => {
      studio.handleDetail((ev as CustomEvent<unknown>).detail);
    };
    window.addEventListener(OPEN_STUDIO_EVENT, onOpenStudioEvent);

    /**
     * Window-level file drop (capture).
     * Must always preventDefault on dragover+drop of Files — otherwise the
     * browser navigates away and shows the raw file (default OS drop).
     * JSX handlers on the root div are not enough: canvas / CodeMirror /
     * portals often sit outside or swallow events.
     */
    const isFileDragEvent = (e: DragEvent): boolean => {
      const dt = e.dataTransfer;
      if (!dt) return false;
      const types = dt.types;
      if (types) {
        // DOMStringList (legacy) or readonly string[] — duck-type .contains
        const withContains = types as { contains?: (s: string) => boolean };
        if (typeof withContains.contains === 'function' && withContains.contains('Files')) {
          return true;
        }
        for (let i = 0; i < types.length; i++) {
          if (types[i] === 'Files') return true;
        }
      }
      return !!(dt.files && dt.files.length > 0);
    };

    const handlePineImport = async (pine: File[]) => {
      await importAndOpenPyneFiles(pine, { editorRef, emptyContext: 'drop' });
    };

    // Tauri desktop: File → Open Script… / Help → About
    // Dynamic import keeps @tauri-apps/* out of the PWA static graph.
    let unsubDesktop: (() => void) | undefined;
    if (isTauriShell()) {
      void import('./desktop/shell')
        .then(({ installDesktopShell }) => installDesktopShell({ editorRef }))
        .then((off) => {
          unsubDesktop = off;
        })
        .catch((err: unknown) => {
          console.warn('[axis-desktop] shell install failed', err);
        });
    }

    const onWinDragEnter = (e: DragEvent) => {
      if (!isFileDragEvent(e)) return;
      e.preventDefault();
      e.stopPropagation();
      setPineDropActive(true);
    };

    const onWinDragOver = (e: DragEvent) => {
      if (!isFileDragEvent(e)) return;
      // Required every dragover tick — without this, drop never becomes a drop
      // and the browser opens the file as a plain-text navigation.
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      if (!pineDropActive()) setPineDropActive(true);
    };

    const onWinDragLeave = (e: DragEvent) => {
      if (!isFileDragEvent(e)) return;
      // relatedTarget null ≈ left the window
      const leavingWindow =
        e.relatedTarget === null ||
        e.clientX <= 0 ||
        e.clientY <= 0 ||
        e.clientX >= window.innerWidth ||
        e.clientY >= window.innerHeight;
      if (leavingWindow) setPineDropActive(false);
    };

    const onWinDrop = (e: DragEvent) => {
      if (!isFileDragEvent(e)) return;
      // Always cancel browser file-open navigation for any file drop on AXIS.
      e.preventDefault();
      e.stopPropagation();
      setPineDropActive(false);

      const files = e.dataTransfer?.files;
      if (!files?.length) return;

      const pine = filterPyneFiles(files);
      if (!pine.length) {
        const names = Array.from(files)
          .map((f) => f.name)
          .slice(0, 3)
          .join(', ');
        setStatus('error', `Not a PYNE script (need .pyne / .pine / .pinescript): ${names}`);
        appendLog('warn', `Ignored non-script drop: ${names}`, 'library');
        return;
      }
      void handlePineImport(pine);
    };

    // Capture phase so we run before canvas / CM / nested handlers.
    const winOpts: AddEventListenerOptions = { capture: true };
    window.addEventListener('dragenter', onWinDragEnter, winOpts);
    window.addEventListener('dragover', onWinDragOver, winOpts);
    window.addEventListener('dragleave', onWinDragLeave, winOpts);
    window.addEventListener('drop', onWinDrop, winOpts);

    cleanups.add(() => {
      stopMcp();
      unsub();
      unsubPanelWin();
      unsubDesktop?.();
      unsubPresentation();
      window.removeEventListener('axis-open-settings', onOpenSettingsEvent);
      window.removeEventListener(OPEN_STUDIO_EVENT, onOpenStudioEvent);
      setPresentationRoot(null);
      window.removeEventListener('dragenter', onWinDragEnter, winOpts);
      window.removeEventListener('dragover', onWinDragOver, winOpts);
      window.removeEventListener('dragleave', onWinDragLeave, winOpts);
      window.removeEventListener('drop', onWinDrop, winOpts);
    });
    return () => cleanups.dispose();
  });

  return (
    <div
      class="h-screen flex flex-col bg-bg-base text-text overflow-hidden relative"
      data-axis-app
      data-fullscreen={store.presentation?.fullscreen ? '1' : '0'}
      data-chart-only={store.presentation?.chartOnly ? '1' : '0'}
      ref={(el) => setPresentationRoot(el)}
    >
      {/* Phone: app-style header. ≥768px: full desktop topbar. */}
      <Show when={!isPhoneViewport()} fallback={<MobileHeader {...mobileChrome()} />}>
        <Topbar
          onToggleEditor={() => {
            if (store.editor.mode === 'popout') {
              // Bring back docked
              setEditorMode('docked');
              setEditorOpen(true);
              return;
            }
            setEditorOpen(!store.editor.open);
          }}
          onToggleWatchlist={() => setWatchlistOpen(!store.watchlist.open)}
          onOpenSettings={(tab) => openSettings(tab || 'general')}
          onOpenPlugins={() => openStudio('plugins')}
          onOpenWorkers={() => openStudio('workers')}
          onOpenArchitecture={() => openStudio('wire')}
          onOpenRuntime={() => openStudio('runtime')}
          onOpenStudio={openStudioHome}
          catalogTick={catalogTick()}
          editorRef={editorRef}
        />
      </Show>

      {/* Main workspace: dock columns claim flex space; chart fills the middle */}
      <main
        id="axis-main"
        class="flex-1 flex min-h-0 min-w-0 overflow-hidden"
        data-axis-workspace
        tabindex="-1"
      >
        {/* Left dock column — panels portal in and stack vertically */}
        <DockColumn side="left" />

        {/* Center: chart shrinks when left/right columns open (not overlaid).
            Nested Errored keeps topbar/status alive if chart host dies. */}
        <div class="flex-1 flex min-w-0 min-h-0 overflow-hidden bg-bg-base relative">
          <CurrentPriceCard />
          <Errored
            fallback={errorFallback({
              variant: 'inline',
              source: 'chart',
              title: 'Chart failed',
              onError: (err) =>
                reportUiError(err, {
                  source: 'chart',
                  context: 'Chart workspace error',
                  status: true,
                }),
            })}
          >
            <ChartWorkspace />
          </Errored>
          {/* Chart-overlay panels: dock-shaped, inner chart edges, no shrink */}
          <ChartOverlayHost side="left" />
          <ChartOverlayHost side="right" />
          <ChartOverlayHost side="bottom" />

          {/* Popout placeholder when editor is external */}
          <Show when={store.editor.mode === 'popout' && !store.presentation?.chartOnly}>
            <div class="axis-editor-detached absolute z-20 flex items-center gap-2 px-2.5 py-1.5 text-[11px]">
              <span>Editor detached</span>
              <button
                type="button"
                class="sc-btn sc-btn-primary px-2 py-0.5 text-[10px]"
                onClick={() => {
                  setEditorMode('docked');
                  setEditorOpen(true);
                  bridgePublish({ type: 'reattach' });
                  const doc = readSharedDoc();
                  if (doc && editorRef.setDoc) editorRef.setDoc(doc);
                }}
              >
                Reattach
              </button>
            </div>
          </Show>
        </div>

        {/* Right dock column — editor / indicators / etc. stack */}
        <DockColumn side="right" />
      </main>

      {/* Bottom dock — results / logs / scriptlogs stack one below the other */}
      <DockColumn side="bottom" />

      {/* Float portal host before panel trees so first paint can attach */}
      <FloatRoot />

      {/* Mobile sheet portal host — panels become full-viewport sheets on phones */}
      <div id="axis-mobile-sheets" class="axis-mobile-sheets" aria-hidden="false" />

      {/* Panel Solid trees (DOM portaled into dock columns / float root) */}
      <Show when={isPanelOpen('watchlist') || store.watchlist.open}>
        <PanelBoundary>
          <Watchlist />
        </PanelBoundary>
      </Show>
      <Show when={isPanelOpen('layers')}>
        <LayerPanel />
      </Show>
      <Show when={isPanelOpen('dataview')}>
        <DataViewPanel />
      </Show>
      <Show when={isPanelOpen('tables')}>
        <TablesPanel />
      </Show>
      <Show when={isPanelOpen('quote')}>
        <QuotePanel />
      </Show>
      <AgentPanel />
      <Show when={isPanelOpen('time')}>
        <TimePanel />
      </Show>
      <Show when={isPanelOpen('price')}>
        <PricePanel />
      </Show>
      <IndicatorPanel />
      <PanelBoundary>
        <AlertsPanel />
      </PanelBoundary>
      <PanelBoundary>
        <LibraryPanel
          getDoc={() => editorRef.getDoc()}
          setDoc={(doc, name, libraryId) => {
            const ref = editorRef as {
              setDoc?: (d: string) => void;
              loadLibraryDoc?: (d: string, n?: string, id?: string) => void;
            };
            if (ref.loadLibraryDoc) ref.loadLibraryDoc(doc, name, libraryId);
            else ref.setDoc?.(doc);
          }}
        />
      </PanelBoundary>
      <PanelBoundary>
        <DataSourceManagerPanel />
      </PanelBoundary>
      <PanelBoundary>
        <OnChainPanel />
      </PanelBoundary>
      {/* CodeMirror / editor chrome — only fetch when docked editor is open */}
      <Show when={store.editor.open && store.editor.mode !== 'popout'}>
        <PanelBoundary>
          <EditorPane
            editorRef={editorRef}
            onRun={(doc) => {
              // EditorPane already ensureSavedForRun before calling onRun
              if (doc?.trim()) {
                void import('./indicators/run-target')
                  .then(({ runFromEditor }) =>
                    runFromEditor(doc, {
                      mode: 'auto',
                      inputs: store.editorInputValues || {},
                    }),
                  )
                  .catch((err: unknown) => {
                    reportUiError(err, {
                      source: 'run',
                      context: 'Run failed',
                      status: true,
                    });
                  });
              }
            }}
          />
        </PanelBoundary>
      </Show>
      <Show when={store.resultsPanel.open}>
        <PanelBoundary>
          <ResultsModal />
        </PanelBoundary>
      </Show>
      <CachedDatasetsModal open={cachedDatasetsOpen()} onClose={() => closeCachedDatasets()} />

      <Show when={!isPhoneViewport()}>
        <SystemLogs />
        <StatusBar />
      </Show>

      {/* Phone: bottom tab bar + panels/more overlays */}
      <Show when={isPhoneViewport()}>
        <MobileTabBar {...mobileChrome()} />
        <MobileOverlays {...mobileChrome()} />
      </Show>

      {/* Keyboard shortcut dispatcher + fired-key feedback. ShortcutHub owns
          the capture-phase keydown dispatch for every binding (Mod-K palette,
          Alt-Shift-? help, chart tools, …); Feedback flashes a transient chip. */}
      <ShortcutHub />
      <ShortcutFeedback />

      {/* Opt-in error diagnostic share (telemetry.shareOnError) */}
      <ErrorShareToast />

      {/* Transient system toasts (Settings → Notifications); always logged */}
      <Toasts />

      {/* Extra fullscreen price-alert overlay (module-bar Extra menu) */}
      <FullscreenAlert />

      {/* New deployed version → Update now / Hard reload / Later */}
      <UpdateBanner />

      {/* Global storage-engine change dialog (Copy scripts / Switch without copying). Host
          reads the shared signal from storage/service so every call site
          (ScriptLibraryPanel, SettingsDialog, PluginsPage, PluginManager)
          shares one dialog instance. */}
      <StorageChangePrompt />

      {/* Skeleton ghost + dock zones while dragging a panel handle */}
      <PanelDragOverlay />

      <Show when={studioPage()}>
        {(page) => (
          <PanelBoundary>
            <StudioHost
              open
              page={page()}
              settingsTab={settingsTab()}
              onNavigate={(id) => {
                if (id === 'settings') setSettingsTab('general');
                openStudio(id);
              }}
              onClose={studio.close}
              onChanged={() => setCatalogTick((n) => n + 1)}
              onApplied={() => setCatalogTick((n) => n + 1)}
            />
          </PanelBoundary>
        )}
      </Show>
      <PanelBoundary>
        <ScriptSettingsModal />
      </PanelBoundary>
      {/* Global ⌘K / Ctrl+K command palette */}
      <PanelBoundary>
        <CommandPalette
          editorRef={editorRef}
          onOpenSettings={() => openSettings('general')}
          onOpenThemeSettings={() => openSettings('theme')}
          onOpenEditorSettings={() => openSettings('editor')}
          onOpenNotificationSettings={() => openSettings('notifications')}
          onOpenPlugins={() => openStudio('plugins')}
          onOpenWorkers={() => openStudio('workers')}
          onOpenArchitecture={() => openStudio('wire')}
          onOpenRuntime={() => openStudio('runtime')}
          onOpenDebug={() => openStudio('debug')}
          onOpenStudio={openStudioHome}
        />
      </PanelBoundary>
      {/* About AXIS — logo click / Help → About / command palette */}
      <PanelBoundary>
        <AboutModal />
      </PanelBoundary>

      {/* Venue Manager — Topbar venue-picker button / Settings → Data /
          auto-opens once on the very first visit (persisted flag). */}
      <PanelBoundary>
        <VenueManagerPanel />
      </PanelBoundary>

      {/* Drop .pyne / .pine / .pinescript files anywhere → script library */}
      <Show when={pineDropActive()}>
        <div
          class="absolute inset-0 z-[900] flex items-center justify-center pointer-events-none bg-void/75 backdrop-blur-[2px]"
          data-testid="axis-pyne-drop-overlay"
          aria-hidden="true"
        >
          <div class="border-2 border-dashed border-accent bg-bg-panel/95 px-8 py-6 text-center shadow-[0_8px_32px_rgba(0,0,0,0.5)] rounded-[var(--radius-sc)] max-w-md">
            <div class="text-accent text-sm font-medium tracking-wide mb-1">
              Drop to add to script library
            </div>
            <div class="text-text-dim text-[11px] font-mono">.pyne · .pine · .pinescript</div>
          </div>
        </div>
      </Show>
    </div>
  );
};

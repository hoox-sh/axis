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
 * Mobile chrome — phone (<768px) app-style shell replacing the desktop
 * Topbar/StatusBar chrome:
 *
 * - **{@link MobileHeader}** — brand (About), symbol, interval, Live, venue
 * - **{@link MobileTabBar}** — bottom tabs: Chart · List · Editor · More
 * - **{@link MobileOverlays}** — More drawer (panels + studio) + symbol modal
 *
 * Panel content itself still renders through `FloatableShell` in sheet mode;
 * these components only host navigation. All actions reuse the same store
 * mutators as the desktop Topbar, so desktop/tablet state stays valid.
 *
 * @module ui/mobile/MobileShell
 */

import {
  type Component,
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  createTrackedEffect,
  onCleanup,
} from 'solid-js';
import {
  store,
  setStore,
  persist,
  setEditorOpen,
  setEditorMode,
  setPanelOpen,
  isPanelOpen,
  toggleTheme,
  updateChartSlot,
  setStatus,
} from '../../store';
import { loadSymbolData } from '../../data/load-symbol';
import { WATCHLIST_INTERVALS } from '../../data/watchlist-tickers';
import { listSources } from '../../sources/catalog';
import {
  applyVenueToken,
  listVenueOptions,
  parseVenueToken,
  venueTokenFromState,
} from '../../data/venue-picker';
import { disabledVenueKeys } from '../venue-manager-signals';
import { activeCcxtExchange } from '../../data/credentials';
import {
  asProviderMarket,
  MARKET_LABELS,
  marketsForVenue,
  type ProviderMarket,
} from '../../data/provider';
import { DATA_MANAGER_SOURCE_ID } from '../../data/data-manager-source';
import { startLive, stopLive, defaultStreamForSource } from '../../streams/multiplex';
import { isReplayActive } from '../../chart/bar-replay';
import { priceView } from '../../market/price-object';
import { exitBarReplay } from '../BarReplayControls';
import { Icons, PANEL_ICON } from '../icons';
import { PANEL_META, type PanelId } from '../panels/types';
import { activeMobileSheet, closeAllMobileSheets, openMobileSheet } from '../panels/mobile-sheet';
import { SymbolModal } from '../SymbolModal';
import { openAboutModal } from '../AboutModal';
import type { StudioPageId } from '../studio';
import { liveBadgeTone, liveBadgeWord, liveIndicatorTitle } from '../hud-model';
import { readLiveArm } from '../live-arm';
import { requestMcpConnect } from '../../mcp/host';
import { mcpBridgeState, onMcpBridge } from '../../mcp/bridge';
import { mcpNeedsConnect } from '../McpConnectCta';
import { installFocusTrap } from '../focus-trap';
import { useEventListener } from '../use-event-listener';
import { headerQuote } from './header-quote';

/** Panels surfaced in the mobile Panels sheet (stack order, minus chrome strips). */
const MOBILE_PANELS: readonly PanelId[] = [
  'watchlist',
  'indicators',
  'dataview',
  'layers',
  'alerts',
  'library',
  'datasource',
  'onchain',
  'quote',
  'agent',
] as const;

/** Shared props for the three phone chrome mounts (header, tab bar, overlays). */
export interface MobileChromeProps {
  /** Open studio overlay (last page / home). */
  onOpenStudio: () => void;
  /** Open a specific studio page (Runtime, Wire, Workers, Plugins, Settings). */
  onOpenStudioPage: (page: StudioPageId) => void;
  /** True while a studio page overlay is open (tab highlight). */
  studioOpen: () => boolean;
  editorRef: { getDoc: () => string };
}

// Shared mobile chrome state — header / tab bar / overlays are separate
// mount points in the app flex column, so state lives at module scope.
const [symbolOpen, setSymbolOpen] = createSignal(false);
const [panelsOpen, setPanelsOpen] = createSignal(false);
const [moreOpen, setMoreOpen] = createSignal(false);

/** Panels list row: always open/activate the sheet (close via the sheet's X). */
const openPanelRow = (id: PanelId) => {
  setPanelsOpen(false);
  setMoreOpen(false);
  if (!isPanelOpen(id)) setPanelOpen(id, true);
  openMobileSheet(id);
};

const commitSymbol = (raw: string) => {
  const next = raw.toUpperCase().trim();
  if (!next) return;
  setStore('symbol', next);
  const aid = store.chartLayout?.activeId;
  if (aid) updateChartSlot(aid, { symbol: next });
  persist();
  void loadSymbolData(next, store.interval, store.source);
};

const onIntervalChange = (interval: string) => {
  setStore('interval', interval);
  persist();
  void loadSymbolData(store.symbol, interval, store.source);
};

const onVenueChange = (token: string) => {
  applyVenueToken(token);
  const { sourceId } = parseVenueToken(token);
  if (sourceId === DATA_MANAGER_SOURCE_ID) {
    // Data Manager needs its panel — open it as the active sheet
    setPanelOpen('datasource', true);
    openMobileSheet('datasource');
    return;
  }
  if (sourceId === 'csv-upload') {
    setStatus('ready', 'CSV upload: drop a .csv file or use Settings → Data on desktop');
    return;
  }
  void loadSymbolData(store.symbol, store.interval, store.source);
};

const runScript = (editorRef: { getDoc: () => string }) => {
  setMoreOpen(false);
  const doc = editorRef.getDoc?.() || '';
  if (!doc.trim()) {
    setStatus('error', 'No script to run — open the editor first');
    return;
  }
  void import('../../indicators/run-target')
    .then(({ runFromEditor }) =>
      runFromEditor(doc, { mode: 'auto', inputs: store.editorInputValues || {} }),
    )
    .catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus('error', `Run failed: ${msg}`);
    });
};

const toggleLive = () => {
  setMoreOpen(false);
  if (store.live.active) {
    stopLive();
    return;
  }
  if (isReplayActive()) exitBarReplay();
  const streamId = store.live.streamId || defaultStreamForSource(store.source);
  startLive(streamId, store.symbol, store.interval);
};

const openEditorSheet = () => {
  setPanelsOpen(false);
  setMoreOpen(false);
  setEditorMode('docked');
  setEditorOpen(true);
  setPanelOpen('editor', true);
  openMobileSheet('editor');
};

const goChart = () => {
  setPanelsOpen(false);
  setMoreOpen(false);
  closeAllMobileSheets();
};

/** Mobile top chrome — replaces the desktop Topbar on phones. */
/**
 * Phone top chrome: symbol, venue, interval, and live quote controls that
 * replace the desktop Topbar. Sheet/drawer state is module-scoped, so this
 * mount only needs the studio navigation props.
 */
export const MobileHeader: Component<MobileChromeProps> = (_props): JSX.Element => {
  const venueToken = () => venueTokenFromState(store.source, activeCcxtExchange());
  const venueOptions = createMemo(() =>
    listVenueOptions(
      listSources().map((s) => ({ id: s.id, name: s.name })),
      activeCcxtExchange(),
      // Venue Manager: disabled venues are hidden except the active token.
      { disabled: disabledVenueKeys(), activeToken: venueToken() },
    ),
  );
  // Same seam as the Topbar: <For> replaces <option> nodes when the manager
  // filter mutates the list mid-session, the value binding never re-fires
  // (token unchanged), and the native <select> falls back to the first
  // option — the wrong venue. Re-assert the value after every option-list
  // change; the microtask runs once the DOM flush has settled.
  let venueSelect: HTMLSelectElement | undefined;
  createEffect(
    () => venueOptions(),
    () => {
      queueMicrotask(() => {
        if (venueSelect) venueSelect.value = venueToken();
      });
    },
  );
  // One price object — the same number the chart, tab title, and HUD show.
  const quote = createMemo(() => {
    const p = priceView();
    return headerQuote({
      price: p.value,
      prevClose: p.prevClose,
      decimals: p.decimals,
    });
  });
  const liveTone = () => liveBadgeTone(readLiveArm());

  return (
    <>
      <header
        class="axis-mheader flex-shrink-0 flex items-center gap-1 px-2 bg-bg-panel border-b border-border"
        data-testid="axis-mobile-header"
      >
        <button
          type="button"
          class="axis-mbrand"
          title="About AXIS"
          aria-label="About AXIS"
          onClick={() => openAboutModal()}
        >
          AXIS
        </button>
        <button
          type="button"
          class="axis-msymbol"
          data-testid="axis-mobile-symbol"
          title="Change symbol"
          onClick={() => setSymbolOpen(true)}
        >
          <span class="truncate">{store.symbol || '—'}</span>
          <Icons.chevronDown size={12} />
        </button>
        <Show when={quote()} keyed>
          {(q) => (
            <span data-testid="axis-mobile-quote" class="axis-mquote" data-tone={q.tone}>
              <span class="axis-mquote-px truncate">{q.price}</span>
              <Show when={q.change}>
                <span class="axis-mquote-chg">{q.change}</span>
              </Show>
            </span>
          )}
        </Show>
        <select
          class="axis-minterval"
          data-testid="axis-mobile-interval"
          title="Interval"
          aria-label="Interval"
          value={store.interval}
          onChange={(e) => onIntervalChange(e.currentTarget.value)}
        >
          <For each={[...WATCHLIST_INTERVALS]}>{(iv) => <option value={iv}>{iv}</option>}</For>
        </select>
        <button
          type="button"
          class={[
            'axis-live-btn',
            {
              'is-idle': liveTone() === 'off',
              'is-live': liveTone() === 'live',
              'is-reconnect': liveTone() === 'reconnect',
              'is-degraded': liveTone() === 'degraded' || liveTone() === 'rest',
              'is-offline': liveTone() === 'offline',
            },
          ]}
          data-testid="axis-mobile-live"
          title={liveIndicatorTitle({ ...readLiveArm(), startHint: 'Start live' })}
          aria-pressed={store.live.active ? 'true' : 'false'}
          data-live-tone={liveTone()}
          onClick={toggleLive}
        >
          <span
            class={[
              'axis-live-dot',
              {
                'axis-live-dot--pulse': liveTone() === 'live',
                'axis-live-dot--reconnect': liveTone() === 'reconnect',
              },
            ]}
            aria-hidden="true"
          />
          <span>{liveBadgeWord(liveTone())}</span>
        </button>
        <select
          class="axis-mvenue max-w-[5.5rem]"
          data-testid="axis-mobile-venue"
          title="Exchange / data venue"
          aria-label="Venue"
          ref={venueSelect}
          value={venueToken()}
          onChange={(e) => onVenueChange(e.currentTarget.value)}
        >
          <optgroup label="CEX">
            <For each={venueOptions().filter((o) => o.group === 'native')}>
              {(o) => <option value={o.value}>{o.label}</option>}
            </For>
          </optgroup>
          <optgroup label="CCXT">
            <For each={venueOptions().filter((o) => o.group === 'ccxt')}>
              {(o) => <option value={o.value}>{o.label}</option>}
            </For>
          </optgroup>
          <optgroup label="Other">
            <For each={venueOptions().filter((o) => o.group === 'other' || o.group === 'plugin')}>
              {(o) => <option value={o.value}>{o.label}</option>}
            </For>
          </optgroup>
        </select>
        <Show when={marketsForVenue(store.provider?.venue || 'binance').length > 1}>
          <select
            class="axis-mvenue max-w-[4.5rem]"
            data-testid="axis-mobile-market"
            title="Spot or futures"
            aria-label="Market"
            value={asProviderMarket(store.provider?.market)}
            onChange={(e) => {
              const market = asProviderMarket(e.currentTarget.value);
              const allowed = marketsForVenue(store.provider?.venue || 'binance');
              const next: ProviderMarket = allowed.includes(market) ? market : 'spot';
              setStore('provider', 'market', next);
              persist();
              const live = store.live?.active;
              if (live) stopLive();
              void loadSymbolData(store.symbol, store.interval, store.source);
              if (live) {
                const streamId = store.live.streamId || defaultStreamForSource(store.source);
                startLive(streamId, store.symbol, store.interval);
              }
            }}
          >
            <For each={marketsForVenue(store.provider?.venue || 'binance')}>
              {(m) => <option value={m}>{MARKET_LABELS[m]}</option>}
            </For>
          </select>
        </Show>
      </header>
      <SymbolModal
        open={symbolOpen()}
        initialQuery={store.symbol}
        onClose={() => setSymbolOpen(false)}
        onSelect={(sym) => {
          setSymbolOpen(false);
          commitSymbol(sym);
        }}
      />
    </>
  );
};

/** Mobile bottom tab bar — primary navigation. */
/**
 * Phone bottom tab bar: chart, list, panels, more, and studio. The chart tab
 * reads active only when no sheet, drawer, or studio overlay is open.
 */
export const MobileTabBar: Component<MobileChromeProps> = (props): JSX.Element => {
  const chartTabActive = () =>
    !activeMobileSheet() && !panelsOpen() && !moreOpen() && !props.studioOpen();
  const listTabActive = () => activeMobileSheet() === 'watchlist' && !moreOpen();
  const tabClass = (active: () => boolean) => ({
    'is-active': active(),
  });

  const openListTab = () => {
    setMoreOpen(false);
    setPanelsOpen(false);
    if (activeMobileSheet() === 'watchlist') {
      goChart();
      return;
    }
    openPanelRow('watchlist');
  };

  return (
    <nav
      class="axis-mtabbar flex-shrink-0 flex items-stretch border-t border-border bg-bg-panel"
      data-testid="axis-mobile-tabbar"
    >
      <button
        type="button"
        class={['axis-mtab', tabClass(chartTabActive)]}
        data-testid="axis-mobile-tab-chart"
        onClick={goChart}
      >
        <Icons.barChart />
        <span>Chart</span>
      </button>
      <button
        type="button"
        class={['axis-mtab', tabClass(listTabActive)]}
        data-testid="axis-mobile-tab-panels"
        data-tab="list"
        onClick={openListTab}
      >
        <Icons.watchlist />
        <span>List</span>
      </button>
      <button
        type="button"
        class={['axis-mtab', tabClass(() => activeMobileSheet() === 'editor')]}
        data-testid="axis-mobile-tab-editor"
        onClick={openEditorSheet}
      >
        <Icons.book />
        <span>Editor</span>
      </button>
      <button
        type="button"
        class="sr-only"
        data-testid="axis-mobile-tab-studio"
        tabindex={-1}
        onClick={() => {
          setPanelsOpen(false);
          setMoreOpen(false);
          props.onOpenStudio();
        }}
      >
        Studio
      </button>
      <button
        type="button"
        class={['axis-mtab', tabClass(moreOpen)]}
        data-testid="axis-mobile-tab-more"
        onClick={() => {
          setPanelsOpen(false);
          setMoreOpen((o) => !o);
        }}
      >
        <Icons.menu />
        <span>More</span>
      </button>
    </nav>
  );
};

/** Mobile overlay sheets — panels list + More drawer (+ symbol modal host). */
/**
 * Phone overlays: the Panels sheet and the More drawer, layered above the
 * full-screen panel sheets. Subscribes to the MCP bridge so the More drawer can
 * show live connection state, and unsubscribes on cleanup.
 */
export const MobileOverlays: Component<MobileChromeProps> = (props): JSX.Element => {
  const [bridge, setBridge] = createSignal(mcpBridgeState());
  const unsub = onMcpBridge(setBridge);
  onCleanup(unsub);

  // Full-screen sheets are modal: trap Tab focus and restore the opener on
  // close. Solid 2 forbids onCleanup inside ref callbacks, so the ref only
  // captures the disposer; body-level cleanup + open-state effects release it.
  let disposePanelsTrap: (() => void) | null = null;
  let disposeMoreTrap: (() => void) | null = null;
  onCleanup(() => {
    disposePanelsTrap?.();
    disposePanelsTrap = null;
    disposeMoreTrap?.();
    disposeMoreTrap = null;
  });
  createTrackedEffect(() => {
    if (panelsOpen()) return;
    disposePanelsTrap?.();
    disposePanelsTrap = null;
  });
  createTrackedEffect(() => {
    if (moreOpen()) return;
    disposeMoreTrap?.();
    disposeMoreTrap = null;
  });
  useEventListener<KeyboardEvent>(window, 'keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (panelsOpen()) {
      e.preventDefault();
      setPanelsOpen(false);
    } else if (moreOpen()) {
      e.preventDefault();
      setMoreOpen(false);
    }
  });

  return (
    <>
      {/* ── Panels sheet (nav overlay above panel sheets) ──── */}
      <Show when={panelsOpen()}>
        <div
          class="axis-moverlay"
          data-testid="axis-mobile-panels"
          role="dialog"
          aria-modal="true"
          aria-label="Panels"
          tabindex={-1}
          ref={(el) => {
            if (!el) return;
            disposePanelsTrap?.();
            disposePanelsTrap = installFocusTrap(el, { autoFocus: true });
          }}
        >
          <div class="axis-moverlay-head">
            <span class="axis-moverlay-title">Panels</span>
            <button
              type="button"
              class="axis-moverlay-close"
              aria-label="Close panels"
              onClick={() => setPanelsOpen(false)}
            >
              <Icons.x />
            </button>
          </div>
          <div class="axis-moverlay-body">
            <For each={MOBILE_PANELS}>
              {(id) => {
                const key = PANEL_ICON[id];
                const open = () => isPanelOpen(id);
                return (
                  <button
                    type="button"
                    class={['axis-mpanel-row min-h-[44px]', { 'is-open': open() }]}
                    data-testid={`axis-mobile-panel-${id}`}
                    onClick={() => openPanelRow(id)}
                  >
                    <Show when={key ? Icons[key] : undefined} keyed>
                      {(IC) => <IC size={16} />}
                    </Show>
                    <span class="truncate">{PANEL_META[id].title}</span>
                    <span class="axis-mpanel-state">{open() ? 'Open' : ''}</span>
                  </button>
                );
              }}
            </For>
          </div>
        </div>
      </Show>

      {/* ── More drawer ────────────────────────────────────── */}
      <Show when={moreOpen()}>
        <div
          class="axis-moverlay"
          data-testid="axis-mobile-more"
          role="dialog"
          aria-modal="true"
          aria-label="More"
          tabindex={-1}
          ref={(el) => {
            if (!el) return;
            disposeMoreTrap?.();
            disposeMoreTrap = installFocusTrap(el, { autoFocus: true });
          }}
        >
          <div class="axis-moverlay-head">
            <span class="axis-moverlay-title">More</span>
            <button
              type="button"
              class="axis-moverlay-close"
              aria-label="Close menu"
              onClick={() => setMoreOpen(false)}
            >
              <Icons.x />
            </button>
          </div>
          <div class="axis-moverlay-body flex flex-col gap-2">
            <button
              type="button"
              class="axis-mpanel-row min-h-[44px]"
              data-testid="axis-mobile-run"
              onClick={() => runScript(props.editorRef)}
            >
              <Icons.play size={16} />
              <span>Run script</span>
            </button>
            <button
              type="button"
              class="axis-mpanel-row min-h-[44px]"
              onClick={() => {
                setMoreOpen(false);
                props.onOpenStudio();
              }}
            >
              <Icons.cpu size={16} />
              <span>Studio</span>
            </button>
            <Show when={mcpNeedsConnect(bridge().status)}>
              <button
                type="button"
                class="axis-mpanel-row min-h-[44px]"
                data-testid="axis-mobile-connect-mcp"
                title="Connect this tab so an agent can drive the chart"
                onClick={() => {
                  setMoreOpen(false);
                  requestMcpConnect();
                }}
              >
                <Icons.zap size={16} />
                <span>Connect MCP</span>
              </button>
            </Show>
            {/* Decorative divider — visual only, not exposed as an interactive separator */}
            <div class="axis-msep" />
            <For each={MOBILE_PANELS}>
              {(id) => {
                const key = PANEL_ICON[id];
                const open = () => isPanelOpen(id);
                return (
                  <button
                    type="button"
                    class={['axis-mpanel-row min-h-[44px]', { 'is-open': open() }]}
                    data-testid={`axis-mobile-panel-${id}`}
                    onClick={() => openPanelRow(id)}
                  >
                    <Show when={key ? Icons[key] : undefined} keyed>
                      {(IC) => <IC size={16} />}
                    </Show>
                    <span class="truncate">{PANEL_META[id].title}</span>
                    <span class="axis-mpanel-state">{open() ? 'Open' : ''}</span>
                  </button>
                );
              }}
            </For>
            {/* Decorative divider — visual only, not exposed as an interactive separator */}
            <div class="axis-msep" />
            <button
              type="button"
              class="axis-mpanel-row min-h-[44px]"
              onClick={() => {
                setMoreOpen(false);
                props.onOpenStudioPage('runtime');
              }}
            >
              <Icons.cpu size={16} />
              <span>Runtime</span>
            </button>
            <button
              type="button"
              class="axis-mpanel-row min-h-[44px]"
              onClick={() => {
                setMoreOpen(false);
                props.onOpenStudioPage('wire');
              }}
            >
              <Icons.layers size={16} />
              <span>Architecture</span>
            </button>
            <button
              type="button"
              class="axis-mpanel-row min-h-[44px]"
              onClick={() => {
                setMoreOpen(false);
                props.onOpenStudioPage('workers');
              }}
            >
              <Icons.database size={16} />
              <span>Workers</span>
            </button>
            <button
              type="button"
              class="axis-mpanel-row min-h-[44px]"
              onClick={() => {
                setMoreOpen(false);
                props.onOpenStudioPage('plugins');
              }}
            >
              <Icons.zap size={16} />
              <span>Plugins</span>
            </button>
            <button
              type="button"
              class="axis-mpanel-row min-h-[44px]"
              onClick={() => {
                setMoreOpen(false);
                props.onOpenStudioPage('settings');
              }}
            >
              <Icons.settings size={16} />
              <span>Settings</span>
            </button>
            {/* Decorative divider — visual only, not exposed as an interactive separator */}
            <div class="axis-msep" />
            <button type="button" class="axis-mpanel-row min-h-[44px]" onClick={toggleTheme}>
              <Icons.moon size={16} />
              <span>Toggle theme</span>
            </button>
            <button
              type="button"
              class="axis-mpanel-row min-h-[44px]"
              onClick={() => {
                setMoreOpen(false);
                openAboutModal();
              }}
            >
              <Icons.alert size={16} />
              <span>About AXIS</span>
            </button>
          </div>
        </div>
      </Show>
    </>
  );
};

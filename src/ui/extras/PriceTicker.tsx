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
 * Watchlist price ticker — full-width marquee band under the module bar.
 *
 * REST-seeds instantly, then follows the watchlist quote mux for the selected
 * symbols only. Collapses when disabled or empty.
 *
 * ## Loop geometry
 *
 * The track is `width: max-content` and holds two identical sets, so
 * `translateX(-50%)` moves exactly one set. Spacing lives on the set (not a
 * flex `gap`) — a gap would make the half a gap-width short and the band would
 * visibly skip every cycle. When one set fits the viewport there is no loop:
 * one set, no clone, no pause.
 *
 * ## Static mode
 *
 * `reducedMotion || fits || itemFocus` renders a single, scrollable set with no
 * clone and no pause button. The clone and the pause control must leave the DOM
 * (not just CSS-hide), or they stay in the tab order. Focus on an item enters
 * the same mode so the focused item is always visible.
 *
 * ## Per-tick cost
 *
 * Quotes live in a `createStore` keyed by symbol; `<For>` keys stable symbol
 * strings, and each item memo reads only its own quote. A BTC tick cannot
 * dispose and recreate the other 19 buttons or drop keyboard focus. The chart
 * instrument's price is overlaid from `priceView()` in that item alone.
 *
 * ## Selection, not pin
 *
 * Click/tap selects the symbol on the chart exactly like a watchlist row
 * (`store.symbol` + `loadSymbolData`), and the selection is persisted by the
 * store. `aria-current` marks it; there is no pin state.
 *
 * @module ui/extras/PriceTicker
 */

import {
  type Accessor,
  type Component,
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  createTrackedEffect,
  createStore,
  onCleanup,
  reconcile,
} from 'solid-js';
import { persist, setStore, store, TICKER_OFFSET_Y_MAX } from '../../store';
import { loadSymbolData } from '../../data/load-symbol';
import {
  startWatchlistQuotes,
  type QuoteMuxHandle,
  type QuoteMuxStatus,
  type QuoteUpdate,
} from '../../data/watchlist-live';
import { fetchWatchlistTickers } from '../../data/watchlist-tickers';
import { priceView } from '../../market/price-object';
import type { Bar } from '../../store/types';
import type { PriceScaleDecimalsMode } from '../../chart/price-precision';
import { buildTickerRow, formatChangePct, formatTickerRow, isTickerQuoteStale } from './format';

export { formatTickerRow };

declare global {
  interface Window {
    /** Playwright-only quote injection; installed only with `VITE_E2E=1`. */
    __AXIS_TICKER_QUOTE__?: (quote: QuoteUpdate) => void;
  }
}

/** A mux quote plus the wall-clock time it landed. */
type TickerQuoteState = QuoteUpdate & { at: number };

/** Band trust state shown on `data-conn` and in the region title. */
type TickerConn = 'live' | 'snapshot' | 'offline';

/** `matchMedia` as a Solid signal; listener is removed with the owner. */
function mediaQuerySignal(query: string): Accessor<boolean> {
  const mq =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query)
      : null;
  const [matches, setMatches] = createSignal(mq?.matches ?? false);
  if (mq) {
    const sync = () => setMatches(mq.matches);
    try {
      mq.addEventListener('change', sync);
      onCleanup(() => mq.removeEventListener('change', sync));
    } catch {
      // Older Safari only has the deprecated listener pair.
      mq.addListener?.(sync);
      onCleanup(() => mq.removeListener?.(sync));
    }
  }
  return matches;
}

/** One band item: dim symbol, tabular price, colored change, reserved dot slot. */
const TickerItem: Component<{
  symbol: string;
  /** Symbol-keyed quote store; the item reads only its own key. */
  quotes: Record<string, TickerQuoteState>;
  /** Current chart instrument; changes only when the selection changes. */
  chartSymbol: string;
  /** Bars for `chartSymbol`; read only by that item. */
  chartBars?: readonly Pick<Bar, 'open' | 'high' | 'low' | 'close'>[];
  showChange: boolean;
  decimalsMode: PriceScaleDecimalsMode | unknown;
  conn: TickerConn;
  now: number;
  /** Clone half of the loop — kept out of the tab order (see track notes). */
  clone?: boolean;
  select: (symbol: string) => void;
}> = (props) => {
  // Read only this symbol's quote. A tick for another symbol cannot touch it.
  const base = createMemo(() => props.quotes[props.symbol]);
  // Read the chart price only when this item *is* the chart instrument. The
  // comparison tracks `props.chartSymbol`, which changes on selection only;
  // a price tick then invalidates just this memo.
  const chartView = createMemo(() => (props.chartSymbol === props.symbol ? priceView() : null));
  const quote = createMemo(() => {
    const b = base();
    const pv = chartView();
    if (!pv || !Number.isFinite(pv.value)) return b;
    const at = Math.max(b?.at ?? 0, pv.at);
    return b ? { ...b, price: pv.value, at } : { symbol: props.symbol, price: pv.value, at };
  });

  const row = createMemo(() =>
    buildTickerRow(props.symbol, quote(), {
      showChange: props.showChange,
      decimalsMode: props.decimalsMode,
      chartSymbol: props.chartSymbol,
      chartBars: props.chartSymbol === props.symbol ? props.chartBars : undefined,
    }),
  );

  const active = createMemo(() => store.symbol === props.symbol);
  const stale = createMemo(
    () => props.conn === 'live' && row().hasPrice && isTickerQuoteStale(quote()?.at, props.now),
  );

  const ariaLabel = createMemo(() => {
    const r = row();
    const bits = [r.symbol];
    if (!r.hasPrice) {
      bits.push('price pending');
    } else {
      bits.push(r.price);
      if (!r.hasChange) {
        bits.push('change unavailable');
      } else if (r.dir === 'flat') {
        bits.push('unchanged');
      } else if (r.dir === 'up' || r.dir === 'down') {
        const pct = formatChangePct(quote()?.change).replace(/^[+-]/, '').replace(/%$/, '');
        bits.push(`${r.dir} ${pct} percent`);
      } else {
        bits.push('change unavailable');
      }
    }
    if (stale()) bits.push('stale');
    return `${bits.join(', ')}. Open on chart`;
  });

  const staleTitle = createMemo(() => {
    if (!stale()) return undefined;
    const at = quote()?.at ?? 0;
    const secs = Math.max(0, Math.round((props.now - at) / 1000));
    return `Updated ${secs}s ago`;
  });

  return (
    <button
      type="button"
      class={[
        'axis-extra-tick',
        `is-${row().dir}`,
        {
          'is-pending': !row().hasPrice,
          'is-active': active(),
          'is-stale': stale(),
        },
      ]}
      data-testid={`axis-extra-ticker-item-${props.symbol}`}
      onClick={() => props.select(props.symbol)}
      // The clone half is `aria-hidden` + inert; tabindex -1 is belt and
      // braces for browsers that ignore inert.
      tabindex={props.clone ? -1 : undefined}
      aria-current={active() ? 'true' : undefined}
      aria-label={ariaLabel()}
      title={staleTitle()}
    >
      <span class="axis-extra-tick-sym" data-part="sym">
        {row().symbol}
      </span>
      <span class="axis-extra-tick-price" data-part="price">
        {row().price}
      </span>
      <Show when={row().change !== null}>
        <span class="axis-extra-tick-change" data-part="change">
          <span
            class={[
              'axis-extra-tick-arrow',
              { 'is-hidden': row().dir !== 'up' && row().dir !== 'down' },
            ]}
            aria-hidden="true"
          >
            {row().dir === 'down' ? '▼' : '▲'}
          </span>
          {row().change ?? ''}
        </span>
      </Show>
    </button>
  );
};

/** Watchlist price ticker marquee band. */
export const PriceTicker: Component = (): JSX.Element => {
  const [quotes, setQuotes] = createStore<Record<string, TickerQuoteState>>({});
  const [paused, setPaused] = createSignal(false);
  const [dragging, setDragging] = createSignal(false);
  const [dragPreview, setDragPreview] = createSignal(0);
  const [touchFrozen, setTouchFrozen] = createSignal(false);
  const [pausedChip, setPausedChip] = createSignal(false);
  const [itemFocus, setItemFocus] = createSignal(false);
  const [conn, setConn] = createSignal<TickerConn>('live');
  const [now, setNow] = createSignal(Date.now());

  const reducedMotion = mediaQuerySignal('(prefers-reduced-motion: reduce)');
  const finePointer = mediaQuerySignal('(hover: hover) and (pointer: fine)');

  let mux: QuoteMuxHandle | null = null;
  let sectionEl: HTMLElement | undefined;
  let viewportEl: HTMLDivElement | undefined;
  let setEl: HTMLDivElement | undefined;
  let trackEl: HTMLDivElement | undefined;
  let pausedChipTimer: ReturnType<typeof setTimeout> | null = null;
  /** Detaches the document-level drag listeners for an in-flight drag. */
  let endDrag: ((commit: boolean) => void) | null = null;

  // Stable symbol strings; the array identity changes only when config does,
  // so `<For>` reuses every item node across a quote tick.
  const symbols = createMemo(() => [...store.extras.ticker.symbols]);
  // Changes only when the selection changes (string equality), so items do not
  // wake on a price tick just to learn they are still not the chart instrument.
  const chartSymbol = createMemo(() => priceView().symbol);

  const [setWidth, setSetWidth] = createSignal(0);
  const [fits, setFits] = createSignal(true);

  const measure = () => {
    if (!setEl || !viewportEl) return;
    const sw = Math.max(setEl.scrollWidth || 0, setEl.getBoundingClientRect().width || 0);
    const vw = viewportEl.clientWidth || viewportEl.getBoundingClientRect().width || 0;
    if (sw > 0) setSetWidth(sw);
    // Until both sides have layout, stay in the optimistic single-set mode.
    if (sw > 0 && vw > 0) setFits(sw <= vw + 1);
  };

  const staticMode = createMemo(() => reducedMotion() || fits() || itemFocus());

  // Re-measure when anything that changes one set's width changes. ResizeObserver
  // covers price text and fonts; this covers config changes it cannot see.
  createTrackedEffect(() => {
    void symbols().join('|');
    void store.extras.ticker.fontSize;
    void store.extras.ticker.bandHeight;
    void store.extras.ticker.itemSpacing;
    void store.extras.ticker.showChange;
    queueMicrotask(measure);
  });

  // One observer for the band's life. Guarded for test stubs without it.
  createTrackedEffect(() => {
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    if (setEl) ro.observe(setEl);
    if (viewportEl) ro.observe(viewportEl);
    return () => ro.disconnect();
  });

  const durationSeconds = createMemo(() => {
    const speed = Math.max(0.5, store.extras.ticker.speed);
    return Math.max(8, setWidth() / (40 * speed));
  });
  const duration = createMemo(() => `${durationSeconds().toFixed(2)}s`);

  // N1 — changing the speed changes `animation-duration`, which otherwise
  // restarts the loop at 0. Capture the visual fraction before the style
  // update, then seek the animation to the same fraction under the new
  // duration. Direction and pause state are untouched.
  let lastDurationSeconds = 0;
  createEffect(
    () => {
      const seconds = durationSeconds();
      const anim = trackEl?.getAnimations?.()[0];
      const raw = anim?.currentTime;
      const current = typeof raw === 'number' ? raw : null;
      const changed = lastDurationSeconds > 0 && Math.abs(seconds - lastDurationSeconds) > 0.001;
      const fraction =
        changed && current != null && current >= 0
          ? (current % (lastDurationSeconds * 1000)) / (lastDurationSeconds * 1000)
          : null;
      lastDurationSeconds = seconds;
      return { seconds, fraction };
    },
    (next) => {
      if (next.fraction == null || !trackEl) return;
      const anim = trackEl.getAnimations?.()[0];
      if (!anim) return;
      try {
        anim.currentTime = next.fraction * next.seconds * 1000;
      } catch {
        /* non-seekable animation (older engine) — CSS duration still applies */
      }
    },
  );

  const offset = createMemo(() =>
    Math.max(0, Math.min(TICKER_OFFSET_Y_MAX, store.extras.ticker.offsetY)),
  );

  const stop = () => {
    try {
      mux?.stop();
    } catch {
      /* ignore */
    }
    mux = null;
  };

  const start = () => {
    stop();
    // Clear removed symbols so a later re-enable never flashes old prices.
    setQuotes(reconcile({}));
    setConn('live');
    const requested = [...store.extras.ticker.symbols];
    if (!requested.length) return;
    const sourceId = store.source;
    // REST seed so the band paints instantly. Live ticks that land before the
    // fetch resolves win — never overwrite a quote the mux already delivered.
    void fetchWatchlistTickers(requested, sourceId)
      .then((seed) => {
        const at = Date.now();
        for (const [symbol, ticker] of Object.entries(seed)) {
          if (!quotes[symbol]) {
            setQuotes((q) => {
              q[symbol] = {
                symbol,
                price: ticker.price,
                change: ticker.change,
                at,
              };
            });
          }
        }
      })
      .catch(() => {});
    mux = startWatchlistQuotes({
      sourceId,
      symbols: requested,
      onQuote: (u) =>
        setQuotes((q) => {
          q[u.symbol] = { ...u, at: Date.now() };
        }),
      onStatus: (s: QuoteMuxStatus) => {
        if (s.state === 'open') {
          setConn('live');
        } else if (s.state === 'closed') {
          setConn(s.mode === 'none' ? 'snapshot' : 'offline');
        }
        // `reconnecting` keeps the last state; staleness covers the gap.
      },
      onError: () => setConn('offline'),
    });
  };

  // Single effect owns the lifecycle (runs on mount too) — a separate
  // mount effect would open a second mux on every mount.
  createTrackedEffect(() => {
    // Restart when symbols / source change (runs once on mount too).
    void store.extras.ticker.symbols.join(',');
    void store.source;
    start();
  });
  onCleanup(stop);

  // Staleness is time-based, not tick-based: a quiet symbol must age even when
  // every other symbol keeps ticking.
  const clock = setInterval(() => setNow(Date.now()), 5_000);
  onCleanup(() => clearInterval(clock));

  const select = (symbol: string) => {
    const sym = symbol.trim().toUpperCase();
    if (!sym) return;
    // Same contract as a watchlist row: focus the chart and load its history.
    setStore('symbol', sym);
    persist();
    void loadSymbolData(sym, store.interval, store.source).catch(() => {});
  };

  // Playwright-only tick injection: pushes into the same store path the mux
  // uses. Guarded by a build flag so a product bundle never exposes it.
  if (import.meta.env?.VITE_E2E === '1' && typeof window !== 'undefined') {
    const hook = (quote: QuoteUpdate) =>
      setQuotes((q) => {
        q[quote.symbol] = { ...quote, at: Date.now() };
      });
    window.__AXIS_TICKER_QUOTE__ = hook;
    onCleanup(() => {
      if (window.__AXIS_TICKER_QUOTE__ === hook) delete window.__AXIS_TICKER_QUOTE__;
    });
  }

  const resetOffset = () => {
    setStore('extras', 'ticker', 'offsetY', 0);
    persist();
  };

  const handleDragStart = (e: PointerEvent) => {
    if (!sectionEl) return;
    e.preventDefault();
    e.stopPropagation();
    const startY = offset();
    const startClientY = e.clientY;
    setDragPreview(startY);
    setDragging(true);
    document.body.classList.add('axis-ticker-dragging');

    const onMove = (ev: PointerEvent) => {
      // 0 is the band's natural layout slot; a negative offset would paint the
      // band over the command/module bars.
      const next = Math.max(0, Math.min(TICKER_OFFSET_Y_MAX, startY + ev.clientY - startClientY));
      setDragPreview(next);
    };

    const detach = () => {
      setDragging(false);
      setDragPreview(offset());
      document.body.classList.remove('axis-ticker-dragging');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', cancel);
      endDrag = null;
    };
    const finish = () => {
      const next = dragPreview();
      detach();
      // Single durable write at drop; moves stay transient.
      setStore('extras', 'ticker', 'offsetY', next);
      persist();
    };
    const cancel = () => {
      detach();
    };
    endDrag = (commit: boolean) => {
      if (commit) finish();
      else cancel();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', cancel);
  };

  // A drag in flight must not outlive the band — symbols can empty out and
  // unmount <PriceTicker/> mid-gesture, leaving listeners bound to a dead node.
  onCleanup(() => {
    endDrag?.(false);
  });

  const onFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.classList?.contains('axis-extra-tick')) setItemFocus(true);
  };
  const onFocusOut = (e: FocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (!next || !sectionEl?.contains(next)) setItemFocus(false);
  };

  // Coarse pointers freeze on press-and-hold anywhere; tap still selects.
  // N2 — the chip confirms the freeze for 1.5s after release; it is
  // `aria-hidden` and `pointer-events:none`, so it neither announces nor
  // intercepts the next tap.
  const clearPausedChipTimer = () => {
    if (pausedChipTimer != null) {
      clearTimeout(pausedChipTimer);
      pausedChipTimer = null;
    }
  };
  const showPausedChip = () => {
    clearPausedChipTimer();
    setPausedChip(true);
  };
  const schedulePausedChipHide = () => {
    clearPausedChipTimer();
    pausedChipTimer = setTimeout(() => {
      pausedChipTimer = null;
      setPausedChip(false);
    }, 1_500);
  };
  const onPointerDown = (e: PointerEvent) => {
    if (finePointer() || e.pointerType === 'mouse') return;
    setTouchFrozen(true);
    showPausedChip();
  };
  const releaseTouch = () => {
    if (!touchFrozen()) return;
    setTouchFrozen(false);
    schedulePausedChipHide();
  };
  onCleanup(clearPausedChipTimer);

  const connTitle = createMemo(() => {
    if (conn() === 'snapshot') return 'Snapshot quotes — not live';
    if (conn() === 'offline') return 'Offline — last known prices';
    return undefined;
  });

  const cssVars = createMemo(() => ({
    '--ticker-item-gap': `${store.extras.ticker.itemSpacing}rem`,
    '--ticker-band-height': `${store.extras.ticker.bandHeight}px`,
    '--ticker-font-size': `${store.extras.ticker.fontSize}px`,
    '--ticker-opacity': String(store.extras.ticker.opacity),
    // Persisted offset is reserved header space, never an overlay.
    '--ticker-offset': `${offset()}px`,
    transform: dragging() ? `translateY(${dragPreview() - offset()}px)` : undefined,
  }));

  return (
    <section
      ref={(el) => {
        sectionEl = el;
      }}
      class={[
        'axis-extra-ticker',
        {
          'is-static': staticMode(),
          'is-paused': paused(),
          'is-dragging': dragging(),
          'is-touch-frozen': touchFrozen(),
        },
      ]}
      data-testid="axis-extra-ticker"
      data-ticker-dir={store.extras.ticker.direction}
      data-conn={conn()}
      aria-label="Price ticker"
      title={connTitle()}
      style={cssVars()}
      onFocusIn={onFocusIn}
      onFocusOut={onFocusOut}
      onPointerDown={onPointerDown}
      onPointerUp={releaseTouch}
      onPointerCancel={releaseTouch}
      onPointerLeave={releaseTouch}
    >
      <Show when={!staticMode()}>
        <button
          type="button"
          class="axis-extra-ticker-pause"
          data-testid="axis-extra-ticker-pause"
          aria-label="Pause price ticker"
          aria-pressed={paused() ? 'true' : 'false'}
          onClick={() => setPaused((p) => !p)}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span aria-hidden="true">{paused() ? '▶' : '⏸'}</span>
        </button>
      </Show>
      <Show when={store.extras.ticker.draggable && finePointer()}>
        <div
          class="axis-extra-ticker-handle"
          aria-hidden="true"
          title="Drag to reposition; double-click to reset"
          onPointerDown={handleDragStart}
          onDblClick={resetOffset}
        >
          <div class="axis-extra-ticker-handle-bar" />
        </div>
      </Show>
      <Show when={pausedChip()}>
        <span
          class="axis-extra-ticker-paused-chip"
          data-testid="axis-extra-ticker-paused-chip"
          aria-hidden="true"
        >
          Paused
        </span>
      </Show>
      <div
        ref={(el) => {
          viewportEl = el;
          queueMicrotask(measure);
        }}
        class="axis-extra-ticker-viewport"
        data-testid="axis-extra-ticker-viewport"
      >
        <div
          ref={(el) => {
            trackEl = el;
          }}
          class="axis-extra-ticker-track"
          style={{ '--ticker-duration': duration() }}
        >
          <div
            ref={(el) => {
              setEl = el;
              queueMicrotask(measure);
            }}
            class="axis-extra-ticker-set"
            data-testid="axis-extra-ticker-set"
          >
            <For each={symbols()}>
              {(symbol) => (
                <TickerItem
                  symbol={symbol}
                  quotes={quotes}
                  chartSymbol={chartSymbol()}
                  chartBars={store.bars}
                  showChange={store.extras.ticker.showChange}
                  decimalsMode={store.priceScaleDecimals}
                  conn={conn()}
                  now={now()}
                  select={select}
                />
              )}
            </For>
          </div>
          {/* Clone — hidden from assistive tech and out of the tab order, shown only to close the loop. */}
          <Show when={!staticMode()}>
            <div
              class="axis-extra-ticker-set"
              aria-hidden="true"
              inert
              data-testid="axis-extra-ticker-set-clone"
            >
              <For each={symbols()}>
                {(symbol) => (
                  <TickerItem
                    symbol={symbol}
                    quotes={quotes}
                    chartSymbol={chartSymbol()}
                    chartBars={store.bars}
                    showChange={store.extras.ticker.showChange}
                    decimalsMode={store.priceScaleDecimals}
                    conn={conn()}
                    now={now()}
                    select={select}
                    clone
                  />
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>
    </section>
  );
};

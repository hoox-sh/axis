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
 * Expandable **telemetry deck** above the status scanline.
 *
 * Four cards, each answering one question with measured data:
 *
 * | Card | Question | Source |
 * |------|----------|--------|
 * | Signal path | Where is the data, which hop is unhealthy? | plane telemetry + paint p95 |
 * | Latency | How slow is a run and a tick → frame? | run samples + `paint-latency` |
 * | Data depth | How much history is loaded, how fresh is the tip? | bar plane + dataset mirror |
 * | Last run | What ran, how big, what did a strategy make? | `store.lastRun` + strategy report |
 *
 * The deck is also the detail home for facts that no longer fit the
 * signal line: the signal-path card carries the engine compose strip
 * (product · runtime · execution · storage) and the header carries the
 * provider identity (venue · market · key) plus the Data and Studio
 * shortcuts.
 *
 * Nothing here is synthetic: when a source has no samples the card says so
 * instead of drawing a fake trend. The deck only mounts while open, so the
 * 500ms paint-latency poll never runs in the background.
 *
 * @module ui/status/TelemetryDeck
 */

import { type Component, Show, createMemo, createSignal, untrack, onSettled } from 'solid-js';
import { STATUS_DECK_HEIGHT_DEFAULT, setDataSourcePanelOpen, store } from '../../store';
import type { RunResult } from '../../indicators/runner';
import {
  buildCumulativeEquity,
  buildStrategyReport,
  formatMoney,
  formatPct,
} from '../../results/strategy';
import { windowAxisFromMeta } from '../../results/window-axis';
import { barPlane } from '../../stores/bars';
import { paintLatencySamples, paintLatencyStats } from '../../chart/paint-latency';
import { currentSeriesKey } from '../../engine/market-identity';
import { FALLBACK_MAJORS } from '../../data/symbol-catalog';
import { copyToClipboard } from '../clipboard';
import { Icons } from '../icons';
import { useNow } from '../clock';
import { formatBarCount } from '../bar-count';
import { formatLatency } from '../telemetry';
import { useHudSnapshot } from '../hud-snapshot';
import { openStudioPage } from '../studio/open-studio';
import { Sparkline } from './Sparkline';
import { SignalPath } from './SignalPath';
import {
  buildStatusMetrics,
  formatAge,
  formatStatusSnapshot,
  signalWord,
  type StrategySummary,
} from './status-metrics';
import { useDatasetBarCount } from './use-dataset-bars';
import { cleanupCollector } from '../../store/cleanup-collector';
import { streamWireState } from '../../streams/stream-live';
import { fpsSnapshot, useFps } from '../use-fps';

/** FPS chip tone for the wire card row. */
function fpsStateOf(fps: number, active: boolean): string {
  if (!active) return 'idle';
  if (fps >= 50) return 'ok';
  if (fps >= 30) return 'warn';
  return 'err';
}

/** Whole-percent helper for the depth card (`50%`, not `50.00%`). */
function pctInt(v: number): string {
  return `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;
}

/** Props for {@link TelemetryDeck}. */
export interface TelemetryDeckProps {
  /** Close the deck (header × or Escape from the shell). */
  onClose: () => void;
}

/** Four-card telemetry surface that expands above the status scanline. */
export const TelemetryDeck: Component<TelemetryDeckProps> = (props): JSX.Element => {
  const now = useNow();
  const hud = useHudSnapshot();
  const datasetBars = useDatasetBarCount();
  const [copied, setCopied] = createSignal(false);
  const [paint, setPaint] = createSignal({
    stats: paintLatencyStats(),
    samples: paintLatencySamples(),
  });
  const [fps, setFps] = createSignal(fpsSnapshot());
  useFps(setFps);

  onSettled(() => {
    const cleanups = cleanupCollector();
    const id = globalThis.setInterval(() => {
      setPaint({ stats: paintLatencyStats(), samples: paintLatencySamples() });
    }, 500);
    // Escape closes the deck unless a field owns the key or a popover / modal
    // is open (first Escape closes that surface, second closes the deck).
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      if (
        typeof document !== 'undefined' &&
        document.querySelector(
          '[role="dialog"][aria-modal="true"], [data-testid="axis-command-palette"]',
        )
      ) {
        return;
      }
      props.onClose();
    };
    globalThis.addEventListener('keydown', onKey, true);
    cleanups.add(() => {
      globalThis.clearInterval(id);
      globalThis.removeEventListener('keydown', onKey, true);
    });
    return () => cleanups.dispose();
  });

  /** Strategy summary — recomputed on reload / fill-mode change, not per tick. */
  const strategy = createMemo<StrategySummary | null>(() => {
    const r = store.lastRun as RunResult | null;
    if (!r?.events?.length) return null;
    void store.chartDataGen;
    void store.strategyUi?.slippageNextOpen;
    const bars = untrack(() => store.bars);
    const rep = buildStrategyReport(r.events as never[], bars, {
      fillMode: store.strategyUi?.slippageNextOpen ? 'next_open' : 'close',
      axis: windowAxisFromMeta(r.meta),
    });
    if (!rep.stats.trades) return null;
    return {
      stats: rep.stats,
      equity: buildCumulativeEquity(rep.trades).map((s) => s.equity),
    };
  });

  const seriesKey = () =>
    currentSeriesKey({
      exchange: store.exchange || 'binance',
      symbol: store.symbol || '',
      interval: store.interval || '',
      catalog: FALLBACK_MAJORS,
    });

  const metrics = createMemo(() =>
    buildStatusMetrics({
      identity: {
        symbol: store.symbol,
        interval: store.interval,
        exchange: store.exchange,
        venue: store.provider?.venue,
        market: store.provider?.market,
        authMode: store.provider?.authMode,
        engine: store.engine || store.activePlugins?.engine || 'server',
        source: store.source,
        stream: store.live?.streamId || store.activePlugins?.stream || '',
      },
      telemetry: store.telemetry,
      hud: hud(),
      runLatencySamples: store.telemetry?.runLatencySamples ?? [],
      lastRunMs: store.lastRunMs,
      paint: paint().stats,
      paintSamples: paint().samples,
      windowBars: barPlane.length,
      datasetBars: datasetBars(),
      lastBarTime: barPlane.bars[barPlane.bars.length - 1]?.time ?? null,
      lastRun: (store.lastRun as RunResult | null) ?? null,
      strategy: strategy(),
      feed: store.live?.feeds?.[seriesKey()] ?? null,
      wire: (() => {
        void now();
        return streamWireState();
      })(),
      fps: fps().fps,
      fpsActive: fps().active,
      appStatus: store.status,
      now: now(),
    }),
  );

  /** Preferred body height from the persisted slice, viewport-clamped in CSS. */
  const bodyHeight = () =>
    Math.max(160, (store.statusPanel?.height ?? STATUS_DECK_HEIGHT_DEFAULT) - 34);

  /** Total rolling samples across both windows, with correct plural. */
  const sampleCount = () => {
    const n = metrics().runLatency.n + metrics().paintLatency.n;
    return `${n} sample${n === 1 ? '' : 's'}`;
  };

  /** `tick 2s` / `no tick yet` — never a bare dash for a missing tick. */
  const tickLabel = () =>
    metrics().depth.tickAgeMs == null
      ? 'no tick yet'
      : `tick ${formatAge(metrics().depth.tickAgeMs)}`;

  const budgetPct = () => {
    const p95 = metrics().paintLatency.p95;
    const budget = metrics().paintLatency.budgetMs;
    if (p95 == null) return 0;
    return Math.min(100, Math.max(2, (p95 / budget) * 100));
  };

  const budgetTone = () => {
    const p95 = metrics().paintLatency.p95;
    const budget = metrics().paintLatency.budgetMs;
    if (p95 == null) return 'idle';
    if (p95 <= budget) return 'ok';
    if (p95 <= budget * 2) return 'warn';
    return 'err';
  };

  const copySnapshot = async () => {
    if (await copyToClipboard(formatStatusSnapshot(metrics()))) {
      setCopied(true);
      globalThis.setTimeout(() => setCopied(false), 1200);
    }
  };

  return (
    <section
      class="axis-telemetry-deck"
      id="axis-telemetry-deck"
      aria-label="Telemetry"
      data-testid="axis-telemetry-deck"
      data-state={metrics().health}
    >
      <header class="axis-telemetry-head">
        <span class="axis-telemetry-eyebrow">Telemetry</span>
        {/* Provider identity cut from the scanline row: venue · market · key. */}
        <span
          class="axis-telemetry-ident"
          title={`${metrics().identity.venue || metrics().identity.exchange || '—'} ${
            metrics().identity.market || 'spot'
          } · ${metrics().identity.authMode || 'public'}`}
        >
          {metrics().identity.symbol || '—'} · {metrics().identity.interval || '—'} ·{' '}
          {metrics().identity.venue || metrics().identity.exchange || '—'}
          <Show when={metrics().identity.market && metrics().identity.market !== 'spot'}>
            · {metrics().identity.market}
          </Show>
          <Show when={metrics().identity.authMode === 'authenticated'}> · key</Show>
        </span>
        <span class="axis-telemetry-live" data-state={metrics().health}>
          <i aria-hidden="true" />
          {signalWord(metrics().health)}
        </span>
        <span class="axis-telemetry-updated">{tickLabel()}</span>
        <Show when={metrics().feed}>
          {(f) => (
            <span
              class="axis-telemetry-feed"
              title={`Feed ${f().status} · verified ${f().verified}${
                f().have != null && f().need != null ? ` · ${f().have}/${f().need} bars` : ''
              } · updated ${formatAge(f().ageMs)} ago`}
            >
              feed {f().status}
            </span>
          )}
        </Show>
        <span class="axis-telemetry-head-spacer" />
        <Show when={copied()}>
          <span class="axis-telemetry-copied">
            <Icons.check size={11} /> Copied
          </span>
        </Show>
        <button
          type="button"
          class="sc-btn sc-btn-ghost axis-telemetry-head-btn"
          title="Open the Data Source Manager"
          data-testid="axis-telemetry-data"
          onClick={() => {
            props.onClose();
            setDataSourcePanelOpen(true);
          }}
        >
          Data
        </button>
        <button
          type="button"
          class="sc-btn sc-btn-ghost axis-telemetry-head-btn"
          title="Open Studio — Wire"
          data-testid="axis-telemetry-studio"
          onClick={() => {
            props.onClose();
            openStudioPage('wire');
          }}
        >
          Studio
        </button>
        <button
          type="button"
          class="sc-btn sc-btn-ghost axis-telemetry-head-btn"
          title="Copy a plain-text telemetry snapshot"
          data-testid="axis-telemetry-copy"
          onClick={() => void copySnapshot()}
        >
          <Icons.copy size={12} />
        </button>
        <button
          type="button"
          class="sc-btn sc-btn-ghost axis-telemetry-head-btn"
          title="Close telemetry"
          aria-label="Close telemetry"
          data-testid="axis-telemetry-close"
          onClick={() => props.onClose()}
        >
          <Icons.x size={12} />
        </button>
      </header>

      <div class="axis-telemetry-body" style={{ 'max-height': `min(${bodyHeight()}px, 50dvh)` }}>
        <div class="axis-telemetry-grid">
          {/* 1 — Signal path */}
          <article class="axis-tcard axis-tcard--path" data-testid="axis-telemetry-path">
            <header class="axis-tcard-head">
              <span class="axis-tcard-eyebrow">Signal path</span>
              <span class="axis-tcard-note" title={metrics().path.headline}>
                {metrics().path.headline}
              </span>
            </header>
            <SignalPath nodes={metrics().path.nodes} hops={metrics().path.hops} />
            <Show when={metrics().compose}>
              {(c) => (
                <div class="axis-tcompose" data-testid="axis-telemetry-compose">
                  <span class="axis-tcompose-key">Engine</span>
                  <span class="axis-tcompose-val" title={`${c().product} — ${hud().endpoint}`}>
                    {c().product}
                  </span>
                  <span class="axis-tcompose-key">Runtime</span>
                  <span class="axis-tcompose-val">
                    {c().run} · {c().topology}
                  </span>
                  <span class="axis-tcompose-key">Execution</span>
                  <span class="axis-tcompose-val">
                    {c().mode} · {c().hop}
                  </span>
                  <span class="axis-tcompose-key">Storage</span>
                  <span class="axis-tcompose-val">{c().storage}</span>
                </div>
              )}
            </Show>
          </article>

          {/* 2 — Latency */}
          <article class="axis-tcard axis-tcard--latency" data-testid="axis-telemetry-latency">
            <header class="axis-tcard-head">
              <span class="axis-tcard-eyebrow">Latency</span>
              <span class="axis-tcard-note">{sampleCount()}</span>
            </header>
            <div class="axis-tlat">
              <div class="axis-tlat-row" data-testid="axis-telemetry-latency-run">
                <span class="axis-tlat-key">Run</span>
                <Sparkline values={metrics().runLatency.samples} tone="accent" height={22} />
                <span class="axis-tlat-figs">
                  <span>
                    last <b>{formatLatency(metrics().runLatency.last)}</b>
                  </span>
                  <span>
                    p50 <b>{formatLatency(metrics().runLatency.p50)}</b>
                  </span>
                  <span>
                    p95 <b>{formatLatency(metrics().runLatency.p95)}</b>
                  </span>
                </span>
              </div>
              <Show when={metrics().paintLatency.n > 0}>
                <div class="axis-tlat-row" data-testid="axis-telemetry-latency-paint">
                  <span class="axis-tlat-key">Paint</span>
                  <Sparkline values={metrics().paintLatency.samples} tone="up" height={22} />
                  <span class="axis-tlat-figs">
                    <span>
                      p50 <b>{formatLatency(metrics().paintLatency.p50)}</b>
                    </span>
                    <span>
                      p95 <b>{formatLatency(metrics().paintLatency.p95)}</b>
                    </span>
                    <span>
                      worst <b>{formatLatency(metrics().paintLatency.max)}</b>
                    </span>
                  </span>
                </div>
              </Show>
            </div>
            <Show
              when={metrics().paintLatency.n > 0}
              fallback={
                <p class="axis-tempty axis-tempty--bottom">
                  Tick → frame samples appear after the first live tick
                  {metrics().paintLatency.suspended > 0
                    ? ` · ${metrics().paintLatency.suspended} suspended`
                    : ''}
                </p>
              }
            >
              <div
                class="axis-tbudget"
                title={`Paint p95 ${formatLatency(metrics().paintLatency.p95)} against a ${metrics().paintLatency.budgetMs.toFixed(1)}ms frame budget`}
              >
                <span class="axis-tbudget-cap">
                  p95 {formatLatency(metrics().paintLatency.p95)} of{' '}
                  {metrics().paintLatency.budgetMs.toFixed(1)}ms frame
                </span>
                <span class="axis-tbudget-track">
                  <span
                    class={`axis-tbudget-fill is-${budgetTone()}`}
                    style={{ width: `${budgetPct()}%` }}
                  />
                </span>
              </div>
            </Show>
          </article>

          {/* 2b — Wire / AXB1 / fps */}
          <Show when={metrics().wire}>
            {(w) => (
              <article class="axis-tcard axis-tcard--wire" data-testid="axis-telemetry-wire">
                <header class="axis-tcard-head">
                  <span class="axis-tcard-eyebrow">Wire</span>
                  <span
                    class={['axis-tcard-note', w().axb1 > 0 ? 'text-accent-2' : 'text-orange']}
                    title={`${w().axb1} AXB1 binary envelopes · ${w().json} JSON frames`}
                  >
                    {w().encoding} · {w().open ? 'socket open' : 'socket down'}
                  </span>
                </header>
                <div class="axis-twire-grid">
                  <span class="axis-twire-key">Frames</span>
                  <span class="axis-twire-val">
                    <b>{w().axb1}</b> axb1 · <b>{w().json}</b> json
                  </span>
                  <span class="axis-twire-key">Deltas</span>
                  <span class="axis-twire-val">
                    <b>{w().deltas}</b>
                  </span>
                  <span class="axis-twire-key">Fulls</span>
                  <span class="axis-twire-val">
                    <b>{w().fulls}</b>
                  </span>
                  <span class="axis-twire-key">Closes</span>
                  <span class="axis-twire-val">
                    <b>{w().closes}</b>
                  </span>
                  <span class="axis-twire-key">Transport</span>
                  <span class="axis-twire-val">{w().transport}</span>
                  <span class="axis-twire-key">Last frame</span>
                  <span class="axis-twire-val">
                    {w().lastFrameAgeMs != null ? `${formatAge(w().lastFrameAgeMs)} ago` : 'none'}
                  </span>
                </div>
                <div class="axis-twire-health">
                  <Show when={w().seqGaps > 0}>
                    <span class="text-orange" title="Sequence gaps detected on the live wire">
                      {w().seqGaps} seq gaps
                    </span>
                  </Show>
                  <Show when={w().resyncs > 0}>
                    <span class="text-orange">{w().resyncs} resyncs</span>
                  </Show>
                  <Show when={w().jsonFallbacks > 0}>
                    <span class="text-orange">{w().jsonFallbacks} json fallbacks</span>
                  </Show>
                  <Show when={w().malformed > 0}>
                    <span class="text-red">{w().malformed} malformed</span>
                  </Show>
                  <Show when={w().reconnectAttempts > 0}>
                    <span>{w().reconnectAttempts} reconnects</span>
                  </Show>
                  <span class="axis-twire-fps" data-state={fpsStateOf(w().fps, w().fpsActive)}>
                    <b>{w().fpsActive ? w().fps : '—'}</b> fps
                  </span>
                </div>
              </article>
            )}
          </Show>

          {/* 3 — Data depth */}
          <article class="axis-tcard axis-tcard--depth" data-testid="axis-telemetry-depth">
            <header class="axis-tcard-head">
              <span class="axis-tcard-eyebrow">Data depth</span>
              <span class="axis-tcard-note">{pctInt(metrics().depth.windowShare)} in window</span>
            </header>
            <div class="axis-tdepth-figure">
              {formatBarCount(metrics().depth.datasetBars)}
              <span>bars in dataset</span>
            </div>
            <div
              class="axis-tdepth-bar"
              role="img"
              aria-label={`${metrics().depth.windowBars} bars in the chart window of ${metrics().depth.datasetBars} in the dataset`}
            >
              <span
                class="axis-tdepth-win"
                style={{ width: `${pctInt(metrics().depth.windowShare)}` }}
              />
              <Show when={metrics().depth.backfillBars > 0}>
                <span class="axis-tdepth-back" />
              </Show>
            </div>
            <div class="axis-tdepth-legend">
              <span>
                <i class="is-win" aria-hidden="true" />
                window {formatBarCount(metrics().depth.windowBars)}
              </span>
              <Show
                when={metrics().depth.backfillBars > 0}
                fallback={<span class="axis-tdepth-note">window = dataset</span>}
              >
                <span>
                  <i class="is-back" aria-hidden="true" />
                  backfill {formatBarCount(metrics().depth.backfillBars)}
                </span>
              </Show>
            </div>
            <div class="axis-tdepth-fresh">
              <span>
                tick{' '}
                <b>
                  {metrics().depth.tickAgeMs == null
                    ? 'none'
                    : formatAge(metrics().depth.tickAgeMs)}
                </b>
              </span>
              <span>
                bar <b>{formatAge(metrics().depth.lastBarAgeMs)}</b>
              </span>
              <span class="axis-tdepth-tf">{metrics().identity.interval || '—'}</span>
            </div>
          </article>

          {/* 4 — Last run */}
          <article class="axis-tcard axis-tcard--run" data-testid="axis-telemetry-run">
            <header class="axis-tcard-head">
              <span class="axis-tcard-eyebrow">Last run</span>
              <Show when={metrics().lastRun}>
                {(r) => (
                  <span class={['axis-tcard-note', { 'text-red': r().status === 'error' }]}>
                    {r().status}
                  </span>
                )}
              </Show>
            </header>
            <Show
              when={metrics().lastRun}
              fallback={
                <p class="axis-tempty">
                  No run yet. Run a script to populate plots, events and strategy P&amp;L.
                </p>
              }
            >
              {(r) => (
                <>
                  <div class="axis-trun-name" title={r().name}>
                    {r().name}
                  </div>
                  <div class="axis-trun-stats">
                    <span>
                      <b>{formatLatency(r().ms)}</b> run
                    </span>
                    <span>
                      <b>{r().series}</b> series
                    </span>
                    <span>
                      <b>{r().events}</b> events
                    </span>
                    <span>
                      <b>{formatBarCount(r().bars)}</b> bars
                    </span>
                    <Show when={r().errors > 0}>
                      <span class="text-red">
                        <b>{r().errors}</b> errors
                      </span>
                    </Show>
                  </div>
                  <Show
                    when={metrics().strategy}
                    fallback={<p class="axis-trun-note">Indicator run · no strategy events</p>}
                  >
                    {(s) => (
                      <>
                        <div class="axis-trun-eq">
                          <Sparkline
                            values={s().equity}
                            tone={s().stats.totalPnl >= 0 ? 'up' : 'down'}
                            fill
                            includeZero
                            height={30}
                          />
                          <span
                            class={[
                              'axis-trun-pnl',
                              {
                                'text-accent-2': s().stats.totalPnl >= 0,
                                'text-red': s().stats.totalPnl < 0,
                              },
                            ]}
                          >
                            {formatMoney(s().stats.totalPnl)}
                          </span>
                        </div>
                        <div class="axis-trun-stats">
                          <span>
                            <b>{s().stats.trades}</b> trades
                          </span>
                          <span>
                            <b>{formatPct(s().stats.winRate)}</b> win
                          </span>
                          <span>
                            <b>{formatPct(s().stats.maxDD)}</b> max DD
                          </span>
                          <span>
                            <b>
                              {Number.isFinite(s().stats.profitFactor)
                                ? s().stats.profitFactor.toFixed(2)
                                : '—'}
                            </b>{' '}
                            PF
                          </span>
                        </div>
                      </>
                    )}
                  </Show>
                </>
              )}
            </Show>
          </article>
        </div>
      </div>
    </section>
  );
};

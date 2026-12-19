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
 * Price-scale toggles on the **main (price) pane** corner:
 * left of the right price scale, above the time (month) axis.
 *
 * **[A]** auto-scale · **[L]** logarithmic · **[$]** right scale labels ·
 * **[N]** series last-value labels · **[T]** plot names on those labels ·
 * **[.n]** price decimals (auto/0–8).
 *
 * Mounted via portal into the price pane DOM (`paneDomId('price')`) so volume
 * / indicator panes do not push the cluster to the host bottom-right.
 *
 * @module chart/ChartScaleControls
 */

import {
  type Component,
  Show,
  createSignal,
  createMemo,
  createTrackedEffect,
  onSettled,
} from 'solid-js';
import { Portal } from '@solidjs/web';
import { store, setStore, persist, setPriceScaleDecimals } from '../store';
import { applyPriceScaleDecimals, getManager } from './manager-access';
import { applyLabelPrefsToChart } from './label-prefs';
import { measureChartPlotRect } from './plot-rect';
import { panePlotHost } from './pane-badge';
import { RIGHT_PRICE_SCALE_WIDTH } from './series-factory';
import { CHART_SCALE_EVENT } from './context-actions';
import { Icons } from '../ui/icons';
import { Tooltip } from '../ui/kit';
import { chartSettingsOpen, toggleChartSettings } from '../ui/chart-settings-state';
import {
  cyclePriceScaleDecimalsMode,
  normalizePriceScaleDecimalsMode,
  priceScaleDecimalsLabel,
  resolvePriceDecimals,
} from './price-precision';
import { cleanupCollector } from '../store/cleanup-collector';

/** Fallback time-axis height when LWC `timeScale().height()` is unavailable. */
const TIME_SCALE_FALLBACK_PX = 26;
/** Gap between controls and the scale gutters. */
const GUTTER_GAP_PX = 4;

/**
 * [A][L][$][N][T] cluster for the price pane — sits in the plot-area corner
 * (above time scale, left of right price scale).
 */
export const ChartScaleControls: Component = (): JSX.Element => {
  const [autoOn, setAutoOn] = createSignal(true);
  const [logOn, setLogOn] = createSignal(false);
  const [labelsOn, setLabelsOn] = createSignal(true);
  const [namesOn, setNamesOn] = createSignal(true);
  const [titlesOn, setTitlesOn] = createSignal(true);
  /** Price pane host for portal mount (null until manager creates it). */
  const [paneEl, setPaneEl] = createSignal<HTMLElement | null>(null);
  /** Dynamic offsets so we clear the LWC time axis + price gutter. */
  const [inset, setInset] = createSignal({
    right: RIGHT_PRICE_SCALE_WIDTH + GUTTER_GAP_PX,
    bottom: TIME_SCALE_FALLBACK_PX + GUTTER_GAP_PX,
  });

  const syncFromManager = () => {
    const m = getManager();
    if (!m) {
      // Fall back to persisted preference before manager is ready
      setLabelsOn(store.priceScaleLabelsVisible !== false);
      setNamesOn(store.lastValueLabelsVisible !== false);
      setTitlesOn(store.lastValueNamesVisible !== false);
      return;
    }
    setAutoOn(m.isPriceAutoScale());
    setLogOn(m.isPriceLogScale());
    setLabelsOn(m.isPriceScaleLabelsVisible());
    setNamesOn(m.isLastValueLabelsVisible());
    setTitlesOn(m.isLastValueNamesVisible());
  };

  /** Resolve price-pane host + measure scale gutters for corner placement. */
  const measure = () => {
    const m = getManager();
    if (!m) {
      setPaneEl(null);
      return;
    }
    // Preferred mount: the price pane's own plot cell (middle <td> of the LWC
    // row). The pane div spans the whole chart stack, so `bottom: timeAxis`
    // there landed the cluster above the time axis / under the last sub-pane
    // instead of in the price chart's bottom-right corner.
    let cell: HTMLElement | null = null;
    try {
      const row = m.getPane?.('price')?.chart?.panes?.()[0]?.getHTMLElement?.();
      if (row) cell = panePlotHost(row as HTMLElement);
    } catch {
      cell = null;
    }
    if (cell) {
      setPaneEl(cell);
      setInset({ right: GUTTER_GAP_PX, bottom: GUTTER_GAP_PX });
      return;
    }
    // Fallback (older hosts / tests): whole pane div, offsets clear the scales.
    let el: HTMLElement | null = null;
    try {
      el = document.getElementById(m.paneDomId('price'));
    } catch {
      el = null;
    }
    setPaneEl(el);

    let timeH = TIME_SCALE_FALLBACK_PX;
    try {
      const pricePane = m.getPane?.('price');
      const ts = pricePane?.chart?.timeScale?.();
      const h = typeof ts?.height === 'function' ? Number(ts.height()) : NaN;
      if (Number.isFinite(h) && h > 0) timeH = h;
    } catch {
      /* keep fallback */
    }

    const labels = store.priceScaleLabelsVisible !== false;
    // Live LWC scale width (last-value titles can grow the gutter past the
    // 72px minimum). Fall back to the layout constant / measured time axis.
    let rightW = labels ? RIGHT_PRICE_SCALE_WIDTH : 0;
    try {
      const pricePane = m.getPane?.('price');
      const plot = measureChartPlotRect(pricePane?.chart, el);
      if (plot.rightScale > 0) rightW = plot.rightScale;
      else if (!labels) rightW = 0;
      if (plot.timeScale > 0) timeH = plot.timeScale;
    } catch {
      /* keep fallbacks */
    }
    setInset({
      right: rightW + GUTTER_GAP_PX,
      bottom: timeH + GUTTER_GAP_PX,
    });
  };

  onSettled(() => {
    const cleanups = cleanupCollector();
    // Apply persisted label prefs as soon as manager exists
    applyLabelPrefsToChart();
    syncFromManager();
    measure();

    // Manager / panes mount slightly after ChartHost; retry a few frames
    const t0 = window.setTimeout(() => {
      syncFromManager();
      measure();
    }, 0);
    const t1 = window.setTimeout(measure, 50);
    const t2 = window.setTimeout(measure, 200);

    const onResize = () => measure();
    const onScaleEvent = () => syncFromManager();
    window.addEventListener('resize', onResize);
    window.addEventListener(CHART_SCALE_EVENT, onScaleEvent);

    // Pane height / multi-pane layout changes
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measure());
      const host = document.querySelector('[data-axis-panes]');
      if (host) ro.observe(host);
    }

    cleanups.add(() => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', onResize);
      window.removeEventListener(CHART_SCALE_EVENT, onScaleEvent);
      ro?.disconnect();
    });
    return () => cleanups.dispose();
  });

  // Symbol/history reloads re-enable auto-scale via afterDataReload
  createTrackedEffect(() => {
    void store.chartDataGen;
    syncFromManager();
    measure();
  });

  // Labels on/off changes the right gutter — re-inset the cluster
  createTrackedEffect(() => {
    const want = store.priceScaleLabelsVisible !== false;
    const m = getManager();
    if (m && m.isPriceScaleLabelsVisible() !== want) {
      m.setPriceScaleLabelsVisible(want);
    }
    setLabelsOn(want);
    measure();
  });

  createTrackedEffect(() => {
    const want = store.lastValueLabelsVisible !== false;
    const m = getManager();
    if (m && m.isLastValueLabelsVisible() !== want) {
      m.setLastValueLabelsVisible(want);
    }
    setNamesOn(want);
  });

  createTrackedEffect(() => {
    const want = store.lastValueNamesVisible !== false;
    const m = getManager();
    if (m && m.isLastValueNamesVisible() !== want) {
      m.setLastValueNamesVisible(want);
    }
    setTitlesOn(want);
  });

  // Multi-pane layout / volume height can move the price pane
  createTrackedEffect(() => {
    void store.panes;
    void store.chartLayout?.mode;
    measure();
  });

  const onAuto = () => {
    const m = getManager();
    if (!m) return;
    setAutoOn(m.togglePriceAutoScale());
  };

  const onLog = () => {
    const m = getManager();
    if (!m) return;
    setLogOn(m.togglePriceLogScale());
  };

  const onLabels = () => {
    const m = getManager();
    const next = m ? m.togglePriceScaleLabelsVisible() : !(store.priceScaleLabelsVisible !== false);
    setLabelsOn(next);
    setStore('priceScaleLabelsVisible', next);
    persist();
    // Gutter width changes after LWC applies options
    queueMicrotask(() => measure());
  };

  const onNames = () => {
    const m = getManager();
    const next = m ? m.toggleLastValueLabelsVisible() : !(store.lastValueLabelsVisible !== false);
    setNamesOn(next);
    setStore('lastValueLabelsVisible', next);
    persist();
  };

  const onTitles = () => {
    const m = getManager();
    const next = m ? m.toggleLastValueNamesVisible() : !(store.lastValueNamesVisible !== false);
    setTitlesOn(next);
    setStore('lastValueNamesVisible', next);
    persist();
  };

  const decimalsMode = createMemo(() => normalizePriceScaleDecimalsMode(store.priceScaleDecimals));
  const decimalsEffective = createMemo(() =>
    resolvePriceDecimals(decimalsMode(), {
      symbol: store.symbol,
      bars: store.bars,
    }),
  );

  const onDecimals = () => {
    const next = cyclePriceScaleDecimalsMode(store.priceScaleDecimals);
    setPriceScaleDecimals(next);
    try {
      applyPriceScaleDecimals();
    } catch {
      /* chart optional */
    }
  };

  // Re-apply when symbol / history / mode changes (auto re-detect)
  createTrackedEffect(() => {
    void store.priceScaleDecimals;
    void store.symbol;
    void store.chartDataGen;
    try {
      applyPriceScaleDecimals();
    } catch {
      /* ignore */
    }
  });

  const btnClass = (active: boolean) =>
    [
      'inline-flex items-center justify-center',
      'min-h-6 min-w-6 px-1.5',
      'font-mono text-[11px] font-semibold leading-none tabular-nums',
      'rounded-[var(--radius-chip)] select-none',
      'transition-colors motion-safe:transition-transform motion-safe:active:translate-y-px',
      'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-text)]',
      active
        ? 'bg-[color-mix(in_srgb,var(--color-accent)_16%,transparent)] text-[var(--color-accent)]'
        : 'bg-transparent text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[color-mix(in_srgb,var(--color-text)_6%,transparent)]',
    ].join(' ');

  /**
   * One cluster button: the kit Tooltip (solid-ui parts over
   * `@ui-sdk/solid/tooltip`) replaces the old `data-tip` CSS pseudo-element —
   * same top/end placement, now also on keyboard focus, with the tip content
   * in the reactive tree instead of an `attr()` string.
   */
  const TipButton = (p: {
    tip: string;
    active: boolean;
    label: string;
    testId: string;
    pressed?: boolean;
    expanded?: boolean;
    onClick: () => void;
    children: JSX.Element;
  }): JSX.Element => (
    <Tooltip
      content={p.tip}
      side="top"
      align="end"
      triggerClass={btnClass(p.active)}
      ariaLabel={p.label}
      triggerTestId={p.testId}
      triggerProps={{
        type: 'button',
        'aria-pressed': p.pressed == null ? undefined : p.pressed ? 'true' : 'false',
        'aria-expanded': p.expanded == null ? undefined : p.expanded ? 'true' : 'false',
      }}
      onClick={p.onClick}
    >
      {p.children}
    </Tooltip>
  );

  const cluster = () => (
    // biome-ignore lint/a11y/useSemanticElements: fieldset would inject UA border/padding styles into the overlay cluster
    <div
      class="axis-chart-scale-controls pointer-events-auto absolute z-[15] flex items-center justify-end gap-1 overflow-visible pointer-coarse:max-w-full pointer-coarse:flex-wrap-reverse"
      style={{
        right: `${inset().right}px`,
        bottom: `${inset().bottom}px`,
      }}
      data-testid="axis-chart-scale-controls"
      role="group"
      aria-label="Price scale controls"
    >
      <TipButton
        tip="Auto scale"
        active={autoOn()}
        pressed={autoOn()}
        label="Auto scale"
        testId="axis-chart-scale-auto"
        onClick={onAuto}
      >
        A
      </TipButton>
      <TipButton
        tip="Log scale"
        active={logOn()}
        pressed={logOn()}
        label="Log scale"
        testId="axis-chart-scale-log"
        onClick={onLog}
      >
        L
      </TipButton>
      <TipButton
        tip="Price labels"
        active={labelsOn()}
        pressed={labelsOn()}
        label="Price labels"
        testId="axis-chart-scale-labels"
        onClick={onLabels}
      >
        $
      </TipButton>
      <TipButton
        tip="Last value"
        active={namesOn()}
        pressed={namesOn()}
        label="Last value"
        testId="axis-chart-scale-names"
        onClick={onNames}
      >
        N
      </TipButton>
      <TipButton
        tip="Plot names"
        active={titlesOn()}
        pressed={titlesOn()}
        label="Plot names"
        testId="axis-chart-scale-titles"
        onClick={onTitles}
      >
        T
      </TipButton>
      <TipButton
        tip={
          decimalsMode() === 'auto'
            ? `Decimals, auto (${decimalsEffective()})`
            : `Decimals, fixed ${decimalsMode()}`
        }
        active={decimalsMode() === 'auto'}
        pressed={decimalsMode() === 'auto'}
        label="Price decimals"
        testId="axis-chart-scale-decimals"
        onClick={onDecimals}
      >
        .{priceScaleDecimalsLabel(decimalsMode())}
      </TipButton>
      <TipButton
        tip="Chart settings"
        active={chartSettingsOpen()}
        pressed={chartSettingsOpen()}
        expanded={chartSettingsOpen()}
        label="Chart settings"
        testId="axis-chart-scale-settings"
        onClick={() => toggleChartSettings()}
      >
        <Icons.settings class="h-3 w-3" />
      </TipButton>
    </div>
  );

  return (
    <Show when={paneEl()} fallback={null}>
      {(el) => <Portal mount={el()}>{cluster()}</Portal>}
    </Show>
  );
};

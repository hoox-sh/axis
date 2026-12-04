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
 * Pane corner badges — indicator name + script action icons (settings, source,
 * eye, re-run, remove). Imperative DOM so {@link PaneManager} can own chrome without
 * Solid mounts per pane.
 *
 * Layout notes (avoid top-left pile-up):
 * - Chart workspace owns the **symbol · interval** chip (`.axis-slot-badge`),
 *   including subtle `· onchain:N` when on-chain series are attached
 *   ({@link ChartWorkspace} / `onchainManagerState.series`).
 * - Price pane **never** shows a redundant "PRICE" label — that conflicted with
 *   the slot chip and any overlay indicator chips.
 * - Price pane script chips sit on the **top row**, offset **right of the drawing
 *   tool rail** (`.axis-pane-badge-root[data-pane-type="price"]`) so they are not
 *   covered by the DrawingToolbar / style bar (ChartHost sibling, higher paint).
 * - Volume / equity / indicator panes keep their own name chips at pane top.
 *
 * @module chart/pane-badge
 */

import {
  indicatorSeriesMatchesChart,
  openScriptSettings,
  setPaneVisible,
  setPineTablesLocation,
  store,
} from '../store';
import { liveRerunModeForEngine } from '../engines/catalog';
import { getActiveEngineConfig } from '../plugins/active';
import { HEAVY_BARS_THRESHOLD } from './heavy-data';
import { badgeValueText, formatBadgeVolume } from './live-guards';
import { openScriptSourceInEditor } from '../editor/open-script-source';
import { getManager } from './manager-access';

type SvgKind =
  | 'settings'
  | 'code'
  | 'eye'
  | 'eyeOff'
  | 'refresh'
  | 'trash'
  | 'hide'
  | 'table'
  | 'up'
  | 'down'
  | 'maximize'
  | 'minimize';

const SVG: Record<SvgKind, string> = {
  settings:
    '<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  code: '<path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m10 12-2 2 2 2"/><path d="m14 16 2-2-2-2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:
    '<path d="M10.7 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.2 3.1"/><path d="M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a10.3 10.3 0 0 0 4.4-1"/><path d="m2 2 20 20"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.3"/><path d="M21 3v6h-6"/>',
  trash:
    '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
  hide: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  table:
    '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18"/><path d="M9 10v10"/><path d="M15 10v10"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  maximize:
    '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  minimize:
    '<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>',
};

function iconSvg(kind: SvgKind): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[kind]}</svg>`;
}

/**
 * Light-theme badge names were inheriting the dark scale gray (#9d9ea3, 2.4:1
 * on the void-light canvas). An inline color beats that inheritance.
 */
function paintBadgeLabel(el: HTMLElement): void {
  try {
    if (document.documentElement?.getAttribute('data-theme') === 'light') {
      el.style.color = '#3a4150';
    }
  } catch {
    /* tests without a document element */
  }
}

/** Minimal-DOM-safe class toggle (unit stubs omit classList). */
function toggleClass(el: Element | null | undefined, cls: string, on: boolean): void {
  const node = el as HTMLElement | null | undefined;
  try {
    if (node?.classList?.toggle) {
      node.classList.toggle(cls, on);
      return;
    }
    // Minimal DOM stubs only expose the className string.
    const current = String(node?.className || '')
      .split(/\s+/)
      .filter(Boolean);
    const has = current.includes(cls);
    if (on && !has) current.push(cls);
    if (!on && has) current.splice(current.indexOf(cls), 1);
    if (node) node.className = current.join(' ');
  } catch {
    /* ignore */
  }
}

function btn(
  title: string,
  kind: SvgKind,
  onClick: () => void,
  testId?: string,
): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'axis-pane-badge-btn';
  b.title = title;
  b.setAttribute('aria-label', title);
  if (testId) b.dataset['testid'] = testId;
  b.innerHTML = iconSvg(kind);
  // pointerdown preventDefault cancels the click in Chrome, so the trash
  // handler never ran and only the badge DOM was disturbed. Activate on
  // pointerup, and ignore the click that follows the same gesture.
  let armed = false;
  b.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    armed = true;
  });
  b.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (!armed) return;
    armed = false;
    onClick();
  });
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
  });
  return b;
}

function scriptsOnPane(paneId: string) {
  return store.scripts.filter((s) => s.paneId === paneId);
}

/** First resolved plot color for the script dot; null when the palette is empty. */
function scriptDotColor(script: (typeof store.scripts)[number]): string | null {
  for (const plot of Object.values(script.plots || {})) {
    const color = String(plot?.color || '').trim();
    if (!color) continue;
    if (/^(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i.test(color)) return color;
  }
  return null;
}

/**
 * Pane-level controls chip — up/down reorder, maximize, hide.
 *
 * The price pane cannot move (it owns the candle chart) and cannot hide, so it
 * only gets maximize. Non-price panes always get the full set; boundary moves
 * are disabled rather than hidden so the controls do not jump around.
 */
function paneControlsChip(paneId: string, paneType: string): HTMLElement | null {
  const isPrice = paneType === 'price' || paneId === 'price';
  const manager = getManager();
  const maximized = !!manager?.isPaneMaximized?.(paneId);
  const chip = document.createElement('div');
  chip.className = 'axis-pane-badge-chip axis-pane-badge-controls';
  chip.dataset['paneControls'] = paneId;

  if (!isPrice) {
    // Availability is evaluated at click time: a badge can be built before a
    // sibling pane exists, and a stale `disabled` would freeze the control.
    chip.appendChild(
      btn(
        'Move pane up',
        'up',
        () => {
          getManager()?.movePane?.(paneId, -1);
          refreshPaneBadge(paneId);
        },
        `axis-pane-up-${paneId}`,
      ),
    );
    chip.appendChild(
      btn(
        'Move pane down',
        'down',
        () => {
          getManager()?.movePane?.(paneId, 1);
          refreshPaneBadge(paneId);
        },
        `axis-pane-down-${paneId}`,
      ),
    );
  }

  chip.appendChild(
    btn(
      maximized ? 'Restore pane' : 'Maximize pane',
      maximized ? 'minimize' : 'maximize',
      () => {
        getManager()?.setPaneMaximized?.(maximized ? null : paneId);
        refreshPaneBadge(paneId);
      },
      `axis-pane-max-${paneId}`,
    ),
  );

  if (!isPrice) {
    chip.appendChild(btn('Hide pane', 'hide', () => hidePane(paneId), `axis-pane-hide-${paneId}`));
  }
  return chip;
}

function formatLiveNumber(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1000) return v.toFixed(2);
  if (abs >= 1) return v.toFixed(2);
  return v.toFixed(4);
}

function valuesAtLastClose(): boolean {
  if (liveRerunModeForEngine(store.live.rerunOn) === 'bar-close') return true;
  const key = String(getActiveEngineConfig()?.['apiKey'] || '').trim();
  return !key && (store.bars?.length ?? 0) >= HEAVY_BARS_THRESHOLD;
}

/** Last finite samples for the badge, up to three plots. Empty when the cache is another symbol. */
function scriptLiveValues(scriptId: string): string | null {
  const series = store.indicatorSeries?.[scriptId]?.series;
  const hasSeries = !!series && Object.keys(series).length > 0;
  if (!hasSeries || !series) return null;
  const parts: string[] = [];
  for (const key of Object.keys(series)) {
    if (parts.length >= 3) break;
    const arr = series[key];
    if (!Array.isArray(arr)) continue;
    for (let i = arr.length - 1; i >= 0 && i >= arr.length - 16; i--) {
      const v = arr[i];
      if (typeof v === 'number' && Number.isFinite(v)) {
        parts.push(formatLiveNumber(v));
        break;
      }
    }
  }
  return badgeValueText({
    values: parts.length ? parts.join('  ') : null,
    marketMatch: indicatorSeriesMatchesChart(),
    atLastClose: valuesAtLastClose(),
  });
}

function volumeBadgeText(): string | null {
  const bars = store.bars;
  if (!bars?.length) return null;
  const vol = bars[bars.length - 1]?.volume;
  return formatBadgeVolume(typeof vol === 'number' ? vol : null);
}

function reRunScript(id: string, code: string) {
  // Dynamic import avoids circular load (runner → pane-manager → badge → runner)
  void import('../indicators/runner').then(({ runAndApply }) => {
    void runAndApply(code, id, {
      silent: false,
      openResults: false,
      inputs: store.scripts.find((s) => s.id === id)?.inputValues,
    });
  });
}

function toggleScriptVisible(id: string, paneId: string, _currentlyVisible: boolean) {
  void import('../indicators/visibility').then(({ toggleScriptChartVisible }) => {
    toggleScriptChartVisible(id);
    refreshPaneBadge(paneId);
  });
}

function removeScript(id: string, paneId: string) {
  void import('../indicators/detach').then(({ detachIndicatorFromChart }) => {
    detachIndicatorFromChart(id);
    refreshPaneBadge(paneId);
    try {
      getManager()?.refreshBadges?.('price');
    } catch {
      /* optional */
    }
  });
}

function hidePane(paneId: string) {
  setPaneVisible(paneId, false);
  getManager()?.setVisible(paneId, false);
  refreshPaneBadge(paneId);
}

/**
 * Plot cell inside a Lightweight Charts pane row.
 *
 * `pane.getHTMLElement()` is the `<tr>` (axis, plot, axis). A badge
 * appended to that row is hoisted out of the table. The middle cell is
 * `position: relative` and is the overlay host. Anything else is returned
 * unchanged, including the multi-chart pane div.
 */
export function panePlotHost(row: HTMLElement): HTMLElement {
  if (String(row.tagName).toUpperCase() !== 'TR') return row;
  const cells = Array.from(row.children ?? []) as HTMLElement[];
  const tds = cells.filter((el) => String(el.tagName).toUpperCase() === 'TD');
  const plot = tds[1];
  if (tds.length >= 3 && plot) return plot;
  for (const td of tds) {
    if (typeof td.querySelector === 'function' && td.querySelector('canvas')) return td;
  }
  return row;
}

/**
 * Build / rebuild badge chrome inside a pane host.
 * Safe to call repeatedly; replaces previous badge root.
 */
export function mountPaneBadge(
  host: HTMLElement,
  paneId: string,
  paneType: string,
  label: string,
): HTMLElement {
  // Minimal test DOM stubs may lack querySelectorAll — guard
  if (typeof host.querySelectorAll === 'function') {
    host.querySelectorAll('.axis-pane-badge-root').forEach((n) => {
      n.remove();
    });
  }

  const scripts = scriptsOnPane(paneId);
  const isPrice = paneType === 'price' || paneId === 'price';

  const root = document.createElement('div');
  // Every pane keeps a controls chip (maximize; up/down/hide for sub-panes),
  // so the root is never an empty hidden node.
  root.className = 'axis-pane-badge-root';
  if (root.dataset) {
    root.dataset['paneId'] = paneId;
    root.dataset['paneType'] = paneType;
  }

  if (scripts.length === 0) {
    // Price pane: skip bare "PRICE" — workspace slot badge already shows
    // symbol · interval. It still gets pane controls (maximize) so the price
    // chart can take the whole inner chart area.
    if (isPrice) {
      const controls = paneControlsChip(paneId, paneType);
      if (controls) root.appendChild(controls);
      host.appendChild(root);
      return root;
    }

    // Built-in panes (volume / equity / empty indicator) — name + pane controls
    const chip = document.createElement('div');
    chip.className = 'axis-pane-badge-chip';
    const name = document.createElement('span');
    name.className = 'axis-pane-badge-name';
    name.textContent = label;
    paintBadgeLabel(name);
    chip.appendChild(name);
    if (paneType === 'volume' || paneId === 'volume') {
      const volText = volumeBadgeText();
      if (volText) {
        const value = document.createElement('span');
        value.className = 'axis-pane-badge-value';
        value.textContent = volText;
        value.title = 'Last bar volume';
        chip.appendChild(value);
      }
    }
    root.appendChild(chip);
    const controls = paneControlsChip(paneId, paneType);
    if (controls) root.appendChild(controls);
  } else {
    // Never prefix price with a "PRICE" chip — scripts only, stacked under slot badge.
    // Button order: visibility first, then inspect/run actions, destructive last.
    for (const script of scripts) {
      const chip = document.createElement('div');
      chip.className = 'axis-pane-badge-chip';
      chip.dataset['scriptId'] = script.id;
      toggleClass(chip, 'is-hidden-script', !script.visible);

      const dot = scriptDotColor(script);
      if (dot) {
        const swatch = document.createElement('span');
        swatch.className = 'axis-pane-badge-dot';
        swatch.style.background = dot;
        /* Plot color is the information; forced colors would flatten it.
           Test DOM stubs expose a plain style object without setProperty. */
        if (typeof swatch.style?.setProperty === 'function') {
          swatch.style.setProperty('forced-color-adjust', 'none');
        }
        swatch.setAttribute('aria-hidden', 'true');
        swatch.title = 'Script plot color';
        chip.appendChild(swatch);
      }

      const name = document.createElement('span');
      // is-script: keep author casing (RSI, Supertrend) — not full uppercase
      name.className = 'axis-pane-badge-name is-script';
      name.textContent = script.name || label;
      name.title = script.name || label;
      paintBadgeLabel(name);
      chip.appendChild(name);
      const live = scriptLiveValues(script.id);
      if (live) {
        const value = document.createElement('span');
        value.className = 'axis-pane-badge-value';
        value.textContent = live;
        value.title = 'Last computed value';
        chip.appendChild(value);
      }

      const eye = btn(
        script.visible ? 'Hide script' : 'Show script',
        script.visible ? 'eye' : 'eyeOff',
        () => toggleScriptVisible(script.id, paneId, script.visible),
        `axis-pane-eye-${script.id}`,
      );
      eye.setAttribute('aria-pressed', script.visible ? 'true' : 'false');
      // Red only while the script is hidden (the eye is "off").
      toggleClass(eye, 'is-off', !script.visible);
      chip.appendChild(eye);
      chip.appendChild(
        btn(
          'Script settings / inputs',
          'settings',
          () => openScriptSettings(script.id),
          `axis-pane-settings-${script.id}`,
        ),
      );
      chip.appendChild(
        btn(
          'Load source into editor',
          'code',
          () => openScriptSourceInEditor(script.code || '', script.name),
          `axis-pane-source-${script.id}`,
        ),
      );
      chip.appendChild(
        btn(
          'Re-run script',
          'refresh',
          () => {
            if (script.code?.trim()) reRunScript(script.id, script.code);
          },
          `axis-pane-rerun-${script.id}`,
        ),
      );
      const tablesInBottom =
        ((store.pineTablesLocation || {}) as Record<string, string>)[script.id] === 'bottom';
      chip.appendChild(
        btn(
          tablesInBottom ? 'Move tables to chart' : 'Move tables to bottom',
          'table',
          () => {
            setPineTablesLocation(script.id, tablesInBottom ? 'chart' : 'bottom');
            refreshPaneBadge(paneId);
          },
          `axis-pane-tables-${script.id}`,
        ),
      );
      chip.appendChild(
        btn(
          'Remove script',
          'trash',
          () => {
            removeScript(script.id, paneId);
          },
          `axis-pane-remove-${script.id}`,
        ),
      );

      root.appendChild(chip);
    }
    const controls = paneControlsChip(paneId, paneType);
    if (controls) root.appendChild(controls);
  }

  host.appendChild(root);
  return root;
}

function hostIsHiddenPlaceholder(el: HTMLElement): boolean {
  if (el.dataset?.['axisPaneChromePending'] === '1') return true;
  try {
    if (el.style?.display === 'none') return true;
  } catch {
    /* style optional */
  }
  return false;
}

function findPaneHost(paneId: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  if (typeof document.querySelectorAll !== 'function') {
    if (typeof document.querySelector !== 'function') return null;
    try {
      const esc =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(paneId)
          : paneId.replace(/"/g, '\\"');
      return document.querySelector(`[data-axis-pane-chrome="${esc}"]`) as HTMLElement | null;
    } catch {
      return null;
    }
  }
  try {
    const esc =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(paneId)
        : paneId.replace(/"/g, '\\"');
    const chrome = Array.from(
      document.querySelectorAll(`[data-axis-pane-chrome="${esc}"]`),
    ) as HTMLElement[];
    const visible = chrome.find((el) => !hostIsHiddenPlaceholder(el));
    if (visible) return visible;
    if (chrome.length && chrome.every(hostIsHiddenPlaceholder)) return null;
    const panes = Array.from(document.querySelectorAll(`[data-pane-id="${esc}"]`)) as HTMLElement[];
    return panes.find((el) => !hostIsHiddenPlaceholder(el)) ?? null;
  } catch {
    return null;
  }
}

/** Update label text on the first chip when there are no scripts. */
export function setPaneBadgeLabel(paneId: string, label: string): void {
  const el = findPaneHost(paneId);
  if (!el) return;
  const scripts = scriptsOnPane(paneId);
  if (scripts.length) {
    refreshPaneBadge(paneId);
    return;
  }
  const nameEl =
    typeof el.querySelector === 'function' ? el.querySelector('.axis-pane-badge-name') : null;
  if (nameEl) nameEl.textContent = label;
  else mountPaneBadge(el, paneId, el.dataset?.['paneType'] || 'indicator', label);
}

/** Rebuild badge for one pane from current store.scripts. */
export function refreshPaneBadge(paneId: string): void {
  const el = findPaneHost(paneId);
  if (!el) return;
  const type =
    el.dataset?.['paneType'] || store.panes.find((p) => p.id === paneId)?.type || 'indicator';
  let nameText: string | null = null;
  try {
    nameText = el.querySelector?.('.axis-pane-badge-name')?.textContent ?? null;
  } catch {
    nameText = null;
  }
  const label = store.panes.find((p) => p.id === paneId)?.label || nameText || paneId;
  const mgrLabel = getManager()?.getPane(paneId)?.label;
  mountPaneBadge(el, paneId, type, mgrLabel || label || paneId);
}

/** Refresh badges for every pane host currently in the document. */
export function refreshAllPaneBadges(): void {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') {
    return;
  }
  const seen = new Set<string>();
  const visit = (el: HTMLElement) => {
    const id = el.dataset?.['axisPaneChrome'] || el.dataset?.['paneId'];
    if (!id || seen.has(id)) return;
    seen.add(id);
    refreshPaneBadge(id);
  };
  document.querySelectorAll<HTMLElement>('[data-axis-pane-chrome]').forEach(visit);
  document.querySelectorAll<HTMLElement>('[data-pane-id]').forEach(visit);
}

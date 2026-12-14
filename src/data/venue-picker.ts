// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// This file is part of axis.
//
// axis is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Topbar Venue token: a UI projection over source plugin id + CCXT exchange bag.
 *
 * Native CEX / csv / gecko / cache use the source plugin id as the
 * select value. Pinned long-tail rows use `ccxt:<id>`. Catch-all `ccxt:`
 * shows the Exchange ID field. Never write `ccxt:bitget` into `store.source`.
 *
 * @module data/venue-picker
 */

import { setActivePlugin } from '../store';
import { writePluginField } from '../ui/plugin-config';

/** Long-tail CCXT exchanges surfaced as pinned rows in the Venue picker. */
export const PINNED_CCXT: readonly string[] = [
  'bitget',
  'kucoin',
  'gateio',
  'htx',
  'phemex',
  'bingx',
];

/** First-party CEX source plugins, in picker order. The id is the `store.source` value. */
export const NATIVE_VENUE_SOURCES: readonly { id: string; label: string }[] = [
  { id: 'binance-rest', label: 'Binance' },
  { id: 'okx-rest', label: 'OKX' },
  { id: 'bybit-rest', label: 'Bybit' },
  { id: 'coinbase-rest', label: 'Coinbase' },
  { id: 'kraken-rest', label: 'Kraken' },
  { id: 'mexc-rest', label: 'MEXC' },
];

/** Non-CEX sources (DEX, upload, cache) shown under their own picker group. */
export const OTHER_VENUE_SOURCES: readonly { id: string; label: string }[] = [
  { id: 'geckoterminal-ohlcv', label: 'GeckoTerminal' },
  { id: 'csv-upload', label: 'CSV' },
  { id: 'data-manager', label: 'Data Manager' },
];

const NATIVE_IDS = new Set(NATIVE_VENUE_SOURCES.map((v) => v.id));
const OTHER_IDS = new Set(OTHER_VENUE_SOURCES.map((v) => v.id));

/** Which section of the Venue dropdown an option belongs to. */
export type VenueGroup = 'native' | 'ccxt' | 'other' | 'plugin';

/** One Venue dropdown entry: the select value, its label, and its group. */
export type VenueOption = {
  value: string;
  label: string;
  group: VenueGroup;
};

/**
 * Venue Manager filtering for {@link listVenueOptions}.
 *
 * Disabled venues are hidden from the picker, except: the currently active
 * token (the select value must keep round-tripping when a stored source
 * points at a now-disabled venue — it stays visible with an
 * “— unavailable” suffix), the `ccxt:` catch-all row, and the
 * other / plugin groups, which are out of the checker's scope.
 */
export interface VenueListFilter {
  /** Venue keys disabled by the Venue Manager (`binance-rest`, `ccxt:bitget`). */
  disabled?: ReadonlySet<string> | readonly string[];
  /** Current select value (`venueTokenFromState`) — never hidden. */
  activeToken?: string;
}

const CCXT_LABEL: Record<string, string> = {
  bitget: 'Bitget',
  kucoin: 'KuCoin',
  gateio: 'Gate.io',
  htx: 'HTX',
  phemex: 'Phemex',
  bingx: 'BingX',
};

/**
 * Display label for a CCXT exchange: known ids get their brand spelling, an
 * unknown id is capitalized, and an empty id renders the `CCXT…` placeholder.
 * Always suffixed with `(CCXT)` so the gateway path is visible.
 */
export function prettyCcxtLabel(id: string): string {
  const k = String(id || '')
    .trim()
    .toLowerCase();
  if (CCXT_LABEL[k]) return `${CCXT_LABEL[k]} (CCXT)`;
  if (!k) return 'CCXT…';
  return `${k.charAt(0).toUpperCase()}${k.slice(1)} (CCXT)`;
}

/**
 * True for any `ccxt:` token, including the catch-all `ccxt:` with no exchange.
 * Such a token is a picker value only — it must never reach `store.source`.
 */
export function isCcxtVenueToken(token: string): boolean {
  return token === 'ccxt:' || token.startsWith('ccxt:');
}

/** `ccxt:bitget` → `bitget`; catch-all `ccxt:` → `''`. */
export function exchangeIdFromToken(token: string): string | undefined {
  if (token === 'ccxt:') return '';
  if (token.startsWith('ccxt:') && token.length > 5) return token.slice(5);
  return undefined;
}

/**
 * Split a picker token into a source plugin id and, for `ccxt:<id>` tokens, the
 * exchange. The catch-all `ccxt:` yields `sourceId: 'ccxt-rest'` with an empty
 * exchange; every other token passes through unchanged.
 */
export function parseVenueToken(token: string): { sourceId: string; exchange?: string } {
  const t = String(token || '').trim();
  if (t === 'ccxt:' || t.startsWith('ccxt:')) {
    const exchange = exchangeIdFromToken(t);
    return { sourceId: 'ccxt-rest', exchange };
  }
  return { sourceId: t };
}

/**
 * Select value that round-trips current source + CCXT bag.
 * Ignore leftover `pluginsConfig.exchange` unless source is `ccxt-rest`.
 */
export function venueTokenFromState(sourceId: string, ccxtExchange: string): string {
  const src = String(sourceId || '').trim();
  if (src !== 'ccxt-rest') return src || 'binance-rest';
  const ex = String(ccxtExchange || '')
    .trim()
    .toLowerCase();
  if (!ex) return 'ccxt:';
  if ((PINNED_CCXT as readonly string[]).includes(ex)) return `ccxt:${ex}`;
  return 'ccxt:';
}

/** Pair source+stream and, for CCXT tokens, both exchange bags. */
export function applyVenueToken(token: string): void {
  const { sourceId, exchange } = parseVenueToken(token);
  if (sourceId === 'ccxt-rest' && exchange) {
    writePluginField('source:ccxt-rest', 'exchange', exchange);
    writePluginField('stream:ccxt-ws', 'exchange', exchange);
  }
  setActivePlugin('source', sourceId);
}

/**
 * Build the dropdown options: native venues, pinned CCXT rows, the current
 * custom CCXT exchange (unless it is already listed), the catch-all `ccxt:`,
 * the other sources, and any extra registered plugins not covered above.
 * When `filter.disabled` is set, disabled native/CCXT rows are hidden — see
 * {@link VenueListFilter} for the always-visible exceptions.
 *
 * @param extraSources - Registered sources to append as `plugin` rows.
 * @param currentCcxtExchange - Exchange from the plugin bag, kept selectable.
 * @param filter - Venue Manager enable state + the active token.
 */
export function listVenueOptions(
  extraSources: Array<{ id: string; name: string }> = [],
  currentCcxtExchange = '',
  filter?: VenueListFilter,
): VenueOption[] {
  const out: VenueOption[] = [];
  for (const v of NATIVE_VENUE_SOURCES) {
    out.push({ value: v.id, label: v.label, group: 'native' });
  }
  const seen = new Set<string>(PINNED_CCXT);
  for (const id of PINNED_CCXT) {
    out.push({ value: `ccxt:${id}`, label: prettyCcxtLabel(id), group: 'ccxt' });
  }
  const cur = String(currentCcxtExchange || '')
    .trim()
    .toLowerCase();
  if (cur && !seen.has(cur) && !NATIVE_VENUE_SOURCES.some((n) => n.label.toLowerCase() === cur)) {
    out.push({ value: `ccxt:${cur}`, label: prettyCcxtLabel(cur), group: 'ccxt' });
  }
  out.push({ value: 'ccxt:', label: 'CCXT…', group: 'ccxt' });
  for (const v of OTHER_VENUE_SOURCES) {
    out.push({ value: v.id, label: v.label, group: 'other' });
  }
  for (const s of extraSources) {
    if (NATIVE_IDS.has(s.id) || OTHER_IDS.has(s.id) || s.id === 'ccxt-rest') continue;
    out.push({ value: s.id, label: s.name, group: 'plugin' });
  }
  return filterVenueOptions(out, filter);
}

/**
 * Apply the Venue Manager filter to already-built picker rows.
 *
 * Hidden: disabled `native` / `ccxt` rows, except the active token. Kept:
 * the `ccxt:` catch-all, `other` + `plugin` rows (out of checker scope),
 * and the active token — which is relabeled “— unavailable” so a stored
 * source pointing at a disabled venue stays selectable and visibly warned.
 */
export function filterVenueOptions(
  options: readonly VenueOption[],
  filter?: VenueListFilter,
): VenueOption[] {
  if (!filter?.disabled) return [...options];
  const disabled =
    filter.disabled instanceof Set
      ? filter.disabled
      : new Set<string>(filter.disabled as readonly string[]);
  if (disabled.size === 0) return [...options];
  const active = String(filter.activeToken || '').trim();
  const out: VenueOption[] = [];
  for (const o of options) {
    if (o.group !== 'native' && o.group !== 'ccxt') {
      out.push({ ...o });
      continue;
    }
    if (o.value === 'ccxt:') {
      out.push({ ...o });
      continue;
    }
    const isDisabled = disabled.has(o.value);
    if (o.value === active) {
      // Stranded active source: keep the value selectable (round-trip) and
      // surface the disabled state in the label.
      out.push(isDisabled ? { ...o, label: `${o.label} — unavailable` } : { ...o });
      continue;
    }
    if (!isDisabled) out.push({ ...o });
  }
  return out;
}

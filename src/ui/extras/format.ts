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
 * Pure extras formatters (no Solid imports — safe for unit tests).
 *
 * @module ui/extras/format
 */

import {
  decimalsFromMagnitude,
  detectDecimalsFromSymbol,
  normalizePriceScaleDecimalsMode,
  type PriceScaleDecimalsMode,
  resolvePriceDecimals,
} from '../../chart/price-precision';
import type { Bar } from '../../store/types';

/** One `Intl.NumberFormat` per decimal count; formatting a tick must not build one. */
const PRICE_FORMATTERS = new Map<number, Intl.NumberFormat>();

function priceFormatter(decimals: number): Intl.NumberFormat {
  const d = Math.max(0, Math.min(8, Math.round(decimals)));
  let f = PRICE_FORMATTERS.get(d);
  if (!f) {
    f = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
    PRICE_FORMATTERS.set(d, f);
  }
  return f;
}

/**
 * Tabular price with the requested decimals (default 2); em dash when not
 * finite. The default stays 2 so the price card, QuotePanel and quote.ts are
 * unchanged; the ticker opts into symbol-aware precision.
 */
export function formatExtraPrice(p: number, decimals = 2): string {
  if (!Number.isFinite(p)) return '—';
  return priceFormatter(decimals).format(p);
}

/** Normalized direction for the change slot. */
export type TickerDirection = 'up' | 'down' | 'flat' | 'unknown';

/** Stale threshold for a ticker quote: no update for 15s. */
export const TICKER_STALE_MS = 15_000;

/**
 * Round a 24h percent half **away from zero** to one decimal.
 *
 * `Math.round` alone rounds `-0.5` toward `+∞` (`-0`), so the sign is applied
 * after rounding the magnitude. `-0` is normalized to `0`; the band must never
 * print `-0.0%`.
 */
export function roundChangePct(change: number): number {
  if (!Number.isFinite(change)) return Number.NaN;
  const rounded = Math.sign(change) * Math.round(Math.abs(change) * 10);
  return rounded / 10 === 0 ? 0 : rounded / 10;
}

/** Direction of a rounded change; `unknown` when there is no finite value. */
export function changeDirection(change: number | null | undefined): TickerDirection {
  if (change == null || !Number.isFinite(change)) return 'unknown';
  const rounded = roundChangePct(change);
  if (rounded > 0) return 'up';
  if (rounded < 0) return 'down';
  return 'flat';
}

/** Signed percent text at one decimal; `—` when unknown, never `-0.0%`. */
export function formatChangePct(change: number | null | undefined): string {
  if (change == null || !Number.isFinite(change)) return '—';
  const rounded = roundChangePct(change);
  if (rounded > 0) return `+${rounded.toFixed(1)}%`;
  return `${rounded.toFixed(1)}%`;
}

/** True when a quote is older than the stale threshold. */
export function isTickerQuoteStale(
  at: number | null | undefined,
  now: number,
  thresholdMs = TICKER_STALE_MS,
): boolean {
  return (
    typeof at === 'number' &&
    Number.isFinite(at) &&
    at > 0 &&
    Number.isFinite(now) &&
    now - at >= thresholdMs
  );
}

/**
 * One marquee item: `SYM 97,412.50 +1.2%` (dashes when unknown).
 * With `{ showChange: false }` the change % is omitted: `SYM 97,412.50`.
 */
export function formatTickerRow(
  q: { symbol: string; price: number; change?: number },
  opts?: { showChange?: boolean; decimals?: number },
): string {
  const p = formatExtraPrice(q.price, opts?.decimals ?? 2);
  if (opts?.showChange === false) return `${q.symbol} ${p}`;
  return `${q.symbol} ${p} ${formatChangePct(q.change)}`;
}

/** Raw quote fields the ticker needs — extra keys are ignored. */
export interface TickerQuote {
  price?: number;
  change?: number;
}

/**
 * One marquee row, pre-split for styling. Kept separate from the joined
 * {@link formatTickerRow} string so the band can dim the symbol, render the
 * price tabular, and color the change on its own.
 */
export interface TickerRow {
  symbol: string;
  /** Pre-formatted price (`—` while unknown). */
  price: string;
  /**
   * Change slot text. A string whenever `showChange` is on (em dash while
   * unknown) so the slot width never changes when the first tick lands.
   */
  change: string | null;
  /** Direction after rounding; `unknown` when there is no finite change. */
  dir: TickerDirection;
  /** False while the REST seed or first WS tick has not landed. */
  hasPrice: boolean;
  hasChange: boolean;
}

/** Inputs for {@link buildTickerRows} beyond the quote map. */
export interface TickerRowOpts {
  showChange?: boolean;
  /** Chart price-scale mode; `auto` by default. */
  decimalsMode?: PriceScaleDecimalsMode | unknown;
  /** The chart instrument, whose loaded bars are the best precision hint. */
  chartSymbol?: string;
  /** Bars for `chartSymbol` only — never used for other symbols. */
  chartBars?: readonly Pick<Bar, 'open' | 'high' | 'low' | 'close'>[];
}

/** Decimals for one row: fixed wins; auto uses symbol/bars, then magnitude. */
function decimalsForRow(symbol: string, price: number, opts: TickerRowOpts): number {
  const mode = normalizePriceScaleDecimalsMode(opts.decimalsMode);
  if (mode !== 'auto') return mode;

  const bars = opts.chartSymbol === symbol ? opts.chartBars : undefined;
  const symbolHint = detectDecimalsFromSymbol(symbol);
  if (symbolHint != null || bars?.length) {
    return resolvePriceDecimals('auto', { symbol, bars });
  }
  return decimalsFromMagnitude(price);
}

/**
 * Build one display row. Missing or non-finite values degrade to `—` instead
 * of throwing. Pure (no Solid) so it stays unit-testable and cheap per item.
 */
export function buildTickerRow(
  symbol: string,
  quote: TickerQuote | undefined,
  opts: TickerRowOpts = {},
): TickerRow {
  const showChange = opts.showChange !== false;
  const price =
    typeof quote?.price === 'number' && Number.isFinite(quote.price) ? quote.price : Number.NaN;
  const change =
    typeof quote?.change === 'number' && Number.isFinite(quote.change) ? quote.change : null;
  const hasPrice = Number.isFinite(price);
  const decimals = hasPrice ? decimalsForRow(symbol, price, opts) : 2;
  return {
    symbol,
    price: formatExtraPrice(price, decimals),
    change: showChange ? formatChangePct(change) : null,
    dir: changeDirection(change),
    hasPrice,
    hasChange: change !== null,
  };
}

/**
 * Build display rows for the ticker band, in the caller's symbol order.
 * Pure (no Solid) so it stays unit-testable; missing or non-finite values
 * degrade to `—` instead of throwing.
 */
export function buildTickerRows(
  symbols: readonly string[],
  quotes: Readonly<Record<string, TickerQuote | undefined>>,
  opts: TickerRowOpts = {},
): TickerRow[] {
  return symbols.map((symbol) => buildTickerRow(symbol, quotes[symbol], opts));
}

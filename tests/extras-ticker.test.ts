/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import './setup';
import { describe, expect, it } from 'bun:test';
import {
  buildTickerRows,
  formatChangePct,
  formatExtraPrice,
  formatTickerRow,
  isTickerQuoteStale,
  roundChangePct,
} from '../src/ui/extras/format';

describe('formatExtraPrice', () => {
  it('keeps the 2-decimal default for the price card and quote panel', () => {
    expect(formatExtraPrice(97412.5)).toBe('97,412.50');
    expect(formatExtraPrice(NaN)).toBe('—');
  });

  it('accepts symbol-aware decimals without changing the default', () => {
    expect(formatExtraPrice(0.123456, 4)).toBe('0.1235');
    expect(formatExtraPrice(0.00000123, 8)).toBe('0.00000123');
    expect(formatExtraPrice(97412.5, 4)).toBe('97,412.5000');
  });
});

describe('formatTickerRow', () => {
  it('formats symbol, price, signed pct', () => {
    expect(formatTickerRow({ symbol: 'BTCUSDT', price: 97412.5, change: 1.2 })).toBe(
      'BTCUSDT 97,412.50 +1.2%',
    );
    expect(formatTickerRow({ symbol: 'ETHUSDT', price: 3842, change: undefined })).toBe(
      'ETHUSDT 3,842.00 —',
    );
  });

  it('omits the change with showChange: false', () => {
    expect(
      formatTickerRow({ symbol: 'BTCUSDT', price: 97412.5, change: 1.2 }, { showChange: false }),
    ).toBe('BTCUSDT 97,412.50');
    expect(
      formatTickerRow({ symbol: 'ETHUSDT', price: 3842, change: undefined }, { showChange: false }),
    ).toBe('ETHUSDT 3,842.00');
  });

  it('uses the same half-away-from-zero rounding as the band', () => {
    expect(formatTickerRow({ symbol: 'BTCUSDT', price: 1, change: -0.04 })).toBe(
      'BTCUSDT 1.00 0.0%',
    );
    expect(formatTickerRow({ symbol: 'BTCUSDT', price: 1, change: -0.05 })).toBe(
      'BTCUSDT 1.00 -0.1%',
    );
  });
});

describe('roundChangePct / formatChangePct', () => {
  it('rounds half away from zero symmetrically', () => {
    expect(roundChangePct(0.05)).toBe(0.1);
    expect(roundChangePct(-0.05)).toBe(-0.1);
    expect(roundChangePct(0.04)).toBe(0);
    expect(roundChangePct(-0.04)).toBe(0);
    expect(Object.is(roundChangePct(-0.04), -0)).toBe(false);
  });

  it('never prints -0.0%', () => {
    expect(formatChangePct(-0.04)).toBe('0.0%');
    expect(formatChangePct(0)).toBe('0.0%');
    expect(formatChangePct(-0)).toBe('0.0%');
    expect(formatChangePct(0.05)).toBe('+0.1%');
    expect(formatChangePct(-0.05)).toBe('-0.1%');
    expect(formatChangePct(undefined)).toBe('—');
  });
});

describe('buildTickerRows', () => {
  const quotes = {
    BTCUSDT: { price: 97412.5, change: 1.2 },
    ETHUSDT: { price: 3842, change: -0.4 },
  };

  it('splits symbol / price / signed change in caller order', () => {
    expect(buildTickerRows(['BTCUSDT', 'ETHUSDT'], quotes)).toEqual([
      {
        symbol: 'BTCUSDT',
        price: '97,412.50',
        change: '+1.2%',
        dir: 'up',
        hasPrice: true,
        hasChange: true,
      },
      {
        symbol: 'ETHUSDT',
        price: '3,842.00',
        change: '-0.4%',
        dir: 'down',
        hasPrice: true,
        hasChange: true,
      },
    ]);
  });

  it('degrades unknown values to a pending row instead of throwing', () => {
    const [row] = buildTickerRows(['SOLUSDT'], {});
    expect(row).toEqual({
      symbol: 'SOLUSDT',
      price: '—',
      change: '—',
      dir: 'unknown',
      hasPrice: false,
      hasChange: false,
    });
  });

  it('carries no per-row visual options — the band styles them from CSS vars', () => {
    // Guard against re-stamping container-level prefs onto every row: the
    // values are read once in `PriceTicker.cssVars`, not per item.
    const [row] = buildTickerRows(['BTCUSDT'], quotes, {
      itemSpacing: 3,
      bandHeight: 40,
      fontSize: 16,
      opacity: 0.5,
    } as never);
    expect(Object.keys(row).sort()).toEqual([
      'change',
      'dir',
      'hasChange',
      'hasPrice',
      'price',
      'symbol',
    ]);
  });

  it('treats a missing change as unknown, not down', () => {
    const [row] = buildTickerRows(['ETHUSDT'], { ETHUSDT: { price: 3842 } });
    expect(row.dir).toBe('unknown');
    expect(row.change).toBe('—');
    expect(row.hasChange).toBe(false);
  });

  it('drops the change with showChange: false but keeps direction data', () => {
    const [row] = buildTickerRows(['ETHUSDT'], quotes, { showChange: false });
    expect(row.change).toBeNull();
    expect(row.dir).toBe('down');
    expect(row.price).toBe('3,842.00');
  });

  it('marks a rounded-to-zero change flat', () => {
    const [row] = buildTickerRows(['BTCUSDT'], {
      BTCUSDT: { price: 97412.5, change: -0.04 },
    });
    expect(row.change).toBe('0.0%');
    expect(row.dir).toBe('flat');
  });

  it('ignores non-finite quotes', () => {
    const [row] = buildTickerRows(['BTCUSDT'], {
      BTCUSDT: { price: Number.NaN, change: Number.POSITIVE_INFINITY },
    });
    expect(row.hasPrice).toBe(false);
    expect(row.hasChange).toBe(false);
    expect(row.price).toBe('—');
    expect(row.dir).toBe('unknown');
  });

  it('returns one row per symbol with no duplicates or reordering', () => {
    const rows = buildTickerRows(['ETHUSDT', 'BTCUSDT', 'ETHUSDT'], quotes);
    expect(rows.map((r) => r.symbol)).toEqual(['ETHUSDT', 'BTCUSDT', 'ETHUSDT']);
  });
});

describe('symbol-aware precision', () => {
  const priceOf = (symbol: string, price: number) =>
    buildTickerRows([symbol], { [symbol]: { price } })[0]?.price;

  it('uses the symbol hint when present', () => {
    expect(priceOf('BTCUSDT', 97412.5)).toBe('97,412.50');
    expect(priceOf('SOLUSDT', 142.1234)).toBe('142.123');
    expect(priceOf('DOGEUSDT', 0.123456)).toBe('0.1235');
    expect(priceOf('PEPEUSDT', 0.00000123)).toBe('0.00000123');
  });

  it('falls back to magnitude for an unknown symbol with no bars', () => {
    expect(priceOf('UNKNOWN', 0.123456)).toBe('0.1235');
    expect(priceOf('UNKNOWN', 12345.678)).toBe('12,345.68');
  });

  it('uses chart bars when the symbol has no hint', () => {
    const bars = [{ open: 1.2345, high: 1.2345, low: 1.2345, close: 1.2345 }];
    const [row] = buildTickerRows(
      ['UNKNOWN'],
      { UNKNOWN: { price: 1.2345 } },
      {
        chartSymbol: 'UNKNOWN',
        chartBars: bars,
      },
    );
    expect(row?.price).toBe('1.2345');
  });

  it('lets a fixed mode win over symbol and bar hints', () => {
    const rows = buildTickerRows(
      ['BTCUSDT', 'DOGEUSDT', 'PEPEUSDT'],
      {
        BTCUSDT: { price: 97412.5 },
        DOGEUSDT: { price: 0.123456 },
        PEPEUSDT: { price: 0.00000123 },
      },
      { decimalsMode: 4 },
    );
    expect(rows.map((r) => r.price)).toEqual(['97,412.5000', '0.1235', '0.0000']);
  });
});

describe('isTickerQuoteStale', () => {
  const now = 1_000_000;
  it('ages a quote at exactly 15s and not a millisecond earlier', () => {
    expect(isTickerQuoteStale(now - 15_000, now)).toBe(true);
    expect(isTickerQuoteStale(now - 14_999, now)).toBe(false);
  });

  it('never marks a missing or zero timestamp stale', () => {
    expect(isTickerQuoteStale(undefined, now)).toBe(false);
    expect(isTickerQuoteStale(0, now)).toBe(false);
    expect(isTickerQuoteStale(Number.NaN, now)).toBe(false);
  });
});

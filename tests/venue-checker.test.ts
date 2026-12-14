/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Venue availability checker — enumeration, probe semantics (native vs
 * CCXT vs gateway-down), enable/disable outcome writes, pool bounds, and
 * abort/budget behavior. Fetch is mocked per workers-probe.test.ts.
 */

import './setup';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import {
  VENUE_CHECK_BUDGET_MS,
  VENUE_CHECK_CONCURRENCY,
  enumerateCheckTargets,
  listCheckTargets,
  probeCcxtVenue,
  probeNativeVenue,
  runVenueCheck,
  type VenueCheckTarget,
} from '../src/data/venue-checker';
import { _resetVenueStateForTests } from '../src/data/venue-state';
import { NATIVE_VENUE_SOURCES } from '../src/data/venue-picker';

const originalFetch = globalThis.fetch;
let fetchCalls: string[] = [];

type FetchRoute = (
  url: string,
  init?: RequestInit,
) => Response | Promise<Response> | Promise<never> | Promise<unknown>;

/** Route a fetch by URL; records every URL it saw. */
function installFetchMock(route: FetchRoute): void {
  fetchCalls = [];
  globalThis.fetch = mock(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    fetchCalls.push(url);
    return (await route(url, init)) as Response;
  }) as typeof fetch;
}

/** Binance-shaped klines rows (ms open time, string OHLC). */
function binanceRows(n = 3): unknown[] {
  return Array.from({ length: n }, (_v, i) => [
    Date.now() - (i + 1) * 3_600_000,
    '100',
    '101',
    '99',
    '100.5',
    12,
  ]);
}

const JSON_HEADERS = { headers: { 'Content-Type': 'application/json' } };
const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, ...JSON_HEADERS });

/** Never settles — the probe's hard deadline must decide. */
const hang = (): Promise<never> => new Promise(() => {});

const okGatewayList = async (): Promise<string[]> => ['bitget', 'kucoin', 'ace', 'zb'];

beforeEach(() => {
  _resetVenueStateForTests();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('listCheckTargets (scope enumeration)', () => {
  it('native scope probes exactly the six native CEX sources', () => {
    const targets = listCheckTargets('native');
    expect(targets.map((t) => t.key)).toEqual(NATIVE_VENUE_SOURCES.map((v) => v.id));
    expect(targets.every((t) => t.kind === 'native')).toBe(true);
  });

  it('native+pinned adds the six pinned CCXT rows', () => {
    const targets = listCheckTargets('native+pinned');
    expect(targets).toHaveLength(12);
    const ccxt = targets.filter((t) => t.kind === 'ccxt');
    expect(ccxt.map((t) => t.key)).toContain('ccxt:bitget');
    expect(ccxt.map((t) => t.key)).toContain('ccxt:bingx');
  });

  it('native+all uses the gateway list, pinned first, rest sorted, deduped', () => {
    const targets = listCheckTargets('native+all', ['kucoin', 'zb', 'ace', 'bitget']);
    expect(targets).toHaveLength(6 + 6 + 2);
    const ccxt = targets.filter((t) => t.kind === 'ccxt').map((t) => t.key);
    // Pinned rows keep their pinned order and are not duplicated by the list.
    expect(ccxt.slice(0, 6)).toEqual([
      'ccxt:bitget',
      'ccxt:kucoin',
      'ccxt:gateio',
      'ccxt:htx',
      'ccxt:phemex',
      'ccxt:bingx',
    ]);
    expect(ccxt.slice(6)).toEqual(['ccxt:ace', 'ccxt:zb']);
  });

  it('enumerateCheckTargets degrades native+all to natives+pinned when the gateway is down', async () => {
    const targets = await enumerateCheckTargets('native+all', {
      fetchGatewayExchanges: async () => {
        throw new Error('gateway health 503');
      },
    });
    expect(targets).toHaveLength(12);
    expect(targets.filter((t) => t.kind === 'ccxt')).toHaveLength(6);
  });
});

describe('probeNativeVenue (same call path as a chart load)', () => {
  it('marks Binance available when a klines fetch answers bars', async () => {
    installFetchMock((url) => {
      if (url.includes('/klines')) return json(binanceRows());
      throw new Error(`unexpected url ${url}`);
    });
    const r = await probeNativeVenue(
      { key: 'binance-rest', label: 'Binance', kind: 'native' },
      { timeoutMs: 1500 },
    );
    expect(r.status).toBe('available');
    expect(r.detail).toContain('bars');
    expect(r.latencyMs).not.toBeNull();
  });

  it('marks OKX available via its /api/v5/market/candles route', async () => {
    installFetchMock((url) => {
      if (url.includes('www.okx.com/api/v5/market/candles')) {
        return json({
          code: '0',
          data: [
            [Date.now() - 60_000, '100', '101', '99', '100.5', '12'],
            [Date.now() - 120_000, '100', '101', '99', '100.5', '12'],
          ],
        });
      }
      throw new Error(`unexpected url ${url}`);
    });
    const r = await probeNativeVenue(
      { key: 'okx-rest', label: 'OKX', kind: 'native' },
      { timeoutMs: 1500 },
    );
    expect(r.status).toBe('available');
  });

  it('marks a venue unavailable on HTTP errors (Kraken 401)', async () => {
    installFetchMock((url) => {
      if (url.includes('api.kraken.com')) return json({ error: ['EAPI:Invalid key'] }, 401);
      throw new Error(`unexpected url ${url}`);
    });
    const r = await probeNativeVenue(
      { key: 'kraken-rest', label: 'Kraken', kind: 'native' },
      { timeoutMs: 1500 },
    );
    expect(r.status).toBe('unavailable');
    expect(r.detail).toContain('HTTP 401');
  });

  it('marks a venue unavailable on a network error and on a probe timeout', async () => {
    installFetchMock(() => {
      throw new TypeError('Failed to fetch');
    });
    const networked = await probeNativeVenue(
      { key: 'bybit-rest', label: 'Bybit', kind: 'native' },
      { timeoutMs: 1500 },
    );
    expect(networked.status).toBe('unavailable');
    expect(networked.detail).toContain('Failed to fetch');

    installFetchMock(() => hang());
    const timed = await probeNativeVenue(
      { key: 'bybit-rest', label: 'Bybit', kind: 'native' },
      { timeoutMs: 80 },
    );
    expect(timed.status).toBe('unavailable');
    expect(timed.detail).toBe('timed out');
  });
});

describe('probeCcxtVenue (gateway /ohlcv)', () => {
  const target: VenueCheckTarget = {
    key: 'ccxt:bitget',
    label: 'Bitget (CCXT)',
    kind: 'ccxt',
    exchange: 'bitget',
  };

  it('available on a 200 array, unavailable on HTTP errors', async () => {
    installFetchMock((url) => {
      expect(url).toContain('/datafeed/ohlcv');
      expect(url).toContain('exchange=bitget');
      return json([[Date.now() / 1000, 1, 2, 0.5, 1.5, 10]]);
    });
    const ok = await probeCcxtVenue(target, { timeoutMs: 1500 });
    expect(ok.status).toBe('available');

    installFetchMock(() => json({ error: 'boom' }, 502));
    const bad = await probeCcxtVenue(target, { timeoutMs: 1500 });
    expect(bad.status).toBe('unavailable');
    expect(bad.detail).toBe('gateway HTTP 502');
  });

  it('unknown on network error or timeout — gateway-down is not exchange-down', async () => {
    installFetchMock(() => {
      throw new TypeError('Failed to fetch');
    });
    const down = await probeCcxtVenue(target, { timeoutMs: 1500 });
    expect(down.status).toBe('unknown');
    expect(down.detail).toBe('gateway unreachable');

    installFetchMock(() => hang());
    const timed = await probeCcxtVenue(target, { timeoutMs: 80 });
    expect(timed.status).toBe('unknown');
    expect(timed.detail).toBe('timed out');
  });

  it('unknown when the gateway mode resolves to direct', async () => {
    const r = await probeCcxtVenue(target, { timeoutMs: 500, gatewayMode: 'direct' });
    expect(r.status).toBe('unknown');
  });
});

describe('runVenueCheck (pool, gateway guard, abort, budget)', () => {
  it('probes natives+pinned with the gateway up: available→enabled, unavailable→disabled, unknown→no write', async () => {
    installFetchMock((url) => {
      if (url.includes('/datafeed/ohlcv')) {
        // Pinned CCXT venues: bitget answers, kucoin is exchange-down.
        if (url.includes('exchange=kucoin')) return json({ error: 'Exchange unavailable' }, 400);
        return json([[Date.now() / 1000, 1, 2, 0.5, 1.5, 10]]);
      }
      if (url.includes('binance') && url.includes('/klines')) return json(binanceRows());
      if (url.includes('www.okx.com'))
        return json({ code: '0', data: [[Date.now(), '1', '2', '0.5', '1.5', '1']] });
      if (url.includes('api.bybit.com')) return json({ error: 'geo' }, 403);
      if (url.includes('api.exchange.coinbase.com'))
        return json([[Date.now() / 1000, 1, 2, 0.5, 1.5, 3]]);
      if (url.includes('api.kraken.com'))
        return json({
          result: { XBTUSDT: [[Math.floor(Date.now() / 1000), '1', '2', '0.5', '1.5', '1', '3']] },
        });
      if (url.includes('api.mexc.com')) return json(binanceRows());
      throw new TypeError('Failed to fetch');
    });

    const seen: string[] = [];
    const results = await runVenueCheck({
      scope: 'native+pinned',
      gatewayMode: 'pyne',
      fetchGatewayExchanges: okGatewayList,
      onResult: (r) => seen.push(r.key),
    });

    expect(results).toHaveLength(12);
    // Results come back in target order with one entry per target.
    expect(results.map((r) => r.key)).toEqual(listCheckTargets('native+pinned').map((t) => t.key));
    expect(seen).toHaveLength(12);

    const byKey = new Map(results.map((r) => [r.key, r]));
    expect(byKey.get('binance-rest')?.status).toBe('available');
    expect(byKey.get('okx-rest')?.status).toBe('available');
    expect(byKey.get('kraken-rest')?.status).toBe('available');
    expect(byKey.get('coinbase-rest')?.status).toBe('available');
    expect(byKey.get('bybit-rest')?.status).toBe('unavailable'); // HTTP 403
    expect(byKey.get('ccxt:bitget')?.status).toBe('available');
    expect(byKey.get('ccxt:kucoin')?.status).toBe('unavailable'); // gateway HTTP 400
    // Pinned CCXT rows answer through the mock except kucoin.
    expect(byKey.get('ccxt:phemex')?.status).toBe('available');
    // MEXC is worker-first with a direct-host fallback (mexc-http); the
    // worker hop network-fails in this mock and the direct hop answers,
    // so the probe legitimately sees bars → available.
    expect(byKey.get('mexc-rest')?.status).toBe('available');
    expect(fetchCalls.some((u) => u.includes('/api/market/mexc/klines'))).toBe(true);
    expect(fetchCalls.some((u) => u.includes('api.mexc.com/api/v3/klines'))).toBe(true);
  });

  it('gateway down → every CCXT venue unknown, zero /ohlcv calls, natives still probed', async () => {
    installFetchMock((url) => {
      if (url.includes('/klines')) return json(binanceRows());
      if (url.includes('www.okx.com')) throw new TypeError('Failed to fetch');
      throw new TypeError('Failed to fetch');
    });

    const results = await runVenueCheck({
      scope: 'native+pinned',
      gatewayMode: 'pyne',
      fetchGatewayExchanges: async () => {
        throw new Error('gateway health fetch failed');
      },
    });

    const ccxt = results.filter((r) => r.kind === 'ccxt');
    expect(ccxt).toHaveLength(6);
    for (const r of ccxt) {
      expect(r.status).toBe('unknown');
      expect(r.detail).toBe('gateway unreachable');
    }
    // The middle tier being down must not disable the long tail — and must
    // not even ask it anything.
    expect(fetchCalls.some((u) => u.includes('/ohlcv'))).toBe(false);
    // Natives are still probed and can be enabled.
    expect(results.find((r) => r.key === 'binance-rest')?.status).toBe('available');
  });

  it('caps in-flight probes at the pool size', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    installFetchMock(async (url) => {
      if (url.includes('/ohlcv')) {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((r) => setTimeout(r, 15));
        inFlight--;
        return json([[1, 1, 2, 0.5, 1.5, 1]]);
      }
      throw new TypeError('Failed to fetch');
    });
    const targets = Array.from({ length: 20 }, (_v, i) => ({
      key: `ccxt:x${i}`,
      label: `X${i}`,
      kind: 'ccxt' as const,
      exchange: `x${i}`,
    }));
    const results = await runVenueCheck({
      scope: 'native+all',
      gatewayMode: 'pyne',
      fetchGatewayExchanges: okGatewayList,
      targets,
      timeoutMs: 1500,
      concurrency: VENUE_CHECK_CONCURRENCY,
    });
    expect(results).toHaveLength(20);
    expect(maxInFlight).toBeLessThanOrEqual(VENUE_CHECK_CONCURRENCY);
    expect(maxInFlight).toBeGreaterThan(1);
  });

  it('aborting the parent (modal close) settles every probe as unknown and never hangs', async () => {
    installFetchMock(() => hang());
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 60);
    const results = await runVenueCheck({
      scope: 'native+pinned',
      gatewayMode: 'pyne',
      fetchGatewayExchanges: okGatewayList,
      signal: ctrl.signal,
      timeoutMs: 300,
    });
    expect(results).toHaveLength(12);
    for (const r of results) {
      expect(r.status).toBe('unknown');
      expect(['aborted', 'timed out']).toContain(r.detail);
    }
  });

  it('runs out of budget → remaining venues are unknown, never disabled', async () => {
    installFetchMock(() => hang());
    const results = await runVenueCheck({
      scope: 'native+pinned',
      gatewayMode: 'pyne',
      fetchGatewayExchanges: okGatewayList,
      timeoutMs: 100,
      budgetMs: 60,
    });
    expect(results).toHaveLength(12);
    for (const r of results) {
      expect(r.status).toBe('unknown');
    }
    expect(results.some((r) => r.detail === 'budget exceeded' || r.detail === 'aborted')).toBe(
      true,
    );
  });

  it('recheck of one target keeps the run scoped to that venue', async () => {
    installFetchMock((url) => {
      if (url.includes('/datafeed/ohlcv')) return json([[1, 1, 2, 0.5, 1.5, 1]]);
      throw new TypeError('Failed to fetch');
    });
    const one = await runVenueCheck({
      scope: 'native+pinned',
      gatewayMode: 'pyne',
      fetchGatewayExchanges: okGatewayList,
      targets: [{ key: 'ccxt:htx', label: 'HTX (CCXT)', kind: 'ccxt', exchange: 'htx' }],
    });
    expect(one).toHaveLength(1);
    expect(one[0]?.status).toBe('available');
    expect(fetchCalls.every((u) => !u.includes('/klines'))).toBe(true);
  });

  it('exposes sane defaults for the UI', () => {
    expect(VENUE_CHECK_CONCURRENCY).toBe(6);
    expect(VENUE_CHECK_BUDGET_MS).toBeGreaterThan(0);
  });
});

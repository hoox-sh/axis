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
 * Venue availability checker — probes the same call paths the app uses and
 * reports per-venue status for the Venue Manager.
 *
 * - **Native venues** call the registered source plugin's `fetchHistorical`
 *   (a minimal `BTCUSDT` / `1h` klines fetch), so Binance's worker-first /
 *   vision-direct fallback chain, OKX/Bybit/… direct REST, and any future
 *   transport are exercised exactly as a chart load would.
 * - **CCXT venues** do a minimal `/ohlcv` call through the datafeed
 *   gateway, enumerated from the gateway's own `/health` list.
 * - **Gateway-down ≠ exchange-down**: when the gateway is unreachable, every
 *   CCXT venue is reported `unknown` ("gateway unreachable") and nothing is
 *   disabled. Native probes have no shared middle tier, so a native failure
 *   (including a timeout) is `unavailable`.
 * - Per-probe hard timeout (default 5.5s), a small concurrency pool
 *   (default 6 in flight), a total run budget (default 45s), and every
 *   signal is merged with the caller's abort (modal close) — no request
 *   leaks.
 *
 * Pure-ish helpers (fetch / storage), no Solid — unit-testable with a
 * mocked `fetch`, mirroring `workers/probe.ts`.
 *
 * @module data/venue-checker
 */

import { chartDebug } from '../debug';
import { gatewayBase } from './gateway';
import { fetchGatewayExchanges, type GatewayMode as GatewayListMode } from '../ui/plugin-config';
import { getSource } from '../sources/catalog';
import { linkedAbortBudget } from '../utils/fetch-timeout';
import { NATIVE_VENUE_SOURCES, PINNED_CCXT, prettyCcxtLabel } from './venue-picker';
import type { VenueCheckScope } from './venue-state';

/** Per-probe hard timeout (ms). */
export const VENUE_CHECK_TIMEOUT_MS = 5500;
/** Max probes in flight at once. */
export const VENUE_CHECK_CONCURRENCY = 6;
/** Wall-clock budget for one whole checker run (ms). */
export const VENUE_CHECK_BUDGET_MS = 45_000;
/** Minimal probe request every venue must serve. */
export const VENUE_PROBE_SYMBOL = 'BTCUSDT';
export const VENUE_PROBE_INTERVAL = '1h';
export const VENUE_PROBE_LIMIT = 50;

/** Outcome of one venue probe. */
export type VenueCheckStatus = 'available' | 'unavailable' | 'unknown';

/** One venue the checker can probe. */
export interface VenueCheckTarget {
  /** Picker token: native source id (`binance-rest`) or `ccxt:<exchange>`. */
  key: string;
  label: string;
  kind: 'native' | 'ccxt';
  /** CCXT exchange id (`bitget`) — `kind === 'ccxt'` only. */
  exchange?: string;
}

/** Result for one venue probe. */
export interface VenueCheckResult extends VenueCheckTarget {
  status: VenueCheckStatus;
  /** One-line reason: latency, error, or abort cause. */
  detail: string;
  latencyMs: number | null;
  checkedAt: number;
}

function ccxtTarget(exchange: string): VenueCheckTarget {
  const id = String(exchange || '')
    .trim()
    .toLowerCase();
  return { key: `ccxt:${id}`, label: prettyCcxtLabel(id), kind: 'ccxt', exchange: id };
}

/**
 * Enumerate the targets a scope probes.
 *
 * - `native` — the six native CEX sources only.
 * - `native+pinned` — natives plus the pinned CCXT rows.
 * - `native+all` — natives plus the gateway's full CCXT exchange list
 *   (pinned first, the rest sorted for a stable order).
 */
export function listCheckTargets(
  scope: VenueCheckScope,
  gatewayExchanges: readonly string[] = [],
): VenueCheckTarget[] {
  const targets: VenueCheckTarget[] = NATIVE_VENUE_SOURCES.map((v) => ({
    key: v.id,
    label: v.label,
    kind: 'native',
  }));
  if (scope === 'native') return targets;

  const pinned = PINNED_CCXT.map(ccxtTarget);
  if (scope === 'native+pinned') return [...targets, ...pinned];

  const seen = new Set(PINNED_CCXT);
  const rest = gatewayExchanges
    .map((id) =>
      String(id || '')
        .trim()
        .toLowerCase(),
    )
    .filter((id) => id && !seen.has(id))
    .sort();
  return [...targets, ...pinned, ...rest.map(ccxtTarget)];
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function result(
  target: VenueCheckTarget,
  status: VenueCheckStatus,
  detail: string,
  t0: number,
): VenueCheckResult {
  return {
    ...target,
    status,
    detail,
    latencyMs: status === 'available' || status === 'unavailable' ? Math.round(now() - t0) : null,
    checkedAt: Date.now(),
  };
}

function errorDetail(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? 'probe failed');
  return msg.length > 160 ? `${msg.slice(0, 157)}…` : msg;
}

interface ProbeCtx {
  signal?: AbortSignal | null;
  timeoutMs: number;
  /** Gateway transport for CCXT probes. */
  gatewayMode?: GatewayListMode;
  endpoint?: string;
  pageOrigin?: string;
}

/**
 * Belt-and-suspenders race (workers/probe pattern): some environments
 * ignore AbortSignal on fetch, so every probe is raced against its own
 * hard deadline (`timeoutMs` + 250ms slack). The losing promise is dropped;
 * no dangling timer survives the finally.
 *
 * The fallback is classified **at fire time**: when the run-level signal
 * (`ctx.signal` — modal close or total budget) already aborted, the run
 * gave up and no venue verdict is recorded (`unknown` / `aborted`).
 * Otherwise the deadline fired on this probe alone, so a native venue is
 * genuinely `unavailable` while a CCXT probe stays `unknown` (the middle
 * tier cannot vouch for the exchange either way).
 */
function raceWithHardDeadline(
  timeoutMs: number,
  target: VenueCheckTarget,
  ctx: ProbeCtx,
  probing: Promise<VenueCheckResult>,
): Promise<VenueCheckResult> {
  let raceTimer: ReturnType<typeof setTimeout> | undefined;
  const hung = new Promise<VenueCheckResult>((resolve) => {
    raceTimer = setTimeout(() => {
      const runAborted = ctx.signal?.aborted === true;
      const status: VenueCheckStatus =
        runAborted || target.kind === 'ccxt' ? 'unknown' : 'unavailable';
      resolve({
        ...target,
        status,
        detail: runAborted ? 'aborted' : 'timed out',
        latencyMs: null,
        checkedAt: Date.now(),
      });
    }, timeoutMs + 250);
  });
  return Promise.race([probing, hung]).finally(() => {
    if (raceTimer !== undefined) clearTimeout(raceTimer);
  });
}

/**
 * Probe one native CEX venue through its registered source plugin — the
 * exact call path a chart load uses (Binance worker-first/direct fallback
 * included). A native venue has no shared middle tier, so a failure or a
 * timeout is genuinely `unavailable`; only a caller-side abort is `unknown`.
 */
export async function probeNativeVenue(
  target: VenueCheckTarget,
  ctx: ProbeCtx,
): Promise<VenueCheckResult> {
  const t0 = now();
  const budget = linkedAbortBudget(ctx.timeoutMs, ctx.signal ?? null);
  const probing = (async (): Promise<VenueCheckResult> => {
    try {
      const plugin = getSource(target.key);
      if (!plugin || typeof plugin.fetchHistorical !== 'function') {
        return result(target, 'unknown', 'no source plugin registered', t0);
      }
      const bars = await plugin.fetchHistorical({
        symbol: VENUE_PROBE_SYMBOL,
        interval: VENUE_PROBE_INTERVAL,
        limit: VENUE_PROBE_LIMIT,
        config: { limit: VENUE_PROBE_LIMIT },
        signal: budget.signal,
      });
      if (Array.isArray(bars) && bars.length > 0) {
        return result(target, 'available', `${bars.length} bars · ${target.key}`, t0);
      }
      return result(target, 'unavailable', 'no candles for probe pair', t0);
    } catch (err) {
      if (ctx.signal?.aborted) return result(target, 'unknown', 'aborted', t0);
      if (budget.signal.aborted) return result(target, 'unavailable', 'timed out', t0);
      return result(target, 'unavailable', errorDetail(err), t0);
    }
  })();
  try {
    return await raceWithHardDeadline(ctx.timeoutMs, target, ctx, probing);
  } finally {
    budget.dispose();
  }
}

/**
 * Probe one CCXT exchange with a minimal OHLCV call through the datafeed
 * gateway — the same `/ohlcv` route the `ccxt-rest` source plugin uses.
 *
 * Gateway-down ≠ exchange-down: a network error or a timeout is `unknown`
 * (the middle tier cannot vouch for the venue either way). An HTTP answer
 * means the gateway is up, so a non-2xx status or a non-array body is the
 * exchange being `unavailable`.
 */
export async function probeCcxtVenue(
  target: VenueCheckTarget,
  ctx: ProbeCtx,
): Promise<VenueCheckResult> {
  const t0 = now();
  const base = gatewayBase(ctx.gatewayMode ?? 'auto', ctx.endpoint, ctx.pageOrigin);
  if (!base) return result(target, 'unknown', 'gateway mode is direct', t0);
  const exchange = target.exchange ?? '';
  if (!exchange) return result(target, 'unknown', 'no exchange id', t0);

  const budget = linkedAbortBudget(ctx.timeoutMs, ctx.signal ?? null);
  const url = new URL(`${base}/ohlcv`);
  url.searchParams.set('exchange', exchange);
  url.searchParams.set('symbol', VENUE_PROBE_SYMBOL);
  url.searchParams.set('timeframe', VENUE_PROBE_INTERVAL);
  url.searchParams.set('limit', '5');
  const probing = (async (): Promise<VenueCheckResult> => {
    try {
      const res = await fetch(url.toString(), {
        cache: 'no-store',
        signal: budget.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return result(target, 'unavailable', `gateway HTTP ${res.status}`, t0);
      const json: unknown = await res.json();
      if (!Array.isArray(json)) return result(target, 'unavailable', 'non-array response', t0);
      return result(target, 'available', `${json.length} bars · ${exchange}`, t0);
    } catch {
      if (ctx.signal?.aborted) return result(target, 'unknown', 'aborted', t0);
      if (budget.signal.aborted) return result(target, 'unknown', 'timed out', t0);
      return result(target, 'unknown', 'gateway unreachable', t0);
    }
  })();
  try {
    return await raceWithHardDeadline(ctx.timeoutMs, target, ctx, probing);
  } finally {
    budget.dispose();
  }
}

/**
 * Enumerate the targets a scope probes, including the gateway exchange
 * list for `native+all`. When the gateway is unreachable that scope
 * degrades to natives + pinned — the run itself then reports every CCXT
 * venue `unknown`.
 */
export async function enumerateCheckTargets(
  scope: VenueCheckScope,
  opts?: {
    gatewayMode?: GatewayListMode;
    fetchGatewayExchanges?: (mode: GatewayListMode) => Promise<string[]>;
  },
): Promise<VenueCheckTarget[]> {
  if (scope !== 'native+all') return listCheckTargets(scope);
  const fetchList = opts?.fetchGatewayExchanges ?? fetchGatewayExchanges;
  try {
    return listCheckTargets(scope, await fetchList(opts?.gatewayMode ?? 'auto'));
  } catch {
    return listCheckTargets('native+pinned');
  }
}

/** Options for {@link runVenueCheck}. */
export interface RunVenueCheckOpts {
  /** Which venues to probe. */
  scope: VenueCheckScope;
  /** Datafeed gateway transport for CCXT probes (`auto` / `pyne` / `sidecar`). */
  gatewayMode?: GatewayListMode;
  /** Parent abort — the Venue Manager modal closing. Merged into every probe. */
  signal?: AbortSignal | null;
  /** Per-probe timeout (default {@link VENUE_CHECK_TIMEOUT_MS}). */
  timeoutMs?: number;
  /** In-flight probes (default {@link VENUE_CHECK_CONCURRENCY}). */
  concurrency?: number;
  /** Whole-run budget (default {@link VENUE_CHECK_BUDGET_MS}). */
  budgetMs?: number;
  /**
   * Injectable gateway `/health` exchange-list fetcher. Defaults to the
   * cached {@link fetchGatewayExchanges}.
   */
  fetchGatewayExchanges?: (mode: GatewayListMode) => Promise<string[]>;
  /** Optional gateway overrides (tests / explicit endpoint). */
  endpoint?: string;
  pageOrigin?: string;
  /** Restrict the run to these targets (per-venue Recheck). */
  targets?: readonly VenueCheckTarget[];
  /** Live per-venue updates as each probe settles. */
  onResult?: (r: VenueCheckResult) => void;
}

/**
 * Run one venue availability check.
 *
 * Enumerates targets for the scope, then probes them through a bounded
 * worker pool under a shared wall-clock budget. Whenever the scope includes
 * CCXT venues the gateway exchange list is fetched first; if the gateway is
 * unreachable every CCXT venue answers `unknown` ("gateway unreachable")
 * without a single `/ohlcv` call — gateway-down ≠ exchange-down. Pass
 * `targets` to re-probe a subset (per-venue Recheck); the gateway guard
 * still applies. Returns results in target order.
 */
export async function runVenueCheck(opts: RunVenueCheckOpts): Promise<VenueCheckResult[]> {
  const timeoutMs = opts.timeoutMs ?? VENUE_CHECK_TIMEOUT_MS;
  const concurrency = Math.max(1, Math.floor(opts.concurrency ?? VENUE_CHECK_CONCURRENCY));
  const parent = opts.signal ?? null;
  const budget = linkedAbortBudget(opts.budgetMs ?? VENUE_CHECK_BUDGET_MS, parent);

  let gatewayDown = false;
  let gatewayList: string[] = [];
  let targets: VenueCheckTarget[] = opts.targets ? [...opts.targets] : [];
  const scopeHasCcxt = opts.scope !== 'native';

  if (scopeHasCcxt) {
    // One /health call both enumerates the "all CCXT" scope and acts as the
    // gateway-down guard for every CCXT venue in the run. Cached 60s per
    // mode upstream, so an explicit-targets recheck reuses the same request.
    const fetchList = opts.fetchGatewayExchanges ?? fetchGatewayExchanges;
    try {
      gatewayList = await fetchList(opts.gatewayMode ?? 'auto');
    } catch (err) {
      if (parent?.aborted) {
        budget.dispose();
        return targets.map((t) => ({
          ...t,
          status: 'unknown' as const,
          detail: 'aborted',
          latencyMs: null,
          checkedAt: Date.now(),
        }));
      }
      gatewayDown = true;
      void err; // detail is uniform: "gateway unreachable"
    }
  }
  if (!opts.targets) {
    targets = listCheckTargets(opts.scope, gatewayList);
  }

  const results: Array<VenueCheckResult | undefined> = new Array(targets.length);
  const ctx: ProbeCtx = {
    signal: budget.signal,
    timeoutMs,
    gatewayMode: opts.gatewayMode,
    endpoint: opts.endpoint,
    pageOrigin: opts.pageOrigin,
  };

  chartDebug('venue-check.start', { scope: opts.scope, targets: targets.length, gatewayDown });

  let cursor = 0;
  // Each probe carries its own hard deadline (see raceWithHardDeadline), so
  // an ignore-abort transport can never wedge a pool lane.
  const probeOne = (target: VenueCheckTarget): Promise<VenueCheckResult> => {
    if (gatewayDown && target.kind === 'ccxt') {
      return Promise.resolve({
        ...target,
        status: 'unknown',
        detail: 'gateway unreachable',
        latencyMs: null,
        checkedAt: Date.now(),
      });
    }
    return target.kind === 'ccxt' ? probeCcxtVenue(target, ctx) : probeNativeVenue(target, ctx);
  };
  const worker = async (): Promise<void> => {
    for (;;) {
      if (budget.signal.aborted) return;
      const i = cursor++;
      if (i >= targets.length) return;
      const target = targets[i];
      if (!target) continue;
      const r = await probeOne(target);
      results[i] = r;
      opts.onResult?.(r);
      chartDebug('venue-check.result', { key: r.key, status: r.status, detail: r.detail });
    }
  };

  try {
    const lanes: Promise<void>[] = [];
    for (let i = 0; i < Math.min(concurrency, targets.length); i++) lanes.push(worker());
    await Promise.allSettled(lanes);
  } finally {
    budget.dispose();
  }

  // Slots the pool never reached (abort / budget) still need an answer.
  return targets.map((t, i) => {
    const r = results[i];
    if (r) return r;
    const detail = parent?.aborted ? 'aborted' : 'budget exceeded';
    return { ...t, status: 'unknown' as const, detail, latencyMs: null, checkedAt: Date.now() };
  });
}

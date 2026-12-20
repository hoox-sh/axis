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
 * Messages between the main-thread ingest host and the ingest worker.
 *
 * The auth token travels only on `connect`. Worker replies never echo it.
 *
 * @module hp/workers/protocol
 */

import type { Redesign2Frame } from '../../engine/frames';
import type { WireFrame } from '../../engine/live-wire';
import type { LiveProxy } from '../../engine/live-ticket';

/** Wall-clock budget for the worker's socket open before it is torn down and retried. */
export const INGEST_CONNECT_TIMEOUT_MS = 5_000;
/**
 * After sending `auth`, wait this long for `auth.ok` before retrying.
 * The Worker ticket proxy adds a hop; subscribe must not race ahead of auth
 * (PYNE answers UNAUTHORIZED and the live wire cools down). On timeout the
 * worker resends auth (and listens for `live-relay`); it never signals host
 * `open` without `auth.ok` when a token is set.
 *
 * Connection-level "Authenticate first" is not a permanent auth failure — the
 * worker resends auth or reconnects instead of authBlock. `UNAUTHORIZED` with
 * "Invalid or missing API key" is a rejected credential: authBlock, clear
 * prefer-direct, and surface error/closed instead of reconnecting.
 */
export const INGEST_AUTH_WAIT_MS = 5_000;
/** Ping period on the venue socket; a missed pong closes it and triggers reconnect. */
export const INGEST_HEARTBEAT_MS = 15_000;

/** How long to wait for a pong before treating the socket as dead. */
export const INGEST_PONG_TIMEOUT_MS = 5_000;

/** Forming-tip coalescing window; folded tips are released at the end of it. */
export const INGEST_TIP_COALESCE_MS = 16;

/** Messages the main-thread host sends to the ingest worker. */
export type HostToIngest =
  /** `authToken` rides once on connect and is never echoed back. */
  | {
      type: 'connect';
      url: string;
      authToken?: string;
      /** Mint a Worker ticket per socket open; never put the engine key on the URL. */
      liveProxy?: LiveProxy;
      /**
       * Direct engine `/ws/live` URL with no query secret. After the Worker
       * ticket upgrade fails before open (upstream 525 → Worker 502
       * UPSTREAM_WS), the worker keeps dialing this URL until disconnect, a
       * new session, or an auth rejection on that socket.
       */
      directUrl?: string;
    }
  | { type: 'send'; frame: WireFrame }
  | { type: 'disconnect' };

/**
 * Messages the ingest worker posts back. Frames are already decoded and
 * validated there; the host only routes them. The auth token is never echoed.
 */
export type IngestToHost =
  | { type: 'status'; status: 'connecting' | 'open' | 'closed' | 'error' }
  | { type: 'open'; first: boolean }
  | {
      type: 'frames';
      frames: Redesign2Frame[];
      publishedAt?: number;
      /** Transport wire that produced this batch (`axb1` binary or `json` text). */
      wire?: 'axb1' | 'json';
      /** Cumulative per-wire envelope counts at post time. */
      wireCounters?: { axb1: number; json: number };
    }
  | { type: 'pong' }
  | { type: 'malformed'; reason: string }
  /** Unknown AXB1 opcode. The socket stays open; the host asks that sub for JSON. */
  | { type: 'unknown-opcode'; opcode: number; id: string; seq: number }
  /**
   * Outbound buffer crossed 1 MB (`held`) or drained (`held: false`).
   * The socket stays open. The host skips nothing itself — the worker
   * already dropped forming tips — and resumes subs when the buffer drains.
   */
  | { type: 'backpressure'; held: boolean };

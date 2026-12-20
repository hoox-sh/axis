/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Cross-repo live e2e: indicator plot deltas over AXB1 binary frames on the
 * real PYNE `/ws/live` socket, decoded by AXIS's own ingest pipeline
 * (`decodeFrame` + `mapAxb1` — the same code the HP ingest worker runs).
 *
 * Requires the fake-feed server with the binary wire enabled:
 *
 *     PYNE_REPO_DIR=../pynescript PYNE_E2E_PORT=5055 PYNE_AXB1_ENABLED=1 \
 *       python3 scripts/e2e/pyne-fake-feed.py
 *     AXIS_PYNE_E2E_URL=http://127.0.0.1:5055 \
 *     AXIS_PYNE_E2E_API_KEY=$(cat /tmp/pyne-e2e-data/api_key.txt) \
 *       bun test tests/integration/pyne-live-axb1.e2e.test.ts
 *
 * Without `PYNE_AXB1_ENABLED=1` PYNE serves JSON frames and this test fails
 * with a pointer to the flag (that is the degraded contract, not a defect).
 *
 * Timing: the fake feed's forming bar is value-constant inside a bar slot, so
 * PYNE correctly emits nothing until the slot rolls — the first PLOT_TIP
 * lands just after the next minute boundary.
 */

import { describe, expect, it } from 'bun:test';
import { looksLikeAxb1, decodeFrame } from '../../src/hp/axb1/decode';
import { mapAxb1, IngestCursorTable } from '../../src/hp/workers/ingest-core';
import { Axb1Opcode } from '../../src/hp/axb1/constants';

const URL_ = process.env.AXIS_PYNE_E2E_URL ?? '';
const API_KEY = process.env.AXIS_PYNE_E2E_API_KEY ?? '';
const e2e = URL_ ? describe : describe.skip;

if (URL_ && !API_KEY) {
  throw new Error(
    'AXIS_PYNE_E2E_URL is set but AXIS_PYNE_E2E_API_KEY is missing — mint one with scripts/e2e/pyne-fake-feed.py',
  );
}

const SCRIPT = '//@version=6\nindicator("axb1 e2e", overlay=true)\nplot(close)\n';
/** Unique pair per run so a persisted PYNE store never pre-warms a case. */
const SYM = `E2EWSAX${Date.now().toString(36).toUpperCase()}/USDT`;
const META = { exchange: 'binance', market: 'spot', symbol: SYM, interval: '1m', history_bars: 30 };

/** The fake feed's deterministic close for the forming 1m slot (see pyne-fake-feed.py). */
function fakeFeedClose(slotSec: number): number {
  const i = Math.floor(slotSec / 60);
  return 100 + (i % 97) * 0.5 + 0.25;
}

interface Seen {
  wire: 'json' | 'axb1';
  opcode?: number;
  type?: string;
  code?: string;
  seq?: number;
}

e2e('AXIS ↔ PYNE live indicator deltas over AXB1 binary on /ws/live', () => {
  it('negotiates axb1-full, snapshots, and pushes a PLOT_TIP delta at the next bar slot', async () => {
    const table = new IngestCursorTable();
    const seen: Seen[] = [];
    let binaryCount = 0;
    let liveSeen = false;
    let fullSeq: number | null = null;
    const deltas: Array<{ seq: number; opcode: number; forming?: boolean; series?: unknown }> = [];
    let liveWaiter: (() => void) | null = null;
    let deltaWaiter: (() => void) | null = null;
    const liveP = new Promise<void>((r) => (liveWaiter = r));
    const deltaP = new Promise<void>((r) => (deltaWaiter = r));

    const wsUrl = URL_.replace(/\/$/, '').replace(/^http/, 'ws') + '/ws/live';
    const ws = new WebSocket(wsUrl);
    ws.binaryType = 'arraybuffer';
    const opened = new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve();
      ws.onerror = () => reject(new Error(`ws connect failed: ${wsUrl}`));
    });
    ws.onmessage = (ev) => {
      if (typeof ev.data === 'string') {
        const f = JSON.parse(ev.data) as {
          type: string;
          seq?: number;
          payload?: { code?: string };
        };
        table.rememberInbound(f);
        seen.push({ wire: 'json', type: f.type, code: f.payload?.code, seq: f.seq });
        if (f.type === 'full') fullSeq = f.seq ?? null;
        if (f.type === 'status' && f.payload?.code === 'live') {
          liveSeen = true;
          liveWaiter?.();
        }
        return;
      }
      expect(looksLikeAxb1(ev.data)).toBe(true);
      binaryCount += 1;
      const dec = decodeFrame(ev.data);
      const out = mapAxb1(dec, table);
      expect(out.ok).toBe(true);
      if (out.kind !== 'frames') return;
      for (const f of out.frames) {
        table.rememberOutbound(f);
        const frame = f as {
          type: string;
          seq?: number;
          payload?: { code?: string } & Record<string, unknown>;
        };
        seen.push({
          wire: 'axb1',
          opcode: (dec as { opcode?: number }).opcode,
          type: frame.type,
          code: frame.payload?.code,
          seq: frame.seq,
        });
        if (frame.type === 'status' && frame.payload?.code === 'live') {
          liveSeen = true;
          liveWaiter?.();
        }
        if (frame.type === 'delta') {
          deltas.push({
            seq: frame.seq ?? 0,
            opcode: (dec as { opcode?: number }).opcode ?? -1,
            forming: Boolean(frame.payload?.forming),
            series: frame.payload?.series,
          });
          deltaWaiter?.();
        }
      }
    };

    await opened;
    ws.send(JSON.stringify({ type: 'auth', ts: Date.now(), payload: { token: API_KEY } }));
    ws.send(
      JSON.stringify({
        type: 'subscribe',
        id: 'axb1-e2e',
        ts: Date.now(),
        payload: { kind: 'script', meta: META, script: SCRIPT, encoding: 'axb1-full' },
      }),
    );

    await Promise.race([
      liveP,
      new Promise((_, rej) => setTimeout(() => rej(new Error('no live status in 30s')), 30_000)),
    ]);
    expect(liveSeen).toBe(true);

    // PYNE must have negotiated the binary wire: statuses ride AXB1.
    if (binaryCount === 0) {
      throw new Error(
        'no binary frames received — start the fake feed with PYNE_AXB1_ENABLED=1 (see scripts/e2e/pyne-fake-feed.py)',
      );
    }

    // Wait for the first plot delta: the forming tip is value-constant
    // inside a bar slot, so PYNE emits nothing until the slot rolls.
    await Promise.race([
      deltaP,
      new Promise((_, rej) =>
        setTimeout(
          () => rej(new Error('no PLOT_TIP delta within 100s (slot rollover + poll)')),
          100_000,
        ),
      ),
    ]);
    ws.close();

    // ── contract ──
    expect(deltas.length).toBeGreaterThan(0);
    const d = deltas[0];
    expect(d.opcode).toBe(Axb1Opcode.PLOT_TIP);
    expect(d.forming).toBe(true);
    expect(fullSeq).not.toBeNull();
    expect(d.seq).toBeGreaterThan(fullSeq as number);
    // The script snapshot (full) arrived before the live status.
    expect(seen.some((s) => s.type === 'full')).toBe(true);
    const series = d.series as Record<string, number[]>;
    const keys = Object.keys(series);
    expect(keys.length).toBeGreaterThan(0);
    const tip = series[keys[0]]?.[0];
    expect(Number.isFinite(tip)).toBe(true);
    // The delta landed seconds into the new slot: the formula at "now"
    // names the same forming bar PYNE ticked.
    const expected = fakeFeedClose(Math.floor(Date.now() / 1000));
    expect(Math.abs((tip as number) - expected)).toBeLessThan(1e-9);
  }, 140_000);
});

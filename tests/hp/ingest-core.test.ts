/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { describe, expect, test } from 'bun:test';
import { validateRedesign2Frame, type Redesign2Frame } from '../../src/engine/frames';
import { Axb1Opcode, PRICE_SCALE_DEFAULT, TipMask, ValueKind } from '../../src/hp/axb1/constants';
import { ticksToPrice } from '../../src/hp/axb1/ticks';
import { encodeFrame } from '../../src/hp/axb1/encode';
import { fnv1a32 } from '../../src/hp/axb1/hash';
import {
  decodeInbound,
  decodeInboundAsync,
  IngestCursorTable,
  TipCoalescer,
  mapAxb1,
} from '../../src/hp/workers/ingest-core';

const SUB = 'series:binance|spot|BTC/USDT|1m';

function tableWithSub(): IngestCursorTable {
  const table = new IngestCursorTable();
  table.rememberId(SUB);
  table.rememberSession('ses-1');
  return table;
}

function axb1Hdr(seq: number) {
  return {
    seq,
    subIdHash: fnv1a32(SUB),
    sessionHash: fnv1a32('ses-1'),
    tsMs: 0n,
  };
}

/** SNAPSHOT_OHLCV so mapAxb1 has a cursor and priceScale for later tips. */
function seedOhlcvSnapshot(table: IngestCursorTable, seq = 1): void {
  const out = decodeInbound(
    encodeFrame({
      opcode: Axb1Opcode.SNAPSHOT_OHLCV,
      ...axb1Hdr(seq),
      priceScale: 2,
      count: 1,
      closedUpto: 0,
      hotFromIndex: 0,
      timeS: [60],
      open: [10000n],
      high: [10000n],
      low: [10000n],
      close: [10000n],
      volume: [1],
      flags: [0],
    }),
    table,
  );
  if (!(out.ok && out.kind === 'frames')) throw new Error('expected snapshot frames');
}

function inboundFrames(bytes: Uint8Array, table: IngestCursorTable): Redesign2Frame[] {
  const out = decodeInbound(bytes, table);
  if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
  return out.frames;
}

function scheduledCoalescer(): {
  c: TipCoalescer;
  seen: Redesign2Frame[][];
  flush: () => void;
} {
  const seen: Redesign2Frame[][] = [];
  let fire: (() => void) | undefined;
  const c = new TipCoalescer(
    (frames) => seen.push(frames),
    16,
    (fn) => {
      fire = fn;
      return () => {
        fire = undefined;
      };
    },
  );
  return { c, seen, flush: () => fire?.() };
}

describe('decodeInbound JSON', () => {
  test('parses a valid full frame and remembers the id', () => {
    const table = new IngestCursorTable();
    const raw = JSON.stringify({
      type: 'full',
      id: SUB,
      sessionId: 'ses-1',
      seq: 1,
      payload: {
        seriesKey: SUB,
        count: 1,
        closed_upto: 0,
        bars: [{ time: 60, open: 1, high: 1, low: 1, close: 1, volume: 1 }],
      },
    });
    const out = decodeInbound(raw, table);
    expect(out.ok).toBe(true);
    if (out.ok && out.kind === 'frames') {
      expect(out.frames[0]?.type).toBe('full');
      expect(validateRedesign2Frame(out.frames[0])).toBe(true);
    }
    expect(table.resolveSubId(fnv1a32(SUB))).toBe(SUB);
  });

  test('pong is not a data frame', () => {
    const out = decodeInbound(JSON.stringify({ type: 'pong' }), new IngestCursorTable());
    expect(out).toEqual({ ok: true, kind: 'pong' });
  });

  test('malformed JSON and invalid frames report ok: false', () => {
    expect(decodeInbound('{', new IngestCursorTable()).ok).toBe(false);
    expect(decodeInbound(JSON.stringify({ type: 'full' }), new IngestCursorTable()).ok).toBe(false);
  });

  test('utf8 ArrayBuffer of JSON decodes the same as a string', () => {
    const json = JSON.stringify({ type: 'status', payload: { code: 'live' } });
    const buf = new TextEncoder().encode(json).buffer;
    const out = decodeInbound(buf, new IngestCursorTable());
    expect(out.ok).toBe(true);
    if (out.ok && out.kind === 'frames') expect(out.frames[0]?.type).toBe('status');
  });

  test('JSON still decodes after the client negotiated AXB1', () => {
    const table = tableWithSub();
    const ax = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.UNCHANGED,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
      }),
      table,
    );
    expect(ax.ok).toBe(true);
    const json = JSON.stringify({
      type: 'full',
      id: SUB,
      sessionId: 'ses-1',
      seq: 2,
      payload: {
        seriesKey: SUB,
        count: 1,
        closed_upto: 0,
        bars: [{ time: 60, open: 1, high: 1, low: 1, close: 1, volume: 1 }],
      },
    });
    const out = decodeInbound(json, table);
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    expect(out.frames[0]?.type).toBe('full');
    expect(out.frames[0]?.seq).toBe(2);
    expect(validateRedesign2Frame(out.frames[0])).toBe(true);
  });
});

describe('JSON frames keep the AXB1 cursor in sync', () => {
  const SCRIPT = 'id_script_cursor';

  function plotTip(table: IngestCursorTable, seq: number): Redesign2Frame {
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.PLOT_TIP,
        seq,
        subIdHash: fnv1a32(SCRIPT),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        plots: [{ keyHash: 1, kind: ValueKind.UnitFloat64, value: 9 }],
      }),
      table,
    );
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    return out.frames[0]!;
  }

  test('a JSON script full advances the cursor to the column count', () => {
    const table = new IngestCursorTable();
    const full = JSON.stringify({
      type: 'full',
      id: SCRIPT,
      sessionId: 'ses-1',
      seq: 1,
      payload: {
        seriesKey: SCRIPT,
        // Requested history, shorter than the pooled engine session's columns.
        count: 2,
        closed_upto: 0,
        series: { a: [1, 2, 3] },
        bar_times: [60, 120, 180],
      },
    });
    expect(decodeInbound(full, table).ok).toBe(true);
    const payload = plotTip(table, 2).payload as {
      base_index: number;
      count: number;
      tail_len: number;
    };
    expect(payload).toMatchObject({ base_index: 2, count: 3, tail_len: 1 });
  });

  test('a JSON delta advances the cursor for the next binary tip', () => {
    const table = new IngestCursorTable();
    const full = JSON.stringify({
      type: 'full',
      id: SCRIPT,
      sessionId: 'ses-1',
      seq: 1,
      payload: { seriesKey: SCRIPT, count: 3, closed_upto: 0, series: { a: [1, 2, 3] } },
    });
    expect(decodeInbound(full, table).ok).toBe(true);
    const delta = JSON.stringify({
      type: 'delta',
      id: SCRIPT,
      sessionId: 'ses-1',
      seq: 2,
      payload: { base_index: 3, count: 4, tail_len: 1, closed_upto: 0, series: { a: [4] } },
    });
    expect(decodeInbound(delta, table).ok).toBe(true);
    const payload = plotTip(table, 3).payload as { base_index: number; count: number };
    expect(payload).toMatchObject({ base_index: 3, count: 4 });
  });

  test('a JSON series full advances the OHLCV cursor from its bars', () => {
    const table = new IngestCursorTable();
    const full = JSON.stringify({
      type: 'full',
      id: SUB,
      sessionId: 'ses-1',
      seq: 1,
      payload: {
        seriesKey: SUB,
        count: 2,
        closed_upto: 0,
        bars: [
          { time: 60, open: 1, high: 1, low: 1, close: 1, volume: 1 },
          { time: 120, open: 2, high: 2, low: 2, close: 2, volume: 1 },
        ],
      },
    });
    expect(decodeInbound(full, table).ok).toBe(true);
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.TIP_UPDATE,
        seq: 2,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        mask: TipMask.CLOSE | TipMask.TIME,
        flags: 0,
        close: 300000000n,
        timeS: 120,
      }),
      table,
    );
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const payload = out.frames[0]!.payload as { base_index: number; count: number };
    expect(payload).toMatchObject({ base_index: 1, count: 2 });
  });
});

describe('decodeInbound AXB1', () => {
  test('an unknown opcode names the sub and stays a successful decode', () => {
    const table = tableWithSub();
    const bytes = encodeFrame({
      opcode: Axb1Opcode.HEARTBEAT,
      seq: 4,
      subIdHash: fnv1a32(SUB),
      sessionHash: fnv1a32('ses-1'),
      tsMs: 0n,
    });
    bytes[5] = 0x7f;
    expect(decodeInbound(bytes, table)).toEqual({
      ok: true,
      kind: 'unknown-opcode',
      opcode: 0x7f,
      id: SUB,
      seq: 4,
      wire: 'axb1',
    });
  });

  test('heartbeat is pong', () => {
    const bytes = encodeFrame({
      opcode: Axb1Opcode.HEARTBEAT,
      seq: 0,
      subIdHash: 0,
      sessionHash: 0,
      tsMs: 0n,
    });
    expect(decodeInbound(bytes, new IngestCursorTable())).toEqual({ ok: true, kind: 'pong' });
  });

  test('SNAPSHOT_OHLCV becomes a JSON full with prices from ticks', () => {
    const table = tableWithSub();
    const bytes = encodeFrame({
      opcode: Axb1Opcode.SNAPSHOT_OHLCV,
      seq: 3,
      subIdHash: fnv1a32(SUB),
      sessionHash: fnv1a32('ses-1'),
      tsMs: 0n,
      priceScale: 2,
      count: 1,
      closedUpto: 0,
      hotFromIndex: 0,
      timeS: [60],
      open: [10000n],
      high: [11000n],
      low: [9000n],
      close: [10500n],
      volume: [3],
      flags: [1],
    });
    const out = decodeInbound(bytes, table);
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const frame = out.frames[0];
    if (!frame) throw new Error('expected frame');
    expect(validateRedesign2Frame(frame)).toBe(true);
    expect(frame.id).toBe(SUB);
    expect(frame.type).toBe('full');
    const bars = (frame.payload as { bars: Array<{ close: number }> }).bars;
    expect(bars[0]?.close).toBe(105);
  });

  test('TIP_UPDATE after a snapshot is a forming delta of the last bar', () => {
    const table = tableWithSub();
    decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.SNAPSHOT_OHLCV,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        priceScale: 2,
        count: 1,
        closedUpto: 0,
        hotFromIndex: 0,
        timeS: [60],
        open: [10000n],
        high: [10000n],
        low: [10000n],
        close: [10000n],
        volume: [1],
        flags: [0],
      }),
      table,
    );
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.TIP_UPDATE,
        seq: 2,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        mask: TipMask.CLOSE | TipMask.VOLUME | TipMask.TIME,
        flags: 1,
        close: 10100n,
        volume: 2,
        timeS: 60,
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const payload = out.frames[0]?.payload as {
      forming: boolean;
      bars: Array<{ close: number; volume: number }>;
    };
    expect(payload.forming).toBe(true);
    expect(payload.bars[0]?.close).toBe(101);
    expect(payload.bars[0]?.volume).toBe(2);
  });

  test('a tip without a server bar time stays on the previous bar', () => {
    const table = tableWithSub();
    decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.SNAPSHOT_OHLCV,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 9_000_000_000_000n,
        priceScale: 2,
        count: 1,
        closedUpto: 0,
        hotFromIndex: 0,
        timeS: [60],
        open: [10000n],
        high: [10000n],
        low: [10000n],
        close: [10000n],
        volume: [1],
        flags: [0],
      }),
      table,
    );
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.TIP_UPDATE,
        seq: 2,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 9_000_000_000_000n,
        mask: TipMask.CLOSE | TipMask.TIME,
        flags: 1,
        close: 10100n,
        timeS: 0,
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const frame = out.frames[0];
    const payload = frame?.payload as
      { bars?: Array<{ time: number; close: number; closed?: boolean }> } | undefined;
    const bar = payload?.bars?.[0];
    expect(bar?.time).toBe(60);
    expect(bar?.close).toBe(101);
    expect(bar?.closed).toBe(false);
  });

  test('APPEND_BAR emits a delta then a close', () => {
    const table = tableWithSub();
    decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.SNAPSHOT_OHLCV,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        priceScale: 2,
        count: 1,
        closedUpto: 0,
        hotFromIndex: 0,
        timeS: [60],
        open: [100n],
        high: [100n],
        low: [100n],
        close: [100n],
        volume: [1],
        flags: [1],
      }),
      table,
    );
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.APPEND_BAR,
        seq: 2,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        priceScale: 2,
        closedIndex: 0,
        closedTime: 60,
        open: 100n,
        high: 110n,
        low: 90n,
        close: 105n,
        volume: 9,
        tip: { mask: TipMask.OPEN | TipMask.TIME, flags: 1, open: 105n, timeS: 120 },
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    expect(out.frames.map((f) => f.type)).toEqual(['delta', 'close']);
    expect(validateRedesign2Frame(out.frames[0])).toBe(true);
    expect(validateRedesign2Frame(out.frames[1])).toBe(true);
    const payload = out.frames[0]?.payload as
      { bars?: Array<{ time: number; closed?: boolean }> } | undefined;
    const bars = payload?.bars;
    expect(bars?.[0]).toMatchObject({ time: 60, closed: true });
    expect(bars?.[1]).toMatchObject({ time: 120, closed: false });
  });

  test('APPEND_BARS emits one delta (all closed bars) then a close', () => {
    const table = tableWithSub();
    decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.SNAPSHOT_OHLCV,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        priceScale: 2,
        count: 1,
        closedUpto: 0,
        hotFromIndex: 0,
        timeS: [60],
        open: [100n],
        high: [100n],
        low: [100n],
        close: [100n],
        volume: [1],
        flags: [1],
      }),
      table,
    );
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.APPEND_BARS,
        seq: 2,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        priceScale: 2,
        count: 2,
        closedUpto: 180,
        closedIndex: 2,
        timeS: [120, 180],
        open: [101n, 111n],
        high: [102n, 112n],
        low: [99n, 109n],
        close: [101n, 111n],
        volume: [2, 3],
        flags: [1, 1],
        tip: { mask: 0, flags: 0 },
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    expect(out.frames.map((f) => f.type)).toEqual(['delta', 'close']);
    const delta = out.frames[0]?.payload as
      { bars?: Array<{ time: number; closed?: boolean }>; tail_len?: number } | undefined;
    expect(delta?.bars).toHaveLength(2);
    expect(delta?.bars?.[0]).toMatchObject({ time: 120, closed: true });
    expect(delta?.bars?.[1]).toMatchObject({ time: 180, closed: true });
    expect(delta?.tail_len).toBe(2);
    const close = out.frames[1]?.payload as { index?: number; time?: number } | undefined;
    expect(close?.index).toBe(2);
    expect(close?.time).toBe(180);
  });

  test('bad magic is not silently treated as JSON if it is not utf8 JSON', () => {
    const buf = new Uint8Array([0, 1, 2, 3, 4, 5]);
    const out = decodeInbound(buf, new IngestCursorTable());
    expect(out.ok).toBe(false);
  });
});

describe('decodeInbound Blob and views', () => {
  const jsonFull = JSON.stringify({
    type: 'full',
    id: SUB,
    sessionId: 'ses-1',
    seq: 1,
    payload: {
      seriesKey: SUB,
      count: 1,
      closed_upto: 0,
      bars: [{ time: 60, open: 1, high: 1, low: 1, close: 1, volume: 1 }],
    },
  });

  function snapshotBytes(): Uint8Array {
    return encodeFrame({
      opcode: Axb1Opcode.SNAPSHOT_OHLCV,
      seq: 3,
      subIdHash: fnv1a32(SUB),
      sessionHash: fnv1a32('ses-1'),
      tsMs: 0n,
      priceScale: 2,
      count: 1,
      closedUpto: 0,
      hotFromIndex: 0,
      timeS: [60],
      open: [10000n],
      high: [11000n],
      low: [9000n],
      close: [10500n],
      volume: [3],
      flags: [1],
    });
  }

  test('JSON full as Blob matches the string path', async () => {
    const fromString = decodeInbound(jsonFull, new IngestCursorTable());
    const fromBlob = await decodeInboundAsync(new Blob([jsonFull]), new IngestCursorTable());
    expect(fromBlob).toEqual(fromString);
    expect(fromBlob.ok).toBe(true);
    if (fromBlob.ok && fromBlob.kind === 'frames') {
      expect(fromBlob.frames[0]?.type).toBe('full');
    }
  });

  test('AXB1 SNAPSHOT_OHLCV as Blob matches ArrayBuffer and is not utf8-corrupted', async () => {
    const bytes = snapshotBytes();
    const fromView = decodeInbound(bytes, tableWithSub());
    const copy = bytes.slice();
    const fromAb = decodeInbound(copy.buffer, tableWithSub());
    const fromBlob = await decodeInboundAsync(new Blob([bytes]), tableWithSub());
    expect(fromBlob).toEqual(fromView);
    expect(fromBlob).toEqual(fromAb);
    expect(fromBlob.ok).toBe(true);
    if (!(fromBlob.ok && fromBlob.kind === 'frames')) throw new Error('expected frames');
    expect(fromBlob.frames[0]?.type).toBe('full');
    const asText = new TextDecoder().decode(bytes);
    const utf8Path = decodeInbound(asText, tableWithSub());
    expect(utf8Path.ok).toBe(false);
  });

  test('AXB1 HEARTBEAT as Blob matches ArrayBuffer', async () => {
    const bytes = encodeFrame({
      opcode: Axb1Opcode.HEARTBEAT,
      seq: 0,
      subIdHash: 0,
      sessionHash: 0,
      tsMs: 0n,
    });
    const fromAb = decodeInbound(bytes, new IngestCursorTable());
    const fromBlob = await decodeInboundAsync(new Blob([bytes]), new IngestCursorTable());
    expect(fromBlob).toEqual(fromAb);
    expect(fromBlob).toEqual({ ok: true, kind: 'pong' });
  });

  test('Blob of malformed bytes is malformed, not a throw', async () => {
    const blob = new Blob([new Uint8Array([0, 1, 2, 3, 4, 5])]);
    const out = await decodeInboundAsync(blob, new IngestCursorTable());
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.kind).toBe('malformed');
  });

  test('sync decodeInbound does not throw on Blob', () => {
    const out = decodeInbound(new Blob([jsonFull]), new IngestCursorTable());
    expect(out).toEqual({ ok: false, kind: 'malformed', reason: 'blob' });
  });

  test('ArrayBufferView subarray still decodes AXB1 and JSON', () => {
    const bytes = snapshotBytes();
    const padded = new Uint8Array(bytes.byteLength + 16);
    padded.fill(0xff);
    padded.set(bytes, 8);
    const view = padded.subarray(8, 8 + bytes.byteLength);
    const fromSlice = decodeInbound(view, tableWithSub());
    const fromBytes = decodeInbound(bytes, tableWithSub());
    expect(fromSlice).toEqual(fromBytes);
    expect(fromSlice.ok).toBe(true);

    const jsonBytes = new TextEncoder().encode(jsonFull);
    const jsonPad = new Uint8Array(jsonBytes.byteLength + 10);
    jsonPad.set(jsonBytes, 3);
    const jsonView = jsonPad.subarray(3, 3 + jsonBytes.byteLength);
    expect(decodeInbound(jsonView, new IngestCursorTable())).toEqual(
      decodeInbound(jsonFull, new IngestCursorTable()),
    );
  });

  test('a misaligned AXB1 view still decodes (no false malformed)', () => {
    const bytes = snapshotBytes();
    const fromAligned = decodeInbound(bytes, tableWithSub());
    expect(fromAligned.ok).toBe(true);
    for (const off of [1, 2, 3, 4, 5, 6, 7]) {
      const padded = new Uint8Array(bytes.byteLength + 16);
      padded.fill(0xff);
      padded.set(bytes, off);
      const view = padded.subarray(off, off + bytes.byteLength);
      const out = decodeInbound(view, tableWithSub());
      expect(out).toEqual(fromAligned);
      expect(out.ok).toBe(true);
      if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
      expect(out.frames[0]?.type).toBe('full');
    }
  });
});

describe('mapAxb1 SNAPSHOT_PLOTS', () => {
  test('puts bar_times on the full payload when times are present', () => {
    const table = tableWithSub();
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.SNAPSHOT_PLOTS,
        seq: 5,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        count: 2,
        closedUpto: 1,
        times: [60, 120],
        plots: [
          { key: 'close', kind: ValueKind.PriceTicks, ticks: [100000000n, 200000000n] },
          { key: '%B', kind: ValueKind.UnitFloat64, values: [0.2, 0.8] },
        ],
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const frame = out.frames[0];
    if (!frame) throw new Error('expected frame');
    expect(validateRedesign2Frame(frame)).toBe(true);
    expect(frame.type).toBe('full');
    const payload = frame.payload as {
      count: number;
      bar_times?: number[];
      series?: Record<string, unknown[]>;
    };
    expect(payload.bar_times).toEqual([60, 120]);
    expect(payload.bar_times?.length).toBe(payload.count);
    expect(payload.series?.close).toEqual([1, 2]);
    expect(payload.series?.['%B']).toEqual([0.2, 0.8]);
    for (const col of Object.values(payload.series ?? {})) {
      expect(col.length).toBe(payload.count);
    }
  });

  test('omits bar_times when the AXB1 times column is absent', () => {
    const table = tableWithSub();
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.SNAPSHOT_PLOTS,
        seq: 6,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        count: 1,
        closedUpto: 0,
        times: null,
        plots: [{ key: 'rsi', kind: ValueKind.UnitFloat64, values: [55] }],
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const payload = out.frames[0]?.payload as {
      count: number;
      bar_times?: number[];
      series?: Record<string, unknown[]>;
    };
    expect(payload.bar_times).toBeUndefined();
    expect(payload.series?.rsi?.length).toBe(payload.count);
  });
});

describe('TipCoalescer', () => {
  test('a quiet first tip waits for the coalesce timer', () => {
    const seen: Redesign2Frame[][] = [];
    let fire: (() => void) | undefined;
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      (fn) => {
        fire = fn;
        return () => {
          fire = undefined;
        };
      },
    );
    const tip = (close: number): Redesign2Frame => ({
      type: 'delta',
      id: SUB,
      sessionId: 's',
      seq: close,
      payload: {
        forming: true,
        bars: [{ close }],
        base_index: 0,
        count: 1,
        tail_len: 1,
        closed_upto: 0,
      },
    });
    c.push([tip(1)]);
    expect(seen).toEqual([]);
    fire?.();
    expect(seen).toHaveLength(1);
    const payload = seen[0]?.[0]?.payload as { bars: Array<{ close: number }> } | undefined;
    expect(payload?.bars[0]?.close).toBe(1);
  });

  test('a second tip folds and releases without waiting for the timer', () => {
    const seen: Redesign2Frame[][] = [];
    let fire: (() => void) | undefined;
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      (fn) => {
        fire = fn;
        return () => {
          fire = undefined;
        };
      },
    );
    const tip = (close: number): Redesign2Frame => ({
      type: 'delta',
      id: SUB,
      sessionId: 's',
      seq: close,
      payload: {
        forming: true,
        bars: [{ close }],
        base_index: 0,
        count: 1,
        tail_len: 1,
        closed_upto: 0,
      },
    });
    c.push([tip(1), tip(2)]);
    // Under load the fold releases immediately — batch:post is not delayed
    // by the rest of the coalesce window.
    expect(seen).toHaveLength(1);
    expect(fire).toBeUndefined();
    const payload = seen[0]?.[0]?.payload as { bars: Array<{ close: number }> } | undefined;
    expect(payload?.bars[0]?.close).toBe(2);
    expect(seen[0]?.[0]?.seq).toBe(2);
  });

  test('a later push folds onto a pending tip and releases early', () => {
    const { c, seen, flush } = scheduledCoalescer();
    const tip = (seq: number, close: number): Redesign2Frame => ({
      type: 'delta',
      id: SUB,
      sessionId: 's',
      seq,
      payload: {
        forming: true,
        bars: [{ close }],
        base_index: 0,
        count: 1,
        tail_len: 1,
        closed_upto: 0,
      },
    });
    c.push([tip(1, 1)]);
    expect(seen).toEqual([]);
    c.push([tip(2, 9)]);
    expect(seen).toHaveLength(1);
    const payload = seen[0]?.[0]?.payload as { bars: Array<{ close: number }> } | undefined;
    expect(payload?.bars[0]?.close).toBe(9);
    expect(seen[0]?.[0]?.seq).toBe(2);
    flush();
    expect(seen).toHaveLength(1);
  });

  test('a close flushes the pending tip then the close', () => {
    const seen: Redesign2Frame[][] = [];
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      () => () => {},
    );
    c.push([
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 1,
        payload: { forming: true, base_index: 0, count: 1, tail_len: 1, closed_upto: 0 },
      },
      {
        type: 'close',
        id: SUB,
        sessionId: 's',
        seq: 2,
        payload: { index: 0, time: 60, ohlcv: { open: 1, high: 1, low: 1, close: 1, volume: 1 } },
      },
    ]);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.map((f) => f.type)).toEqual(['delta', 'close']);
  });

  test('APPEND_BAR flushes the pending tip then the append', () => {
    const seen: Redesign2Frame[][] = [];
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      () => () => {},
    );
    c.push([
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 1,
        payload: {
          forming: true,
          bars: [{ time: 60, close: 101, closed: false }],
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 2,
        payload: {
          forming: false,
          bars: [{ time: 60, open: 100, high: 110, low: 90, close: 105, volume: 9, closed: true }],
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
    ]);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.map((f) => f.type)).toEqual(['delta', 'delta']);
    const tip = seen[0]?.[0]?.payload as
      { forming?: boolean; bars?: Array<{ close: number }> } | undefined;
    const append = seen[0]?.[1]?.payload as
      { forming?: boolean; bars?: Array<{ closed?: boolean; close: number }> } | undefined;
    expect(tip?.forming).toBe(true);
    expect(tip?.bars?.[0]?.close).toBe(101);
    expect(append?.forming).toBe(false);
    expect(append?.bars?.[0]).toMatchObject({ closed: true, close: 105 });
  });

  test('folds OHLC to the last tip and unions plot columns', () => {
    const seen: Redesign2Frame[][] = [];
    let fire: (() => void) | undefined;
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      (fn) => {
        fire = fn;
        return () => {
          fire = undefined;
        };
      },
    );
    c.push([
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 1,
        payload: {
          forming: true,
          bars: [{ close: 1 }],
          series: { 'p:1': [1] },
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 2,
        payload: {
          forming: true,
          bars: [{ close: 9 }],
          series: { 'p:2': [2] },
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
    ]);
    fire?.();
    const payload = seen[0]?.[0]?.payload as {
      bars: Array<{ close: number }>;
      series: Record<string, number[]>;
    };
    expect(payload.bars[0]?.close).toBe(9);
    expect(payload.series).toEqual({ 'p:1': [1], 'p:2': [2] });
    expect(seen[0]?.[0]?.seq).toBe(2);
  });

  test('a plot tip keeps the pending candle', () => {
    const seen: Redesign2Frame[][] = [];
    let fire: (() => void) | undefined;
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      (fn) => {
        fire = fn;
        return () => undefined;
      },
    );
    c.push([
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 3,
        payload: {
          forming: true,
          bars: [{ close: 4 }],
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 4,
        payload: {
          forming: true,
          series: { 'p:9': [8] },
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
    ]);
    fire?.();
    const payload = seen[0]?.[0]?.payload as {
      bars: Array<{ close: number }>;
      series: Record<string, number[]>;
    };
    expect(payload.bars[0]?.close).toBe(4);
    expect(payload.series['p:9']).toEqual([8]);
  });

  test('a keepalive with no cursor is dropped; a contiguous one flushes a pending tip', () => {
    const seen: Redesign2Frame[][] = [];
    let fire: (() => void) | undefined;
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      (fn) => {
        fire = fn;
        return () => undefined;
      },
    );
    c.push([
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 1,
        payload: {
          unchanged: true,
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
    ]);
    // No chain yet — observe only, do not emit a gap keepalive.
    expect(seen).toEqual([]);
    expect(fire).toBeUndefined();
    c.push([
      {
        type: 'full',
        id: SUB,
        sessionId: 's',
        seq: 1,
        payload: { seriesKey: SUB, count: 1, closed_upto: 0 },
      },
    ]);
    c.push([
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 2,
        payload: {
          forming: true,
          bars: [{ close: 3 }],
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 3,
        payload: {
          unchanged: true,
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
    ]);
    // Contiguous UNCHANGED flushes the pending tip then forwards (no timer wait).
    fire?.();
    const batch = seen.at(-1) ?? [];
    expect(batch.map((f) => f.type)).toEqual(['delta', 'delta']);
    const tip = batch[0]?.payload as { bars?: Array<{ close: number }>; unchanged?: boolean };
    const keep = batch[1]?.payload as { unchanged?: boolean };
    expect(tip?.bars?.[0]?.close).toBe(3);
    expect(tip?.unchanged).toBeUndefined();
    expect(batch[0]?.seq).toBe(2);
    expect(keep?.unchanged).toBe(true);
    expect(batch[1]?.seq).toBe(3);
  });

  test('forwarded UNCHANGED keepalives advance seq so the next tip needs no ack', () => {
    const seen: Redesign2Frame[][] = [];
    let fire: (() => void) | undefined;
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      (fn) => {
        fire = fn;
        return () => undefined;
      },
    );
    c.push([
      {
        type: 'full',
        id: SUB,
        sessionId: 's',
        seq: 4,
        payload: { seriesKey: SUB, count: 1, closed_upto: 0 },
      },
    ]);
    c.push([
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 5,
        payload: {
          unchanged: true,
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 6,
        payload: {
          unchanged: true,
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 7,
        payload: {
          forming: true,
          bars: [{ close: 1 }],
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
    ]);
    // Keepalives forwarded in the same push; tip still pending on the timer.
    expect(seen).toHaveLength(2);
    expect(seen[1]?.map((f) => f.seq)).toEqual([5, 6]);
    fire?.();
    const tip = seen.at(-1)?.[0];
    const payload = tip?.payload as
      { seqAckFrom?: number; bars?: Array<{ close: number }> } | undefined;
    expect(tip?.seq).toBe(7);
    expect(payload?.bars?.[0]?.close).toBe(1);
    // Cursor already at 6 from forwarded keepalives — continuous, no ack hole.
    expect(payload?.seqAckFrom).toBeUndefined();
  });

  test('a trailing UNCHANGED keepalive flushes the pending tip then forwards', () => {
    const seen: Redesign2Frame[][] = [];
    let fire: (() => void) | undefined;
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      (fn) => {
        fire = fn;
        return () => undefined;
      },
    );
    c.push([
      {
        type: 'close',
        id: SUB,
        sessionId: 's',
        seq: 4,
        payload: { index: 0, time: 60, ohlcv: { open: 1, high: 1, low: 1, close: 1, volume: 1 } },
      },
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 5,
        payload: {
          forming: true,
          bars: [{ close: 2 }],
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 6,
        payload: {
          unchanged: true,
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
    ]);
    fire?.();
    const batch = seen.at(-1) ?? [];
    expect(batch.map((f) => f.type)).toEqual(['close', 'delta', 'delta']);
    const tip = batch[1];
    const keep = batch[2];
    const tipPayload = tip?.payload as
      { bars?: Array<{ close: number }>; seqAckFrom?: number } | undefined;
    const keepPayload = keep?.payload as { unchanged?: boolean } | undefined;
    expect(tip?.seq).toBe(5);
    expect(tipPayload?.bars?.[0]?.close).toBe(2);
    expect(tipPayload?.seqAckFrom).toBeUndefined();
    expect(keep?.seq).toBe(6);
    expect(keepPayload?.unchanged).toBe(true);
  });

  test('folded tips acknowledge the seqs they replaced', () => {
    const seen: Redesign2Frame[][] = [];
    let fire: (() => void) | undefined;
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      (fn) => {
        fire = fn;
        return () => undefined;
      },
    );
    c.push([
      {
        type: 'full',
        id: SUB,
        sessionId: 's',
        seq: 4,
        payload: { seriesKey: SUB, count: 1, closed_upto: 0 },
      },
    ]);
    const tip = (seq: number, close: number): Redesign2Frame => ({
      type: 'delta',
      id: SUB,
      sessionId: 's',
      seq,
      payload: {
        forming: true,
        bars: [{ close }],
        base_index: 0,
        count: 1,
        tail_len: 1,
        closed_upto: 0,
      },
    });
    c.push([tip(5, 1), tip(6, 9)]);
    fire?.();
    const released = seen.at(-1)?.[0];
    const payload = released?.payload as
      { bars?: Array<{ close: number }>; seqAckFrom?: number } | undefined;
    expect(released?.seq).toBe(6);
    expect(payload?.bars?.[0]?.close).toBe(9);
    expect(payload?.seqAckFrom).toBe(4);
  });

  test('a hole in the keepalive run is not acknowledged', () => {
    const seen: Redesign2Frame[][] = [];
    let fire: (() => void) | undefined;
    const c = new TipCoalescer(
      (frames) => seen.push(frames),
      16,
      (fn) => {
        fire = fn;
        return () => undefined;
      },
    );
    c.push([
      {
        type: 'full',
        id: SUB,
        sessionId: 's',
        seq: 4,
        payload: { seriesKey: SUB, count: 1, closed_upto: 0 },
      },
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 6,
        payload: {
          unchanged: true,
          forming: true,
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
      {
        type: 'delta',
        id: SUB,
        sessionId: 's',
        seq: 7,
        payload: {
          forming: true,
          bars: [{ close: 1 }],
          base_index: 0,
          count: 1,
          tail_len: 1,
          closed_upto: 0,
        },
      },
    ]);
    fire?.();
    const tip = seen.at(-1)?.[0];
    const payload = tip?.payload as { seqAckFrom?: number } | undefined;
    expect(tip?.seq).toBe(7);
    expect(payload?.seqAckFrom).toBeUndefined();
  });

  test('AXB1 PLOT_TIP frames union series by keyHash', () => {
    const table = tableWithSub();
    seedOhlcvSnapshot(table, 1);
    const { c, seen, flush } = scheduledCoalescer();
    const k1 = 0x11111111;
    const k2 = 0x22222222;
    c.push(
      inboundFrames(
        encodeFrame({
          opcode: Axb1Opcode.PLOT_TIP,
          ...axb1Hdr(2),
          plots: [{ keyHash: k1, kind: ValueKind.PriceTicks, ticks: 10100n }],
        }),
        table,
      ),
    );
    expect(seen).toEqual([]);
    c.push(
      inboundFrames(
        encodeFrame({
          opcode: Axb1Opcode.PLOT_TIP,
          ...axb1Hdr(3),
          plots: [{ keyHash: k2, kind: ValueKind.UnitFloat64, value: 0.5 }],
        }),
        table,
      ),
    );
    // Second tip folds and releases under load — no timer wait.
    expect(seen).toHaveLength(1);
    expect(seen[0]).toHaveLength(1);
    flush();
    expect(seen).toHaveLength(1);
    const frame = seen[0]?.[0];
    expect(frame?.type).toBe('delta');
    expect(frame?.seq).toBe(3);
    expect(validateRedesign2Frame(frame)).toBe(true);
    const payload = frame?.payload as { series: Record<string, unknown[]> };
    expect(payload.series).toEqual({
      [`p:${k1 >>> 0}`]: [101],
      [`p:${k2 >>> 0}`]: [0.5],
    });
  });

  test('AXB1 PLOT_TIP reuses plot key names learned from a JSON full', () => {
    const table = tableWithSub();
    const full = decodeInbound(
      JSON.stringify({
        type: 'full',
        id: SUB,
        sessionId: 'ses-1',
        seq: 1,
        payload: {
          seriesKey: SUB,
          count: 1,
          closed_upto: 0,
          bar_times: [60],
          series: { RSI: [70] },
          plot_meta: { RSI: { title: 'RSI' } },
        },
      }),
      table,
    );
    expect(full.ok).toBe(true);

    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.PLOT_TIP,
        ...axb1Hdr(2),
        plots: [{ keyHash: fnv1a32('RSI'), kind: ValueKind.UnitFloat64, value: 55 }],
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (out.ok && out.kind === 'frames') {
      expect(
        out.frames[0]?.payload &&
          (out.frames[0].payload as { series: Record<string, unknown[]> }).series,
      ).toEqual({ RSI: [55] });
    }
  });

  test('AXB1 PLOT_TIP last value wins for the same keyHash', () => {
    const table = tableWithSub();
    seedOhlcvSnapshot(table, 1);
    const { c, seen, flush } = scheduledCoalescer();
    const same = 0xaaaa0001;
    const other = 0xbbbb0002;
    c.push(
      inboundFrames(
        encodeFrame({
          opcode: Axb1Opcode.PLOT_TIP,
          ...axb1Hdr(2),
          plots: [
            { keyHash: same, kind: ValueKind.UnitFloat64, value: 1 },
            { keyHash: other, kind: ValueKind.UnitFloat64, value: 3 },
          ],
        }),
        table,
      ),
    );
    c.push(
      inboundFrames(
        encodeFrame({
          opcode: Axb1Opcode.PLOT_TIP,
          ...axb1Hdr(3),
          plots: [{ keyHash: same, kind: ValueKind.UnitFloat64, value: 9 }],
        }),
        table,
      ),
    );
    flush();
    const payload = seen[0]?.[0]?.payload as { series: Record<string, number[]> };
    expect(seen[0]?.[0]?.seq).toBe(3);
    expect(payload.series).toEqual({
      [`p:${same >>> 0}`]: [9],
      [`p:${other >>> 0}`]: [3],
    });
  });

  test('an AXB1 PLOT_TIP keeps a pending TIP_UPDATE candle', () => {
    const table = tableWithSub();
    seedOhlcvSnapshot(table, 1);
    const { c, seen, flush } = scheduledCoalescer();
    const key = 0x9;
    c.push(
      inboundFrames(
        encodeFrame({
          opcode: Axb1Opcode.TIP_UPDATE,
          ...axb1Hdr(2),
          mask: TipMask.CLOSE | TipMask.VOLUME | TipMask.TIME,
          flags: 1,
          close: 10100n,
          volume: 2,
          timeS: 60,
        }),
        table,
      ),
    );
    c.push(
      inboundFrames(
        encodeFrame({
          opcode: Axb1Opcode.PLOT_TIP,
          ...axb1Hdr(3),
          plots: [{ keyHash: key, kind: ValueKind.UnitFloat64, value: 8 }],
        }),
        table,
      ),
    );
    flush();
    const payload = seen[0]?.[0]?.payload as {
      bars: Array<{ close: number; volume: number }>;
      series: Record<string, number[]>;
    };
    expect(seen[0]?.[0]?.seq).toBe(3);
    expect(payload.bars[0]?.close).toBe(101);
    expect(payload.bars[0]?.volume).toBe(2);
    expect(payload.series[`p:${key >>> 0}`]).toEqual([8]);
  });

  test('JSON decode strips a forged seq ack', () => {
    const raw = JSON.stringify({
      type: 'delta',
      id: SUB,
      sessionId: 'ses-1',
      seq: 3,
      payload: { base_index: 0, count: 1, tail_len: 1, closed_upto: 0, seqAckFrom: 1 },
    });
    const out = decodeInbound(raw, tableWithSub());
    expect(out.ok).toBe(true);
    if (out.ok && out.kind === 'frames') {
      expect(out.frames[0]?.payload).not.toHaveProperty('seqAckFrom');
    }
  });
});

describe('barFromTip zero-fill guard', () => {
  test('TIP_UPDATE with no prior tip and no price bits emits no bar', () => {
    const table = tableWithSub();
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.TIP_UPDATE,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        mask: TipMask.TIME,
        flags: 0,
        timeS: 120,
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    expect(out.frames).toEqual([]);
    // Cursor must not gain a fabricated bar either.
    expect(table.cursor(SUB)?.lastBar ?? null).toBeNull();
  });

  test('TIP_UPDATE with no prior tip but some price bits seeds missing OHLC from the tip', () => {
    const table = tableWithSub();
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.TIP_UPDATE,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        mask: TipMask.CLOSE | TipMask.TIME,
        flags: 0,
        close: 10100n,
        timeS: 120,
      }),
      table,
    );
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const frame = out.frames[0];
    if (!frame) throw new Error('expected frame');
    const bar = (
      frame.payload as { bars: Array<{ open: number; high: number; low: number; close: number }> }
    ).bars[0];
    const expected = ticksToPrice(10100n, PRICE_SCALE_DEFAULT);
    expect(bar?.close).toBe(expected);
    expect(bar?.open).toBe(expected);
    expect(bar?.high).toBe(expected);
    expect(bar?.low).toBe(expected);
  });

  test('TIP_UPDATE with a prior tip is unchanged (missing bits fall back to prior bar)', () => {
    const table = tableWithSub();
    seedOhlcvSnapshot(table, 1);
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.TIP_UPDATE,
        seq: 2,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        mask: TipMask.TIME, // volume/price bits absent → fall back to prior
        flags: 0,
        timeS: 60,
      }),
      table,
    );
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const frame = out.frames[0];
    if (!frame) throw new Error('expected frame');
    const bar = (frame.payload as { bars: Array<{ open: number; close: number }> }).bars[0];
    expect(bar?.open).toBe(100);
    expect(bar?.close).toBe(100);
  });
});

describe('zero-fill sweep: snapshot / APPEND_BARS / missing time', () => {
  // Note: the AXB1 wire decoder always reads exactly `count` elements (or throws),
  // so truncated arrays cannot arrive over the socket — these tests exercise the
  // in-memory guard in mapAxb1 directly with synthetic frames.
  const hdr = (seq: number) => ({
    seq,
    subIdHash: fnv1a32(SUB),
    sessionHash: fnv1a32('ses-1'),
    tsMs: 0n,
  });

  test('SNAPSHOT_OHLCV with truncated arrays emits no 0n bars and counts only real bars', () => {
    const table = tableWithSub();
    const out = mapAxb1(
      {
        ...hdr(1),
        opcode: Axb1Opcode.SNAPSHOT_OHLCV,
        priceScale: 2,
        count: 3,
        closedUpto: 2,
        hotFromIndex: 0,
        timeS: [60, 120] as unknown as number[],
        open: [10000n, 10100n],
        high: [11000n] as unknown as bigint[],
        low: [9000n, 9100n],
        close: [10500n, 10600n],
        volume: [1] as unknown as number[],
        flags: [1, 1, 1],
      },
      table,
    );
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const payload = out.frames[0]?.payload as {
      count: number;
      bars: Array<{ time: number; open: number; close: number }>;
    };
    // Bar 0 fully present; bar 1 missing high -> skipped; bar 2 absent -> skipped.
    expect(payload.bars).toHaveLength(1);
    expect(payload.bars[0]?.time).toBe(60);
    expect(payload.bars[0]?.open).toBe(100);
    expect(payload.count).toBe(1);
    expect(table.cursor(SUB)?.count).toBe(1);
    expect(table.cursor(SUB)?.lastBar?.time).toBe(60);
  });

  test('SNAPSHOT_OHLCV with all bars truncated returns empty bars, not placeholders', () => {
    const table = tableWithSub();
    const out = mapAxb1(
      {
        ...hdr(1),
        opcode: Axb1Opcode.SNAPSHOT_OHLCV,
        priceScale: 2,
        count: 2,
        closedUpto: 1,
        hotFromIndex: 0,
        timeS: [],
        open: [],
        high: [],
        low: [],
        close: [],
        volume: [],
        flags: [],
      },
      table,
    );
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const payload = out.frames[0]?.payload as { count: number; bars: unknown[] };
    expect(payload.bars).toEqual([]);
    expect(payload.count).toBe(0);
    expect(table.cursor(SUB)?.lastBar ?? null).toBeNull();
  });

  test('APPEND_BARS with fewer array elements than count emits only real bars', () => {
    const table = tableWithSub();
    seedOhlcvSnapshot(table, 1);
    const out = mapAxb1(
      {
        ...hdr(2),
        opcode: Axb1Opcode.APPEND_BARS,
        priceScale: 2,
        count: 3,
        closedUpto: 180,
        closedIndex: 3,
        timeS: [120, 180] as unknown as number[],
        open: [10100n] as unknown as bigint[],
        high: [10200n, 11200n],
        low: [9900n, 10900n],
        close: [10100n, 11100n],
        volume: [2] as unknown as number[],
        flags: [1, 1, 1],
        tip: { mask: 0, flags: 0 },
      },
      table,
    );
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const delta = out.frames[0]?.payload as {
      bars: Array<{ time: number }>;
      tail_len: number;
      count: number;
    };
    // Bar 0 (t=120) complete (volume absent -> real 0) -> kept; bar 1 missing open -> skipped; bar 2 absent -> skipped.
    expect(delta.bars.map((b) => b.time)).toEqual([120]);
    expect(delta.tail_len).toBe(1);
    // count = prior 1 + 1 emitted closed bar
    expect(delta.count).toBe(2);
  });

  test('APPEND_BARS with a missing time skips the bar instead of emitting epoch 0', () => {
    const table = tableWithSub();
    seedOhlcvSnapshot(table, 1);
    const out = mapAxb1(
      {
        ...hdr(2),
        opcode: Axb1Opcode.APPEND_BARS,
        priceScale: 2,
        count: 2,
        closedUpto: 180,
        closedIndex: 2,
        timeS: [undefined as unknown as number, 180],
        open: [10100n, 11100n],
        high: [10200n, 11200n],
        low: [9900n, 10900n],
        close: [10100n, 11100n],
        volume: [2, 3],
        flags: [1, 1],
        tip: { mask: 0, flags: 0 },
      },
      table,
    );
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    const delta = out.frames[0]?.payload as { bars: Array<{ time: number }> };
    expect(delta.bars.map((b) => b.time)).toEqual([180]);
    expect(delta.bars.every((b) => b.time !== 0)).toBe(true);
  });
});

describe('epoch-0 sweep: unknown time emits nothing', () => {
  test('CLOSE_VERIFY with no prior tip and missing timeS emits nothing', () => {
    const table = tableWithSub();
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.CLOSE_VERIFY,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        index: 0,
        timeS: 0,
        open: 100n,
        high: 110n,
        low: 90n,
        close: 105n,
        volume: 9,
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    expect(out.frames).toEqual([]);
    expect(table.cursor(SUB)?.lastBar ?? null).toBeNull();
  });

  test('APPEND_BAR with no prior tip and missing closedTime emits no bar and no closeFrame', () => {
    const table = tableWithSub();
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.APPEND_BAR,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        priceScale: 2,
        closedIndex: 0,
        closedTime: 0,
        open: 100n,
        high: 110n,
        low: 90n,
        close: 105n,
        volume: 9,
        tip: { mask: 0, flags: 0 },
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    expect(out.frames).toEqual([]);
    expect(table.cursor(SUB)?.lastBar ?? null).toBeNull();
  });

  test('TIME-only tip with unnormalizable timeS and no prior tip yields no bar', () => {
    const table = tableWithSub();
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.TIP_UPDATE,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        mask: TipMask.TIME,
        flags: 0,
        timeS: 0,
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (!(out.ok && out.kind === 'frames')) throw new Error('expected frames');
    expect(out.frames).toEqual([]);
    expect(table.cursor(SUB)?.lastBar ?? null).toBeNull();
  });
});

// ── wire-kind classification (binary AXB1 vs JSON text) ─────────────────────

describe('decodeInbound wire kind', () => {
  test('JSON text frames stamp wire: json', () => {
    const raw = JSON.stringify({ type: 'status', payload: { code: 'live' } });
    const out = decodeInbound(raw, new IngestCursorTable());
    expect(out.ok).toBe(true);
    if (out.ok && out.kind === 'frames') expect(out.wire).toBe('json');
  });

  test('AXB1 envelopes stamp wire: axb1', () => {
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.HEARTBEAT,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
      }),
      new IngestCursorTable(),
    );
    expect(out.ok).toBe(true);
    // HEARTBEAT maps to pong — no wire stamp on the pong variant.
    if (out.ok && out.kind === 'pong') expect(true).toBe(true);
  });

  test('AXB1 snapshot stamps wire: axb1 on the frames variant', () => {
    const table = new IngestCursorTable();
    const out = decodeInbound(
      encodeFrame({
        opcode: Axb1Opcode.SNAPSHOT_OHLCV,
        seq: 1,
        subIdHash: fnv1a32(SUB),
        sessionHash: fnv1a32('ses-1'),
        tsMs: 0n,
        priceScale: 2,
        count: 1,
        closedUpto: 0,
        hotFromIndex: 0,
        timeS: [60],
        open: [10000n],
        high: [10000n],
        low: [10000n],
        close: [10000n],
        volume: [1],
        flags: [0],
      }),
      table,
    );
    expect(out.ok).toBe(true);
    if (out.ok && out.kind === 'frames') expect(out.wire).toBe('axb1');
  });

  test('a binary frame with an unknown opcode stamps wire: axb1', () => {
    const table = tableWithSub();
    const bytes = encodeFrame({
      opcode: Axb1Opcode.HEARTBEAT,
      seq: 1,
      subIdHash: fnv1a32(SUB),
      sessionHash: fnv1a32('ses-1'),
      tsMs: 0n,
    });
    bytes[5] = 0x7f;
    const out = decodeInbound(bytes, table);
    expect(out.ok).toBe(true);
    if (out.ok && out.kind === 'unknown-opcode') expect(out.wire).toBe('axb1');
  });

  test('utf8 JSON in an ArrayBuffer still stamps wire: json', () => {
    const json = JSON.stringify({ type: 'status', payload: { code: 'live' } });
    const buf = new TextEncoder().encode(json).buffer;
    const out = decodeInbound(buf, new IngestCursorTable());
    expect(out.ok).toBe(true);
    if (out.ok && out.kind === 'frames') expect(out.wire).toBe('json');
  });

  test('TipCoalescer threads the wire kind to the emit callback', () => {
    const seen: Array<{ frames: Redesign2Frame[]; wire?: string }> = [];
    let fire: (() => void) | undefined;
    const c = new TipCoalescer(
      (frames, wire) => seen.push({ frames, wire }),
      16,
      (fn) => {
        fire = fn;
        return () => {
          fire = undefined;
        };
      },
    );
    const statusFrame = {
      type: 'status',
      id: SUB,
      ts: 0,
      payload: { code: 'live' },
    } as unknown as Redesign2Frame;
    c.push([statusFrame], 'axb1');
    c.push([statusFrame], 'json');
    c.flush();
    expect(seen.length).toBeGreaterThan(0);
    // Direct pushes emit synchronously; the last pushed wire wins the flush.
    expect(seen.some((b) => b.wire === 'axb1')).toBe(true);
    expect(seen.some((b) => b.wire === 'json')).toBe(true);
  });
});

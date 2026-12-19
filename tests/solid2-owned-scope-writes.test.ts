/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Solid 2 owned-scope contracts for error reporting and overlay wiring.
 *
 * Two defects this file pins:
 * 1. `reportUiError` may be called from inside an error boundary's
 *    computation. Writing the log ring / status bar from an owned scope is a
 *    `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2 dev — a write that halts the
 *    whole reactive system while the app is already failing. The write must
 *    defer to an unowned microtask; unowned callers (event handlers, boot
 *    listeners) keep the synchronous path.
 * 2. Solid 2 forbids `onCleanup` inside ref callbacks
 *    (`CLEANUP_IN_FORBIDDEN_SCOPE`): the focus-trap disposers in the overlay
 *    shells are captured by the ref and released by a body-level cleanup.
 */

import './setup';
import { describe, expect, it, beforeEach } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRoot } from 'solid-js';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

const { reportUiError, _resetReportThrottleForTests } = await import('../src/ui/boot-errors');
const { store, clearLogs, setStatus } = await import('../src/store');

describe('reportUiError owned-scope deferral', () => {
  beforeEach(() => {
    _resetReportThrottleForTests();
    clearLogs();
    setStatus('ready', 'ok');
  });

  it('keeps the synchronous write when reported outside an owned scope', () => {
    reportUiError(new Error('sync boom'), { source: 'chart', context: 'Sync report' });
    expect(store.status).toBe('error');
    expect(store.logs.some((l) => /sync boom/i.test(l.message))).toBe(true);
  });

  it('defers the log/status write when reported from an owned scope', async () => {
    createRoot((dispose) => {
      reportUiError(new Error('owned boom'), { source: 'chart', context: 'Owned report' });
      // Inside the owned scope: console reporting happened, store writes must
      // not have (writing here is what halted reactivity in Solid 2 dev).
      expect(store.status).toBe('ready');
      expect(store.logs.some((l) => /owned boom/i.test(l.message))).toBe(false);
      dispose();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(store.status).toBe('error');
    expect(store.logs.some((l) => /owned boom/i.test(l.message))).toBe(true);
  });
});

describe('focus-trap disposal never registers cleanup inside a ref callback', () => {
  const shells = [
    'src/ui/Modal.tsx',
    'src/ui/ResultsModal.tsx',
    'src/ui/CommandPalette.tsx',
    'src/ui/extras/FullscreenAlert.tsx',
  ];

  it('captures disposers in a body-owned variable instead of onCleanup(dispose)', () => {
    for (const rel of shells) {
      const src = read(rel);
      expect(src, rel).not.toContain('onCleanup(dispose)');
      expect(src, rel).toContain('disposeTrap');
    }
  });
});

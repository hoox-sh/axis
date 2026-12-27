/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * SystemLogs: strip visibility follows the logs panel, collapsed mode shows
 * count + last line, expanded mode lists rows with source/level filters,
 * copy-all copies the filtered lines, clear empties the store, and the expand
 * button toggles the persisted body state.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { click, fireChange, flush, installRenderEnv, mount, text } from './helpers/render-harness';

installRenderEnv();

const copied: string[] = [];
mock.module('../src/ui/clipboard', () => ({
  copyToClipboard: async (value: string) => {
    copied.push(value);
    return true;
  },
}));

const { SystemLogs } = await import('../src/ui/SystemLogs');
const { setStore, setPanelOpen, clearLogs } = await import('../src/store');

function logEntry(level: 'info' | 'ok' | 'warn' | 'error', message: string, source: string) {
  return { level, message, source, ts: Date.UTC(2026, 0, 1, 12, 0, 0), count: 1 };
}

const LOGS = [
  logEntry('ok', 'PYNE Pro connected', 'engine'),
  logEntry('warn', 'Cache miss BTCUSDT', 'datafeed'),
  logEntry('error', 'WS reconnect attempt 2', 'stream'),
];

function seedExpanded(open: boolean) {
  setPanelOpen('logs', true);
  setStore('logs', LOGS as never);
  setStore('logsPanel', 'open', open);
}

describe('SystemLogs', () => {
  beforeEach(async () => {
    copied.length = 0;
    setPanelOpen('logs', true);
    setStore('logs', LOGS as never);
    setStore('logsPanel', 'open', false);
    await flush();
  });

  afterEach(() => {
    clearLogs();
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('collapsed strip shows count and the last log line', async () => {
    seedExpanded(false);
    await flush();
    const view = mount(() => <SystemLogs />);
    await flush();
    const strip = view.host.querySelector('[data-testid="axis-system-logs"]') as MiniElement;
    expect(strip).not.toBeNull();
    const expand = strip.querySelector('[data-testid="axis-systemlogs-expand"]') as MiniElement;
    expect(expand.getAttribute('aria-expanded')).toBe('false');
    expect(text(expand)).toContain('System logs');
    expect(text(expand)).toContain('(3)');
    expect(text(strip)).toContain('WS reconnect attempt 2');
    expect(strip.querySelector('[data-testid="axis-log-copy-line"]')).toBeNull();
    expect(strip.querySelector('[data-testid="axis-logs-filter-level"]')).toBeNull();
    view.dispose();
  });

  it('renders nothing when the logs panel is closed', async () => {
    setPanelOpen('logs', false);
    await flush();
    const view = mount(() => <SystemLogs />);
    await flush();
    expect(view.host.querySelector('[data-testid="axis-system-logs"]')).toBeNull();
    view.dispose();
  });

  it('expanded body shows filters and one copy button per row', async () => {
    seedExpanded(true);
    await flush();
    const view = mount(() => <SystemLogs />);
    await flush();
    const expand = view.host.querySelector('[data-testid="axis-systemlogs-expand"]') as MiniElement;
    expect(expand.getAttribute('aria-expanded')).toBe('true');
    const strip = view.host.querySelector('[data-testid="axis-system-logs"]') as MiniElement;
    expect(text(strip)).toContain('PYNE Pro connected');
    expect(text(strip)).toContain('Cache miss BTCUSDT');
    expect(text(strip)).toContain('WS reconnect attempt 2');
    expect(strip.querySelectorAll('[data-testid="axis-log-copy-line"]').length).toBe(3);

    const sourceSel = strip.querySelector('[data-testid="axis-logs-filter-source"]') as MiniElement;
    const levelSel = strip.querySelector('[data-testid="axis-logs-filter-level"]') as MiniElement;
    expect(sourceSel.getAttribute('aria-label')).toBe('Filter logs by source');
    expect(levelSel.getAttribute('aria-label')).toBe('Filter logs by level');
    expect(sourceSel.querySelectorAll('option').map((o) => text(o))).toEqual([
      'all sources',
      'engine',
      'datafeed',
      'stream',
    ]);
    expect(levelSel.querySelectorAll('option').map((o) => text(o))).toEqual([
      'all levels',
      'info',
      'ok',
      'warn',
      'error',
    ]);
    view.dispose();
  });

  it('copy-all copies visible lines, respecting source/level filters', async () => {
    seedExpanded(true);
    await flush();
    const view = mount(() => <SystemLogs />);
    await flush();
    const strip = view.host.querySelector('[data-testid="axis-system-logs"]') as MiniElement;
    const copyBtn = strip
      .querySelectorAll('button')
      .find((b) => (b.getAttribute('title') ?? '').startsWith('Copy')) as MiniElement;
    expect(copyBtn).toBeDefined();
    expect(copyBtn.getAttribute('title')).toBe('Copy all system logs');
    click(copyBtn);
    await flush();
    expect(copied.length).toBe(1);
    expect(copied[0]).toContain('PYNE Pro connected');
    expect(copied[0]).toContain('Cache miss BTCUSDT');
    expect(copied[0]).toContain('WS reconnect attempt 2');

    fireChange(strip.querySelector('[data-testid="axis-logs-filter-level"]'), 'error');
    await flush();
    click(copyBtn);
    await flush();
    expect(copied.length).toBe(2);
    expect(copied[1]).toContain('WS reconnect attempt 2');
    expect(copied[1]).not.toContain('PYNE Pro connected');
    expect(copied[1]).not.toContain('Cache miss BTCUSDT');
    view.dispose();
  });

  it('clear empties the store and expand toggles the panel body', async () => {
    seedExpanded(false);
    await flush();
    const view = mount(() => <SystemLogs />);
    await flush();
    const strip = view.host.querySelector('[data-testid="axis-system-logs"]') as MiniElement;
    const clearBtn = strip
      .querySelectorAll('button')
      .find((b) => b.getAttribute('title') === 'Clear system logs') as MiniElement;
    expect(clearBtn).toBeDefined();
    click(clearBtn);
    await flush();
    expect((await import('../src/store')).store.logs.length).toBe(0);

    click(strip.querySelector('[data-testid="axis-systemlogs-expand"]'));
    await flush();
    expect((await import('../src/store')).store.logsPanel.open).toBe(true);
    view.dispose();
  });
});

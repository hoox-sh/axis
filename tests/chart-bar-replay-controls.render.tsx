/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * BarReplayControls: hidden while inactive, renders the replay strip contract
 * when a session is active, routes step/play/speed/scrub/exit through the
 * replay session, exits on Escape, and starts/exits via the exported helpers.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import {
  click,
  fireChange,
  fireInput,
  flush,
  installRenderEnv,
  mount,
  text,
} from './helpers/render-harness';

const env = installRenderEnv();

const barPlane = {
  bars: [
    { time: 1, open: 1, high: 1, low: 1, close: 1, volume: 1 },
    { time: 2, open: 1, high: 1, low: 1, close: 1, volume: 1 },
    { time: 3, open: 1, high: 1, low: 1, close: 1, volume: 1 },
  ],
  length: 3,
  tip: null,
  gen: 0,
  symbol: 'BTCUSDT',
  interval: '1h',
  exchange: 'binance',
};

mock.module('../src/stores/bars', () => ({
  barPlane,
  setBarPlaneAppend: () => {},
  setBarPlaneFull: () => {},
  setBarPlaneTip: () => {},
}));

const chartCalls: Array<{ kind: string; args: unknown[] }> = [];
mock.module('../src/chart/manager-access', () => ({
  setDataToChart: (...args: unknown[]) => {
    chartCalls.push({ kind: 'setDataToChart', args });
  },
  snapChartToRecentBars: (...args: unknown[]) => {
    chartCalls.push({ kind: 'snapChartToRecentBars', args });
  },
}));

mock.module('../src/streams/multiplex', () => ({
  stopLive: () => {},
}));

const paintCalls: Array<{ kind: string; bars: number; force?: boolean }> = [];
mock.module('../src/indicators/replay-sync', () => ({
  paintReplayScripts: async (prefix: unknown[], opts?: { force?: boolean }) => {
    paintCalls.push({ kind: 'paint', bars: prefix.length, force: opts?.force });
    return 1;
  },
  restoreReplayScripts: async (full: unknown[], opts?: { force?: boolean }) => {
    paintCalls.push({ kind: 'restore', bars: full.length, force: opts?.force });
    return 1;
  },
}));

const { BarReplayControls, startBarReplay, exitBarReplay } =
  await import('../src/ui/BarReplayControls');
const replay = await import('../src/chart/bar-replay');
const { setStore } = await import('../src/store');

function mountControls() {
  return mount(() => <BarReplayControls />);
}

describe('BarReplayControls', () => {
  beforeEach(() => {
    replay.stopReplaySession();
    barPlane.bars = [
      { time: 1, open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { time: 2, open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { time: 3, open: 1, high: 1, low: 1, close: 1, volume: 1 },
    ];
    barPlane.length = 3;
    chartCalls.length = 0;
    paintCalls.length = 0;
    setStore('live', 'active', false);
  });

  afterEach(() => {
    replay.stopReplaySession();
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('renders nothing when no replay session is active', () => {
    const view = mountControls();
    expect(view.host.querySelector('[data-testid="axis-bar-replay-controls"]')).toBeNull();
    view.dispose();
  });

  it('renders the active strip with position, speed options, and a11y labels', async () => {
    replay.startReplaySession(3, { cursorIndex: 1 });
    const view = mountControls();
    await flush();
    const strip = view.host.querySelector(
      '[data-testid="axis-bar-replay-controls"]',
    ) as MiniElement;
    expect(strip).not.toBeNull();
    expect(strip.getAttribute('role')).toBe('group');
    expect(strip.getAttribute('aria-label')).toBe('Bar replay controls');
    expect(text(strip)).toContain('Replay');
    expect(text(view.host.querySelector('[data-testid="axis-bar-replay-pos"]'))).toBe('2 / 3');

    const back = view.host.querySelector(
      '[data-testid="axis-bar-replay-step-back"]',
    ) as MiniElement;
    const fwd = view.host.querySelector('[data-testid="axis-bar-replay-step-fwd"]') as MiniElement;
    expect(back.getAttribute('aria-label')).toBe('Step back');
    expect(fwd.getAttribute('aria-label')).toBe('Step forward');
    expect(back.hasAttribute('disabled')).toBe(false);
    expect(fwd.hasAttribute('disabled')).toBe(false);

    const play = view.host.querySelector('[data-testid="axis-bar-replay-play"]') as MiniElement;
    expect(play.getAttribute('aria-label')).toBe('Play');
    expect(play.getAttribute('title')).toBe('Play');

    const speed = view.host.querySelector('[data-testid="axis-bar-replay-speed"]') as MiniElement;
    expect(speed.value).toBe('1');
    const labels = speed.querySelectorAll('option').map((o) => text(o));
    expect(labels).toEqual(['5 bars/s', '10 bars/s', '25 bars/s', '50 bars/s']);

    const scrub = view.host.querySelector('[data-testid="axis-bar-replay-scrub"]') as MiniElement;
    expect(scrub.getAttribute('min')).toBe('0');
    expect(scrub.getAttribute('max')).toBe('2');
    expect(Number(scrub.value)).toBe(1);
    expect(scrub.getAttribute('aria-label')).toBe('Bar position');

    const exit = view.host.querySelector('[data-testid="axis-bar-replay-exit"]') as MiniElement;
    expect(exit.getAttribute('aria-label')).toBe('Exit replay');
    view.dispose();
  });

  it('steps, plays/pauses, changes speed, scrubs, and exits through the session', async () => {
    replay.startReplaySession(3, { cursorIndex: 1 });
    const view = mountControls();
    await flush();

    click(view.host.querySelector('[data-testid="axis-bar-replay-step-fwd"]'));
    await flush();
    expect(replay.getReplayState().cursorIndex).toBe(2);

    click(view.host.querySelector('[data-testid="axis-bar-replay-step-back"]'));
    await flush();
    expect(replay.getReplayState().cursorIndex).toBe(1);

    click(view.host.querySelector('[data-testid="axis-bar-replay-play"]'));
    await flush();
    expect(replay.getReplayState().playing).toBe(true);

    click(view.host.querySelector('[data-testid="axis-bar-replay-play"]'));
    await flush();
    expect(replay.getReplayState().playing).toBe(false);

    fireChange(view.host.querySelector('[data-testid="axis-bar-replay-speed"]'), '5');
    await flush();
    expect(replay.getReplayState().speed).toBe(5);

    fireInput(view.host.querySelector('[data-testid="axis-bar-replay-scrub"]'), '0');
    await flush();
    expect(replay.getReplayState().cursorIndex).toBe(0);

    click(view.host.querySelector('[data-testid="axis-bar-replay-exit"]'));
    await flush();
    expect(replay.isReplayActive()).toBe(false);
    expect(chartCalls.some((c) => c.kind === 'setDataToChart')).toBe(true);
    view.dispose();
  });

  it('Escape exits an active replay session', async () => {
    replay.startReplaySession(3, { cursorIndex: 1 });
    const view = mountControls();
    await flush();
    expect(replay.isReplayActive()).toBe(true);
    const esc = env.makeKeyEvent('Escape', { target: document.body as MiniElement });
    env.dispatchDoc('keydown', esc.ev);
    await flush();
    expect(replay.isReplayActive()).toBe(false);
    view.dispose();
  });

  it('startBarReplay requires bars and exitBarReplay restores the full series', async () => {
    expect(startBarReplay()).toBe(true);
    expect(replay.isReplayActive()).toBe(true);
    expect(chartCalls.some((c) => c.kind === 'setDataToChart')).toBe(true);
    exitBarReplay();
    expect(replay.isReplayActive()).toBe(false);

    barPlane.length = 0;
    barPlane.bars = [];
    expect(startBarReplay()).toBe(false);
  });

  it('repaints indicators/strategies for the visible prefix on replay transitions and restores full on exit', async () => {
    expect(startBarReplay()).toBe(true);
    const view = mountControls();
    await flush();
    expect(paintCalls[paintCalls.length - 1]).toMatchObject({
      kind: 'paint',
      bars: 3,
      force: true,
    });

    click(view.host.querySelector('[data-testid="axis-bar-replay-step-back"]'));
    await flush();
    expect(paintCalls[paintCalls.length - 1]).toMatchObject({ kind: 'paint', bars: 2 });

    fireInput(view.host.querySelector('[data-testid="axis-bar-replay-scrub"]'), '0');
    await flush();
    expect(paintCalls[paintCalls.length - 1]).toMatchObject({ kind: 'paint', bars: 1 });

    click(view.host.querySelector('[data-testid="axis-bar-replay-exit"]'));
    await flush();
    expect(paintCalls[paintCalls.length - 1]).toMatchObject({
      kind: 'restore',
      bars: 3,
      force: true,
    });
    view.dispose();
  });
});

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
 * Bar replay chrome — play / pause / step / speed strip when a session is active.
 * Owns the wall-clock play timer; pure transitions live in `chart/bar-replay`.
 *
 * @module ui/BarReplayControls
 */

import {
  type Component,
  For,
  Show,
  createSignal,
  createTrackedEffect,
  onSettled,
  untrack,
} from 'solid-js';
import { store } from '../store';
import type { Bar } from '../store/types';
import { snapChartToRecentBars, setDataToChart } from '../chart/manager-access';
import { paintReplayScripts, restoreReplayScripts } from '../indicators/replay-sync';
import {
  REPLAY_SPEEDS,
  REPLAY_TICK_MS,
  formatReplaySpeedLabel,
  getReplayState,
  getVisibleBars,
  isReplayActive,
  pause,
  play,
  setCursor,
  setReplayBarsLength,
  setSpeed,
  startReplaySession,
  step,
  stopReplaySession,
  subscribeReplay,
  tick,
  updateReplaySession,
  type ReplayState,
} from '../chart/bar-replay';
import { stopLive } from '../streams/multiplex';
import { barPlane } from '../stores/bars';
import { Icons } from './icons';
import { Button } from './kit';
import { cleanupCollector } from '../store/cleanup-collector';

function applyVisibleToChart(fit = false) {
  const full = barPlane.bars as Bar[];
  if (!full.length) return;
  const vis = getVisibleBars(full);
  setDataToChart(vis, { fit, clearMarkers: false });
  // A full replace keeps the old logical range, so without a snap the new
  // bars paint off-screen right while the viewport sits still (replay walk
  // would look frozen). fit=true already re-anchors; do the same otherwise.
  if (!fit) snapChartToRecentBars(vis.length);
  // Repaint active indicators/strategies for this prefix. `fit` clears the
  // script state first, so force a fresh paint; other steps dedupe by prefix.
  void paintReplayScripts(vis, { force: fit });
}

function restoreFullChart() {
  if (barPlane.length) {
    const full = barPlane.bars as Bar[];
    setDataToChart(full, { fit: false, clearMarkers: false });
    void restoreReplayScripts(full, { force: true });
  }
}

/**
 * Start bar replay over currently loaded history.
 * Stops live streaming first so ticks cannot fight the scrubbed series.
 *
 * Enters with the **full** series visible (cursor on last bar). Scrub or step
 * back to pick a start, then Play — or press Play to run from bar 0.
 */
export function startBarReplay(): boolean {
  const n = barPlane.length;
  if (n <= 0) return false;
  if (store.live.active) stopLive();
  // Last bar → all candles stay on screen (not a single first-bar zoom)
  startReplaySession(n);
  applyVisibleToChart(true);
  return true;
}

/** Exit replay and restore the full OHLCV series on the chart. */
export function exitBarReplay(): void {
  if (!isReplayActive()) return;
  stopReplaySession();
  restoreFullChart();
}

/**
 * Floating strip when replay is active (bottom-center of chart workspace).
 * Hidden when inactive — Topbar / callers use {@link startBarReplay}.
 */
export const BarReplayControls: Component = (): JSX.Element => {
  const [state, setState] = createSignal<ReplayState>(getReplayState());
  let timer: ReturnType<typeof setInterval> | undefined;

  const clearTimer = () => {
    if (timer != null) {
      clearInterval(timer);
      timer = undefined;
    }
  };

  const armTimer = (playing: boolean) => {
    clearTimer();
    if (!playing) return;
    timer = setInterval(() => {
      updateReplaySession((st, len) => tick(st, len));
    }, REPLAY_TICK_MS);
  };

  onSettled(() => {
    const cleanups = cleanupCollector();
    const unsub = subscribeReplay((st) => {
      setState(st);
      if (st.active) applyVisibleToChart(false);
      armTimer(st.active && st.playing);
    });
    // Escape exits replay (single press). Drawing-draft cancel runs earlier in
    // the capture phase and stops propagation, so this only fires when idle.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (!isReplayActive()) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      e.preventDefault();
      exitBarReplay();
      setState(getReplayState());
    };
    document.addEventListener('keydown', onKey);
    cleanups.add(() => {
      unsub();
      clearTimer();
      document.removeEventListener('keydown', onKey);
    });
    return () => cleanups.dispose();
  });

  // Live streaming wins — exit replay if user (or auto) starts live
  createTrackedEffect(() => {
    if (store.live.active && isReplayActive()) {
      exitBarReplay();
      setState(getReplayState());
    }
  });

  // History reload while replaying: re-clamp length + re-paint prefix
  createTrackedEffect(() => {
    const gen = store.chartDataGen;
    const n = barPlane.length;
    void gen;
    if (!isReplayActive()) return;
    if (n <= 0) {
      exitBarReplay();
      setState(getReplayState());
      return;
    }
    setReplayBarsLength(n);
    setState(getReplayState());
    applyVisibleToChart(false);
  });

  // Script list / stored run results changed while replaying (indicator added,
  // script edited, history reload reapply landed): repaint the clipped prefix.
  createTrackedEffect(() => {
    if (!isReplayActive()) return;
    const scripts = store.scripts || [];
    const results = store.runResults || {};
    void scripts.map((s) => `${s.id}:${s.visible}:${String(s.code || '').length}`).join('|');
    for (const s of scripts) void results[s.id];
    const full = barPlane.bars as Bar[];
    if (!full.length) return;
    untrack(() => {
      void paintReplayScripts(getVisibleBars(full), { force: true });
    });
  });

  const onStep = (delta: number) => {
    updateReplaySession((st, len) => {
      const paused = st.playing ? pause(st) : st;
      return step(paused, delta, len);
    });
  };

  const onTogglePlay = () => {
    updateReplaySession((st, len) => (st.playing ? pause(st) : play(st, len)));
  };

  const onSpeed = (speed: number) => {
    updateReplaySession((st) => setSpeed(st, speed));
  };

  const onScrub = (index: number) => {
    updateReplaySession((st, len) => {
      const paused = st.playing ? pause(st) : st;
      return setCursor(paused, index, len);
    });
  };

  const onExit = () => {
    exitBarReplay();
    setState(getReplayState());
  };

  const st = () => state();
  const barsLen = () => barPlane.length;
  const label = () => {
    const n = barsLen();
    if (n <= 0) return '0 / 0';
    return `${st().cursorIndex + 1} / ${n}`;
  };

  return (
    <Show when={st().active}>
      <div
        class="pointer-events-none absolute left-1/2 z-30 -translate-x-1/2"
        style={{ bottom: 'max(0.75rem, var(--ui-safe-bottom, 0px))' }}
      >
        {/* biome-ignore lint/a11y/useSemanticElements: fieldset would inject UA border/padding styles into the overlay cluster */}
        <div
          class="axis-chart-rise pointer-events-auto flex max-w-[calc(100vw-1rem)] flex-wrap items-center justify-center gap-1 rounded-[var(--radius-panel)] border border-border bg-bg-panel/95 px-2 py-1"
          data-testid="axis-bar-replay-controls"
          role="group"
          aria-label="Bar replay controls"
        >
          <span
            class={`select-none px-1 font-mono text-[11px] uppercase tracking-wider ${
              st().playing ? 'text-[var(--color-warning)]' : 'text-text-faint'
            }`}
            title="Scrub or step to a start bar, then Play. Play at the end restarts from bar 1."
          >
            Replay
          </span>

          <Button
            variant="ghost"
            class="px-1.5"
            title="Step back one bar"
            ariaLabel="Step back"
            testId="axis-bar-replay-step-back"
            disabled={st().cursorIndex <= 0}
            onClick={() => onStep(-1)}
          >
            ‹
          </Button>

          <Button
            class={
              st().playing
                ? 'px-1.5 border-[var(--color-warning)] text-[var(--color-warning)]'
                : 'px-1.5'
            }
            icon={st().playing ? undefined : <Icons.play />}
            iconOnly={false}
            title={st().playing ? 'Pause' : 'Play'}
            ariaLabel={st().playing ? 'Pause' : 'Play'}
            testId="axis-bar-replay-play"
            onClick={onTogglePlay}
          >
            {st().playing ? (
              <span class="font-mono text-[11px] leading-none px-0.5">❚❚</span>
            ) : undefined}
          </Button>

          <Button
            variant="ghost"
            class="px-1.5"
            title="Step forward one bar"
            ariaLabel="Step forward"
            testId="axis-bar-replay-step-fwd"
            disabled={barsLen() > 0 && st().cursorIndex >= barsLen() - 1}
            onClick={() => onStep(1)}
          >
            ›
          </Button>

          <span class="sc-sep" aria-hidden="true" />

          <label class="sc-label text-[10px]" for="axis-bar-replay-speed">
            Speed
          </label>
          <select
            id="axis-bar-replay-speed"
            class="sc-input min-w-[5.5em] text-[11px]"
            data-testid="axis-bar-replay-speed"
            value={String(st().speed)}
            title="Replay speed in bars per second"
            onChange={(e) => onSpeed(Number(e.currentTarget.value))}
          >
            <For each={[...REPLAY_SPEEDS]}>
              {(sp) => <option value={String(sp)}>{formatReplaySpeedLabel(sp)}</option>}
            </For>
          </select>

          <input
            type="range"
            class="w-[min(7em,28vw)] accent-[var(--color-accent)]"
            min={0}
            max={Math.max(0, barsLen() - 1)}
            step={1}
            value={st().cursorIndex}
            title="Scrub bar position"
            data-testid="axis-bar-replay-scrub"
            aria-label="Bar position"
            onInput={(e) => onScrub(Number(e.currentTarget.value))}
          />

          <span
            class="font-mono text-[10px] text-text-dim tabular-nums min-w-[4.5em] text-right"
            data-testid="axis-bar-replay-pos"
          >
            {label()}
          </span>

          <span class="sc-sep" aria-hidden="true" />

          <Button
            variant="ghost"
            class="px-1.5"
            icon={<Icons.x />}
            title="Exit bar replay"
            ariaLabel="Exit replay"
            testId="axis-bar-replay-exit"
            onClick={onExit}
          >
            Exit
          </Button>
        </div>
      </div>
    </Show>
  );
};

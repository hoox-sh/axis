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
 * Transient toast stack (bottom-right, above the status bar).
 *
 * Toasts are raised via {@link notify} / auto-toast from `appendLog`
 * (warn/error) and every toast is also written to the System Logs strip.
 * Flood control (dedupe ×N, visible cap, level floor, per-category toggles)
 * lives in Settings → Notifications.
 *
 * @module ui/Toasts
 */

import { type Component, For, Show, onCleanup } from 'solid-js';
import { store, dismissToast, setSystemLogsPanelOpen } from '../store';
import type { LogLevel, ToastEntry } from '../store/types';
import { Icons, type IconProps } from './icons';
import { Button } from './kit';

function levelStyle(level: LogLevel): {
  bar: string;
  text: string;
  icon: Component<IconProps>;
} {
  switch (level) {
    case 'error':
      return { bar: 'bg-red', text: 'text-red', icon: Icons.alert };
    case 'warn':
      return { bar: 'bg-orange', text: 'text-orange', icon: Icons.alert };
    case 'ok':
      return { bar: 'bg-accent-2', text: 'text-accent-2', icon: Icons.check };
    default:
      return { bar: 'bg-text-faint', text: 'text-text-dim', icon: Icons.activity };
  }
}

/**
 * Let an exit transition finish before the node is removed.
 * Reduced motion (no running animations) resolves immediately.
 */
async function waitForMotion(el: Element | undefined): Promise<void> {
  if (!el || typeof el.getAnimations !== 'function') return;
  await new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)));
  });
  const running = el.getAnimations();
  if (running.length === 0) return;
  await Promise.race([
    Promise.allSettled(running.map((anim) => anim.finished)),
    new Promise((resolve) => setTimeout(resolve, 2000)),
  ]);
}

/** Auto-dismiss delay: base duration, errors stick ~2× longer. */
function delayFor(level: LogLevel): number {
  const base = Math.min(30000, Math.max(1500, store.notifications?.durationMs || 4000));
  return level === 'error' ? Math.min(30000, base * 2) : base;
}

const ToastCard: Component<{ toast: ToastEntry }> = (props) => {
  const t = () => props.toast;
  const st = () => levelStyle(t().level);
  const I = st().icon;

  let cardEl: HTMLDivElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let remaining = delayFor(t().level);
  let started = Date.now();
  let closing = false;
  const clearTimer = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
  };
  const requestDismiss = () => {
    if (closing) return;
    closing = true;
    clearTimer();
    cardEl?.classList.add('axis-motion-exit');
    const el = cardEl;
    void waitForMotion(el).then(() => dismissToast(t().id));
  };
  const arm = () => {
    clearTimer();
    started = Date.now();
    timer = setTimeout(requestDismiss, remaining);
  };
  arm();
  onCleanup(clearTimer);
  const pause = () => {
    if (closing || !timer) return;
    remaining = Math.max(400, remaining - (Date.now() - started));
    clearTimer();
  };
  const resume = () => {
    if (closing || timer) return;
    arm();
  };

  const openLogs = () => {
    requestDismiss();
    try {
      setSystemLogsPanelOpen(true);
    } catch {
      /* panel optional */
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: pointer pause is not a click target; the card's buttons stay keyboard-operable
    <div
      ref={cardEl}
      role={t().level === 'error' || t().level === 'warn' ? 'alert' : 'status'}
      data-testid="axis-toast"
      data-toast-level={t().level}
      class="axis-motion-rise pointer-events-auto w-[min(92vw,22rem)] max-w-full border border-border-soft bg-bg-elev shadow-lg rounded-[var(--radius-sc)] overflow-hidden"
      onMouseEnter={pause}
      onMouseLeave={resume}
    >
      <div class="flex items-start gap-2 px-2.5 py-2">
        <span class={`mt-1 inline-block w-1.5 h-1.5 rounded-full shrink-0 ${st().bar}`} />
        <span class={st().text}>
          <I size={13} />
        </span>
        <button
          type="button"
          class="flex-1 min-w-0 text-left text-[11px] font-mono leading-snug text-text-dim break-words"
          title="Open System Logs"
          onClick={openLogs}
        >
          <Show when={t().source} fallback={null}>
            <span class="text-text-faint">[{t().source}] </span>
          </Show>
          {t().message}
          <Show when={t().count > 1}>
            <span class="text-accent font-sans font-medium"> ×{t().count}</span>
          </Show>
        </button>
        <Button
          variant="ghost"
          class="axis-motion-hit px-1 py-0.5 shrink-0"
          title="Dismiss"
          ariaLabel="Dismiss notification"
          testId="axis-toast-dismiss"
          onClick={requestDismiss}
          icon={<Icons.x size={12} />}
          iconOnly={false}
        />
      </div>
    </div>
  );
};

/** Fixed toast stack; pointer-events pass through except on cards. */
export const Toasts: Component = (): JSX.Element => {
  return (
    <Show when={store.toasts.length > 0}>
      <div
        class="pointer-events-none fixed bottom-12 right-3 z-[90] flex w-[min(92vw,22rem)] max-w-full flex-col items-end gap-1.5"
        data-testid="axis-toasts"
        aria-live="polite"
      >
        <For each={store.toasts}>{(t) => <ToastCard toast={t} />}</For>
      </div>
    </Show>
  );
};

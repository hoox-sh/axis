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
 * Boot / global error reporting helpers.
 *
 * - {@link formatErrorMessage} — safe string from unknown throwables
 * - {@link installBootErrorHandlers} — window `error` + `unhandledrejection`
 * - {@link reportUiError} — throttle-friendly log + optional status bar
 *
 * @module ui/boot-errors
 */

import { getOwner } from 'solid-js';
import { appendLog, setStatus } from '../store';
import { maybeOfferErrorShare } from './error-share';
import { createThrottle } from '../utils/throttle';

/** Coerce any thrown value to a short user-facing string. */
export function formatErrorMessage(err: unknown, maxLen = 240): string {
  let raw: string;
  if (err instanceof Error) {
    raw = err.message || err.name || 'Error';
  } else if (typeof err === 'string') {
    raw = err;
  } else if (err == null) {
    raw = 'Unknown error';
  } else {
    try {
      raw = String(err);
    } catch {
      raw = 'Unknown error';
    }
  }
  const cleaned = raw.replace(/\s+/g, ' ').trim() || 'Unknown error';
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLen - 1))}…`;
}

/** Dedupe window per `${source}|${line}` so live ticks cannot flood the log. */
const reportThrottle = createThrottle(2000);

/**
 * The first frames of an error's stack, flattened to one line.
 *
 * An uncaught library assertion (`Value is null` from the chart renderer)
 * carries no context in its message: without the stack the log cannot say
 * *which* series threw. Three frames are enough to name the caller.
 */
export function formatErrorStack(err: unknown, frames = 3): string {
  if (!(err instanceof Error)) return '';
  const raw = typeof err.stack === 'string' ? err.stack : '';
  if (!raw) return '';
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('at '));
  if (!lines.length) return '';
  return lines
    .slice(0, Math.max(1, frames))
    .map((l) => l.replace(/^at\s+/, ''))
    .join(' ← ');
}

/** Options for {@link reportUiError}: log source, status-bar toggle, throttle, and stack capture. */
export type ReportUiErrorOpts = {
  /** Log source tag (default `system`). */
  source?: string;
  /** When true (default), also push status bar `error`. */
  status?: boolean;
  /** Throttle window ms for identical messages (default 2000). */
  throttleMs?: number;
  /** Prefix for log/status message. */
  context?: string;
  /** Append the error's stack frames to the log line (default false). */
  stack?: boolean;
};

/**
 * Log a UI / chart error without throwing. Throttles duplicate messages so
 * live ticks cannot flood the system log or status bar.
 */
export function reportUiError(err: unknown, opts: ReportUiErrorOpts = {}): void {
  const msg = formatErrorMessage(err);
  const context = opts.context?.trim() || '';
  const stack = opts.stack ? formatErrorStack(err) : '';
  const line = context ? `${context}: ${msg}` : msg;
  const logLine = stack ? `${line} @ ${stack}` : line;
  const source = opts.source || 'system';
  const throttleMs = opts.throttleMs ?? 2000;
  if (!reportThrottle.allow(`${source}|${logLine}`, throttleMs)) {
    if (typeof console !== 'undefined' && console.error) {
      console.error(`[axis] ${logLine}`, err);
    }
    return;
  }

  if (typeof console !== 'undefined' && console.error) {
    console.error(`[axis] ${logLine}`, err);
  }

  // Reactive writes (log ring, status bar, share toast) must never run inside
  // an owned scope: error boundaries report from inside their computation, and
  // Solid 2's dev guard treats that as REACTIVE_WRITE_IN_OWNED_SCOPE — a write
  // that halts the whole reactive system while the app is already failing.
  // Unowned callers (event handlers, boot listeners, tests) keep the
  // synchronous path; owned callers land the same writes on the next microtask.
  const write = () => {
    appendLog('error', logLine, source);
    if (opts.status !== false) {
      setStatus('error', line.length > 140 ? `${line.slice(0, 137)}…` : line);
    }
    // Opt-in telemetry: may show a toast asking to copy/download a redacted
    // diagnostic. No-op when shareOnError is false (default).
    try {
      maybeOfferErrorShare(err, {
        source,
        context: context || undefined,
        throttleMs: Math.max(throttleMs, 15_000),
      });
    } catch {
      /* never let share path break error reporting */
    }
  };
  if (getOwner()) queueMicrotask(write);
  else write();
}

/** @internal test helper — reset throttle state between cases. */
export function _resetReportThrottleForTests(): void {
  reportThrottle.reset();
}

let installed = false;
let removeHandlers: (() => void) | null = null;

/**
 * Install once-per-page handlers for uncaught errors and promise rejections.
 * Surfaces them in system logs + status bar so the shell is not a silent
 * white screen after a failed boot path.
 *
 * Safe to call multiple times (no-op after first install).
 * @returns disposer that removes listeners (tests / HMR).
 */
export function installBootErrorHandlers(): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  if (installed && removeHandlers) return removeHandlers;

  const onError = (ev: ErrorEvent) => {
    // Resource load errors (img/script) have no useful message — skip noise
    if (ev.message === 'Script error.' && !ev.filename) return;
    const err = ev.error ?? ev.message ?? 'Window error';
    reportUiError(err, {
      source: 'boot',
      context: 'Uncaught error',
      status: true,
      throttleMs: 1500,
      // The message alone ("Value is null") says nothing about *which* series
      // threw — the stack names the caller.
      stack: true,
    });
  };

  const onRejection = (ev: PromiseRejectionEvent) => {
    reportUiError(ev.reason, {
      source: 'boot',
      context: 'Unhandled rejection',
      status: true,
      throttleMs: 1500,
      stack: true,
    });
  };

  // The error listeners are app-lifetime by design — the disposer below
  // removes them (tests / HMR), and `installed` keeps the install a no-op
  // after the first call.
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  installed = true;

  removeHandlers = () => {
    window.removeEventListener?.('error', onError);
    window.removeEventListener?.('unhandledrejection', onRejection);
    installed = false;
    removeHandlers = null;
  };
  return removeHandlers;
}

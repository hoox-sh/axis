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
 * Recoverable error UI for Solid {@link ErrorBoundary} fallbacks.
 *
 * - `page` — full-viewport void chrome (root boot death)
 * - `inline` — compact panel for chart / dock regions (shell stays up)
 *
 * @module ui/ErrorFallback
 */

import { type Component, Show, createSignal } from 'solid-js';
import { formatErrorMessage } from './boot-errors';
import { exportErrorDiagnosticNow } from './error-share';

/** Props for the recoverable error surface: the error, reset hook, and display variant. */
export interface ErrorFallbackProps {
  error: unknown;
  /** Solid ErrorBoundary reset — re-renders children. */
  reset?: () => void;
  variant?: 'page' | 'inline';
  /** Short heading (default depends on variant). */
  title?: string;
  /** Extra context for system logs / support (e.g. "chart"). */
  source?: string;
}

/** Void-theme recoverable error surface. */
export const ErrorFallback: Component<ErrorFallbackProps> = (props): JSX.Element => {
  const [exporting, setExporting] = createSignal(false);
  const variant = () => props.variant || 'page';
  const title = () =>
    props.title || (variant() === 'inline' ? 'Chart failed' : 'Something went wrong');
  // Solid 2 boundaries pass the error as an accessor; direct callers may pass
  // the plain value. Resolve either inside the memo so the message stays live.
  const message = () => formatErrorMessage(resolveBoundaryError(props.error));

  const reload = () => {
    if (typeof location !== 'undefined') location.reload();
  };

  const share = async () => {
    if (exporting()) return;
    setExporting(true);
    try {
      await exportErrorDiagnosticNow(resolveBoundaryError(props.error), {
        source: props.source || 'error-boundary',
        context: title(),
      });
    } finally {
      setExporting(false);
    }
  };

  if (variant() === 'inline') {
    return (
      <div
        class="axis-motion-fade flex-1 min-h-0 min-w-0 w-full max-w-full flex flex-col items-center justify-center gap-3 px-[clamp(0.75rem,3vw,1rem)] py-6 bg-bg-base text-text"
        data-testid="axis-error-fallback"
        data-variant="inline"
        data-source={props.source || undefined}
        role="alert"
      >
        <div class="text-[11px] tracking-[0.18em] uppercase font-medium text-red">{title()}</div>
        <p class="text-[11px] text-text-dim font-mono text-center max-w-md break-words">
          {message()}
        </p>
        <div class="flex items-center gap-2 mt-1 flex-wrap justify-center">
          <Show when={props.reset}>
            <button
              type="button"
              class="sc-btn sc-btn-primary axis-motion-hit min-h-6 px-2.5 py-1 text-[11px]"
              data-testid="axis-error-retry"
              onClick={() => props.reset?.()}
            >
              Retry
            </button>
          </Show>
          <button
            type="button"
            class="sc-btn axis-motion-hit min-h-6 px-2.5 py-1 text-[11px]"
            data-testid="axis-error-share"
            onClick={() => void share()}
            disabled={exporting()}
            aria-busy={exporting() ? 'true' : 'false'}
          >
            {exporting() ? 'Exporting…' : 'Share data'}
          </button>
          <button
            type="button"
            class="sc-btn axis-motion-hit min-h-6 px-2.5 py-1 text-[11px]"
            data-testid="axis-error-reload"
            onClick={reload}
          >
            Reload page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      class="axis-motion-fade h-dvh w-full max-w-full overflow-auto flex flex-col items-center justify-center gap-4 px-[clamp(1rem,4vw,1.5rem)] py-8 bg-bg-base text-text"
      data-testid="axis-error-fallback"
      data-variant="page"
      data-source={props.source || undefined}
      role="alert"
    >
      <div class="text-accent text-[10px] tracking-[0.22em] uppercase font-medium">AXIS</div>
      <div class="text-sm font-medium text-red">{title()}</div>
      <p class="text-[12px] text-text-dim font-mono text-center max-w-lg break-words leading-relaxed">
        {message()}
      </p>
      <p class="text-[11px] text-text-faint text-center max-w-md">
        The workspace hit an unexpected error. Retry to remount, or reload the page. Share data
        exports a redacted diagnostic (no bars or scripts).
      </p>
      <div class="flex items-center gap-2 mt-2 flex-wrap justify-center">
        <Show when={props.reset}>
          <button
            type="button"
            class="sc-btn sc-btn-primary axis-motion-hit min-h-6 px-3 py-1.5 text-[12px]"
            data-testid="axis-error-retry"
            onClick={() => props.reset?.()}
          >
            Retry
          </button>
        </Show>
        <button
          type="button"
          class="sc-btn axis-motion-hit min-h-6 px-3 py-1.5 text-[12px]"
          data-testid="axis-error-share"
          onClick={() => void share()}
          disabled={exporting()}
          aria-busy={exporting() ? 'true' : 'false'}
        >
          {exporting() ? 'Exporting…' : 'Share data'}
        </button>
        <button
          type="button"
          class="sc-btn axis-motion-hit min-h-6 px-3 py-1.5 text-[12px]"
          data-testid="axis-error-reload"
          onClick={reload}
        >
          Reload page
        </button>
      </div>
    </div>
  );
};

/**
 * Solid 2 `Errored`/`createErrorBoundary` hands the fallback the error as an
 * *accessor* (`(error: Accessor<unknown>, reset)`); Solid 1 passed the plain
 * value. Resolve either shape so the message, share, and log all see the real
 * error instead of its accessor function.
 */
export function resolveBoundaryError(err: unknown): unknown {
  return typeof err === 'function' ? (err as () => unknown)() : err;
}

/**
 * Solid ErrorBoundary `fallback` factory — logs once via optional hook.
 * Usage: `fallback={errorFallback({ source: 'root' })}`
 */
export function errorFallback(opts?: {
  variant?: 'page' | 'inline';
  title?: string;
  source?: string;
  onError?: (err: unknown) => void;
}): (err: unknown, reset: () => void) => ReturnType<typeof ErrorFallback> {
  return (err, reset) => {
    const error = resolveBoundaryError(err);
    opts?.onError?.(error);
    return (
      <ErrorFallback
        error={error}
        reset={reset}
        variant={opts?.variant}
        title={opts?.title}
        source={opts?.source}
      />
    );
  };
}

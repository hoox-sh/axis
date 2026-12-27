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
 * Toast prompting the user to transfer a redacted error diagnostic.
 * Shown only when {@link store.errorShareOffer} is set (opt-in telemetry).
 *
 * @module ui/ErrorShareToast
 */

import { type Component, Show, createSignal, createTrackedEffect } from 'solid-js';
import { store } from '../store';
import { acceptErrorShareOffer, dismissErrorShareOffer, type ErrorShareOffer } from './error-share';
import { Button } from './kit';

/** Fixed bottom toast: Share / Dismiss for the pending diagnostic offer. */
export const ErrorShareToast: Component = (): JSX.Element => {
  const [busy, setBusy] = createSignal(false);
  const offer = () => store.errorShareOffer as ErrorShareOffer | null;

  // Escape dismisses the toast while an offer is visible and no transfer is in
  // flight. Focus stays where the user put it (status role, no trap).
  createTrackedEffect(() => {
    if (!offer()) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy()) return;
      e.preventDefault();
      dismissErrorShareOffer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onShare = async () => {
    if (busy()) return;
    setBusy(true);
    try {
      await acceptErrorShareOffer(offer());
    } finally {
      setBusy(false);
    }
  };

  return (
    <Show when={offer()}>
      {(o) => (
        <div
          class="fixed bottom-10 left-1/2 -translate-x-1/2 z-[80] max-w-md w-[min(92vw,28rem)]
            border border-border bg-bg-elev shadow-lg px-3 py-2.5 flex flex-col gap-2"
          data-testid="axis-error-share-toast"
          role="status"
          aria-label="Share error diagnostic"
        >
          <div class="text-[10px] tracking-[0.14em] uppercase text-text-faint font-medium">
            Error diagnostic
          </div>
          <p class="text-[11px] text-text-dim font-mono break-words leading-snug">{o().summary}</p>
          <p class="text-[10px] text-text-faint leading-snug">
            Share a redacted report (no bars, scripts, or secrets)? Copies JSON to the clipboard and
            downloads a file. Nothing is uploaded automatically.
          </p>
          <div class="flex items-center gap-2 justify-end">
            <Button
              class="px-2.5 py-1 text-[11px]"
              testId="axis-error-share-dismiss"
              onClick={() => dismissErrorShareOffer()}
              disabled={busy()}
            >
              Dismiss
            </Button>
            <Button
              variant="primary"
              class="px-2.5 py-1 text-[11px]"
              testId="axis-error-share-accept"
              onClick={() => void onShare()}
              disabled={busy()}
            >
              {busy() ? 'Sharing…' : 'Share data'}
            </Button>
          </div>
        </div>
      )}
    </Show>
  );
};

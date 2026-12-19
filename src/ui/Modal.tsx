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
 * The shared AXIS modal shell.
 *
 * Six dialogs carried the same chrome — backdrop, accent, header (title,
 * hint, close), body, footer — each with its own copy of the focus trap, the
 * Escape handling and the backdrop dismiss. One of them (the shortcuts modal)
 * had `aria-modal="true"` and **no** focus trap.
 *
 * This component owns that chrome once. The Escape listener is installed only
 * while the dialog is open, so a closed modal holds no listener.
 *
 * Internally the chrome is composed from the solid-ui-style Dialog parts in
 * `./kit/solid/dialog` (UI SDK primitives); the public `Modal` API and the
 * focus trap / Escape / backdrop / ARIA contracts stay unchanged.
 *
 * @module ui/Modal
 */

import { Show, onCleanup } from 'solid-js';
import type { JSX } from '@solidjs/web';

import { useEventListener } from './use-event-listener';
import { installFocusTrap } from './focus-trap';
import { Icons } from './icons';
import { IconButton } from './kit/Button';
import {
  Dialog as SolidDialog,
  DialogContent,
  DialogOverlay,
  DialogTitle,
} from './kit/solid/dialog';

/** Props for {@link Modal}. */
export interface ModalProps {
  /** Whether the dialog is visible. When false, nothing is rendered. */
  open: boolean;
  /** Called when the dialog is dismissed. */
  onClose: () => void;
  /** Dialog title. */
  title: string;
  /** `id` of the title element — the dialog's `aria-labelledby`. */
  titleId: string;
  /** Secondary line under the title. */
  hint?: JSX.Element;
  /** Classes for the hint line. Defaults to `sc-hint`. */
  hintClass?: string;
  /** `data-testid` for the hint line. */
  hintTestId?: string;
  /** Classes for the dialog element (on top of `sc-dialog`). */
  class?: string;
  /** Classes for the body element (on top of `sc-dialog-body`). */
  bodyClass?: string;
  /** Classes for the backdrop element (on top of `sc-dialog-backdrop`). */
  backdropClass?: string;
  /** `data-testid` for the dialog element. */
  testId?: string;
  /** `data-testid` for the backdrop element. */
  backdropTestId?: string;
  /** `id` for the body element. */
  bodyId?: string;
  /** `aria-describedby` for the dialog element. */
  describedBy?: string;
  /** Content rendered before the title (a logo, a status icon). */
  headerLead?: JSX.Element;
  /** Extra header controls, rendered before the close button. */
  headerActions?: JSX.Element;
  /** Focus the first focusable element when the dialog opens. Default `true`. */
  autoFocus?: boolean;
  /** Element to restore focus to when the dialog closes. */
  returnElement?: HTMLElement | null;
  /** `aria-label` of the close button. Default `Close`. */
  closeLabel?: string;
  /** `data-testid` of the close button. */
  closeTestId?: string;
  /** Disable the close button (e.g. while a migration is in flight). */
  closeDisabled?: boolean;
  /** What the close button does. Defaults to {@link ModalProps.onClose}. */
  onCloseClick?: () => void;
  /**
   * What Escape does.
   *
   * Defaults to {@link ModalProps.onClose}. A dialog with its own Escape
   * semantics (abort a migration, for example) passes its own handler.
   */
  onEscape?: (e: KeyboardEvent) => void;
  /** What a backdrop click does. Defaults to {@link ModalProps.onClose}. */
  onBackdropClick?: (e: MouseEvent) => void;
  /** Key handler on the dialog element (arrow-key navigation, for example). */
  onKeyDown?: (e: KeyboardEvent) => void;
  /** Called with the dialog element once it is mounted. */
  onDialogRef?: (el: HTMLDivElement) => void;
  /** Content between the header and the body (a tab row, for example). */
  aboveBody?: JSX.Element;
  /** Footer content. */
  footer?: JSX.Element;
  /** Body content. */
  children?: JSX.Element;
}

/**
 * The modal shell.
 *
 * Rendered only while `open` is true — the Escape listener and the focus trap
 * exist for exactly as long as the dialog does.
 */
export function Modal(props: ModalProps): JSX.Element {
  return (
    <Show when={props.open}>
      <ModalShell {...props} />
    </Show>
  );
}

/** The mounted part of the modal — owns the listeners and the focus trap. */
function ModalShell(props: ModalProps) {
  // One optional parameter keeps the handler from being mistaken for a Solid
  // props getter by hyperscript test runtimes.
  const close = (_event?: unknown) => (props.onCloseClick ?? props.onClose)();

  // Solid 2 forbids onCleanup inside a ref callback (CLEANUP_IN_FORBIDDEN_SCOPE)
  // — the ref only captures the disposer; this body-level cleanup releases it
  // exactly when the shell (and therefore the dialog element) unmounts.
  let disposeTrap: (() => void) | null = null;
  onCleanup(() => {
    disposeTrap?.();
    disposeTrap = null;
  });

  useEventListener<KeyboardEvent>(window, 'keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (props.onEscape) props.onEscape(e);
    else close();
  });

  const onBackdrop = (e: MouseEvent) => {
    // A click inside the dialog bubbles to the backdrop; only a click on the
    // backdrop itself dismisses.
    if (e.target !== e.currentTarget) return;
    if (props.onBackdropClick) props.onBackdropClick(e);
    else close();
  };

  return (
    // modal={false}: Modal keeps its own focus trap, Escape and backdrop
    // handlers (and aria-modal) so existing contracts do not change; the UI
    // SDK Dialog supplies the composition, state attributes and portal.
    <SolidDialog open={true} modal={false} dismissible={false} closeOnOutsidePress={false}>
      <DialogOverlay
        class={`sc-dialog-backdrop ${props.backdropClass ?? ''}`}
        onClick={onBackdrop}
        role="presentation"
        data-testid={props.backdropTestId}
      >
        <DialogContent
          inline
          overlay={false}
          class={`sc-dialog flex flex-col p-0 gap-0 w-auto max-w-none bg-transparent border-0 shadow-none ring-0 ${props.class ?? ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={props.titleId}
          aria-describedby={props.describedBy}
          data-testid={props.testId}
          tabindex={-1}
          onKeyDown={props.onKeyDown}
          ref={(el) => {
            if (!el) return;
            // Tab cycles inside the dialog; the component body above owns the
            // disposal — Solid 2 forbids onCleanup inside a ref callback.
            disposeTrap = installFocusTrap(el, {
              autoFocus: props.autoFocus !== false,
              returnElement: props.returnElement,
            });
            props.onDialogRef?.(el);
          }}
        >
          <div class="sc-dialog-accent" />

          <div class="sc-dialog-header">
            <div class="sc-dialog-header-main">
              {props.headerLead}
              <div class="sc-dialog-heading">
                <DialogTitle id={props.titleId} class="sc-dialog-title">
                  {props.title}
                </DialogTitle>
                {props.hint != null && (
                  <div class={props.hintClass ?? 'sc-hint'} data-testid={props.hintTestId}>
                    {props.hint}
                  </div>
                )}
              </div>
            </div>
            <div class="sc-dialog-header-actions">
              {props.headerActions}
              <IconButton
                variant="ghost"
                class="sc-dialog-icon-btn sc-dialog-close"
                onClick={close}
                ariaLabel={props.closeLabel ?? 'Close'}
                disabled={props.closeDisabled}
                testId={props.closeTestId}
                icon={<Icons.x />}
              />
            </div>
          </div>

          {props.aboveBody}

          <div id={props.bodyId} class={`sc-dialog-body ${props.bodyClass ?? ''}`}>
            {props.children}
          </div>

          {props.footer && <div class="sc-dialog-footer">{props.footer}</div>}
        </DialogContent>
      </DialogOverlay>
    </SolidDialog>
  );
}

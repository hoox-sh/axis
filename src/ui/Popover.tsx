// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

import { Show, createSignal, createTrackedEffect } from 'solid-js';
import type { JSX } from '@solidjs/web';

import { Portal } from '@solidjs/web';
import { dismissOnOutside } from './dismiss-on-outside';
import { listFocusable } from './focus-trap';
import { Popover as SolidPopover, PopoverContent } from './kit/solid/popover';

/**
 * The shared popover shell.
 *
 * Four menus (chart layout, screenshot, extra widgets, the editor run split)
 * carried the same skeleton: an open flag, an anchor element, a measure-and-
 * clamp placement, a resize/scroll reposition, an outside-click dismiss, an
 * Escape handler and a portalled `sc-popover` element. Two of them had drifted
 * — one dismissed on `mousedown` where the others used `pointerdown`, and one
 * hand-rolled the outside check the shared helper already provided.
 *
 * This component owns that skeleton once.
 *
 * @module ui/Popover
 */

/** Props for {@link Popover}. */
export interface PopoverProps {
  /** Whether the popover is open. */
  open: boolean;
  /** The trigger element the popover is positioned against. */
  anchor: HTMLElement | undefined;
  /** Called when the popover should close. */
  onClose: () => void;
  /**
   * The popover width used for the on-screen clamp.
   *
   * Measured from the panel when omitted — use it when the panel's width is
   * content-driven rather than fixed.
   */
  width?: number;
  /** Extra classes for the popover element (on top of `sc-popover`). */
  class?: string;
  /** ARIA role of the popover element. */
  role?: 'menu' | 'dialog';
  /** `aria-label` of the popover element. */
  label?: string;
  /** `data-testid` of the popover element. */
  testId?: string;
  /**
   * Flip above the anchor when the popover does not fit below it.
   *
   * The extra-widgets panel grows with its ticker section, and the module bar
   * can sit low on a short viewport — without the flip it runs off-screen.
   */
  flip?: boolean;
  /**
   * Preferred side of the anchor. `top` pins the panel above (status-bar
   * inspector). Default `bottom`. Combined with `flip` to stay on-screen.
   */
  side?: 'top' | 'bottom';
  /** The popover content. */
  children: JSX.Element;
}

/** Viewport margin the popover keeps on every side. */
const MARGIN = 8;
/** Gap between the anchor and the popover, in px. */
const OFFSET = 4;

/**
 * The popover.
 *
 * Rendered only while `open` — the outside-dismiss listeners and the
 * reposition listeners exist for exactly as long as the popover does.
 */
export function Popover(props: PopoverProps): JSX.Element {
  return (
    <Show when={props.open}>
      <PopoverShell {...props} />
    </Show>
  );
}

/** The mounted part of the popover — owns the listeners and the placement. */
function PopoverShell(props: PopoverProps) {
  const [pos, setPos] = createSignal({ top: 0, left: 0 });
  let panelEl: HTMLDivElement | undefined;

  const place = () => {
    const el = props.anchor;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = Math.min(
      props.width ?? panelEl?.offsetWidth ?? 240,
      window.innerWidth - 2 * MARGIN,
    );
    const left = Math.max(MARGIN, Math.min(r.right - width, window.innerWidth - width - MARGIN));
    const panelH = panelEl?.offsetHeight ?? 0;
    const above = r.top - OFFSET - panelH;
    const below = r.bottom + OFFSET;
    let top: number;
    if (props.side === 'top') {
      top = panelH > 0 ? above : r.top - OFFSET;
      if (props.flip && top < MARGIN && below + panelH <= window.innerHeight - MARGIN) {
        top = below;
      } else if (top < MARGIN) {
        top = MARGIN;
      }
    } else {
      top = below;
      if (props.flip) {
        const roomBelow = window.innerHeight - r.bottom - OFFSET - MARGIN;
        if (panelH > 0 && roomBelow < panelH && above >= MARGIN) {
          top = above;
        }
      }
    }
    setPos({ top, left });
    if (panelEl) {
      panelEl.style.setProperty('top', `${top}px`);
      panelEl.style.setProperty('left', `${left}px`);
    }
  };

  // Place once mounted (the panel must exist to measure its height) and
  // re-place whenever the viewport moves. A rAF pass catches side=top after
  // the first layout so the panel sits fully above the status bar.
  createTrackedEffect(() => {
    if (!props.open) return;
    place();
    const raf = requestAnimationFrame(place);
    const onReposition = () => place();
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    const disposeDismiss = dismissOnOutside({
      inside: () => [props.anchor, panelEl],
      onDismiss: props.onClose,
    });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
      disposeDismiss();
    };
  });

  // Non-modal focus rule: move focus into the panel on open, and return it to
  // the anchor on close only when focus is still inside the panel or on body.
  createTrackedEffect(() => {
    if (!props.open) return;
    queueMicrotask(() => {
      const panel = panelEl;
      if (!panel) return;
      const first =
        props.role === 'menu'
          ? (panel.querySelector('[role="menuitem"]') as HTMLElement | null)
          : (listFocusable(panel)[0] ?? null);
      try {
        (first ?? panel).focus();
      } catch {
        /* jsdom / unmounted */
      }
    });
    return () => {
      const panel = panelEl;
      const active = typeof document !== 'undefined' ? document.activeElement : null;
      const inside = !!(panel && active && panel.contains(active));
      const onBody = !active || active === document.body;
      if (!inside && !onBody) return;
      try {
        props.anchor?.focus();
      } catch {
        /* ignore */
      }
    };
  });

  return (
    <Portal>
      {/* modal={false} + dismissible={false}: the shell keeps its own
          measure-and-clamp placement, outside-dismiss and Escape handlers so
          existing contracts do not change; the UI SDK Popover supplies the
          composition, state attributes and inline content shell. Dialog-role
          popovers are non-modal: no aria-modal and no focus trap. */}
      <SolidPopover open={true} modal={false} dismissible={false}>
        <PopoverContent
          inline
          class={`fixed z-[200] ${props.class ?? ''}`}
          style={{ top: `${pos().top}px`, left: `${pos().left}px` }}
          aria-label={props.label}
          data-testid={props.testId}
          initialFocus="none"
          finalFocus="none"
          render={(partProps) => {
            const {
              children: _children,
              ref: _ref,
              ...rest
            } = partProps as Record<string, unknown>;
            return (
              <div
                {...rest}
                ref={(el) => {
                  if (el) panelEl = el as HTMLDivElement;
                }}
                role={props.role ?? 'dialog'}
                tabindex={-1}
              >
                {props.children}
              </div>
            );
          }}
        />
      </SolidPopover>
    </Portal>
  );
}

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
 * Pointer-positioned context menu (portaled to `document.body`).
 *
 * Internally composed from the solid-ui-style ContextMenu parts in
 * `./kit/solid/context-menu` over the UI SDK menu primitive: placement,
 * outside-press dismissal, keyboard navigation, focus and item roles come from
 * the primitive; the shell keeps the pointer coordinates API, Escape
 * capture/stop, scroll/resize dismissal and first-item focus contract.
 *
 * @module ui/ContextMenu
 */

import { type Component, For, createMemo, onSettled } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { ContextMenuItem as ContextMenuRow, ContextMenuEntry } from './context-menu';
import { cleanupCollector } from '../store/cleanup-collector';
import {
  ContextMenu as SolidContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
} from './kit/solid/context-menu';

type RadioCluster = {
  kind: 'radio';
  entries: ContextMenuRow[];
  value: string | null;
};

type EntryCluster = {
  kind: 'entry';
  entry: ContextMenuEntry;
};

type Cluster = RadioCluster | EntryCluster;

function isRadioEntry(entry: ContextMenuEntry): entry is ContextMenuRow {
  return entry.type === 'item' && entry.checked != null && entry.id.startsWith('type.');
}

function clusterEntries(items: ContextMenuEntry[]): Cluster[] {
  const out: Cluster[] = [];
  for (const entry of items) {
    if (isRadioEntry(entry)) {
      const last = out[out.length - 1];
      if (last?.kind === 'radio') {
        last.entries.push(entry);
      } else {
        out.push({ kind: 'radio', entries: [entry], value: null });
      }
      continue;
    }
    out.push({ kind: 'entry', entry });
  }
  return out.map((cluster) => {
    if (cluster.kind !== 'radio') return cluster;
    return {
      ...cluster,
      value: cluster.entries.find((entry) => entry.checked)?.id ?? null,
    };
  });
}

/**
 * Portal-rendered context menu at a pointer position. Clamps itself into the
 * viewport, closes on outside pointerdown / Escape / scroll / resize, and
 * reports the chosen row id to the caller.
 */
export const ContextMenu: Component<{
  x: number;
  y: number;
  label: string;
  items: ContextMenuEntry[];
  onClose: () => void;
  onSelect: (id: string) => void;
}> = (props): JSX.Element => {
  let root: HTMLDivElement | undefined;
  const clusters = createMemo(() => clusterEntries(props.items));

  onSettled(() => {
    const cleanups = cleanupCollector();

    queueMicrotask(() => {
      const first = root?.querySelector<HTMLElement>(
        '[role^="menuitem"]:not([aria-disabled="true"])',
      );
      first?.focus();
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      props.onClose();
    };
    const onScroll = (e: Event) => {
      const t = e.target as Node | null;
      if (root && t && (t === root || root.contains(t))) return;
      props.onClose();
    };
    const onResize = () => props.onClose();

    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    cleanups.add(() => {
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    });
    return () => cleanups.dispose();
  });

  return (
    <SolidContextMenu
      open={true}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <ContextMenuContent
        anchor={{ x: props.x, y: props.y }}
        side="bottom"
        align="start"
        sideOffset={0}
        collisionPadding={8}
        finalFocus="none"
        class="axis-context-menu flex flex-col gap-[0.15em] min-w-[11.5rem]"
        data-testid="axis-context-menu"
        aria-label={props.label}
        ref={(el) => {
          if (el) root = el as HTMLDivElement;
        }}
      >
        <For each={clusters()}>
          {(cluster) => {
            if (cluster.kind === 'radio') {
              return (
                <ContextMenuRadioGroup
                  value={cluster.value}
                  onValueChange={(value) => {
                    if (value) props.onSelect(value);
                  }}
                >
                  <For each={cluster.entries}>
                    {(entry) => (
                      <ContextMenuRadioItem
                        value={entry.id}
                        disabled={!!entry.disabled}
                        closeOnSelect={true}
                        data-testid={`axis-context-${entry.id}`}
                      >
                        <span class="axis-context-label">{entry.label}</span>
                      </ContextMenuRadioItem>
                    )}
                  </For>
                </ContextMenuRadioGroup>
              );
            }

            const entry = cluster.entry;
            if (entry.type === 'sep') {
              return <ContextMenuSeparator class="axis-context-sep" />;
            }

            const selectEntry = (_event?: unknown) => {
              if (entry.disabled) return;
              props.onSelect(entry.id);
            };

            if (entry.checked == null) {
              return (
                <ContextMenuItem
                  value={entry.id}
                  disabled={!!entry.disabled}
                  destructive={!!entry.danger}
                  onSelect={selectEntry}
                  data-testid={`axis-context-${entry.id}`}
                >
                  <span class="axis-context-label">{entry.label}</span>
                </ContextMenuItem>
              );
            }

            return (
              <ContextMenuCheckboxItem
                value={entry.id}
                checked={!!entry.checked}
                disabled={!!entry.disabled}
                closeOnSelect={true}
                onCheckedChange={selectEntry}
                data-testid={`axis-context-${entry.id}`}
              >
                <span class="axis-context-label">{entry.label}</span>
              </ContextMenuCheckboxItem>
            );
          }}
        </For>
      </ContextMenuContent>
    </SolidContextMenu>
  );
};

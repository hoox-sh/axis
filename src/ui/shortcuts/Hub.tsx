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
 * @module ui/shortcuts/Hub
 *
 * Single capture-phase `keydown` listener that owns the dispatch table for
 * every keyboard shortcut. The dispatch core lives in {@link runtime} (action
 * registry, matching, dialog-skip guard); this module mounts it on `window`
 * and pulls in the app-level action registrations (actions.ts) as a side
 * effect.
 */

import { type Component, createMemo, onSettled } from 'solid-js';
import { buildDispatchTable, dispatchShortcut } from './runtime';
import { ShortcutsModal } from './ShortcutsModal';
import './actions';
import { cleanupCollector } from '../../store/cleanup-collector';

export {
  registerShortcut,
  buildDispatchTable,
  dispatchShortcut,
  type DispatchRow,
} from './runtime';

/**
 * Mount once from the product shell. Owns the capture-phase keydown listener
 * for the whole app and mounts the read-only {@link ShortcutsModal} (Alt-Shift-?
 * / palette "Show keyboard shortcuts") beside it. Was never mounted before
 * (E1): the modal only reacted to `axis-shortcuts-open` once rendered.
 */
export const ShortcutHub: Component<{ children?: JSX.Element }> = (props): JSX.Element => {
  const table = createMemo(buildDispatchTable);

  onSettled(() => {
    const cleanups = cleanupCollector();
    const onKey = (e: KeyboardEvent) => {
      dispatchShortcut(table(), e);
    };
    window.addEventListener('keydown', onKey, true);
    cleanups.add(() => window.removeEventListener('keydown', onKey, true));
    return () => cleanups.dispose();
  });

  return (
    <>
      {props.children ?? null}
      <ShortcutsModal />
    </>
  );
};

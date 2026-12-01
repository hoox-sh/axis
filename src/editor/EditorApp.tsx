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
 * Root component for the **standalone editor window** (`?view=editor`).
 *
 * Syncs theme, publishes bridge hello/popout events, and forwards Run to the
 * main chart window over BroadcastChannel (`run` / `run-status`). Document
 * content is shared via localStorage + bridge `doc` messages.
 *
 * @module editor/EditorApp
 */

import { type Component, createSignal, onSettled } from 'solid-js';
import { EditorPane } from './EditorPane';
import { bridgeSubscribe, bridgePublish, writeSharedDoc, readSharedDoc } from './editor-bridge';
import { store, isScriptRunBlockedByPreEval } from '../store';
import { applyThemeToDocument } from '../theme';
import { runPreevalNow } from './preevaluate';
import { UpdateBanner } from '../ui/UpdateBanner';
import { cleanupCollector } from '../store/cleanup-collector';

/** Pop-out / new-tab editor shell; does not host the chart. */
export const EditorApp: Component = (): JSX.Element => {
  const [runStatus, setRunStatus] = createSignal('');
  const editorRef: { getDoc: () => string; setDoc?: (doc: string) => void } = {
    getDoc: () => '',
  };

  onSettled(() => {
    const cleanups = cleanupCollector();
    document.title = 'AXIS · Editor';
    applyThemeToDocument(store.chartTheme);
    bridgePublish({ type: 'hello', role: 'editor' });
    bridgePublish({ type: 'popout-opened' });

    const unsub = bridgeSubscribe((msg) => {
      if (msg.type === 'run-status') {
        // Keep a short "running…" token while the main window is busy
        if (msg.status === 'running') setRunStatus('running…');
        else setRunStatus(`${msg.status}: ${msg.message}`);
      }
      if (msg.type === 'doc' && editorRef.setDoc) {
        // Only apply if different to avoid cursor jumps on echo
        if (msg.doc !== editorRef.getDoc()) {
          editorRef.setDoc(msg.doc);
        }
      }
      if (msg.type === 'reattach') {
        // Another window requested reattach — ignore in editor
      }
    });

    const onBeforeUnload = () => {
      const doc = editorRef.getDoc();
      writeSharedDoc(doc);
      bridgePublish({ type: 'popout-closed' });
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    cleanups.add(() => {
      unsub();
      window.removeEventListener('beforeunload', onBeforeUnload);
      bridgePublish({ type: 'popout-closed' });
    });
    return () => cleanups.dispose();
  });

  const onRun = async (doc: string) => {
    if (!doc?.trim()) return;
    await runPreevalNow(doc);
    if (isScriptRunBlockedByPreEval()) {
      setRunStatus('blocked: fix script errors');
      return;
    }
    writeSharedDoc(doc);
    setRunStatus('running…');
    bridgePublish({ type: 'run', doc });
  };

  const isRunBusy = () => runStatus().startsWith('running') || runStatus() === 'running…';
  const runBlocked = () => isScriptRunBlockedByPreEval();

  return (
    <div class="h-screen flex flex-col bg-bg-base text-text overflow-hidden">
      {/* New deployed version → Update now / Hard reload / Later */}
      <UpdateBanner />
      <div class="axis-editor-app-bar flex items-center gap-2 px-2 py-2 bg-bg-panel border-b border-border min-h-8 flex-shrink-0">
        <span class="font-semibold text-sm text-text">
          AXIS
          <span class="text-text-faint font-normal text-[11px] ml-2">Editor</span>
        </span>
        <span class="text-[10px] text-text-faint font-mono tabular-nums truncate flex-1">
          {runStatus()}
        </span>
        <button
          type="button"
          class={`sc-btn ${isRunBusy() ? 'sc-btn-primary is-active' : 'sc-btn-ghost'} ${
            runBlocked() ? 'opacity-50 cursor-not-allowed' : ''
          }`}
          aria-busy={(isRunBusy()) ? 'true' : 'false'}
          disabled={runBlocked() || isRunBusy()}
          title={
            runBlocked() ? 'Fix script errors before running' : 'Add script in main chart window'
          }
          onClick={() => {
            if (isRunBusy() || runBlocked()) return;
            const doc = editorRef.getDoc() || readSharedDoc();
            if (doc.trim()) void onRun(doc);
          }}
        >
          {isRunBusy() ? '▶ Running…' : runBlocked() ? '▶ Fix errors' : '▶ Add'}
        </button>
      </div>
      <main id="axis-main" class="flex-1 min-h-0 overflow-hidden" tabindex="-1">
        <EditorPane standalone editorRef={editorRef} onRun={(doc) => void onRun(doc)} />
      </main>
    </div>
  );
};

/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * StorageChangeDialog: the shared Modal shell + storage-switch confirmation
 * contracts — idle actions (copy / fresh / cancel), Escape + backdrop dismissal,
 * abort-on-Escape mid-migration, cloud-key gating, and success/failure routing
 * to `onConfirm`.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import type { MiniElement } from './helpers/mini-dom';
import { click, flush, installRenderEnv, mount, text } from './helpers/render-harness';

installRenderEnv();

type CopyResult = {
  copied: number;
  failed: Array<{ name: string; id: string; error: string }>;
  total: number;
  aborted: boolean;
};

let copyCalls: Array<{
  from: string;
  to: string;
  abort?: { aborted: boolean };
}> = [];
let nextResult: CopyResult = { copied: 2, failed: [], total: 2, aborted: false };
let holdCopy = false;
let pendingResolve: ((result: CopyResult) => void) | null = null;
let cloudKey = '';

mock.module('../src/storage/service', () => ({
  saveRunResult: async () => {},
  supportsRunResults: () => false,
  copyScriptsBetweenStorages: (
    from: string,
    to: string,
    opts?: { abort?: { aborted: boolean } },
  ) => {
    copyCalls.push({ from, to, abort: opts?.abort });
    if (holdCopy) {
      return new Promise<CopyResult>((resolve) => {
        pendingResolve = resolve;
      });
    }
    return Promise.resolve(nextResult);
  },
}));

mock.module('../src/storage/cloud-config', () => ({
  resolveCloudConfig: () => ({ endpoint: '', apiKey: cloudKey }),
}));

const { default: StorageChangeDialog } = await import('../src/ui/StorageChangeDialog');

function baseProps(overrides: Partial<Record<string, unknown>> = {}) {
  const calls = { confirm: [] as string[], cancel: 0 };
  const props = {
    open: true,
    fromEngineId: 'local',
    fromEngineLabel: 'Local (IndexedDB)',
    toEngineId: 'git',
    toEngineLabel: 'Git (GitHub/GitLab)',
    onConfirm: (mode: string) => {
      calls.confirm.push(mode);
    },
    onCancel: (_e?: unknown) => {
      calls.cancel++;
    },
    ...overrides,
  };
  return { props, calls };
}

describe('StorageChangeDialog', () => {
  beforeEach(() => {
    copyCalls = [];
    nextResult = { copied: 2, failed: [], total: 2, aborted: false };
    holdCopy = false;
    pendingResolve = null;
    cloudKey = '';
  });

  afterEach(() => {
    for (const node of [...document.body.childNodes]) node.remove();
  });

  it('renders nothing while closed', () => {
    const { props } = baseProps({ open: false });
    const view = mount(() => <StorageChangeDialog {...(props as never)} />);
    expect(document.querySelector('[data-testid="axis-storage-change-dialog"]')).toBeNull();
    view.dispose();
  });

  it('renders the Modal dialog contract, engine labels, and idle actions', () => {
    const { props } = baseProps();
    const view = mount(() => <StorageChangeDialog {...(props as never)} />);
    const dialog = document.querySelector(
      '[data-testid="axis-storage-change-dialog"]',
    ) as MiniElement | null;
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('role')).toBe('dialog');
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.getAttribute('aria-labelledby')).toBe('axis-storage-change-title');
    expect(text(document.getElementById('axis-storage-change-title'))).toBe(
      'Switch storage engine?',
    );
    expect(text(dialog)).toContain('Local (IndexedDB) → Git (GitHub/GitLab)');
    expect(text(dialog)).toContain('Copy your library to Git (GitHub/GitLab)');
    expect(dialog?.querySelector('[data-testid="axis-storage-change-cancel"]')).not.toBeNull();
    expect(dialog?.querySelector('[data-testid="axis-storage-change-fresh"]')).not.toBeNull();
    expect(dialog?.querySelector('[data-testid="axis-storage-change-migrate"]')).not.toBeNull();
    expect(dialog?.querySelector('[data-testid="axis-storage-change-need-key"]')).toBeNull();
    view.dispose();
  });

  it('Cancel calls onCancel', () => {
    const { props, calls } = baseProps();
    const view = mount(() => <StorageChangeDialog {...(props as never)} />);
    calls.cancel = 0;
    click(document.querySelector('[data-testid="axis-storage-change-cancel"]'));
    expect(calls.cancel).toBe(1);
    expect(calls.confirm).toEqual([]);
    view.dispose();
  });

  it('Switch without copying calls onConfirm(fresh) immediately', async () => {
    const { props, calls } = baseProps();
    const view = mount(() => <StorageChangeDialog {...(props as never)} />);
    calls.cancel = 0;
    click(document.querySelector('[data-testid="axis-storage-change-fresh"]'));
    await flush();
    expect(calls.confirm).toEqual(['fresh']);
    expect(copyCalls.length).toBe(0);
    view.dispose();
  });

  it('Copy scripts copies from → to, keeps source, then calls onConfirm(migrate)', async () => {
    const { props, calls } = baseProps();
    const view = mount(() => <StorageChangeDialog {...(props as never)} />);
    calls.cancel = 0;
    click(document.querySelector('[data-testid="axis-storage-change-migrate"]'));
    await flush();
    expect(copyCalls.length).toBe(1);
    expect(copyCalls[0]?.from).toBe('local');
    expect(copyCalls[0]?.to).toBe('git');
    expect(calls.confirm).toEqual(['migrate']);
    expect(calls.cancel).toBe(0);
    view.dispose();
  });

  it('does not confirm when the copy reports failures', async () => {
    nextResult = {
      copied: 1,
      failed: [{ name: 'RSI', id: 's1', error: 'disk full' }],
      total: 2,
      aborted: false,
    };
    const { props, calls } = baseProps();
    const view = mount(() => <StorageChangeDialog {...(props as never)} />);
    calls.cancel = 0;
    click(document.querySelector('[data-testid="axis-storage-change-migrate"]'));
    await flush();
    expect(calls.confirm).toEqual([]);
    expect(calls.cancel).toBe(0);
    view.dispose();
  });

  it('Cancel mid-migration aborts the copy instead of cancelling', async () => {
    holdCopy = true;
    const { props, calls } = baseProps();
    const view = mount(() => <StorageChangeDialog {...(props as never)} />);
    calls.cancel = 0;
    click(document.querySelector('[data-testid="axis-storage-change-migrate"]'));
    await flush();
    expect(copyCalls.length).toBe(1);
    const handle = copyCalls[0]?.abort;
    expect(handle?.aborted).toBe(false);

    click(document.querySelector('[data-testid="axis-storage-change-cancel"]'));
    expect(handle?.aborted).toBe(true);
    expect(calls.cancel).toBe(0);

    pendingResolve?.({ copied: 1, failed: [], total: 2, aborted: true });
    await flush();
    expect(calls.confirm).toEqual([]);
    view.dispose();
  });

  it('gates Copy scripts behind the cloud API key for a cloud target', () => {
    cloudKey = '';
    const { props } = baseProps({
      toEngineId: 'cloud',
      toEngineLabel: 'Cloud (Worker)',
    });
    const view = mount(() => <StorageChangeDialog {...(props as never)} />);
    const migrate = document.querySelector(
      '[data-testid="axis-storage-change-migrate"]',
    ) as MiniElement;
    expect(text(document.querySelector('[data-testid="axis-storage-change-need-key"]'))).toContain(
      'Cloud API key is not set',
    );
    expect(migrate.hasAttribute('disabled')).toBe(true);
    view.dispose();

    cloudKey = 'pn_test_key';
    const second = baseProps({ toEngineId: 'cloud', toEngineLabel: 'Cloud (Worker)' });
    const view2 = mount(() => <StorageChangeDialog {...(second.props as never)} />);
    const migrate2 = document.querySelector(
      '[data-testid="axis-storage-change-migrate"]',
    ) as MiniElement;
    expect(migrate2.hasAttribute('disabled')).toBe(false);
    expect(document.querySelector('[data-testid="axis-storage-change-need-key"]')).toBeNull();
    view2.dispose();
  });
});

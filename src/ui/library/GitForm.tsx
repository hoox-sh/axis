// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Git storage settings shown when the personal library backend is `git`.
 * OAuth device flow and save stay in the parent; this is the form chrome.
 *
 * @module ui/library/GitForm
 */

import { type Component, Show } from 'solid-js';
import { HooxLoader } from '../HooxLoader';
import { Icons } from '../icons';
import { manualTokenCreateUrl } from '../../storage/git-oauth';
import { Badge, Button, Field, Input, Panel, Select } from '../kit';

/**
 * Settings form for the Git storage provider (GitHub / GitLab). Purely
 * controlled: every field is a prop with its own change callback, so the parent
 * owns persistence and validation.
 *
 * @param props - Provider fields, OAuth device-flow state, and callbacks.
 * @returns The Git credentials/advanced form.
 */
export const GitSettingsForm: Component<{
  provider: 'github' | 'gitlab';
  token: string;
  owner: string;
  repo: string;
  projectId: string;
  branch: string;
  basePath: string;
  apiBase: string;
  oauthClientId: string;
  showAdvanced: boolean;
  oauthBusy: boolean;
  oauthUserCode: string;
  oauthVerifyUri: string;
  oauthHint: string;
  oauthLogin: string;
  busy: boolean;
  onProvider: (provider: 'github' | 'gitlab') => void;
  onToken: (value: string) => void;
  onOwner: (value: string) => void;
  onRepo: (value: string) => void;
  onProjectId: (value: string) => void;
  onBranch: (value: string) => void;
  onBasePath: (value: string) => void;
  onApiBase: (value: string) => void;
  onOauthClientId: (value: string) => void;
  onToggleAdvanced: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onCancelOauth: () => void;
  onSave: () => void;
}> = (props): JSX.Element => {
  const providerName = () => (props.provider === 'github' ? 'GitHub' : 'GitLab');
  return (
    <Panel title="Git repository" testId="axis-git-settings">
      <Field label="Provider">
        <Select
          compact
          label="Provider"
          items={[
            { value: 'github', label: 'GitHub' },
            { value: 'gitlab', label: 'GitLab' },
          ]}
          value={props.provider}
          onChange={(value) => props.onProvider(value as 'github' | 'gitlab')}
          testId="axis-git-provider"
        />
      </Field>

      <div class="flex flex-col gap-1.5">
        <Show
          when={props.token.trim()}
          fallback={
            <div class="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="primary"
                testId="axis-git-connect"
                disabled={props.oauthBusy || props.busy}
                onClick={props.onConnect}
                title="Authorize via device flow (Worker proxies forge OAuth)"
                icon={props.oauthBusy ? <HooxLoader size="xs" /> : <Icons.externalLink size={12} />}
              >
                Connect with {providerName()}
              </Button>
              <a
                class="sc-btn sc-btn-ghost sc-btn-sm inline-flex items-center gap-1 no-underline"
                href={manualTokenCreateUrl(props.provider)}
                target="_blank"
                rel="noopener noreferrer"
                title="Create a personal access token in the browser"
              >
                Create token…
              </a>
            </div>
          }
        >
          <div
            class="flex items-center gap-2 flex-wrap text-[10px]"
            data-testid="axis-git-connected"
          >
            <Badge tone="success">
              Connected
              <Show when={props.oauthLogin || props.owner}>
                {' '}
                as {props.oauthLogin || props.owner}
              </Show>
            </Badge>
            <Button
              size="sm"
              variant="ghost"
              testId="axis-git-disconnect"
              onClick={props.onDisconnect}
            >
              Disconnect
            </Button>
          </div>
        </Show>

        <Show when={props.oauthBusy && props.oauthUserCode}>
          <div
            class="border border-border-soft p-2 rounded-[var(--radius-sm)] bg-bg-base flex flex-col gap-1"
            data-testid="axis-git-oauth-pending"
            role="status"
          >
            <p class="text-[10px] text-text-dim m-0">{props.oauthHint || 'Waiting…'}</p>
            <p class="m-0 font-mono text-[13px] text-accent tracking-widest">
              {props.oauthUserCode}
            </p>
            <Show when={props.oauthVerifyUri}>
              <a
                class="text-[10px] text-accent underline break-all"
                href={props.oauthVerifyUri}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open verification page
              </a>
            </Show>
            <Button size="sm" variant="ghost" class="self-start" onClick={props.onCancelOauth}>
              Cancel
            </Button>
          </div>
        </Show>
      </div>

      <div class="grid grid-cols-2 gap-1.5">
        <Field label="Owner">
          <Input
            compact
            mono
            placeholder="owner / group"
            value={props.owner}
            onInput={props.onOwner}
            spellcheck={false}
            autocomplete="off"
            testId="axis-git-owner"
            clearable={false}
          />
        </Field>
        <Field label="Repository">
          <Input
            compact
            mono
            placeholder="repo"
            value={props.repo}
            onInput={props.onRepo}
            spellcheck={false}
            autocomplete="off"
            testId="axis-git-repo"
            clearable={false}
          />
        </Field>
      </div>
      <Show when={props.provider === 'gitlab'}>
        <Field label="Project id">
          <Input
            compact
            mono
            placeholder="group/repo"
            value={props.projectId}
            onInput={props.onProjectId}
            spellcheck={false}
            autocomplete="off"
            clearable={false}
          />
        </Field>
      </Show>
      <div class="grid grid-cols-2 gap-1.5">
        <Field label="Branch">
          <Input
            compact
            mono
            placeholder="main"
            value={props.branch}
            onInput={props.onBranch}
            spellcheck={false}
            autocomplete="off"
            clearable={false}
          />
        </Field>
        <Field label="Base path">
          <Input
            compact
            mono
            placeholder="pyne-library"
            value={props.basePath}
            onInput={props.onBasePath}
            spellcheck={false}
            autocomplete="off"
            clearable={false}
          />
        </Field>
      </div>

      <Button
        size="sm"
        variant="ghost"
        class="self-start"
        onClick={props.onToggleAdvanced}
        ariaExpanded={props.showAdvanced}
      >
        {props.showAdvanced ? 'Hide advanced' : 'Advanced (token / OAuth app)'}
      </Button>
      <Show when={props.showAdvanced}>
        <Field label="Personal access token">
          <Input
            compact
            mono
            type="password"
            placeholder={
              props.provider === 'github'
                ? 'ghp_… / fine-grained — optional if connected'
                : 'glpat-… — optional if connected'
            }
            value={props.token}
            onInput={props.onToken}
            autocomplete="off"
            spellcheck={false}
            testId="axis-git-token"
            clearable={false}
          />
        </Field>
        <Field label="OAuth app client id">
          <Input
            compact
            mono
            placeholder="Optional if the Worker env is set"
            value={props.oauthClientId}
            onInput={props.onOauthClientId}
            spellcheck={false}
            autocomplete="off"
            testId="axis-git-oauth-client-id"
            clearable={false}
          />
        </Field>
        <Field label="API base">
          <Input
            compact
            mono
            placeholder="Optional, self-hosted"
            value={props.apiBase}
            onInput={props.onApiBase}
            spellcheck={false}
            autocomplete="off"
            clearable={false}
          />
        </Field>
      </Show>

      <Button size="sm" variant="ghost" onClick={props.onSave} testId="axis-git-save">
        Save git settings
      </Button>
      <p class="text-[10px] text-text-faint m-0">
        <strong>Connect</strong> uses OAuth device flow via the Pro API or AXIS Worker (
        <code class="font-mono">POST /api/git/oauth/device/start</code>
        ). Set env <code class="font-mono">GITHUB_OAUTH_CLIENT_ID</code> /{' '}
        <code class="font-mono">GITLAB_OAUTH_CLIENT_ID</code> on that host (public OAuth App id;
        enable Device Flow on GitHub), or paste the client id under Advanced. Without OAuth, paste a
        PAT instead. Repo path:{' '}
        <code class="font-mono">{props.basePath || 'pyne-library'}/library/*.pyne</code>. Drafts
        stay local.
      </p>
    </Panel>
  );
};

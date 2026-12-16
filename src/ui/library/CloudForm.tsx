// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Cloud storage credentials shown when the personal library backend is `cloud`.
 *
 * @module ui/library/CloudForm
 */

import type { Component } from 'solid-js';
import { BETA_COPY } from '../../engines/request-headers';
import { Button, Field, Input, Panel } from '../kit';

/**
 * Settings form for the AXIS cloud storage provider (Worker URL + API key).
 * Controlled — the parent holds the draft and decides when to test or save.
 *
 * @param props - Endpoint/key values plus generate, test, and save callbacks.
 * @returns The cloud credentials form.
 */
export const CloudSettingsForm: Component<{
  endpoint: string;
  apiKey: string;
  onEndpoint: (value: string) => void;
  onApiKey: (value: string) => void;
  onGenerate: () => void;
  onTest: () => void;
  onSave: () => void;
}> = (props): JSX.Element => (
  <Panel title="Cloud credentials">
    <Field label="Worker URL">
      <Input
        compact
        mono
        placeholder="https://…"
        value={props.endpoint}
        onInput={props.onEndpoint}
        spellcheck={false}
        autocomplete="off"
        clearable={false}
      />
    </Field>
    <Field label="API key" hint={BETA_COPY}>
      <Input
        compact
        mono
        type="password"
        placeholder="pn_…"
        value={props.apiKey}
        onInput={props.onApiKey}
        spellcheck={false}
        autocomplete="off"
        clearable={false}
      />
    </Field>
    <div class="flex flex-wrap gap-1.5">
      <Button size="sm" variant="ghost" onClick={props.onGenerate}>
        Generate demo key
      </Button>
      <Button size="sm" variant="ghost" onClick={props.onTest}>
        Test connection
      </Button>
      <Button size="sm" variant="ghost" onClick={props.onSave}>
        Save cloud settings
      </Button>
    </div>
  </Panel>
);

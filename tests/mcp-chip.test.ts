// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * MCP port chip: the connect/status decision and the shared-shell contract.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mcpNeedsConnect } from '../src/ui/McpConnectCta';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

describe('mcpNeedsConnect', () => {
  it('offers connect unless the bridge is open or handshaking', () => {
    expect(mcpNeedsConnect('idle')).toBe(true);
    expect(mcpNeedsConnect('error')).toBe(true);
    expect(mcpNeedsConnect('closed')).toBe(true);
    expect(mcpNeedsConnect('connecting')).toBe(false);
    expect(mcpNeedsConnect('open')).toBe(false);
  });
});

describe('MCP chip source contract', () => {
  it('ships one shared port chip', () => {
    const chip = read('src/ui/McpChip.tsx');
    expect(chip).toContain('axis-mcp-chip');
    expect(chip).toContain('axis-mcp-glyph');
    expect(chip).toContain('axis-mcp-spark');
    expect(chip).toContain('axis-mcp-tag');
    expect(chip).toContain('axis-mcp-activity');
    expect(chip).toContain('data-connect');
    expect(read('src/ui/McpHud.tsx')).toContain('McpChip');
    expect(read('src/ui/McpConnectCta.tsx')).toContain('McpChip');
  });

  it('CSS covers both readings, the ping, and reduced motion', () => {
    const css = read('src/index.css');
    expect(css).toContain('.axis-mcp-chip.is-connect');
    expect(css).toContain(".axis-mcp-spark[data-state='open']");
    expect(css).toContain('axis-mcp-ping');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).not.toContain('axis-mcp-cta-chip');
  });
});

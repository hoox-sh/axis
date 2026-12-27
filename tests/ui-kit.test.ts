// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * AXIS UI kit — public contract and design invariants.
 *
 * Pins the single entry point (`src/ui/kit/index.ts`), the new compact
 * primitives (Button/IconButton, Checkbox, Panel, Badge, Kbd), the
 * StudioField label/required wiring fix, compatibility re-exports, and the
 * token/radius/type-floor rules in the shared CSS.
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buttonClass } from '../src/ui/kit/button-classes';

const ROOT = join(import.meta.dir, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf-8');

function ruleBody(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) return '';
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open + 1);
  if (open < 0 || close < 0) return '';
  return css.slice(open + 1, close);
}

describe('ui kit entry point', () => {
  const entry = read('src/ui/kit/index.ts');

  it('documents itself as the single public entry point', () => {
    expect(entry).toContain('AXIS UI kit — single documented public entry point');
    expect(read('src/ui/kit/README.md')).toContain('One public entry point');
  });

  it('exports the core primitives by their stable kit names', () => {
    for (const name of [
      'Button',
      'IconButton',
      'Checkbox',
      'Panel',
      'Badge',
      'Kbd',
      'Field',
      'Input',
      'Select',
      'Textarea',
      'Toggle',
      'Card',
      'Section',
      'Chip',
      'Status',
      'Tabs',
      'Modal',
      'Dialog',
      'Popover',
      'Hint',
      'EmptyState',
      'Loader',
    ]) {
      expect(entry, name).toMatch(new RegExp(`\\b${name}\\b`));
    }
  });

  it('keeps compatibility re-exports for studio, Modal, Popover, Field, and Spinner', () => {
    const studio = read('src/ui/studio/index.ts');
    for (const legacy of ['StudioButton', 'AppButton', 'StudioField', 'StudioCard', 'StudioTabs']) {
      expect(studio, legacy).toContain(legacy);
      expect(entry, legacy).toContain(legacy);
    }
    expect(entry).toContain("from '../Modal'");
    expect(entry).toContain("from '../Popover'");
    expect(entry).toContain("from '../Field'");
    expect(entry).toContain("from '../Spinner'");
  });

  it('keeps the approved solid-ui kit dependencies and no second CSS layer', () => {
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.dependencies).not.toHaveProperty('@radix-ui/react');
    expect(pkg.dependencies).not.toHaveProperty('solid-ui');
    expect(pkg.dependencies['@ui-sdk/solid']).toBe('0.1.0-beta.25');
    expect(pkg.dependencies['@ui-sdk/core']).toBe('0.1.0-beta.25');
    expect(pkg.dependencies).toHaveProperty('class-variance-authority');
    expect(pkg.dependencies).toHaveProperty('clsx');
    expect(pkg.dependencies).toHaveProperty('tailwind-merge');
    const button = read('src/ui/kit/Button.tsx');
    expect(button).toContain("from './button-classes'");
    expect(button).not.toContain('class="axd-btn');
    expect(button).not.toContain('class="ax-btn');
  });

  it('keeps the shadcn alias layer alias-only, outside @theme, and radius untouched', () => {
    const alias = read('src/ui/kit/solid-alias.css');
    const css = read('src/index.css');
    expect(alias).toContain(':root {');
    expect(alias).not.toMatch(/@theme\s*\{/);
    expect(alias).not.toMatch(/--radius\s*:/);
    expect(alias).toContain('--background: var(--color-bg-base);');
    expect(alias).toContain('--popover: var(--color-bg-panel);');
    expect(alias).toContain('--accent: var(--color-bg-hover);');
    expect(alias).toContain(
      '--destructive: color-mix(in srgb, var(--color-red) 12%, var(--color-bg-elev));',
    );
    expect(alias).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).toContain("@import './ui/kit/solid-alias.css';");
  });

  it('keeps copied solid-ui primitives attributed and free of shadcn sizing', () => {
    const dialog = read('src/ui/kit/solid/dialog.tsx');
    expect(dialog).toContain('Adapted from Solid UI');
    expect(dialog).toContain('MIT License');
    expect(dialog).toContain('shadcn/ui');
    expect(dialog).toContain("from '@ui-sdk/solid/dialog'");
    const dialogCode = dialog.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(dialogCode).not.toMatch(/\bh-9\b|\bh-10\b/);
    expect(dialogCode).not.toContain('text-xs');
    expect(dialogCode).not.toContain('rounded-[min(var(--radius-4xl),24px)]');
    const upstream = read('src/ui/kit/UPSTREAM.md');
    expect(upstream).toContain('src/ui/kit/solid/dialog.tsx');
    expect(upstream).toContain('0.1.0-beta.25');
  });
});

describe('Button / IconButton contract', () => {
  it('builds the expected class list for variants, sizes, and states', () => {
    expect(buttonClass()).toBe('sc-btn');
    expect(buttonClass({ variant: 'primary' })).toBe('sc-btn sc-btn-primary');
    expect(buttonClass({ variant: 'ghost', size: 'sm' })).toBe('sc-btn sc-btn-ghost sc-btn-sm');
    expect(buttonClass({ variant: 'danger', active: true })).toBe('sc-btn sc-btn-danger is-active');
    expect(buttonClass({ iconOnly: true, loading: true, class: 'extra' })).toBe(
      'sc-btn sc-btn-icon is-loading extra',
    );
  });

  it('keeps accessibility and stable-footprint wiring in the component', () => {
    const src = read('src/ui/kit/Button.tsx');
    expect(src).toContain('aria-busy={busy()');
    expect(src).toContain('aria-pressed=');
    expect(src).toContain('aria-expanded=');
    expect(src).toContain('aria-label={props.ariaLabel}');
    expect(src).toContain('data-testid={props.testId}');
    expect(src).toContain('disabled={props.disabled || busy()}');
    expect(src).toContain('iconOnly?: boolean');
    expect(src).toContain('ariaLabel: string');
    expect(src).toContain('sc-btn-spin');
  });

  it('styles the compact size/danger tone and spinner on tokens', () => {
    const css = read('src/index.css');
    const sm = ruleBody(css, '.sc-btn-sm');
    expect(sm).toContain('font-size: max(10px, calc(11px * var(--ui-scale)))');
    expect(sm).toContain('var(--ui-space-8)');
    const danger = ruleBody(css, '.sc-btn-danger');
    expect(danger).toContain('var(--color-red)');
    expect(danger).toContain('var(--color-border)');
    expect(css).toContain('.sc-btn-spin {');
    expect(css).toContain('prefers-reduced-motion: reduce');
  });
});

describe('compact kit primitives', () => {
  it('Checkbox wires label, generated id, hint description, and native semantics', () => {
    const src = read('src/ui/kit/Checkbox.tsx');
    expect(src).toContain('type="checkbox"');
    expect(src).toContain('for={inputId()}');
    expect(src).toContain('id={inputId()}');
    expect(src).toContain('aria-describedby={props.hint ? hintId() : undefined}');
    expect(src).toContain('createUniqueId()');
    expect(src).toContain('onChange={(e) => props.onChange(e.currentTarget.checked)}');
  });

  it('Checkbox supports layout variants, trailing meta, and native indeterminate', () => {
    const src = read('src/ui/kit/Checkbox.tsx');
    expect(src).toContain("export type CheckboxLayout = 'stack' | 'inline' | 'between'");
    expect(src).toContain('layout?: CheckboxLayout');
    expect(src).toContain('trailing?: JSX.Element');
    expect(src).toContain('ariaLabel?: string');
    expect(src).toContain('indeterminate?: boolean');
    expect(src).toContain('inputEl.indeterminate = !!indeterminate');
    expect(src).toContain('sc-settings-check--${layout()}');
    expect(src).toContain('sc-settings-check-trailing');
    expect(src).not.toContain('aria-checked');
    expect(read('src/ui/kit/index.ts')).toContain('CheckboxLayout');

    const css = read('src/index.css');
    const baseInput = ruleBody(css, ".sc-settings-check input[type='checkbox']");
    expect(baseInput).toContain('accent-color: var(--color-accent)');
    const inline = ruleBody(css, '.sc-settings-check--inline');
    expect(inline).toContain('align-items: center');
    expect(inline).toContain('padding: 0.15em 0.25em');
    expect(inline).toContain('margin: 0');
    const between = ruleBody(css, '.sc-settings-check--between');
    expect(between).toContain('flex-direction: row-reverse');
    expect(between).toContain('justify-content: space-between');
    const trailing = ruleBody(css, '.sc-settings-check-trailing');
    expect(trailing).toContain('font-size: max(10px, 0.78em)');
    expect(trailing).toContain('color: var(--color-text-dim)');
  });

  it('ScInput is a native input with size, state, and mono classes', () => {
    const src = read('src/ui/kit/Input.tsx');
    expect(src).toContain("export type ScInputSize = 'md' | 'sm'");
    expect(src).toContain("'sc-input'");
    expect(src).toContain("'sc-input-sm'");
    expect(src).toContain("'sc-input--mono'");
    expect(src).toContain('aria-invalid={props.invalid || field?.invalid ?');
    expect(src).toContain('aria-busy={props.busy ?');
    expect(src).toContain('data-testid={props.testId}');
    expect(src).toContain('<input');
    expect(src).not.toContain('aria-checked');
    expect(read('src/ui/kit/index.ts')).toContain("export { ScInput } from './Input'");

    const css = read('src/index.css');
    const base = ruleBody(css, '.sc-input');
    expect(base).toContain('font-size: max(10px, calc(12.5px * var(--ui-scale)))');
    const sm = ruleBody(css, '.sc-input-sm');
    expect(sm).toContain('min-height: calc(22px * var(--ui-scale))');
    expect(sm).toContain('padding: 0 var(--ui-space-8)');
    expect(sm).toContain('font-size: var(--ui-label)');
    const invalid = ruleBody(css, ".sc-input[aria-invalid='true']");
    expect(invalid).toContain('border-color: var(--color-red)');
    expect(invalid).not.toContain('background');
    const mono = ruleBody(css, '.sc-input--mono');
    expect(mono).toContain('font-family: var(--font-mono)');
    expect(mono).toContain('font-variant-numeric: tabular-nums');
  });

  it('ScInput adornment slots stay opt-in with shell classes and bare-mode fallback', () => {
    const src = read('src/ui/kit/Input.tsx');
    for (const prop of [
      'icon?: JSX.Element',
      'suffix?: JSX.Element | string',
      'clearable?: boolean',
      'copyable?: boolean',
      'kbd?: string',
    ]) {
      expect(src).toContain(prop);
    }
    expect(src).toContain("'sc-input-shell'");
    expect(src).toContain("'sc-input-shell--sm'");
    expect(src).toContain("'sc-input-shell--mono'");
    expect(src).toContain('class="sc-input-adorn"');
    expect(src).toContain('class="sc-input-suffix"');
    expect(src).toContain('sc-input-action sc-input-clear');
    expect(src).toContain('sc-input-action sc-input-copy');
    expect(src).toContain('<Kbd class="sc-input-kbd">');
    expect(src).toContain('data-invalid={props.invalid');
    expect(src).toContain("new Event('input', { bubbles: true })");
    expect(src).toContain("new Event('change', { bubbles: true })");
    expect(src).toContain("from '../clipboard'");
    expect(src).toContain('copyToClipboard');
    expect(src).toContain('1200');
    expect(src).toContain('onCleanup');
    expect(src).toContain('props.kbd && !props.value && !focused()');
    expect(src).toContain("copied() ? 'Copied' : 'Copy value'");
    expect(src).toContain('setFocused(true)');
    expect(src).toContain('setCopied(true)');
    // No key handling in the kit: surfaces own `/` and Escape.
    expect(src).not.toContain('addEventListener');
    expect(src).not.toContain("'Escape'");
    // Clearable defaults off (only truthy explicit opt-in).
    expect(src).toContain('!!props.clearable');
  });

  it('styles the ScInput shell family on tokens with the one focus definition', () => {
    const css = read('src/index.css');
    const shell = ruleBody(css, '.sc-input-shell');
    expect(shell).toContain('display: flex');
    expect(shell).toContain('gap: var(--ui-space-4)');
    expect(shell).toContain('var(--color-bg-elev)');
    expect(shell).toContain('var(--radius-input)');
    expect(shell).toContain('var(--ui-control-h)');
    const sm = ruleBody(css, '.sc-input-shell--sm');
    expect(sm).toContain('min-height: calc(22px * var(--ui-scale))');
    expect(sm).toContain('padding: 0 var(--ui-space-8)');
    const focus = ruleBody(css, '.sc-input-shell:focus-within');
    expect(focus).toContain('border-color: var(--color-accent)');
    expect(focus).toContain('box-shadow: var(--ui-focus-ring-inset)');
    expect(focus).toContain('outline: 2px solid var(--color-accent)');
    const inner = ruleBody(css, '.sc-input-shell .sc-input');
    expect(inner).toContain('border: 0');
    expect(inner).toContain('background: none');
    expect(inner).toContain('flex: 1');
    expect(inner).toContain('min-width: 0');
    const invalid = ruleBody(css, ".sc-input-shell[data-invalid='true']");
    expect(invalid).toContain('border-color: var(--color-red)');
    expect(invalid).not.toContain('background');
    const suffix = ruleBody(css, '.sc-input-suffix');
    expect(suffix).toContain('font-size: var(--ui-label)');
    expect(suffix).not.toContain('11.5px');
    const action = ruleBody(css, '.sc-input-action');
    expect(action).toContain('width: calc(18px * var(--ui-scale))');
    expect(action).toContain('height: calc(18px * var(--ui-scale))');
    expect(action).toContain('var(--radius-chip)');
    const svg = ruleBody(css, '.sc-input-action svg');
    expect(svg).toContain('width: 11px');
    expect(svg).toContain('height: 11px');
    const kbd = ruleBody(css, '.sc-input-kbd');
    expect(kbd).toContain('flex-shrink: 0');
    expect(css).toContain(
      ".sc-input-shell .sc-input[type='search']::-webkit-search-cancel-button {",
    );
    const adorn = ruleBody(css, '.sc-input-adorn');
    expect(adorn).toContain('var(--color-text-faint)');
    const adornSvg = ruleBody(css, '.sc-input-adorn svg');
    expect(adornSvg).toContain('width: 12px');
  });

  it('coins the adornment terms and documents the class-follows-root rule', () => {
    const glossary = read('GLOSSARY.md');
    expect(glossary).toContain('- **adornment** —');
    expect(glossary).toContain('- **`sc-input-shell`** —');
    const readme = read('src/ui/kit/README.md');
    expect(readme).toContain('adornment slots');
    expect(readme).toContain('class` follows the');
    const src = read('src/ui/kit/Input.tsx');
    expect(src).toContain('`class` follows the root');
  });

  it('Panel and Badge render semantic shells on shared classes', () => {
    const panel = read('src/ui/kit/Panel.tsx');
    expect(panel).toContain('class={`sc-panel');
    expect(panel).toContain('sc-panel-title');
    expect(panel).toContain('data-testid={props.testId}');
    const badge = read('src/ui/kit/Badge.tsx');
    expect(badge).toContain("'sc-badge'");
    expect(badge).toContain('sc-badge--');
    expect(badge).toContain('<span');
    const kbd = read('src/ui/kit/Kbd.tsx');
    expect(kbd).toContain('sc-kbd');
    expect(kbd).toContain('<kbd');
  });

  it('panel and badge use token rhythm, radii, and the 10px floor', () => {
    const css = read('src/index.css');
    const panel = ruleBody(css, '.sc-panel');
    expect(panel).toContain('gap: var(--ui-space-8)');
    expect(panel).toContain('padding: var(--ui-space-8)');
    expect(panel).toContain('border-radius: var(--radius-panel)');
    expect(panel).toContain('var(--color-bg-elev)');
    const badge = ruleBody(css, '.sc-badge');
    expect(badge).toContain('border-radius: var(--radius-chip)');
    expect(badge).toContain('font-size: max(10px,');
    const title = ruleBody(css, '.sc-panel-title');
    expect(title).toContain('var(--ui-label)');
    const checkFocus = ruleBody(css, ".sc-settings-check input[type='checkbox']:focus-visible");
    expect(checkFocus).toContain('outline: 2px solid var(--color-accent)');
  });
});

describe('StudioField a11y wiring', () => {
  it('generates and publishes a control id + required flag through context', () => {
    const field = read('src/ui/studio/StudioField.tsx');
    expect(field).toContain('controlId?: string');
    expect(field).toContain('required?: boolean');
    expect(field).toContain('const controlId = () => props.for ||');
    expect(field).toContain('-control`');
    expect(field).toContain('for={controlId()}');
    expect(field).toContain('controlId: controlId()');
    expect(field).toContain('required: !!props.required');
  });

  it('controls consume the generated id and forward aria-required', () => {
    const field = read('src/ui/studio/StudioField.tsx');
    const textarea = read('src/ui/studio/StudioTextarea.tsx');
    const color = read('src/ui/studio/StudioColorInput.tsx');
    expect(field).toContain('id={props.id ?? field?.controlId}');
    expect(field).toContain("aria-required={field?.required ? 'true' : undefined}");
    expect(textarea).toContain('id={props.id ?? field?.controlId}');
    expect(textarea).toContain("aria-required={field?.required ? 'true' : undefined}");
    expect(color).toContain('id={props.id ?? field?.controlId}');
    expect(color).toContain("aria-required={field?.required ? 'true' : undefined}");
  });
});

describe('ScField a11y wiring', () => {
  it('publishes context, keeps the wrapping label without auto-for, and renders hint/error ids', () => {
    const field = read('src/ui/Field.tsx');
    expect(field).toContain('export const ScFieldContext');
    expect(field).toContain('createUniqueId');
    expect(field).toMatch(/props\.for \|\| props\.id \|\| `\$\{uid\}-control`/);
    expect(field).toContain('for={props.for || undefined}');
    expect(field).toContain('class="sc-field-error"');
    expect(field).toContain('role="alert"');
    expect(read('src/ui/kit/index.ts')).toContain('ScFieldContext');
    const input = read('src/ui/kit/Input.tsx');
    expect(input).toContain('useContext(ScFieldContext)');
    expect(input).toContain('id={props.id ?? field?.controlId}');
    expect(input).toContain("aria-required={field?.required ? 'true' : undefined}");
    expect(input).toContain('aria-describedby={describedBy()}');
    const css = read('src/index.css');
    const err = ruleBody(css, '.sc-field-error');
    expect(err).toContain('color: var(--color-red)');
    expect(err).toContain('font-size: max(10px, 0.78em)');
  });
});

describe('design invariants', () => {
  it('keeps the studio surface radius on the 2/4/6 scale', () => {
    const studio = read('src/ui/studio/studio.css');
    expect(studio).not.toContain('--radius-surface: 8px');
    expect(studio).toContain('--radius-surface: var(--radius-panel)');
  });

  it('does not regress StudioCard to duplicate its selected class', () => {
    const display = read('src/ui/studio/StudioDisplay.tsx');
    expect(display).not.toContain("class={[className(), { 'is-on': !!props.selected }]}");
    expect(display).toContain('class={className()}');
  });

  it('migrated consumers use the kit entry point instead of one-off markup', () => {
    const about = read('src/ui/AboutModal.tsx');
    expect(about).toContain("from './kit'");
    expect(about).toContain('<Button variant="primary"');
    expect(about).not.toContain('class="sc-btn sc-btn-primary px-3"');

    const cloud = read('src/ui/library/CloudForm.tsx');
    expect(cloud).toContain("from '../kit'");
    expect(cloud).toContain('<Panel title="Cloud credentials">');
    expect(cloud).toContain('<Input');
    expect(cloud).not.toContain('ScField');
    expect(cloud).not.toContain('class="sc-btn');

    const git = read('src/ui/library/GitForm.tsx');
    expect(git).toContain("from '../kit'");
    expect(git).toContain('<Panel title="Git repository"');
    expect(git).toContain('<Select');
    expect(git).toContain('<Badge tone="success">');
    expect(git).not.toContain('ScField');
    expect(git).not.toContain('class="sc-btn sc-btn-primary');

    const shortcuts = read('src/ui/shortcuts/ShortcutsModal.tsx');
    expect(shortcuts).toContain("from '../kit'");
    expect(shortcuts).toContain('<Kbd>');
    expect(shortcuts).toContain('<Button variant="primary"');
    expect(shortcuts).not.toContain('<kbd class="sc-kbd">');

    const keyboard = read('src/ui/shortcuts/Settings.tsx');
    expect(keyboard).toContain("from '../kit'");
    expect(keyboard).toContain('<Kbd>');
    expect(keyboard).not.toContain('<kbd class="sc-kbd">');

    const modal = read('src/ui/Modal.tsx');
    expect(modal).toContain("from './kit/Button'");
    expect(modal).toContain('<IconButton');
    expect(modal).toContain('sc-dialog-close');

    const symbol = read('src/ui/SymbolModal.tsx');
    expect(symbol).toContain("from './kit'");
    expect(symbol).toContain('<IconButton');
  });

  it('chart scale controls use the kit Tooltip instead of CSS data-tip', () => {
    const scale = read('src/chart/ChartScaleControls.tsx');
    expect(scale).toContain("from '../ui/kit'");
    expect(scale).toContain('<Tooltip');
    expect(scale).toContain('triggerProps={{');
    expect(scale).not.toContain('data-tip=');
    const css = read('src/index.css');
    expect(css).not.toContain('.axis-chart-scale-controls button[data-tip]');
  });
});

describe('badge and tab chrome tokens', () => {
  it('keeps badge radii on the chip token', () => {
    const index = read('src/index.css');
    for (const selector of [
      '.axis-draw-badge',
      '.axis-draw-count',
      '.axis-extra-price-badge',
      '.axis-slot-badge',
      '.axis-pane-badge-chip',
    ]) {
      expect(ruleBody(index, selector), selector).toContain('border-radius: var(--radius-chip)');
    }
    const studio = read('src/ui/studio/studio.css');
    expect(ruleBody(studio, '.ax-cap')).toContain('border-radius: var(--radius-chip)');
    expect(ruleBody(studio, 'span.ax-chip,\n.ax-chip--tag')).toContain(
      'border-radius: var(--radius-chip)',
    );
    const theme = read('src/ui/theme-panel/theme-panel.css');
    expect(ruleBody(theme, '.ax-theme-preview-badge')).toContain(
      'border-radius: var(--radius-chip)',
    );
    expect(ruleBody(theme, '.ax-theme-tab-count')).toContain('border-radius: var(--radius-chip)');
    const layers = read('src/ui/layers/layers.css');
    expect(ruleBody(layers, '.ax-layers-badge')).toContain('border-radius: var(--radius-chip)');
  });

  it('keeps tab containers and triggers on the 2/4/6 ladder', () => {
    const theme = read('src/ui/theme-panel/theme-panel.css');
    expect(ruleBody(theme, '.ax-theme-tabs')).toContain('border-radius: var(--radius-panel)');
    expect(ruleBody(theme, '.ax-theme-tab')).toContain('border-radius: var(--radius-input)');
    expect(ruleBody(theme, '.ax-theme-filterbar')).toContain('border-radius: var(--radius-panel)');
    expect(ruleBody(theme, '.ax-theme-filter')).toContain('border-radius: var(--radius-input)');
    expect(ruleBody(theme, '.ax-theme-group-tab')).toContain('border-radius: var(--radius-input)');

    const library = read('src/ui/library/library.css');
    expect(ruleBody(library, '.ax-library-tabs')).toContain('border-radius: var(--radius-panel)');
    expect(ruleBody(library, '.ax-library-tab')).toContain('border-radius: var(--radius-input)');

    const onchain = read('src/ui/onchain/onchain.css');
    expect(ruleBody(onchain, '.ax-oc-tab')).toContain('border-radius: var(--radius-chip)');
    const alerts = read('src/ui/alerts/alerts.css');
    expect(ruleBody(alerts, '.ax-alerts-chip')).toContain('border-radius: var(--radius-chip)');
  });

  it('keeps compact badge and tab type at the 10px floor', () => {
    const index = read('src/index.css');
    for (const selector of [
      '.axis-extra-price-badge',
      '.axis-extra-ticker-paused-chip',
      '.axis-draw-count',
      '.axis-slot-badge',
      '.axis-pane-badge-name',
      '.axis-pane-badge-value',
      '.axis-editor-status-btn',
      '.axis-mtab',
    ]) {
      expect(ruleBody(index, selector), selector).toContain('max(10px,');
    }
    const theme = read('src/ui/theme-panel/theme-panel.css');
    expect(ruleBody(theme, '.ax-theme-tab-count')).toContain('max(10px,');
    expect(ruleBody(theme, '.ax-theme-preview-badge')).toContain('max(10px,');
  });

  it('keeps tab active states footprint-stable and focus-visible', () => {
    const research = read('src/ui/research-chrome.css');
    expect(ruleBody(research, ".ax-tables [role='tab']")).toContain('font-weight: 600');
    expect(research).not.toContain(
      ".ax-tables [role='tab'][aria-selected='true'] {\n  font-weight",
    );
    const studio = read('src/ui/studio/studio.css');
    expect(ruleBody(studio, ".ax-tab[aria-selected='true'],\n.ax-tab.is-active")).not.toContain(
      'font-weight',
    );
    expect(
      ruleBody(
        studio,
        ".ax-chip.is-on,\n.ax-chip[aria-pressed='true'],\n.ax-chip[aria-selected='true']",
      ),
    ).not.toContain('font-weight');
    const theme = read('src/ui/theme-panel/theme-panel.css');
    expect(theme).toContain('.ax-theme-tab:focus-visible');
    expect(theme).toContain('.ax-theme-filter:focus-visible');
    expect(theme).toContain('.ax-theme-group-tab:focus-visible');
  });
});

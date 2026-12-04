// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Chart Theme studio — presets, live preview, token workspace, and libraries.
 *
 * The shell owns only the tab state and the reset/save actions. Presets,
 * tokens, and libraries each subscribe to the slice they need.
 *
 * @module ui/theme-panel/ThemePanel
 */

import { Show, createSignal } from 'solid-js';
import { resetChartTheme, store } from '../../store';
import { BUILTIN_BAR_THEMES } from '../../theme';
import { Icons } from '../icons';
import { AppButton, useMicrofeedback } from '../studio';
import { BarColorLibrary, SavedThemeLibrary } from '../ThemeLibrary';
import { PresetGallery } from './PresetGallery';
import { ThemePreview } from './ThemePreview';
import { TokenWorkspace } from './TokenWorkspace';
import { activePresetName } from './theme-meta';
import './theme-panel.css';

type ThemeTab = 'design' | 'saved' | 'bars';

const TABS: { id: ThemeTab; label: string; icon: 'palette' | 'save' | 'barChart' }[] = [
  { id: 'design', label: 'Design', icon: 'palette' },
  { id: 'saved', label: 'Saved themes', icon: 'save' },
  { id: 'bars', label: 'Bar palettes', icon: 'barChart' },
];

/** Props for the theme editor: `compact` tightens spacing for the Settings embed. */
export interface ThemePanelProps {
  /** Compact spacing for Settings embed. */
  compact?: boolean;
}

/** Full chart theme studio (presets + tokens + libraries). */
export const ThemePanel = (props: ThemePanelProps): JSX.Element => {
  const [tab, setTab] = createSignal<ThemeTab>('design');
  const resetFb = useMicrofeedback({ successHoldMs: 700 });
  const presetId = () => store.chartTheme?.presetId ?? 'void-dark';
  const overrideCount = () => Object.keys(store.chartTheme?.overrides ?? {}).length;
  const base = () => ((store.chartTheme?.base ?? store.theme) === 'light' ? 'Light' : 'Dark');
  const savedCount = () => (store.savedChartThemes ?? []).length;
  const barCount = () => (store.savedBarThemes ?? []).length;
  const resetDisabled = () => overrideCount() === 0 && presetId() !== 'custom';

  const tabCount = (id: ThemeTab) => {
    if (id === 'saved') return savedCount();
    if (id === 'bars') return barCount();
    return overrideCount();
  };

  const focusSaveName = () => {
    setTab('saved');
    setTimeout(() => {
      const input = document.querySelector(
        '[data-testid="axis-theme-save-name"]',
      ) as HTMLInputElement | null;
      input?.focus();
    }, 0);
  };

  const focusTab = (id: ThemeTab) => {
    setTab(id);
    queueMicrotask(() => {
      document.getElementById(`axis-theme-tab-${id}`)?.focus();
    });
  };

  const onTabKeyDown = (e: KeyboardEvent) => {
    const ids = TABS.map((item) => item.id);
    const current = ids.indexOf(tab());
    if (current < 0) return;
    let next = current;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (current + 1) % ids.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      next = (current - 1 + ids.length) % ids.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = ids.length - 1;
    else return;
    e.preventDefault();
    const id = ids[next];
    if (id) focusTab(id);
  };

  return (
    <div
      class={`ax-theme-panel ax-theme-studio${props.compact ? ' is-compact' : ''}`}
      data-testid="axis-theme-panel"
    >
      <header class="ax-theme-hero">
        <div class="ax-theme-hero-copy">
          <p class="ax-theme-eyebrow">
            <Icons.palette size={12} /> Chart appearance
          </p>
          <h2 class="ax-theme-title">Theme studio</h2>
          <p class="ax-theme-lead">
            Tune the chart canvas, candles, scales, and the chrome accents that follow them. Every
            change paints live on the chart behind this page.
          </p>
          <div class="ax-theme-hero-meta" aria-live="polite">
            <span class="ax-chip ax-chip--tag" data-testid="axis-theme-active-preset">
              {activePresetName(presetId())}
            </span>
            <span class="ax-theme-meta-chip">
              {base() === 'Light' ? <Icons.sun size={11} /> : <Icons.moon size={11} />}
              {base()}
            </span>
            <Show when={overrideCount() > 0}>
              <span class="ax-theme-meta-chip is-accent" data-testid="axis-theme-override-count">
                {overrideCount()} override{overrideCount() === 1 ? '' : 's'}
              </span>
            </Show>
            <span class="ax-theme-meta-chip">
              {savedCount()} saved theme{savedCount() === 1 ? '' : 's'}
            </span>
          </div>
        </div>
        <div class="ax-theme-hero-actions">
          <AppButton
            design="soft"
            tone="primary"
            size="sm"
            testId="axis-theme-save-current"
            title="Save the live chart as a named theme"
            onClick={focusSaveName}
          >
            <Icons.save size={12} /> Save current
          </AppButton>
          <AppButton
            design="soft"
            tone="ghost"
            size="sm"
            testId="axis-theme-reset"
            feedback={resetFb.state()}
            title="Clear overrides and restore Void Dark or Void Light from the shell theme"
            disabled={resetDisabled()}
            onClick={() =>
              void resetFb.run(async () => {
                resetChartTheme();
              })
            }
          >
            <Icons.reset size={12} /> Reset overrides
          </AppButton>
        </div>
      </header>

      <div
        class="ax-theme-tabs"
        role="tablist"
        aria-label="Theme studio sections"
        onKeyDown={onTabKeyDown}
      >
        {TABS.map((item) => {
          const Icon = Icons[item.icon];
          const selected = () => tab() === item.id;
          return (
            <button
              type="button"
              role="tab"
              id={`axis-theme-tab-${item.id}`}
              aria-selected={selected() ? 'true' : 'false'}
              aria-controls={`axis-theme-tab-panel-${item.id}`}
              tabindex={selected() ? 0 : -1}
              class={['ax-theme-tab', { 'is-active': selected() }]}
              data-testid={`axis-theme-tab-${item.id}`}
              onClick={() => setTab(item.id)}
            >
              <Icon size={14} />
              <span>{item.label}</span>
              <span class="ax-theme-tab-count">{tabCount(item.id)}</span>
            </button>
          );
        })}
      </div>

      <Show when={tab() === 'design'}>
        <div
          class="ax-theme-design-grid"
          id="axis-theme-tab-panel-design"
          role="tabpanel"
          aria-labelledby="axis-theme-tab-design"
        >
          <div class="ax-theme-design-main">
            <PresetGallery />
            <TokenWorkspace />
          </div>
          <aside class="ax-theme-design-aside">
            <ThemePreview />
            <div class="ax-theme-aside-note">
              <Icons.check size={13} />
              <p>
                <strong>Reset group</strong> returns one surface to the preset. The per-token reset
                only appears while that token is overridden.
              </p>
            </div>
          </aside>
        </div>
      </Show>

      <Show when={tab() === 'saved'}>
        <div
          class="ax-theme-library-grid"
          id="axis-theme-tab-panel-saved"
          role="tabpanel"
          aria-labelledby="axis-theme-tab-saved"
        >
          <section class="ax-theme-card">
            <header class="ax-theme-card-head">
              <div class="ax-theme-card-copy">
                <p class="ax-theme-eyebrow">
                  <Icons.save size={12} /> Library
                </p>
                <h3 class="ax-theme-card-title">Saved themes</h3>
                <p class="ax-theme-card-lead">
                  Name the live chart colors. Each save embeds the current bar coloring and can be
                  applied or updated as a complete look.
                </p>
              </div>
              <span class="ax-theme-count-chip">
                {savedCount()} theme{savedCount() === 1 ? '' : 's'}
              </span>
            </header>
            <SavedThemeLibrary />
          </section>
          <aside class="ax-theme-design-aside">
            <ThemePreview />
          </aside>
        </div>
      </Show>

      <Show when={tab() === 'bars'}>
        <div
          class="ax-theme-library-grid"
          id="axis-theme-tab-panel-bars"
          role="tabpanel"
          aria-labelledby="axis-theme-tab-bars"
        >
          <section class="ax-theme-card">
            <header class="ax-theme-card-head">
              <div class="ax-theme-card-copy">
                <p class="ax-theme-eyebrow">
                  <Icons.barChart size={12} /> Candle library
                </p>
                <h3 class="ax-theme-card-title">Bar palettes</h3>
                <p class="ax-theme-card-lead">
                  Body, border, wick, and fill sets. Use one on the live chart, or link it into a
                  saved theme so every theme that points here stays in sync.
                </p>
              </div>
              <span class="ax-theme-count-chip">
                {barCount()} custom · {BUILTIN_BAR_THEMES.length} built-in
              </span>
            </header>
            <BarColorLibrary />
          </section>
          <aside class="ax-theme-design-aside">
            <ThemePreview />
          </aside>
        </div>
      </Show>
    </div>
  );
};

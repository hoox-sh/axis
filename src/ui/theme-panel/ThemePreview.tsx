// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Live chart + chrome preview for the Theme studio.
 *
 * `ThemeChartPreview` is shared by preset cards (compact) and the sticky
 * preview card (full). It paints the resolved token bag directly, so a token
 * edit updates the thumbnail without re-registering a Lightweight Charts host.
 *
 * @module ui/theme-panel/ThemePreview
 */

import { For, Show, createMemo } from 'solid-js';
import {
  contrastRatioHex,
  defaultChartThemeState,
  resolveTokens,
  TEXT_CONTRAST_MIN,
  type ThemeTokens,
} from '../../theme';
import { store } from '../../store';
import { Icons } from '../icons';
import { activePresetName } from './theme-meta';

const CANDLES = [
  { x: 28, open: 112, close: 84, high: 72, low: 122, up: true },
  { x: 62, open: 86, close: 100, high: 78, low: 108, up: false },
  { x: 96, open: 102, close: 76, high: 66, low: 110, up: true },
  { x: 130, open: 78, close: 90, high: 70, low: 98, up: false },
  { x: 164, open: 88, close: 62, high: 52, low: 96, up: true },
  { x: 198, open: 64, close: 82, high: 56, low: 90, up: false },
  { x: 232, open: 80, close: 54, high: 44, low: 88, up: true },
  { x: 266, open: 56, close: 70, high: 48, low: 78, up: false },
] as const;

const GRID_X = [46, 80, 114, 148, 182, 216, 250, 284] as const;
const GRID_Y = [38, 68, 98, 128] as const;
const VOLUME = [12, 7, 16, 9, 18, 8, 14, 6] as const;

/** One resolved theme painted as a miniature chart. */
export function ThemeChartPreview(props: {
  tokens: ThemeTokens;
  /** Smaller chrome for preset cards. */
  compact?: boolean;
  /** Accessible name for the full preview. */
  label?: string;
  class?: string;
}): JSX.Element {
  const token = (key: string, fallback: string) => String(props.tokens[key] ?? fallback);
  const bodyFill = () => props.tokens['bar.body_fill'] !== false;
  const borders = () => props.tokens['bar.border_visible'] !== false;
  const borderWidth = () => {
    const raw = Number(props.tokens['bar.border_width'] ?? 1);
    return Number.isFinite(raw) ? Math.max(0.5, raw) : 1;
  };

  return (
    <svg
      class={`ax-theme-chart-preview${props.class ? ` ${props.class}` : ''}`}
      viewBox="0 0 340 196"
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : 'true'}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect width="340" height="196" fill={token('chart.bg_color', '#030304')} />
      <Show when={props.tokens['grid.visible'] !== false}>
        <For each={GRID_X}>
          {(x) => (
            <line
              x1={x}
              x2={x}
              y1="12"
              y2="148"
              stroke={token('grid.vert', 'rgba(255,255,255,0.05)')}
              stroke-width="1"
            />
          )}
        </For>
        <For each={GRID_Y}>
          {(y) => (
            <line
              x1="8"
              x2="292"
              y1={y}
              y2={y}
              stroke={token('grid.horz', 'rgba(255,255,255,0.05)')}
              stroke-width="1"
            />
          )}
        </For>
      </Show>

      <For each={CANDLES}>
        {(candle) => {
          const body = () =>
            candle.up
              ? {
                  body: token('bar.up.color', '#3DDC97'),
                  border: token('bar.up.border', '#3DDC97'),
                  wick: token('bar.up.wick', '#36C286'),
                }
              : {
                  body: token('bar.down.color', '#F07178'),
                  border: token('bar.down.border', '#F07178'),
                  wick: token('bar.down.wick', '#D3646A'),
                };
          const top = () => Math.min(candle.open, candle.close);
          const height = () => Math.max(2, Math.abs(candle.open - candle.close));
          return (
            <g>
              <line
                x1={candle.x}
                x2={candle.x}
                y1={candle.high}
                y2={candle.low}
                stroke={body().wick}
                stroke-width="1"
              />
              <rect
                x={candle.x - 4}
                y={top()}
                width="8"
                height={height()}
                rx="0.5"
                fill={bodyFill() ? body().body : token('chart.bg_color', '#030304')}
                stroke={borders() ? body().border : 'none'}
                stroke-width={borderWidth()}
              />
            </g>
          );
        }}
      </For>

      <line
        x1="8"
        x2="292"
        y1="152"
        y2="152"
        stroke={token('scale.border', '#1C2230')}
        stroke-width="1"
      />
      <For each={VOLUME}>
        {(height, index) => {
          const candle = CANDLES[index()];
          if (!candle) return null;
          const color = candle.up
            ? token('volume.up', 'rgba(61,220,151,0.4)')
            : token('volume.down', 'rgba(240,113,120,0.4)');
          return <rect x={candle.x - 4} y={186 - height} width="8" height={height} fill={color} />;
        }}
      </For>

      <rect x="300" y="12" width="40" height="140" fill={token('chart.panel', '#0A0B10')} />
      <line
        x1="300"
        x2="300"
        y1="12"
        y2="152"
        stroke={token('scale.border', '#1C2230')}
        stroke-width="1"
      />
      <For each={[38, 68, 98, 128]}>
        {(y, index) => (
          <>
            <rect
              x="306"
              y={y - 3}
              width={index() % 2 === 0 ? 26 : 20}
              height="4"
              rx="1"
              fill={token('scale.text', '#9D9EA3')}
              opacity="0.8"
            />
          </>
        )}
      </For>

      <line
        x1="190"
        x2="190"
        y1="12"
        y2="152"
        stroke={token('crosshair.color', 'rgba(147,159,255,0.38)')}
        stroke-width="1"
        stroke-dasharray="3 3"
      />
      <line
        x1="8"
        x2="300"
        y1="84"
        y2="84"
        stroke={token('crosshair.color', 'rgba(147,159,255,0.38)')}
        stroke-width="1"
        stroke-dasharray="3 3"
      />
      <rect
        x="302"
        y="78"
        width="34"
        height="12"
        rx="2"
        fill={token('crosshair.label_bg', '#0C0E14')}
      />
      <text
        x="306"
        y="87"
        fill={token('scale.text', '#9D9EA3')}
        font-size="7"
        font-family="ui-monospace, monospace"
      >
        51.2K
      </text>
      <rect
        x="8"
        y="12"
        width="292"
        height="140"
        fill="none"
        stroke={token('scale.border', '#1C2230')}
        stroke-width="1"
      />
    </svg>
  );
}

const SWATCHES = [
  { key: 'ui.accent', label: 'Accent' },
  { key: 'ui.up', label: 'Up' },
  { key: 'ui.down', label: 'Down' },
  { key: 'chart.fg_color', label: 'Text' },
  { key: 'scale.border', label: 'Border' },
] as const;

/** Sticky live preview + at-a-glance stats. */
export function ThemePreview(): JSX.Element {
  const theme = createMemo(() => store.chartTheme || defaultChartThemeState());
  const tokens = createMemo(() => resolveTokens(theme()));
  const presetName = () => activePresetName(theme().presetId);
  const overrideCount = () => Object.keys(theme().overrides || {}).length;
  const contrast = createMemo(() =>
    contrastRatioHex(
      String(tokens()['chart.fg_color'] ?? ''),
      String(tokens()['chart.bg_color'] ?? ''),
    ),
  );
  const contrastLabel = () => {
    const ratio = contrast();
    return ratio == null ? '—' : `${ratio.toFixed(1)}:1`;
  };
  const contrastPass = () => {
    const ratio = contrast();
    return ratio != null && ratio >= TEXT_CONTRAST_MIN;
  };
  const token = (key: string, fallback: string) => String(tokens()[key] ?? fallback);

  return (
    <section class="ax-theme-preview-card" data-testid="axis-theme-preview">
      <header class="ax-theme-preview-head">
        <div>
          <p class="ax-theme-eyebrow">
            <Icons.palette size={12} /> Live preview
          </p>
          <h3 class="ax-theme-preview-title">The chart you are tuning</h3>
        </div>
        <span class={`ax-theme-mode ${theme().base === 'light' ? 'is-light' : 'is-dark'}`}>
          {theme().base === 'light' ? <Icons.sun size={12} /> : <Icons.moon size={12} />}
          {theme().base === 'light' ? 'Light' : 'Dark'}
        </span>
      </header>

      <div class="ax-theme-preview-stage">
        <ThemeChartPreview
          tokens={tokens()}
          label={`${presetName()} chart preview`}
          class="ax-theme-preview-chart"
        />
        <div class="ax-theme-preview-badge">
          <span class="ax-theme-preview-badge-dot" />
          {presetName()}
        </div>
      </div>

      <div
        class="ax-theme-preview-chrome"
        style={{
          background: token('chart.panel', '#0A0B10'),
          'border-color': token('scale.border', '#1C2230'),
          color: token('chart.fg_color', '#EEEEEE'),
        }}
        aria-hidden="true"
      >
        <span class="ax-theme-preview-symbol">BTCUSDT</span>
        <span class="ax-theme-preview-price">67,432.50</span>
        <span
          class="ax-theme-preview-change"
          style={{
            color: token('ui.up', '#3DDC97'),
            background: `color-mix(in srgb, ${token('ui.up', '#3DDC97')} 14%, transparent)`,
          }}
        >
          +1.24%
        </span>
        <span
          class="ax-theme-preview-action"
          style={{
            color: token('ui.accent', '#8B9CFF'),
            'border-color': `color-mix(in srgb, ${token('ui.accent', '#8B9CFF')} 40%, transparent)`,
          }}
        >
          Run
        </span>
      </div>

      <div class="ax-theme-preview-swatches" aria-hidden="true">
        <For each={SWATCHES}>
          {(swatch) => (
            <span class="ax-theme-preview-swatch" title={swatch.key}>
              <i style={{ background: token(swatch.key, 'transparent') }} />
              <span>{swatch.label}</span>
            </span>
          )}
        </For>
      </div>

      <div class="ax-theme-preview-stats">
        <div class="ax-theme-preview-stat">
          <span>Canvas contrast</span>
          <strong>{contrastLabel()}</strong>
          <em class={contrastPass() ? 'is-pass' : 'is-warn'}>{contrastPass() ? 'AA' : 'Check'}</em>
        </div>
        <div class="ax-theme-preview-stat">
          <span>Overrides</span>
          <strong>{overrideCount()}</strong>
          <em>{overrideCount() === 0 ? 'none' : overrideCount() === 1 ? 'token' : 'tokens'}</em>
        </div>
      </div>

      <p class="ax-theme-preview-pine">
        <span class="ax-mono">chart.bg_color</span>
        <span>{token('chart.bg_color', '')}</span>
        <span class="ax-mono">chart.fg_color</span>
        <span>{token('chart.fg_color', '')}</span>
      </p>
    </section>
  );
}

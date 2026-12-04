// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Shared labels, bands, and glyphs for the Theme studio.
 *
 * @module ui/theme-panel/theme-meta
 */

import type { Component } from 'solid-js';
import { COMMUNITY_PRESETS, listPresets, type ThemeGroupId, type ThemePreset } from '../../theme';
import { Icons, type IconProps } from '../icons';

/** Catalog presets in display order (brand first). */
export const PRESETS = listPresets();

const BRAND_IDS = new Set(['void-dark', 'volt', 'signal', 'void-light']);
const COMMUNITY_IDS = new Set(COMMUNITY_PRESETS.map((preset) => preset.id));

/** Collection a preset belongs to. */
export type PresetBand = 'brand' | 'boutique' | 'community';

export const PRESET_BAND_LABEL: Record<PresetBand, string> = {
  brand: 'Brand',
  boutique: 'Boutique',
  community: 'Community',
};

export function presetBand(preset: ThemePreset): PresetBand {
  if (BRAND_IDS.has(preset.id)) return 'brand';
  if (COMMUNITY_IDS.has(preset.id)) return 'community';
  return 'boutique';
}

const PRESET_BLURB: Record<string, string> = {
  'void-dark': 'The default AXIS desk — periwinkle chrome, mint and coral candles on void.',
  'void-light': 'Soft daylight chrome with forest-teal and terracotta candles.',
  volt: 'PYNE Volt — high-energy green signal on a deep navy desk.',
  signal: 'HOOX Signal — warm coral and electric mint for live tape reading.',
};

/** Marketing-safe card copy; brand packs get a real sentence, not a URL. */
export function presetDescription(preset: ThemePreset): string {
  return PRESET_BLURB[preset.id] ?? preset.description ?? preset.name;
}

/** Human label for the active preset id, including the custom-mix state. */
export function activePresetName(id: string): string {
  if (id === 'custom') return 'Custom';
  return PRESETS.find((preset) => preset.id === id)?.name ?? id;
}

/** Group glyphs for the token navigator. */
export const GROUP_ICONS: Record<ThemeGroupId, Component<IconProps>> = {
  chart: Icons.scripts,
  bar: Icons.barChart,
  grid: Icons.square,
  scale: Icons.ruler,
  crosshair: Icons.cursor,
  volume: Icons.activity,
  line: Icons.trend,
  area: Icons.layers,
  baseline: Icons.barChart,
  ui: Icons.palette,
};

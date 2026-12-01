---
type: "Code Module"
title: "src/ui/effects"
description: "UI effect manager — tuned chrome motion."
resource: "src/ui/effects"
tags: [code, effects, ui]
status: stable
generated:
  by: process:axis-okf/1
  at: 2026-12-01T23:08:12Z
sources:
  - id: tree
    resource: "src/ui/effects"
    title: "src/ui/effects"
    author: process:git
okf_lock: generated
---

# Files

* `EffectsPanel.tsx` — EffectsPanel
* `index.ts` — EffectDef, EffectParamSpec, EffectPreviewSpec, EffectTune, UI_EFFECTS_STORAGE_KEY, applyUiEffects, effectActive, effectDirty, effectEnabled, effectMs, effectParam, getEffect
* `manager.ts` — UI_EFFECTS_STORAGE_KEY, _resetUiEffectsForTests, _setReducedMotionForTests, applyUiEffects, effectActive, effectDirty, effectEnabled, effectMs, effectParam, getEffect, installUiEffects, listEffects
* `registry.ts` — BUILTIN_EFFECTS, PANEL_OPEN, WATCHLIST_TICK
* `resolve.ts` — clampEffectParam, effectCssVars, readEnabled, readParam, sanitizeTunes, tuneIsDirty
* `types.ts` — EffectDef, EffectParamSpec, EffectPreviewSpec, EffectTune

# Packages

`solid-js`

# Depends on

* [src/store](/code/src/store.md)
* [src/ui/studio](/code/src/ui/studio.md)
* [src/utils](/code/src/utils.md)

# Used by

* [src](/code/src.md)
* [src/ui](/code/src/ui.md)
* [src/ui/panels](/code/src/ui/panels.md)
* [src/ui/settings](/code/src/ui/settings.md)
* [tests](/code/tests.md)

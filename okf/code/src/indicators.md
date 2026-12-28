---
type: "Code Module"
title: "src/indicators"
description: "src/indicators contains IndicatorCard.tsx, IndicatorPanel.tsx, apply-context.ts, and 19 more files."
resource: "src/indicators"
tags: [code, indicators]
status: stable
generated:
  by: process:axis-okf/1
  at: 2026-12-28T15:44:23Z
sources:
  - id: tree
    resource: "src/indicators"
    title: "src/indicators"
    author: process:git
okf_lock: generated
---

# Files

* `IndicatorCard.tsx` — IndicatorCard
* `IndicatorPanel.tsx` — IndicatorPanel
* `apply-context.ts` — AlignedApplySeries, ResolvedRunContext, _resetNoEngineAxisWarnForTests, alignApplySeries, resolveRunContext, runHoleTimes
* `apply-drawings.ts` — DrawingsApplyContext, appliedScriptStillOnChart, applyDrawings
* `apply-live.ts` — ApplyLiveDeps, ApplyLiveOpts, LiveDataViewTipCache, LiveTipLastCells, MergeLivePlotSeriesInput, _clearLiveTipCachesForTests, applyPrecomputedChart, getLiveTipCacheGeneration, getLiveTipSeriesSnapshot, liveTipLastCells, mergeLivePlotSeriesForDataView
* `apply-mutations.ts` — ChartMutationContext, PlotsAndMarkersInput, applyChartMutations, applyPlotsAndMarkers, applyShapeMarkers, buildShapeMarkers
* `apply-overlays.ts` — OverlayBuildContext, OverlayBuildOutcome, OverlayLine, OverlayOhlc, buildOverlayPayloads, pickOverlayColor
* `apply-pane.ts` — PaneSetupContext, ensureApplyPane, releaseIndicatorPane, reserveIndicatorPane
* `apply-store.ts` — StoreUpdateContext, updateIndicatorStore
* `apply-strategy.ts` — StrategyApplyContext, StrategyMarkerPlan, applyStrategyMarkers, buildStrategyMarkerPlan
* `detach.ts` — detachIndicatorFromChart
* `engine-hole-guard.ts` — ENGINE_HOLE_HOLD_MAX, ENGINE_HOLE_HOLD_MS, ENGINE_HOLE_WARN_MS, EngineHoleHoldContext, _resetEngineHoleGuardForTests, engineHoleIdentity, engineHoleIdentityFor, engineHoleTimes, holdForEngineHole, isEngineHoleHolding, markEngineHolePainted, noteEngineHole
* `engine-hole-state.ts` — ENGINE_HOLE_HOLD_MAX, ENGINE_HOLE_HOLD_MS, ENGINE_HOLE_WARN_MS, EngineHoleIdentityInput, _resetEngineHoleGuardForTests, engineHoleIdentity, engineHoleOwner, engineHolePaintedIdentity, engineHoleTimes, isEngineHoleHolding, markEngineHolePainted, noteEngineHole
* `plot-prefs.ts` — PANEL_DISPLAY_MASK, PLOT_LINE_STYLES, PLOT_LINE_STYLE_LABELS, PlotLineStyle, PlotPrefs, effectivePlotDisplay, effectivePlotLineStyle, effectivePlotWidth, formatPlotDisplay, formatPlotDisplayCompact, hasDisplayOverride, normalizePlotLineStyle
* `reapply.ts` — REAPPLY_MAX_CONCURRENT, ReapplyChartScriptsOpts, _resetBatchRouteMemoForTests, _resetReapplyGuardForTests, listReapplicableScripts, reapplyChartScripts
* `replay-sync.ts` — _resetReplaySyncForTests, clipRunResultToPrefix, paintReplayScripts, restoreReplayScripts
* `run-cache.ts` — buildRunCacheKey, fingerprintValue, getRunCache, hashString, resetRunCache, runCacheEnabled, setRunCache, setRunCacheOptions
* `run-helpers.ts` — NormalizedRunResult, _resetRunEpochForTests, beginRunEpoch, claimRunStatus, coercePlotSample, coerceSeriesSample, currentRunEpoch, extractEngineResultTimes, extractShippedEngineTimes, formatRunError, getRunStatusEpoch, isInteractiveRunInFlight
* `run-target.ts` — EditorRunMode, countChartScriptsForEditor, editorHasChartInstance, extractScriptTitle, findChartScriptForEditor, normalizeScriptSource, pickPreferredScript, resolveScriptDisplayName, runFromEditor
* `runner.ts` — NormalizedRunResult, RunOptions, RunResult, StrategyPropsPrecedenceOpts, _resetOhlcvTimesCacheForTests, _resetRunCacheForTests, _resetRunEpochForTests, alignSeriesMapToTimes, alignSeriesToTimes, applyRollingWindow, beginRunEpoch, claimRunStatus
* `script-meta.ts` — EngineFamily, LastRunStatus, LiveRerunOn, ScriptKind, activeChartContext, cycleLiveRerunOn, detectDeclaredOverlay, detectPineVersion, detectScriptKind, engineFamily, engineFamilyLabel, formatScriptUpdatedAt
* `visibility.ts` — clearScriptChartOverlays, setScriptChartVisible, toggleScriptChartVisible

# Other files

* `scripts.css`

# Packages

`@solidjs/web`, `solid-js`

# Depends on

* [src/alerts](/code/src/alerts.md)
* [src/chart](/code/src/chart.md)
* [src/chart/v1](/code/src/chart/v1.md)
* [src/data](/code/src/data.md)
* [src/editor](/code/src/editor.md)
* [src/engine/v1](/code/src/engine/v1.md)
* [src/engines](/code/src/engines.md)
* [src/indicators/builtins](/code/src/indicators/builtins.md)
* [src/plugins](/code/src/plugins.md)
* [src/results](/code/src/results.md)
* [src/storage](/code/src/storage.md)
* [src/store](/code/src/store.md)
* [src/stores](/code/src/stores.md)
* [src/streams](/code/src/streams.md)
* [src/ui](/code/src/ui.md)
* [src/ui/panels](/code/src/ui/panels.md)
* [src/utils](/code/src/utils.md)

# Used by

* [src](/code/src.md)
* [src/chart](/code/src/chart.md)
* [src/data](/code/src/data.md)
* [src/editor](/code/src/editor.md)
* [src/engine](/code/src/engine.md)
* [src/engines](/code/src/engines.md)
* [src/indicators/builtins](/code/src/indicators/builtins.md)
* [src/mcp](/code/src/mcp.md)
* [src/results](/code/src/results.md)
* [src/storage](/code/src/storage.md)
* [src/store](/code/src/store.md)
* [src/streams](/code/src/streams.md)
* [src/ui](/code/src/ui.md)
* [src/ui/library](/code/src/ui/library.md)
* [src/ui/mobile](/code/src/ui/mobile.md)
* [src/ui/results](/code/src/ui/results.md)
* [src/ui/runtime](/code/src/ui/runtime.md)
* [src/ui/status](/code/src/ui/status.md)
* [tests](/code/tests.md)
* [tests/chart](/code/tests/chart.md)
* [tests/engine](/code/tests/engine.md)
* [tests/indicators](/code/tests/indicators.md)
* [tests/integration](/code/tests/integration.md)

# Nested

* [src/indicators/builtins](/code/src/indicators/builtins.md)

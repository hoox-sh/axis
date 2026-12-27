---
type: "Code Module"
title: "src/chart"
description: "Solid chart host — mounts PaneManager for one layout slot."
resource: "src/chart"
tags: [chart, code]
status: stable
generated:
  by: process:axis-okf/1
  at: 2026-12-27T12:14:54Z
sources:
  - id: tree
    resource: "src/chart"
    title: "src/chart"
    author: process:git
okf_lock: generated
---

# Files

* `ChartContextMenu.tsx` — ChartContextMenu
* `ChartHost.tsx` — ChartHost, ChartHostProps, applyDebugPinsToChart, getActiveDrawingLayer, getDrawingLayer, getManager, getReplayState, getVisibleBars, isReplayActive, jumpToDebugPin, setDataToChart, startReplaySession
* `ChartScaleControls.tsx` — ChartScaleControls
* `ChartWorkspace.tsx` — ChartWorkspace
* `DrawingToolbar.tsx` — DrawingToolbar
* `PyneTableHud.tsx` — PyneTableHud
* `bar-replay.ts` — REPLAY_SPEEDS, REPLAY_TICK_MS, ReplayState, createReplay, formatReplaySpeedLabel, getReplayBarsLength, getReplayState, getVisibleBars, idleReplay, isAtEnd, isAtStart, isReplayActive
* `chart-registry.ts` — ChartSlotRuntime, disposeSlotChart, getActiveDrawingLayer, getActiveManager, getActiveSlotId, getSlotBars, getSlotChartDataGen, getSlotDrawingLayer, getSlotManager, getSlotRuntime, removeSlotRuntime, setActiveDrawingLayer
* `chart-type.ts` — CHART_TYPES, ChartType, ChartTypeInfo, DEFAULT_CHART_TYPE, HaCache, HaCacheHolder, OhlcDatum, PriceSeriesDatum, ValueDatum, chartTypeInfo, createHaCacheHolder, isFinitePriceBar
* `commit-store.ts` — _resetCommitStoreForTests, commitBoundary, commitSeriesColumn, commitSeriesMap, commitStoreDebug, commitTipTime, isSealed, onCommitStoreReset, resetCommitStore, sealedWriteCount
* `compare-overlay.ts` — AlignedPair, ApplyCompareOpts, COMPARE_COLOR, COMPARE_MAIN_PCT_COLOR, COMPARE_MAIN_PCT_KEY, COMPARE_PRICE_SCALE_ID, COMPARE_SERIES_KEY, CompareMode, LinePoint, TimedClose, alignAbsolute, alignByTime
* `context-actions.ts` — CHART_SCALE_EVENT, ChartMenuEnv, dispatchChartMenu, scrollChartToLatest
* `context-menu.ts` — ChartHit, ChartMenuContext, ChartMenuKind, ChartMenuScript, ChartRegion, PaneHitBox, buildChartMenu, chartMenuLabel, classifyChartPointer, pointerPrice
* `crosshair-sync.ts`
* `drawing-layer.ts` — DrawingChangeHandler, DrawingLayer, SelectionChangeHandler, StylePrefs, ToolChangeHandler, fibPrices, fillBandRunBounds, getActiveDrawingLayer, linefillQuadCorners, plotFillsSignature, shiftDrawing
* `drawing-types.ts` — DRAWING_COLORS, Drawing, DrawingBase, DrawingKind, DrawingLineStyle, DrawingToolId, FIB_EXT_LEVELS, FIB_LEVELS, HLineDrawing, MultiPointDrawing, Point, TextDrawing
* `engine-bind.ts` — BindChartEngineResult, bindChartEngineForGeneration
* `footprint.ts` — FootprintApproxOpts, FootprintBar, FootprintRow, approximateFootprintFromOhlcv, footprintEnabled, footprintLayoutKey, footprintPaintCells, numTicksForPixelHeight, packFootprintRows, setFootprintEnabled, toggleFootprintEnabled, unpackFootprintRows
* `heavy-data.ts` — CONFLATION_BARS_THRESHOLD, HEAVY_BARS_THRESHOLD, MAX_CHART_MARKERS, VERY_HEAVY_BARS_THRESHOLD, barIndexAtTimeBinary, barIndexRangeForTimeWindow, capNewest, createRafCoalescer, heavyTimeScaleOptions, indexRangeForSortedTimes, isHeavyBarLoad, isVeryHeavyBarLoad
* `hydrate-slots.ts` — _resetHydrateSlotsForTests, hydrateEmptyChartSlots, hydrateSiblingSlots
* `keymap-actions.ts` — applyChartGrid, cancelDraft, deleteSelectedDrawing, panChartBy, resetChartZoom, selectDrawingTool, toggleCrosshair, toggleMagnet, zoomChartBy
* `label-prefs.ts` — applyLabelPrefsToChart
* `last-value-labels.ts` — lastValueNamesOn, seriesLabelTitle
* `layout-glyph.ts` — LayoutGlyphCell, layoutCells, matchingSavedLayoutName
* `layout-recipes.ts` — LAYOUT_RECIPES, LayoutRecipe, LayoutRecipeSeed, LayoutRecipeSlotSpec, MAJOR_SYMBOLS, applyLayoutRecipe, findLayoutRecipe, recipeToLayout, resolveRecipeSlots
* `layout.ts` — CHART_GRID_MODES, ChartGridMode, ChartLayoutState, ChartSlot, SavedChartLayout, createChartSlot, defaultChartLayout, findSlot, gridClassForMode, isChartGridMode, normalizeChartLayout, slotCountForMode
* `line-break-primitive.ts` — LineBreakOverlayPoint, LineBreakPrimitive, LineBreakPrimitiveOpts, MIN_DATA_HOLE_BARS, dataHoleTimes, gapAwareLineBreakPoints, lineBreakPointsSig
* `live-append.ts` — _resetSlideReplaceForTests, _setSlideReplaceScheduler, appendLiveBar
* `live-guards.ts` — badgeValueText, formatBadgeVolume, rerunHoldoffMs, shouldMarkNeedsRerun
* `manager-access.ts` — SetDataToChartOpts, applyDebugPinsToChart, applyPriceScaleDecimals, clearScriptPaneLayer, clearScriptPaneLayers, ensurePriceSeries, ensureScriptPaneLayer, getActiveDrawingLayer, getDrawingLayer, getManager, jumpToDebugPin, ohlcvPaintSig
* `onchain-events.ts` — ONCHAIN_EVENTS_SERIES_KEY, OnchainEventInput, OnchainEventMarker, applyOnchainEventMarkers, clearOnchainEventMarkers, eventsToMarkers
* `onchain-overlay.ts` — ONCHAIN_PRICE_SCALE_ID, ONCHAIN_SERIES_PREFIX, OnchainLineSpec, applyOnchainOverlays, clearOnchainOverlays
* `paint-latency.ts` — PaintLatencyStats, PaintStageStats, _resetPaintLatency, _resetPaintLatencyVisibilityHook, _setPaintLatencyScheduler, flushPaintFrame, noteIngestPublish, notePaintRequest, paintLatencySamples, paintLatencyStats, paintStageStats
* `pane-badge.ts` — mountPaneBadge, panePlotHost, refreshAllPaneBadges, refreshPaneBadge, setPaneBadgeLabel
* `pane-manager.ts` — ManagedPane, OVERLAY_OHLC_PREFIX, OverlayLineSpec, OverlayOhlcSpec, OverlayOwnerOpts, OverlayPoint, OverlayTipPeek, PaneManager, inferOverlayTitle, isFiniteOhlcBar, makeBgcolorKey, makeOverlayLineKey
* `pine-tables.ts` — CollectTablesOpts, PineTable, PineTableCell, PineTableLocation, PineTablesLocationMap, bottomPanelColumnFractions, bottomPanelHasHeightHints, buildTableGrid, cellTextAlign, cellTextVerticalAlign, collectVisiblePineTables, groupBottomTablesByOwner
* `plot-rect.ts` — ChartPlotRect, PlotRectChart, PlotRectHost, measureChartPlotRect
* `price-precision.ts` — PRICE_SCALE_DECIMALS_MAX, PRICE_SCALE_DECIMALS_MIN, PriceFormatOpts, PriceScaleDecimalsMode, clampPriceDecimals, countSignificantDecimals, cyclePriceScaleDecimalsMode, decimalsFromMagnitude, detectDecimalsFromBars, detectDecimalsFromSymbol, formatPriceWithDecimals, normalizePriceScaleDecimalsMode
* `pyne-drawings.ts` — DEFAULT_DRAWING_LIMITS, DrawingLimits, ScriptDrawing, YLOC_PAD_PX, alignDrawingTimeToBars, clampScriptDrawingTimes, clampTimeToLastBar, dedupeScriptLabelsAtSameTime, garbageCollectScriptDrawings, labelBubbleLayout, labelFontSizePx, mergeCommittedScriptDrawings
* `readiness.ts` — ChartReadinessPhase, ChartReadinessState, _resetChartReadinessForTests, beginChartReadiness, chartLiveArmedGeneration, chartReadinessSnapshot, chartReadinessStillCurrent, failChartReadiness, getChartReadiness, isChartReadinessBlocking, isChartReady, isLivePaintAllowed
* `reload.ts` — ChartReloadReason, _chartReloadCountForTests, _lastChartReloadReasonForTests, _resetChartReloadForTests, _setChartReloadRunnerForTests, requestChartReload
* `screenshot.ts` — DEFAULT_SCREENSHOT_OPTIONS, ScreenshotOptions, ScreenshotScale, ScreenshotScope, SharedChartPlan, canvasToBlob, captureScreenshot, copyBlob, copyScreenshot, downloadBlob, downloadScreenshot, loadScreenshotOptions
* `series-factory.ts` — PANE_RESIZE_LAYOUT, PLOT_PALETTE, RIGHT_PRICE_SCALE_WIDTH, SERIES_STACK_BGCOLOR, SERIES_STACK_OVERLAY, SERIES_STACK_PRICE, TV, VOID, colorWithAlpha, createAreaSeries, createBarSeries, createBaseChart
* `series-sanitize.ts` — PaintedCandleRange, clampPointsToPaintedRange, extendPaintedRange, filterValidCandleRows, looksLikeOhlcData, notePaintedCandleRange, projectToCandleAxis, rangeFromSeriesData, resetPaintedCandleRangeForTests
* `slot-live-append.ts` — appendSlotLiveBar, applyBarToSeries
* `viewport.ts` — CHART_RIGHT_OFFSET, DEFAULT_VISIBLE_BARS, LogicalSpan, capChartRightOffset, recentLogicalRange, showRecentLogicalRange, trimFutureOverhang
* `volume-profile.ts` — DEFAULT_VALUE_AREA_PCT, DEFAULT_VP_ROWS, VolumeDistribution, VolumeProfileBin, VolumeProfileOptions, VolumeProfileResult, VpBar, computeVolumeProfile, expandValueArea, formatVpPrice, formatVpVolume, priceToBinIndex

# Other files

* `chart-chrome.css`

# Packages

`@solidjs/web`, `lightweight-charts`, `solid-js`

# Depends on

* [src](/code/src.md)
* [src/alerts](/code/src/alerts.md)
* [src/chart/drawings](/code/src/chart/drawings.md)
* [src/chart/drawings/toolbar](/code/src/chart/drawings/toolbar.md)
* [src/chart/drawings/tools](/code/src/chart/drawings/tools.md)
* [src/chart/v1](/code/src/chart/v1.md)
* [src/data](/code/src/data.md)
* [src/editor](/code/src/editor.md)
* [src/engines](/code/src/engines.md)
* [src/indicators](/code/src/indicators.md)
* [src/onchain](/code/src/onchain.md)
* [src/perf](/code/src/perf.md)
* [src/plugins](/code/src/plugins.md)
* [src/results](/code/src/results.md)
* [src/sources](/code/src/sources.md)
* [src/store](/code/src/store.md)
* [src/streams](/code/src/streams.md)
* [src/theme](/code/src/theme.md)
* [src/ui](/code/src/ui.md)
* [src/ui/kit](/code/src/ui/kit.md)
* [src/ui/panels](/code/src/ui/panels.md)
* [src/ui/shortcuts](/code/src/ui/shortcuts.md)
* [src/utils](/code/src/utils.md)

# Used by

* [src](/code/src.md)
* [src/chart/drawings](/code/src/chart/drawings.md)
* [src/chart/drawings/toolbar](/code/src/chart/drawings/toolbar.md)
* [src/chart/drawings/tools](/code/src/chart/drawings/tools.md)
* [src/data](/code/src/data.md)
* [src/editor](/code/src/editor.md)
* [src/hp/workers](/code/src/hp/workers.md)
* [src/indicators](/code/src/indicators.md)
* [src/market](/code/src/market.md)
* [src/mcp](/code/src/mcp.md)
* [src/results](/code/src/results.md)
* [src/storage](/code/src/storage.md)
* [src/store](/code/src/store.md)
* [src/streams](/code/src/streams.md)
* [src/ui](/code/src/ui.md)
* [src/ui/extras](/code/src/ui/extras.md)
* [src/ui/layers](/code/src/ui/layers.md)
* [src/ui/mobile](/code/src/ui/mobile.md)
* [src/ui/results](/code/src/ui/results.md)
* [src/ui/runtime](/code/src/ui/runtime.md)
* [src/ui/settings](/code/src/ui/settings.md)
* [src/ui/shortcuts](/code/src/ui/shortcuts.md)
* [src/ui/status](/code/src/ui/status.md)
* [tests](/code/tests.md)
* [tests/engine](/code/tests/engine.md)
* [tests/indicators](/code/tests/indicators.md)

# Nested

* [src/chart/drawings](/code/src/chart/drawings.md)
* [src/chart/v1](/code/src/chart/v1.md)

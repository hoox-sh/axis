---
type: "Code Module"
title: "src/ui"
description: "src/ui contains AboutModal.tsx, AgentPanel.tsx, AlertsPanel.tsx, and 98 more files."
resource: "src/ui"
tags: [code, ui]
status: stable
generated:
  by: process:axis-okf/1
  at: 2026-12-27T12:14:54Z
sources:
  - id: tree
    resource: "src/ui"
    title: "src/ui"
    author: process:git
okf_lock: generated
---

# Files

* `AboutModal.tsx` — AboutModal, closeAboutModal, isAboutModalOpen, openAboutModal
* `AgentPanel.tsx` — AgentPanel
* `AlertsPanel.tsx` — AlertsPanel
* `BarReplayControls.tsx` — BarReplayControls, exitBarReplay, startBarReplay
* `CachedDatasetsModal.tsx` — CachedDatasetsModal, CachedDatasetsModalProps
* `ChartLayoutMenu.tsx` — ChartLayoutMenu
* `ChartSettingsPanel.tsx` — ChartSettingsPanel, ChartSettingsPanelProps
* `CommandPalette.tsx` — CommandPalette, CommandPaletteProps
* `CompareSymbolControl.tsx` — CompareSymbolControl
* `ConnectionHud.tsx` — ConnectionHud
* `ContextMenu.tsx` — ContextMenu
* `DataSourceManagerPanel.tsx` — DataSourceManagerPanel
* `DataViewPanel.tsx` — DataViewPanel
* `EditorGitBar.tsx` — EditorGitBar, EditorGitBarProps
* `EditorProblems.tsx` — EDITOR_PROBLEMS_DEFAULT_HEIGHT, EDITOR_PROBLEMS_HEIGHT_KEY, EDITOR_PROBLEMS_MIN_HEIGHT, EditorProblem, EditorProblems, EditorProblemsProps, clampProblemsHeight, countProblemsBySeverity, diagnosticsToProblems, formatProblemForCopy, formatProblemLine, formatProblemSource
* `EquityChart.tsx` — EquityChart
* `ErrorFallback.tsx` — ErrorFallback, ErrorFallbackProps, errorFallback, resolveBoundaryError
* `ErrorShareToast.tsx` — ErrorShareToast
* `Field.tsx` — ScField, ScFieldContext, ScFieldContextValue
* `FirstRunHint.tsx` — FirstRunHint
* `FootprintOverlay.tsx` — FootprintOverlay
* `HooxLoader.tsx` — HooxLoader, HooxLoaderProps
* `HooxLogo.tsx` — HooxLogo, HooxLogoPaths, HooxLogoProps, HooxLogoSize, resolveLogoSize
* `LayerPanel.tsx` — LayerPanel
* `MaintenancePage.tsx` — MaintenancePage
* `McpChip.tsx` — McpChip, McpChipProps
* `McpConnectCta.tsx` — mcpNeedsConnect
* `McpHud.tsx` — MCP_ACTIVITY_WINDOW_MS, McpHud
* `Modal.tsx` — Modal, ModalProps
* `OnChainPanel.tsx` — OnChainPanel
* `OnchainLegend.tsx` — OnchainLegend
* `PluginConfigRow.tsx` — PluginConfigRow, PluginConfigRowProps
* `Popover.tsx` — Popover, PopoverProps
* `PricePanel.tsx` — PricePanel
* `QuotePanel.tsx` — QuotePanel
* `ResizeHandle.tsx` — ResizeDirection, ResizeHandle
* `ResultsModal.tsx` — ResultsModal
* `RunSplitButton.tsx` — RunSplitButton
* `ScreenshotMenu.tsx` — ScreenshotMenu
* `ScriptLibraryPanel.tsx` — LibraryPanel, ScriptLibraryPanel, ScriptLibraryPanelProps
* `ScriptRunSelect.tsx` — ScriptRunSelect, ScriptRunSelectProps
* `ScriptSettingsModal.tsx` — ScriptSettingsModal
* `SideRays.tsx` — SideRays, SideRaysProps
* `SloganTypewriter.tsx` — SloganTypewriter, SloganTypewriterProps
* `Spinner.tsx` — Spinner, SpinnerProps
* `StatusBar.tsx` — StatusBar
* `StorageChangeDialog.tsx` — StorageChangeDialogProps, StorageChangeMode
* `StorageChangePrompt.tsx` — StorageChangePrompt
* `StrategyReport.tsx` — StrategyReport, StrategyReportProps
* `SymbolModal.tsx` — SymbolModal, SymbolModalProps
* `SystemLogs.tsx` — SystemLogs
* `TablesPanel.tsx` — TablesPanel
* `ThemeLibrary.tsx` — BarColorLibrary, SavedThemeLibrary
* `ThemePanel.tsx` — ThemePanel, ThemePanelProps
* `TimePanel.tsx` — TimePanel
* `Toasts.tsx` — Toasts
* `Topbar.tsx` — Topbar
* `TopbarField.tsx` — TopbarField, TopbarFieldProps, TopbarFieldVariant
* `UpdateBanner.tsx` — UpdateBanner
* `VenueManagerPanel.tsx` — VenueManagerPanel
* `VolumeProfileOverlay.tsx` — VolumeProfileOverlay
* `Watchlist.tsx` — Watchlist
* `WorkspaceSnapshotMenu.tsx` — WorkspaceSnapshotMenu, createLiveWorkspaceSetters
* `bar-count.ts` — formatBarCount
* `boot-errors.ts` — ReportUiErrorOpts, _resetReportThrottleForTests, formatErrorMessage, formatErrorStack, installBootErrorHandlers, reportUiError
* `chart-settings-state.ts` — chartSettingsOpen, setChartSettingsOpen, toggleChartSettings
* `clipboard.ts` — copyToClipboard
* `clock.ts` — useNow
* `command-registry.ts` — CommandActions, CommandCategory, CommandDef, CommandId, CommandSpec, DEFAULT_COMMAND_SPECS, RankedCommand, buildDefaultCommands, filterCommands, scoreCommand, scoreMatch
* `confirm-destructive.ts` — confirmDestructive
* `context-menu.ts` — ContextMenuEntry, ContextMenuItem, ContextMenuSep, clampMenuPosition
* `data-plane-notice.ts` — DATA_PLANE_DOCS_URL, DataPlaneActionId, DataPlaneNotice, classifyDataPlaneNotice, cleanStatusLine
* `datasets-open.ts` — cachedDatasetsOpen, closeCachedDatasets, openCachedDatasets
* `dismiss-on-outside.ts` — DismissOnOutsideOptions, dismissOnOutside
* `document-title.ts` — ChartTitleInput, formatChartTitle
* `editor-problems.ts` — EDITOR_PROBLEMS_DEFAULT_HEIGHT, EDITOR_PROBLEMS_HEIGHT_KEY, EDITOR_PROBLEMS_MIN_HEIGHT, EditorProblem, clampProblemsHeight, countProblemsBySeverity, diagnosticsToProblems, formatProblemForCopy, formatProblemLine, formatProblemSource, formatProblemsListForCopy, severityRank
* `error-share.ts` — AXIS_DIAGNOSTIC_VERSION, BuildDiagnosticOpts, ErrorDiagnosticPayload, ErrorShareOffer, _resetErrorShareThrottleForTests, acceptErrorShareOffer, buildErrorDiagnosticPayload, dismissErrorShareOffer, endpointHostOnly, exportErrorDiagnosticNow, isErrorShareEnabled, isSecretFieldName
* `exchange-credentials-form.ts` — EMPTY_EXCHANGE_CREDENTIAL_FORM, EXCHANGE_CREDENTIAL_VENUES, EXCHANGE_CREDENTIAL_VENUE_LABELS, ExchangeCredentialFormState, ExchangeCredentialVenue, ccxtNeedsPassword, defaultExchangeCredentialVenue, exchangeVenueLabel, isExchangeCredentialVenue, normalizeCcxtExchangeId, venueNeedsPassphrase
* `first-run.ts` — FIRST_RUN_HINT_KEY, dismissFirstRunHint, editorRunnableSource, firstRunScriptLabel, isFirstRunHintDismissed, shouldShowFirstRunHint, triggerEditorRun
* `focus-search.ts` — bindSlashToSearch
* `focus-trap.ts` — installFocusTrap, listFocusable
* `hud-model.ts` — EngTopology, ExecMode, FEED_STUCK_MS, FeedChipView, FpsChipView, HudChipId, HudInput, HudInspectorEvent, HudSnapshot, LiveArmInput, PathClass, RunClass
* `hud-snapshot.ts` — useHudSnapshot
* `icon-map.ts` — ICON_MAP, IconName, PANEL_ICON, findDuplicateIconGlyphs
* `icons.tsx` — ICON_MAP, IconProps, Icons, PANEL_ICON, findDuplicateIconGlyphs
* `live-arm.ts` — readLiveArm
* `plugin-badges-utils.ts` — CAP_META, CapKey, capabilityKeys, engineOptionLabel
* `plugin-badges.tsx` — CapKey, CapabilityBadges, capabilityKeys, engineOptionLabel
* `plugin-config.ts` — ConfigTarget, GatewayMode, _resetGatewayExchangeCache, effectiveConfig, fetchGatewayExchanges, hasConfigFields, resolvePluginFieldValue, writePluginField
* `plugin-exchanges.ts` — ExchangeList, ExchangeListState, createExchangeList
* `presentation.ts` — enterBrowserFullscreen, exitBrowserFullscreen, installPresentationControls, isBrowserFullscreen, setChartOnlyMode, setPresentationRoot, toggleBrowserFullscreen, toggleChartOnlyFullscreen, toggleChartOnlyMode
* `responsive.ts` — PHONE_MAX_WIDTH, TABLET_MAX_WIDTH, ViewportMode, isDesktopViewport, isPhoneViewport, isTabletSideDockOverlay, isTabletViewport, isTouchPointer, pointerCoarse, viewport
* `sr-announce.ts` — announce, announceError
* `symbol-picks.ts` — SYMBOL_FAVORITE_LIMIT, SYMBOL_PICKS_KEY, SYMBOL_RECENT_LIMIT, SymbolPicks, emptySymbolPicks, loadSymbolPicks, normalizePickSymbol, rememberSymbol, saveSymbolPicks, symbolPicksScope, toggleFavorite, visibleSymbolPicks
* `telemetry.ts` — classifyTransport, connDotClass, formatLatency, formatTickAge, idlePlane, latencySampleStats, pushSample, transportLabel
* `ui-scale.ts` — UI_SCALE_PRESETS, formatUiScalePct
* `use-event-listener.ts` — attachEventListener, useEventListener
* `use-fps.ts` — FpsSample, _resetFpsSampler, fpsSnapshot, useFps
* `venue-manager-signals.ts` — _resetVenueManagerSignalsForTests, applyVenueOutcomesAndNotify, closeVenueManager, disabledVenueKeys, isVenueManagerOpen, maybeAutoOpenVenueManager, openVenueManager, refreshVenueManagerSignals, setVenueEnabledAndNotify, venueManagerScope, writeVenueCheckScopeAndNotify
* `watchlist-row.ts` — bigPriceSizeClass, formatCompactVolume, rangePercent
* `watchlist-spark.ts` — SPARK_LIMIT, SPARK_MIN_INTERVAL_MS, noteSparkPrice, resetWatchlistSparks, seedSpark, sparkPath, sparkSeries

# Other files

* `motion.css`
* `research-chrome.css`
* `shell-chrome.css`

# Packages

`${item.name}`, `${name}`, `@solidjs/web`, `lucide-solid`, `solid-js`

# Depends on

* [src](/code/src.md)
* [src/alerts](/code/src/alerts.md)
* [src/chart](/code/src/chart.md)
* [src/chart/drawings](/code/src/chart/drawings.md)
* [src/data](/code/src/data.md)
* [src/editor](/code/src/editor.md)
* [src/engine](/code/src/engine.md)
* [src/engines](/code/src/engines.md)
* [src/indicators](/code/src/indicators.md)
* [src/indicators/builtins](/code/src/indicators/builtins.md)
* [src/market](/code/src/market.md)
* [src/mcp](/code/src/mcp.md)
* [src/onchain](/code/src/onchain.md)
* [src/plugins](/code/src/plugins.md)
* [src/pwa](/code/src/pwa.md)
* [src/results](/code/src/results.md)
* [src/sources](/code/src/sources.md)
* [src/storage](/code/src/storage.md)
* [src/store](/code/src/store.md)
* [src/stores](/code/src/stores.md)
* [src/streams](/code/src/streams.md)
* [src/theme](/code/src/theme.md)
* [src/ui/alerts](/code/src/ui/alerts.md)
* [src/ui/dsm](/code/src/ui/dsm.md)
* [src/ui/effects](/code/src/ui/effects.md)
* [src/ui/extras](/code/src/ui/extras.md)
* [src/ui/kit](/code/src/ui/kit.md)
* [src/ui/kit/solid](/code/src/ui/kit/solid.md)
* [src/ui/layers](/code/src/ui/layers.md)
* [src/ui/library](/code/src/ui/library.md)
* [src/ui/panels](/code/src/ui/panels.md)
* [src/ui/results](/code/src/ui/results.md)
* [src/ui/runtime](/code/src/ui/runtime.md)
* [src/ui/script-settings](/code/src/ui/script-settings.md)
* [src/ui/shortcuts](/code/src/ui/shortcuts.md)
* [src/ui/status](/code/src/ui/status.md)
* [src/ui/studio](/code/src/ui/studio.md)
* [src/ui/theme-panel](/code/src/ui/theme-panel.md)
* [src/update](/code/src/update.md)
* [src/utils](/code/src/utils.md)

# Used by

* [src](/code/src.md)
* [src/chart](/code/src/chart.md)
* [src/data](/code/src/data.md)
* [src/desktop](/code/src/desktop.md)
* [src/editor](/code/src/editor.md)
* [src/indicators](/code/src/indicators.md)
* [src/storage](/code/src/storage.md)
* [src/store](/code/src/store.md)
* [src/stories](/code/src/stories.md)
* [src/streams](/code/src/streams.md)
* [src/ui/alerts](/code/src/ui/alerts.md)
* [src/ui/debug](/code/src/ui/debug.md)
* [src/ui/dsm](/code/src/ui/dsm.md)
* [src/ui/extras](/code/src/ui/extras.md)
* [src/ui/kit](/code/src/ui/kit.md)
* [src/ui/layers](/code/src/ui/layers.md)
* [src/ui/library](/code/src/ui/library.md)
* [src/ui/mobile](/code/src/ui/mobile.md)
* [src/ui/panels](/code/src/ui/panels.md)
* [src/ui/plugins](/code/src/ui/plugins.md)
* [src/ui/results](/code/src/ui/results.md)
* [src/ui/runtime](/code/src/ui/runtime.md)
* [src/ui/settings](/code/src/ui/settings.md)
* [src/ui/shortcuts](/code/src/ui/shortcuts.md)
* [src/ui/status](/code/src/ui/status.md)
* [src/ui/studio](/code/src/ui/studio.md)
* [src/ui/theme-panel](/code/src/ui/theme-panel.md)
* [src/ui/wire](/code/src/ui/wire.md)
* [src/ui/workers](/code/src/ui/workers.md)
* [src/update](/code/src/update.md)
* [tests](/code/tests.md)

# Nested

* [src/ui/alerts](/code/src/ui/alerts.md)
* [src/ui/architecture](/code/src/ui/architecture.md)
* [src/ui/debug](/code/src/ui/debug.md)
* [src/ui/dsm](/code/src/ui/dsm.md)
* [src/ui/effects](/code/src/ui/effects.md)
* [src/ui/extras](/code/src/ui/extras.md)
* [src/ui/kit](/code/src/ui/kit.md)
* [src/ui/layers](/code/src/ui/layers.md)
* [src/ui/library](/code/src/ui/library.md)
* [src/ui/mobile](/code/src/ui/mobile.md)
* [src/ui/panels](/code/src/ui/panels.md)
* [src/ui/plugins](/code/src/ui/plugins.md)
* [src/ui/results](/code/src/ui/results.md)
* [src/ui/runtime](/code/src/ui/runtime.md)
* [src/ui/script-settings](/code/src/ui/script-settings.md)
* [src/ui/settings](/code/src/ui/settings.md)
* [src/ui/shortcuts](/code/src/ui/shortcuts.md)
* [src/ui/status](/code/src/ui/status.md)
* [src/ui/studio](/code/src/ui/studio.md)
* [src/ui/theme-panel](/code/src/ui/theme-panel.md)
* [src/ui/wire](/code/src/ui/wire.md)
* [src/ui/workers](/code/src/ui/workers.md)

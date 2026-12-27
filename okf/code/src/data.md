---
type: "Code Module"
title: "src/data"
description: "Background Data Source Manager — multi-page OHLCV backfill to a past date."
resource: "src/data"
tags: [code, data]
status: stable
generated:
  by: process:axis-okf/1
  at: 2026-12-27T12:14:54Z
sources:
  - id: tree
    resource: "src/data"
    title: "src/data"
    author: process:git
okf_lock: generated
---

# Files

* `background-catchup.ts` — BACKGROUND_CATCHUP_THROTTLE_MS, TrailingGap, WAKE_RELOAD_MIN_HIDDEN_MS, _resetBackgroundCatchupForTests, _resetBackgroundCatchupListenersForTests, _setBackgroundCatchupLastRepairForTests, detectTrailingGap, repairChartGapsAfterBackground, shouldReloadOnWake, shouldReloadOnWakeGap, startBackgroundCatchup, wakeChartReloadIfStale
* `bars-cache.ts` — BARS_CACHE_MAX, BARS_CACHE_MAX_SERIES, BarLoadWindow, BarsCacheMeta, BarsCacheRecord, BarsKeyLock, _resetBarsCacheForTests, barsCacheKey, clearAllCachedBars, clearCachedBars, countBarsForLoad, flushPendingIdbPuts
* `bars-gaps.ts` — BarGap, CoverageReport, CoverageSegment, alignDown, buildCoverageMap, expectedBarsInSpan, findBarGaps, intervalToSec, mergeGaps, validateBarCoverage
* `binance-http.ts` — BINANCE_INVERSE_REST_HOSTS, BINANCE_LINEAR_REST_HOSTS, BINANCE_REST_HOSTS, BinanceFetchOpts, BinanceRestPath, DEFAULT_MARKET_WORKER_BASE, _resetBinanceHttpWarnForTests, binanceCombinedStreamUrls, binanceKlineWsUrls, binanceTickerWsUrls, fetchBinanceJson, isBrowserCorsSafeBinanceHost
* `ccxt-session.ts` — bindCcxtSession, unbindCcxtSession
* `credentials.ts` — CREDENTIALS_MEMORY_ONLY, CredentialMeta, ExchangeCredential, activeCcxtExchange, activeCcxtGateway, ccxtCredentialId, clearCredentials, deleteCredential, getCcxtCredential, getCredential, getCredentialForVenue, hasCcxtCredential
* `data-manager-source.ts` — DATA_MANAGER_SOURCE_ID, DataManagerSelection, ResolvedCacheSeries, clearDataManagerSelection, dataManagerCacheKey, dataManagerLabel, getDataManagerSelection, resolveDataManagerBars, resolveDataManagerVenueSource, setDataManagerSelection
* `data-source-manager.ts` — DSM_MAX_BARS_PER_JOB, DSM_MAX_PAGES, DataSourceJob, DataSourceJobPhase, DataSourceJobStatus, StartBackfillOpts, _resetDataSourceManagerForTests, _waitForJob, applyCachedToChart, applyJobToChart, cancelBackfill, dataSourceManagerState
* `dataset-sinks.ts` — DatasetSink, PERSISTENCE_MODES, PersistenceMode, SinkErrorListener, _resetDatasetSinksForTests, datasetKey, flushDatasetSinks, localSink, onSinkError, remoteSink, removeDatasetFromAllSinks, sessionSink
* `dataset-store.ts` — DatasetMeta, PutResult, _drainDatasetWritesForTests, _resetDatasetStoreForTests, awaitPendingCopies, flushDatasets, getDataset, getMergePolicy, getPersistenceMode, keyFor, listMemoryDatasets, peekDataset
* `dataset-validate.ts` — ClassifyOpts, DatasetReport, GapClassification, RepairResult, RepairStats, ValidateOpts, VenueClass, classifyGaps, findClassifiedGaps, repairBars, validateDataset, venueClassForSourceCaps
* `dsm-orchestrator.ts` — DatasetFirstResult, _resetDsmOrchestratorForTests, announceDatasetPaint, chartDisplayCap, coldStartDataset, ensureDatasetComplete, paintDataset, repaintViewForTests, seedDatasetFromBars, sliceForChart, startProgressiveStream, stopProgressiveRepaint
* `engine-flush.ts` — EngineFlushResult, collectEngineSeriesKeys, flushEngineSeries, flushLocalAndEngine, knownEngineSeriesKeys
* `expand-cache.ts` — ExpandCacheResult, _flushDataManagerLiveBarForTests, canExpandFromSource, expandCachedSeriesToNow, fillBarsTowardNow, fillInternalGaps, noteDataManagerLiveBar
* `gateway.ts` — DATAFEED_DEFAULT_PORT, GatewayMode, GatewaySessionBody, gatewayBase, gatewayDeleteSession, gatewayFetch, gatewayPutSession, gatewayWs, isRemotePageOrigin, probeSidecar
* `load-symbol.ts` — _currentLoadGeneration, _resetLoadGeneration, exchangeForSource, loadSymbolData, normalizeLoadSymbol, reloadChart
* `market-worker.ts` — DEFAULT_MARKET_WORKER_BASE, resolveMarketWorkerBase
* `merge-datasets.ts` — BarConflict, CONFLICT_ABS_FLOOR, DEFAULT_CONFLICT_TOLERANCE, MergePolicy, MergeResult, barsConflict, isSortedUnique, mergeSortedSeries, mergeWithConflictPolicy
* `mexc-http.ts` — DEFAULT_MARKET_WORKER_BASE, MEXC_REST_HOSTS, MexcFetchOpts, MexcRestPath, fetchMexcJson, resolveMarketWorkerBase
* `parse-bars.ts` — barTimeToPineMs, barsForPine, normalizeBarTime, normalizeHistoricalBars, parseOhlcvFile, parseOhlcvText, repairOhlc, sanitizeBar, sanitizeStreamBar, toUnixSeconds
* `provider.ts` — DEFAULT_PROVIDER, MARKET_LABELS, ProviderAuthMode, ProviderGateway, ProviderMarket, ProviderSession, ProviderVenue, asProviderMarket, buildProviderSession, defaultSourceForStream, defaultStreamForSource, formatProviderLabel
* `signed-fetch.ts` — SignedFetchOpts, fetchSignedJson, hasSignedCreds
* `source-ids.ts` — DATA_MANAGER_SOURCE_ID
* `symbol-catalog.ts` — FALLBACK_MAJORS, SymbolCatalogResult, SymbolEntry, SymbolVenue, compactPair, filterSymbols, listQuotes, loadSymbolCatalog, resolveSymbolVenue, venueLabel
* `symbol-exchange.ts` — exchangeForSource, normalizeLoadSymbol
* `symbol-normalize.ts` — normalizeLoadSymbol
* `venue-checker.ts` — RunVenueCheckOpts, VENUE_CHECK_BUDGET_MS, VENUE_CHECK_CONCURRENCY, VENUE_CHECK_TIMEOUT_MS, VENUE_PROBE_INTERVAL, VENUE_PROBE_LIMIT, VENUE_PROBE_SYMBOL, VenueCheckResult, VenueCheckStatus, VenueCheckTarget, enumerateCheckTargets, listCheckTargets
* `venue-picker.ts` — NATIVE_VENUE_SOURCES, OTHER_VENUE_SOURCES, PINNED_CCXT, VenueGroup, VenueListFilter, VenueOption, applyVenueToken, exchangeIdFromToken, filterVenueOptions, isCcxtVenueToken, listVenueOptions, parseVenueToken
* `venue-state.ts` — DEFAULT_VENUE_CHECK_SCOPE, VENUE_MANAGER_FIRST_RUN_KEY, VENUE_MANAGER_STATE_KEY, VenueCheckScope, VenueManagerState, VenueOutcome, VenueOutcomeStatus, _resetVenueStateForTests, applyVenueOutcomes, consumeVenueManagerFirstRun, isVenueDisabled, isVenueManagerSeen
* `watchlist-daily.ts` — KlineTuple, _resetDailyCloseCacheForTests, dailyCloseDayKey, dailyCloseSourceKey, fetchDailyCloses, previousDailyCloseFromKlines, sourceSupportsDailyClose
* `watchlist-live.ts` — QuoteMuxHandle, QuoteMuxStatus, QuoteUpdate, StartWatchlistQuotesOpts, parseBinanceTickerMessage, startWatchlistQuotes
* `watchlist-tickers.ts` — WATCHLIST_INTERVALS, WATCHLIST_REFRESH_OPTIONS, WatchTicker, coinbaseProduct, fetchWatchlistTickers, okxInst, resolveQuoteSourceId, sourceSupportsRestPoll, toUsdt
* `worker-origin.ts` — DEFAULT_AXIS_WORKER_BASE, browserBlocksDirectCexRest, looksLikeOnchainWorkerEndpoint, normalizeEndpointBase

# Packages

`empty dataset`, `solid-js`, `unreadable`

# Depends on

* [src](/code/src.md)
* [src/chart](/code/src/chart.md)
* [src/data/venues](/code/src/data/venues.md)
* [src/engine](/code/src/engine.md)
* [src/engines](/code/src/engines.md)
* [src/indicators](/code/src/indicators.md)
* [src/plugins](/code/src/plugins.md)
* [src/sources](/code/src/sources.md)
* [src/storage](/code/src/storage.md)
* [src/store](/code/src/store.md)
* [src/stores](/code/src/stores.md)
* [src/streams](/code/src/streams.md)
* [src/ui](/code/src/ui.md)
* [src/utils](/code/src/utils.md)

# Used by

* [src](/code/src.md)
* [src/chart](/code/src/chart.md)
* [src/engine](/code/src/engine.md)
* [src/engines](/code/src/engines.md)
* [src/hp/workers](/code/src/hp/workers.md)
* [src/indicators](/code/src/indicators.md)
* [src/mcp](/code/src/mcp.md)
* [src/onchain](/code/src/onchain.md)
* [src/plugins](/code/src/plugins.md)
* [src/sources](/code/src/sources.md)
* [src/storage](/code/src/storage.md)
* [src/store](/code/src/store.md)
* [src/streams](/code/src/streams.md)
* [src/ui](/code/src/ui.md)
* [src/ui/architecture](/code/src/ui/architecture.md)
* [src/ui/dsm](/code/src/ui/dsm.md)
* [src/ui/extras](/code/src/ui/extras.md)
* [src/ui/mobile](/code/src/ui/mobile.md)
* [src/ui/settings](/code/src/ui/settings.md)
* [src/ui/status](/code/src/ui/status.md)
* [src/workers](/code/src/workers.md)
* [tests](/code/tests.md)
* [tests/bench](/code/tests/bench.md)
* [tests/integration](/code/tests/integration.md)

# Nested

* [src/data/venues](/code/src/data/venues.md)

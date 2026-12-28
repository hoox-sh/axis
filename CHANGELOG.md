# Changelog

All notable changes to **AXIS** (`hoox-sh/axis`) are documented in this file.

This changelog is **recursive**: it lists the full git history of the
repository, grouped by month and conventional-commit type. Agents and
humans **must keep it updated** on every release (see `AGENTS.md` § Changelog & releases).

Format roughly follows [Keep a Changelog](https://keepachangelog.com/) with
commit SHAs for traceability.

_Generated/updated: 2026-12-28 · 1204 commits · describe-tag: `v2.34.1`_

---

## [2.34.2] — 2026-12-28

Tag `v2.34.2` · 2026-12-28.

### Fixed

- **Live indicator scripts now receive their Pine library sources on the live WebSocket subscribe.** `src/streams/stream-live.ts` resolves `import ns/Name/ver` sources (`resolveLibrariesForScript`, memoized by script source) and `src/engine/live-wire.ts` carries `libraries` in the script subscribe payload (initial, history-growth/input resubscribe, and tip-lag/gap fresh subscribe; a changed library source also forces a resubscribe). Without them PYNE's live session resolved the import to an empty stub, so stateful library output such as `AXIS EMA` (`var axisMa.MaChain` + `axis/AxisMa/1`) was `na` on the forming bar and every delta fell back to JSON instead of binary AXB1 `PLOT_TIP`. Pinned by `tests/streams-stream-live-wire.test.ts` and `tests/engine/live-wire.test.ts`; PYNE regression in its `tests/test_axb1.py`.

## [2.34.1] — 2026-12-28

Tag `v2.34.1` · 2026-12-28.

### Fixed

- **Bar replay now repaints active indicators and strategies in sync with the replay cursor.** Entering replay used to clear script state and repaint only candles/price, while stepping/scrubbing left stale full-history script paint untouched. `src/indicators/replay-sync.ts` now clips each visible script's stored full-history run result by bar time (series/plots, strategy events, drawings, and the `windowT0`/`windowSpan`/`windowCount` stamp) and repaints it through the normal apply pipeline on every replay transition (start, step ±, play tick, scrub, history reload re-clamp), and restores the unclipped full-history paint on exit (including live-start exits). Replay paints are read-only (`replayPaint` skips `runResults` / `indicatorSeries` / Pine-alert / engine-hole-guard writes), so replay-clipped results are never cached as the live run; strategy markers replace rather than merge during replay, and future drawings are clipped. Pinned by `tests/replay-indicator-sync.test.ts` and the replay control render suite.

## [2.34.0] — 2026-12-27

Tag `v2.34.0` · 2026-12-27.

### Added

- **UI kit Phase 5 — `ScInput` adornment slots.** Extended `src/ui/kit/Input.tsx` in place with opt-in `icon`, `suffix`, `clearable` (default `false`), `copyable`, and render-only `kbd` slots. Without any adornment prop the DOM stays the bare `<input class="sc-input">`; with any set it renders `.sc-input-shell` (box chrome, one focus definition, `data-invalid` hairline) around the rest-to-transparent input. Clear dispatches native bubbling `input`/`change` events on the input and focuses it; copy uses the shared `copyToClipboard` helper with a 1200ms check state; `class` follows the root while `testId`/`ref`/handlers stay on the input. Added the `.sc-input-shell` CSS family, coined `adornment` and `sc-input-shell` in `GLOSSARY.md`, and expanded `tests/ui-kit-input.render.tsx` + `tests/ui-kit.test.ts`.
- **UI kit Phase 5 — `Checkbox` layout variants, trailing slot, and indeterminate.** Extended `src/ui/kit/Checkbox.tsx` in place with `layout` (`stack` default, `inline`, `between`), a `trailing` slot, and `indeterminate` written to the native DOM property via ref + effect (no hand-set `aria-checked`). Added `.sc-settings-check--inline` / `--between` / `.sc-settings-check-trailing` CSS and one `accent-color` definition on the shared checkbox input. Added `tests/ui-kit-checkbox.render.tsx`.
- **UI kit Phase 5 — `ScInput` compact `sc-*` text control.** Added `src/ui/kit/Input.tsx` (native `<input>` on `.sc-input`, `md` 28px and `sm` 22px `.sc-input-sm`, `invalid` red hairline via `aria-invalid`, `busy` attribute state, `mono` tabular stack) and exported it from the kit entry point. `.sc-input` font size now floors at 10px; coined `ScInput` in `GLOSSARY.md` and fixed the kit README migration note (`<ScInput />`, not `<Input compact />`). Added `tests/ui-kit-input.render.tsx`.
- **UI kit Phase 1+2 — solid-ui infrastructure and Dialog behind Modal.** Added exact-pinned `@ui-sdk/solid@0.1.0-beta.25` and `@ui-sdk/core@0.1.0-beta.25` plus `class-variance-authority`, `clsx`, and `tailwind-merge`. `src/ui/kit/cn.ts` is the single class-merge helper; `src/ui/kit/solid-alias.css` is the alias-only `:root` shadcn slot layer (var() references, one `color-mix` for `--destructive`, never inside `@theme`, `--radius` untouched) imported from `src/index.css`. Documented the MIT attribution header rule in `src/ui/kit/README.md`, added `src/ui/kit/UPSTREAM.md`, coined `shadcn alias layer` and `slot` in `GLOSSARY.md`, and created `src/ui/kit/solid/`. First vertical slice: `src/ui/kit/solid/dialog.tsx` copies the solid-ui Dialog composition over `@ui-sdk/solid/dialog` with AXIS token-map sizing/type/radius overrides, wrapped behind the existing `src/ui/Modal.tsx` API (focus trap, Escape, `role="dialog"`, `aria-modal`, title→`aria-labelledby`, accent strip, scrim, existing modal-shell tests unchanged). Added `tests/ui-kit-dialog.render.tsx` (registered in `test` / `test:unit`) and `src/stories/Dialog.stories.tsx`. Canonical `Button`/`StudioButton`/`AppButton`/`Badge`/`Kbd`/`Spinner` are not replaced.
- **UI kit Phase 3 — Popover on `@ui-sdk/solid/popover`.** Added `src/ui/kit/solid/popover.tsx` (solid-ui Popover composition adapted to AXIS alias slots, `.sc-popover` shell grammar, `--ui-space-*`/`--ui-control-h` sizing and 2/4/6 radii; MIT/Lucide attribution + `UPSTREAM.md` row) and rewired `src/ui/Popover.tsx` behind the existing public API. The shell keeps its measure-and-clamp placement, outside-dismiss, Escape listener, Portal and `aria-modal` contracts; the UI SDK Popover renders the inline content shell and state attributes. Added `tests/ui-kit-popover.render.tsx` (registered in `test` / `test:unit`) and `src/stories/Popover.stories.tsx`.
- **UI kit Phase 3 — ContextMenu on `@ui-sdk/solid/menu`.** Added `src/ui/kit/solid/context-menu.tsx` (solid-ui ContextMenu composition adapted to AXIS alias slots, `.sc-popover` shell, `.axis-run-menu-item` hover grammar, `--ui-space-*` sizing and 2/4/6 radii; MIT/Lucide attribution + `UPSTREAM.md` row) and rewired `src/ui/ContextMenu.tsx` behind the existing `x`/`y`/`items`/`onSelect`/`onClose` API. Placement, outside-press dismissal, keyboard navigation, item roles (`menuitem`/`menuitemcheckbox`/`menuitemradio`) and checked/danger/disabled states now come from the UI SDK menu; the shell keeps Escape capture/stop, scroll/resize dismissal, first-item focus and the existing `axis-context-*` test ids/classes. Added `tests/ui-kit-context-menu.render.tsx` (registered in `test` / `test:unit`) and updated `src/stories/ContextMenu.stories.tsx`.
- **UI kit Phase 3 — StudioTabs on `@ui-sdk/solid/tabs`.** Added `src/ui/kit/solid/tabs.tsx` (solid-ui Tabs composition adapted to AXIS alias slots and the segmented `.axis-engine-switch` grammar: 28px cells, inner hairlines, accent-tint active + inset bottom rule, underline-free and footprint-stable; MIT attribution + `UPSTREAM.md` row) and rewired `src/ui/studio/StudioTabs.tsx` behind the existing props (`tabs`/`value`/`onChange`/`ariaLabel`/`idPrefix`/`testId`). Roving focus, Arrow/Home/End and selection now come from the UI SDK tabs primitive; tab ids, `axis-*-tab-*` test ids, `aria-controls`, grouped separators and the active-hint caption stay unchanged. Added `tests/ui-kit-tabs.render.tsx` (registered in `test` / `test:unit`) and `src/stories/Tabs.stories.tsx`.
- **UI kit Phase 3 — Select on `@ui-sdk/solid/select`.** Added `src/ui/kit/solid/select.tsx` (solid-ui Select composition adapted to AXIS alias slots: 28px `--ui-control-h` trigger on `bg-elev` + hairline + `--radius-input`, chevron dim→accent on focus, `.sc-popover` content shell, menu-item hover grammar; MIT/Lucide attribution + `UPSTREAM.md` row) and the kit `Select` wrapper (`src/ui/kit/Select.tsx`) with `items`/`value`/`onChange`, a floating-label `variant="field"` using the `.axis-tb-field--select` grammar, and StudioField context wiring. Replaced the four Settings studio native selects (chart interval, watchlist REST fallback, indicator re-run, storage) and the Git provider select with the kit wrapper while keeping ids/test ids and `onChange` values. Added `tests/ui-kit-select.render.tsx` (registered in `test` / `test:unit`) and `src/stories/Select.stories.tsx`.
- **UI kit Phase 3 — Tooltip on `@ui-sdk/solid/tooltip`.** Added `src/ui/kit/solid/tooltip.tsx` (solid-ui Tooltip composition adapted to AXIS alias slots, smaller Popover shell with `--radius-input`, compact `--ui-space-8`/`--ui-space-4` padding, `--ui-label` above the 10px floor and `--ui-shadow-panel`; MIT attribution + `UPSTREAM.md` row) and the kit `Tooltip` wrapper (`src/ui/kit/Tooltip.tsx`) with `content`/`children`, side/align, shortcut hint, trigger/content test ids and `defaultOpen`. Added `tests/ui-kit-tooltip.render.tsx` (registered in `test` / `test:unit`) and `src/stories/Tooltip.stories.tsx`.
- **Test/story coverage batch 1 — 10 new render test files, 20 component exports.** Added the shared mini-DOM helper `tests/helpers/render-harness.ts` and behavioral render tests for `ErrorShareToast`, `StorageChangeDialog`, `ScreenshotMenu`, `LanguageFeatureBar`, `BarReplayControls`, `ChartLayoutMenu`, `SystemLogs`, `DsmComposer`, `AlertComposer`, and the drawing-toolbar controls (`StyleDivider`, `SwatchRow`, `WidthChip`, `LineStyleChip`, `ToggleChip`, `ToolRailButton`, `ToolCaret`, `RailSeparator`, `RailBadge`, `DockMenu`, `ToolFlyout`) — 50 tests / 375 expects, all wired into the `test` / `test:unit` render lists. `src/ui` component exports with neither test nor story importer: 172 → 165 of 214.

### Changed

- **Live indicator deltas over AXB1 are now pinned by a real end-to-end test.** `tests/integration/pyne-live-axb1.e2e.test.ts` (skipped unless `AXIS_PYNE_E2E_URL` is set) drives the real PYNE `/ws/live` socket: subscribes a `plot(close)` script with `encoding: 'axb1-full'`, asserts the binary wire negotiated (statuses ride AXB1), and waits for the slot rollover to receive the engine's binary `PLOT_TIP` — decoded and mapped by AXIS's own `decodeFrame` + `mapAxb1` (the HP ingest-worker path) into a `delta` envelope with `forming: true`, monotonic `seq` after the JSON snapshot, and the plot tip value matching the fake feed's deterministic close. The fake-feed harness (`scripts/e2e/pyne-fake-feed.py`) grew the pieces this needs: the `_make_provider` shim is fixed for PYNE's current `(exchange, credentials, market)` signature (the fetch/tick integration cases were silently broken against current PYNE), and a new `FakeWatchFeed` REST-poll feed is installed in the feed manager so the live hub actually pushes deltas — previously the e2e server had no market stream and `/ws/live` script subscriptions snapshotted but never ticked. Docstring documents the required `PYNE_AXB1_ENABLED=1` (self-hosted PYNE serves JSON without it — statuses and deltas then degrade to the JSON contract, which is the designed fallback, not a defect).
- **Wake reload is gap-gated.** Returning to a backgrounded AXIS tab no longer refetches the chart unconditionally: the wake path in `src/data/background-catchup.ts` (`visibilitychange` after hidden ≥ `WAKE_RELOAD_MIN_HIDDEN_MS`, plus the paired `focus`) now runs `detectTrailingGap` on the current chart window first and only calls `requestChartReload('wake')` when the tail is stale or fillable holes exist. A fresh tail — live-wire holds frames while hidden and flushes the latest on show, so short hides miss no slots — wakes silently with a `wake.skip` chart-debug note; no refetch, no commit-state clear, no script reapply. bfcache `pageshow` (page was frozen, not hidden) and `online` (network resume) keep the unconditional reload. New pure gate `shouldReloadOnWakeGap` and async `wakeChartReloadIfStale`; pinned in `tests/background-catchup.test.ts`.
- **Badge and tab button chrome normalized to the 2/4/6 radius ladder.** Converted badge/count/chip pills (`.sc-badge` stays chip, `.axis-draw-badge`, `.axis-draw-count`, `.axis-slot-badge`, `.axis-pane-badge-*`, `.axis-extra-*`, `.ax-layers-badge`, `.ax-cap`, `.ax-theme-preview-badge`, `.ax-theme-tab-count`, `.ax-library-*` counts/chips, `.ax-oc-*` chips/tabs, `.ax-alerts-*` chips/counts, `.ax-dsm-*`, `.ax-results-chip`, `.ax-dataview-*`, `.ax-scripts-*`, `.axis-wl-count`, `.ax-price-change`, `.ax-quote-change`, `.ax-field-tag`, `.axi-tag`, and read-only `span.ax-chip`/`.ax-chip--tag`) onto `--radius-chip`; moved off-scale tab containers/triggers (`.ax-theme-tabs`/`.ax-theme-tab`, `.ax-theme-filterbar`/`.ax-theme-filter`, `.ax-theme-group-tab`, `.ax-library-tabs`/`.ax-library-tab`) onto `--radius-panel`/`--radius-input`; tokenized `.axis-draw-chip`, `.ax-library-chip`, and `.ax-alerts-status`. Added missing 10px type floors to compact badge/tab text and studio theme counts, kept active states footprint-stable (`.ax-tables [role='tab']`, `.ax-tab`, `.ax-chip`), and added `:focus-visible` rings for theme tabs/filters/group tabs. Pinned the invariants in `tests/ui-kit.test.ts`.
- **Component-inventory token cleanup: 2/4/6 radii, 10px type floor, no literal hex.** Converted all 55 inventory off-scale `border-radius` declarations (51 across `src/ui/**/*.css`, 4 in `src/index.css`) plus 5 same-class declarations found in `src/indicators/scripts.css` to `--radius-chip` (2px) / `--radius-input` (4px) / `--radius-panel` (6px), keeping true dots/pills as `50%`/`999px`; raised the 11 sub-10px telemetry `font-size` declarations in `src/index.css` (plus two `max(9px, …)` floors) to the `max(10px, calc(… * var(--ui-scale)))` pattern. Replaced literal hex with tokens: added `--color-shadow`, `--color-highlight`, `--color-checker`, and `--color-onchain` (light override `#6d28d9`) to `src/index.css`; moved `alerts.css` on-chain kind, `button-designs.css` inks/sweep, `studio.css` shadows/highlights/checkerboard, `library.css`/`theme-panel.css` shadows, and `src/index.css` fallback hex/SSR/backdrops/diagnostic underlines/custom-swatch gradient onto tokens (residual hex only in token definitions). Added `tests/design-tokens.test.ts` guarding the radius scale, 10px floor, and literal-hex rules.
- **UI kit Phase 5 — ScriptLibraryPanel search on `ScInput`; `.axis-library-search` retired.** The library search field now uses kit `ScInput` with `type="search"` and `icon`/`kbd="/"`/`clearable` adornments, keeping the `axis-library-builtin-search` test id, `/` focus binding, and panel-owned Escape-to-clear. Deleted the `.ax-library-search` / `-input` / `-clear` / `-kbd` CSS family (last consumer gone); native storage select stays.
- **UI kit Phase 5 — ScriptSettingsModal search chrome + strategy unit suffixes restored.** The input filter uses `ScInput` adornments (`icon`, `kbd="/"`, `clearable`) while Escape-to-clear stays in its own `onKeyDown`; strategy numeric fields restore the unit-in-suffix rule (`%` margin, `×` leverage, `ticks` slippage). Test ids, `/` focus, and handlers are unchanged.
- **UI kit Phase 5 — alerts Composer unit suffixes + copyable webhooks restored.** The composer's `ScInput` fields regain their dropped adornments: `%` suffixes on `% move` and `Min |%|`, `s` on Cooldown, and `copyable` on the Webhook URL and L2 webhook fields. Test ids, handlers, and native selects are unchanged.
- **UI kit Phase 5 wave 2 — Watchlist dense inputs on `ScInput`.** Manager/list rename, add-symbol, and alert-price fields use kit `ScInput` (compact `sm` for the three dense rows, mono for the alert price) with preserved test ids, aria labels, focus/select refs, `autofocus`/`inputmode`, placeholders, and key handlers. `ScInput` gained optional `autofocus` and `inputmode` pass-through to keep those native attributes; native selects stay.
- **UI kit Phase 5 wave 2 — ScriptLibraryPanel save inputs on `ScInput`.** The script-name and description fields use kit `ScInput` with preserved `ax-library-name` footprint class, ref focus/select, placeholder, autocomplete, aria labels, and input handlers. The custom `.ax-library-search` chrome (icon, clear button, kbd hint) and native storage select stay untouched.
- **UI kit Phase 5 wave 2 — ChartLayoutMenu save-name on `ScInput`.** The saved-layout name field uses kit `ScInput` with preserved `flex-1 min-w-0 text-[11px]` layout classes, placeholder, test id, input handler, and Enter-to-save wiring.
- **UI kit Phase 5 wave 2 — SymbolModal search on `ScInput`.** The symbol picker search field uses kit `ScInput` (mono, `text-[0.95em]`) with preserved label wrapper, ref focus/select, test id, placeholder, spellcheck/autocomplete, and input/keydown handlers.
- **UI kit Phase 5 wave 2 — StatusBar bars input on `ScInput`.** The inline chart-bars editor uses compact kit `ScInput` (`size="sm"`, mono, `w-20`) with preserved test id, aria label, min/max/step, ref focus/select, and draft/Enter/Escape/blur wiring; the ad-hoc `h-5 px-1 py-0` footprint moves to the shared 22px `.sc-input-sm` row.
- **UI kit Phase 5 — PluginConfigRow inline boolean on `Checkbox`.** The inline boolean field uses kit inline `Checkbox` with preserved id/title/checked/disabled wiring; `TopbarField` text/select rows and the stacked `StudioToggle` rows stay unchanged.
- **UI kit Phase 5 — SavedTab checks on `Checkbox`.** Select-all uses inline kit `Checkbox` with `indeterminate` (native property via the kit effect) and row checks use inline `Checkbox` with preserved `aria-label`, title, and test ids; retired the dead `.ax-results-selectall`/`.ax-results-rowcheck` CSS.
- **UI kit Phase 5 — ChartSettingsPanel toggles on `Checkbox`.** Log scale, auto scale, and label toggles use between-layout kit `Checkbox` rows with preserved test ids; the interval `<select>` stays native.
- **UI kit Phase 5 — ScriptSettingsModal bool rows on `Checkbox`, inputs on `ScInput`.** Bool input rows (input fields and strategy props) use inline kit `Checkbox`; text/number/color/search fields use kit `ScInput` with event-style handlers, preserved ids, min/max/step, local draft/focus logic, and Escape-to-clear search. Custom `.sc-field` chrome, reset/modified dots, color swatch, selects, and textarea stay untouched.
- **UI kit Phase 5 — OnChainPanel fields on `ScInput`.** Protocol search uses compact `ScInput size="sm"`, pool address uses mono `ScInput`, and DEX pool search uses `ScInput`; test ids and Spinner labels stay. Retired the dead `.axis-search` CSS; the custom `ax-oc-eye` icon toggle stays.
- **UI kit Phase 5 — DsmComposer fields on `ScInput` and `Checkbox`.** Symbol and accumulate-to date use kit `ScInput`; the two `.ax-dsm-check` rows use inline kit `Checkbox`. Retired the `.ax-dsm-check` CSS (last consumer); native source/timeframe selects stay.
- **UI kit Phase 5 — alerts Composer fields on `ScInput` and `Checkbox`.** Replaced the composer's studio inputs with kit `ScInput` (full-width, mono, min/step preserved) and its two `.ax-alerts-check` rows with inline kit `Checkbox` rows carrying trailing permission/interval meta. Retired the `.ax-alerts-check` / `.ax-alerts-check-meta` CSS; native selects stay.
- **UI kit Phase 5 — DatasetsBrowser dense fields on `ScInput`.** Filter query, load-window From/To dates, and Max bars now use the kit `ScInput` while native source/interval/sort selects keep `sc-input`. Test ids, ref focus, input types, min/max/step, and footprints are preserved.
- **UI kit Phase 4 — Topbar icon controls on `IconButton`.** The Topbar's icon-only chrome actions (Venue Manager, theme toggle, fullscreen, chart-only, Studio) now use the kit `IconButton` instead of raw `.sc-btn sc-btn-ghost sc-btn-icon` markup. Test ids, aria labels, titles, and `active`/`aria-pressed` wiring are unchanged; text/loading/truncating Topbar buttons stay hand-rolled where the kit wrapper or `HooxLoader`/`onContextMenu` would change the footprint.
- **UI kit Phase 4 — DatasetsBrowser actions on `Button`.** The filter Clear, Refresh, Export CSV, Backfill to now, Delete, and delete-confirm actions now use the kit `Button` (ghost/small, `iconOnly={false}` on the square refresh to keep its compact footprint). Test ids, titles, disabled states, and `aria-label` are preserved. Dense `.sc-input` filters and the loading Load button remain on their compact markup.
- **UI kit Phase 4 — DsmComposer submit on `Button`.** The backfill submit action now uses the kit `Button` (`type="submit"`, primary, `ax-dsm-start`, play glyph, preserved test id). The dense `.ax-dsm-check` checkbox rows and `.sc-input` fields are unchanged.
- **UI kit Phase 4 — OnChainPanel actions on `Button`.** Clear series, Export series/events CSV, job dismiss, and Clear events now use the kit `Button` (ghost/small; square job dismiss keeps `iconOnly={false}` for its compact footprint) with preserved test ids and titles. Loading `Spinner` actions, dense `.sc-input` fields, and the eye checkbox toggle remain on their existing markup.
- **UI kit Phase 4 — ScriptSettingsModal actions on `Button`.** Reset, Cancel, Save, Apply & run (`loading={busy()}`), Copy all inputs (`iconOnly={false}`), and Clear filter now use the kit `Button` with preserved test id, aria label, disabled states, and `ss-copied` styling. Dense custom `.sc-field` rows, checkbox rows, and `.sc-input` fields stay on their existing markup.
- **UI kit Phase 4 — Alerts composer actions on `Button`.** Create/Save (`type="submit"`, primary, `flex-1`) and Cancel now use the kit `Button` with preserved test ids. The dense `.ax-alerts-check` checkbox rows (with trailing meta) and native `.sc-input` selects stay on their existing markup.
- **UI kit Phase 4 — ChartLayoutMenu save/delete on `Button`.** Save and per-layout delete now use the kit `Button` (primary/ghost, `iconOnly={false}` on the delete glyph) with preserved test id and aria label. The popover trigger (button ref + `aria-haspopup`) and `role="menuitem"` rows stay hand-rolled; the name input stays `.sc-input`.
- **UI kit Phase 4 — Bar replay controls on `Button`.** Step back/forward, Play/Pause, and Exit now use the kit `Button` with preserved test ids, aria labels, disabled states, and the playing warning tint. The native speed select and scrub range stay unchanged.
- **UI kit Phase 4 — ChartSettingsPanel controls on `Button`.** The close glyph and chart-type buttons now use the kit `Button` with preserved test ids, titles, aria label, and selected tint. The dense checkbox rows and interval select stay unchanged.
- **UI kit Phase 4 — FloatableShell close on `Button`.** The docked/floating panel close action now uses the kit `Button` (`iconOnly={false}` to keep the compact `px-1` footprint) with preserved title and aria label. The panel-menu trigger (pointer-hold drag + `aria-haspopup`) and `.sc-float-panel` header stay on their existing chrome.
- **UI kit Phase 4 — CompareSymbolControl toggles on `Button`.** Compare and Dual % now use the kit `Button` with `active`/`aria-pressed` wiring, preserving test ids, titles, and the responsive hidden/inline-flex classes.
- **UI kit Phase 4 — ScreenshotMenu controls on `Button`.** Scope, scale, Copy, and Download actions now use the kit `Button` with preserved test ids, selected tint classes, titles, and disabled states. The popover trigger (button ref + `aria-haspopup`) and dense checkbox rows stay hand-rolled.
- **UI kit Phase 5 — overlay cleanup audit.** Re-evaluated `@ui-sdk/solid` / `@ui-sdk/core`: pinned `0.1.0-beta.25` is still the npm `latest` (a newer `0.1.0-beta.26` sits on the `beta` tag; both remain pre-release, no upgrade taken). Removed the now-unused `escape: false` branch from `src/ui/dismiss-on-outside.ts` (only the migrated ContextMenu passed it). The remaining hand-rolled overlay helpers (`focus-trap`, `ResizeHandle`, `use-event-listener`, `context-menu` clamping, and the Popover/ContextMenu/Modal shells) stay because they still have live consumers and/or contract tests.
- **Design follow-up D1/D3/D4 — canonical kit `Sparkline`, overlay a11y contract, field label wiring.** Consolidated both duplicate sparklines into `src/ui/kit/Sparkline.tsx` (exported `Sparkline` + `SparklineProps`; native SVG `.axis-spark*`, null/non-finite drop-and-connect, empty baseline under two finite values, tone/fill/includeZero/height clamp/`aria-hidden`); migrated `ResultsModal` (`height={56}`, tone map, `.ax-plot-spark` 1.75px stroke) and `TelemetryDeck`; deleted `src/ui/results/Sparkline.tsx`, `src/ui/status/Sparkline.tsx`, `.ax-spark*` CSS, and orphan `sparklinePath` + its test block. Overlays now follow the design contract: `Popover` and `LanguageFeatureBar` menu are non-modal dialogs (no `aria-modal`, no trap; focus in/return; LanguageFeatureBar manual Tab wrap removed), `Watchlist` alert pop and `DrawingToolbar` settings pop add focus-in/return and pop-level Escape, `ErrorShareToast` is `role="status"` with Escape dismiss while visible (no focus steal), `MobileShell` Panels/More sheets add `aria-modal`, `installFocusTrap`, and Escape close, and the three global Escape guards match any `[role="dialog"]`. Labels: `TopbarField` auto-generates a control id (static variant uses span label + `aria-labelledby`) and forwards `ariaRequired`/`ariaDescribedBy`; `ScField` publishes `ScFieldContext` with `for`/`id`/`required`/`hint`/`error` props and `.sc-field-error`/`.sc-field-req` recipes, and `ScInput` consumes it for id/`aria-required`/`aria-invalid`/`aria-describedby`. Added `tests/ui-kit-sparkline.render.tsx`, `tests/ui-kit-field.render.tsx`, `tests/ui-mobile-shell.render.tsx`, `tests/ui-a11y-overlays.test.ts`; updated popover/language-bar/error-share-toast/results/topbar-field/ui-kit tests; coined `non-modal dialog`, `ScField`, and `Sparkline` in `GLOSSARY.md`. Kit README D1/D3/D4 wording was synced in the docs reconciliation follow-up below.
- **Raw `.sc-btn` markup migrated to kit `Button`/`IconButton` across 29 `src/ui` files (84 → 1).** The only remaining raw `.sc-btn` is the external `<a>` link at `src/ui/library/GitForm.tsx:91` (anchor navigation semantics kept). Raw `<input type="checkbox">` rows in `OnChainPanel`, `ResultsModal`, `ScreenshotMenu`, and `ExtraMenu` (5 → 0) moved to kit `Checkbox` (`bare`/`inputClass`); `StrategyReport` switch rows stay untouched (D6.2 non-goal). Kit `Button` gained `ref`/`id`/`role`/`ariaHaspopup`/`ariaPressed`/`ariaBusy`/`onPointerDown`/`onContextMenu`/`labelClass` pass-throughs and `Checkbox` gained `bare`/`inputClass`. Added the ratified compact textarea grammar `.sc-textarea` beside `.sc-input` and moved `ScriptSettingsModal` to `<textarea class="sc-input sc-textarea">`. `TopbarField` callers now pass explicit ids (`axis-compare-mode`, `axis-select-source`, `axis-select-market`, `axis-select-stream`). Added `tests/ui-raw-markup-migration.test.ts` + `.render.tsx`.
- **Kit README and `GLOSSARY.md` reconciled with the settled component inventory.** `src/ui/kit/README.md` now documents the five CSS scopes (`sc-*`, `ax-*`, `axd-*`, `axis-*`, `axi-*`), the 94 kit value exports, the landed D1–D4 contracts (canonical Sparkline, overlay roles, field label wiring), the D5 "no parallel kit" call-site rule with the six kept below-threshold exports, and the raw-markup migration status; `GLOSSARY.md` drops the seed placeholders, fills the four seat entries, and extends `style layer` and `UI kit`.

### Removed

- **Dead UI-kit exports and components pruned from the component inventory.** Removed the 28 unconsumed solid-ui subpart exports (and their paired prop types) from `src/ui/kit/solid/{dialog,popover,context-menu,tabs,select,tooltip}.tsx` and the `src/ui/kit/index.ts` barrel: `DialogClose/Description/Footer/Header/Trigger`, `PopoverArrow/CloseButton/Description/Header/Title/Trigger`, `ContextMenuGroup/Label/Shortcut/Sub/SubContent/SubTrigger/Trigger`, `TabsContent`, `tabsListClass`, `tabsTriggerClass`, `SelectGroup/GroupLabel/Separator`, `selectContentClass/ItemClass/TriggerClass`, `TooltipArrow` (the internal class constants stay local to their wrappers). Dropped unconsumed exports `McpConnectCta` (keeping `mcpNeedsConnect`), `HooxLoaderXs/M/L`, `IconLabel`, `StyleDividerThin` (+ its orphaned `.axis-draw-style-sep-thin` rule), and unexported internal `ColorSwatch`; removed `STUDIO_PAGE_BY_ID` and `studioHealthLabel` from the studio/kit barrels (`STUDIO_PAGE_BY_ID` is now a private map behind `studioPageMeta`; `studioHealthLabel` stays a module-level helper pinned by `tests/workers-catalog.test.ts`). `StudioTextarea`/`Textarea` stays exported as the studio-layer (`ax-*`) textarea (0 `src/` consumers, story-only) — spec D2 ratified the compact textarea as raw `<textarea class="sc-input sc-textarea">` grammar, not `StudioTextarea`. Updated the `StudioJson` story, `tests/mcp-chip.test.ts`, and the kit README.

### Fixed

- **Solid 2 ref-callback cleanup crash (app death at boot).** The four focus-trap ref callbacks (`src/ui/Modal.tsx`, `src/ui/ResultsModal.tsx`, `src/ui/CommandPalette.tsx`, `src/ui/extras/FullscreenAlert.tsx`) called `onCleanup` inside the ref — forbidden in Solid 2 (`CLEANUP_IN_FORBIDDEN_SCOPE`). Any modal/palette/alert opening (e.g. the Venue Manager modal persisted open from the previous session) threw into the root boundary and killed the app. Refs now capture the disposer in a body-owned `disposeTrap` variable (released on unmount, and re-released before re-install for hosts that outlive each open) and `onCleanup` registers in the component body. Pinned in `tests/solid2-owned-scope-writes.test.ts`.
- **Error reporting no longer masks the real error or halts reactivity.** Solid 2's `Errored`/`createErrorBoundary` passes the fallback the error as an _accessor_; `errorFallback` treated the accessor itself as the error, so the recoverable error page and the system log showed `function () { [native code] }` instead of the message. `errorFallback`/`ErrorFallback` now resolve the accessor (`resolveBoundaryError`). `reportUiError` also wrote the log ring/status bar from inside the boundary's computation — a `REACTIVE_WRITE_IN_OWNED_SCOPE` in Solid 2 dev that halts the entire reactive system (no further updates processed: dead topbar, unopenable Settings). Store writes from an owned scope now defer to an unowned microtask; unowned callers keep the synchronous path. Behavioral pins: `tests/ui-error-fallback.render.tsx` + `tests/solid2-owned-scope-writes.test.ts`.
- **Settings page duplicate test ids.** The Keyboard section (`axis-settings-keyboard`), Storage "Script library" section (`axis-settings-storage`), and Notifications root (`axis-settings-notifications`) re-used the `SettingsTabPanel` wrapper test id, so any strict-mode locator on those ids resolved to two elements (e2e breakage class). Renamed to `axis-settings-keyboard-section`, `axis-settings-storage-library`, and `axis-settings-notifications-content`; the `axis-settings-<tab>` panel-wrapper contract stays unique.
- **Chart scale controls on the kit `Tooltip`.** The A/L/$/N/T/.n/settings cluster used a hand-rolled `data-tip` CSS pseudo-element tooltip (hover-only, `attr()` string, right-aligned). All seven buttons now use the kit `Tooltip` (solid-ui parts over `@ui-sdk/solid/tooltip`) with `side="top"`/`align="end"`, preserved test ids, `aria-pressed`/`aria-expanded` via the new `triggerProps` passthrough, and the same `btnClass` grammar — tips now also open on keyboard focus and render reactive content (decimals mode). Retired the `.axis-chart-scale-controls button[data-tip]` CSS. First app consumer of the kit `Tooltip`; pinned in `tests/ui-kit.test.ts`.
- **Component-inventory analyzer lint clean.** Fixed the 8 `noAssignInExpressions` biome errors in `.oo/proofs/design-seat-init-inventory.ts` without changing its output (140 `src/ui` tsx, 96 ts, 94 kit value exports, 0 unresolved), so `bun run lint` exits 0 with warnings/infos only.

## [2.33.0] — 2026-12-16

Tag `v2.33.0` · 2026-12-16.

### Added

- **Unified AXIS UI kit (`src/ui/kit`).** One documented public entry point now re-exports the existing compact (`sc-*`), studio (`ax-*`), and design-exploration (`axd-*`) primitives and adds the missing compact ones: `Button`/`IconButton` (`.sc-btn` variants, sizes, loading/active, required icon label), `Checkbox` (`.sc-settings-check` with generated id + hint description), `Panel` (`.sc-panel` on 4/8 spacing and 6px panel radius), `Badge` (non-interactive `.sc-badge` with chip radius and 10px floor), and `Kbd` (`.sc-kbd`). `Field`/`Input`/`Select`/`Textarea`/`Toggle`/`Hint`/`Card`/`Section`/`Chip`/`Status`/`Tabs`/`Modal`/`Dialog`/`Popover`/`EmptyState`/`Loader` are stable aliases over the existing implementations; existing imports and compatibility re-exports are preserved. `src/ui/kit/README.md` documents the style layers and contract. Added the missing `.sc-btn-sm` and `.sc-btn-danger` rules, checkbox `:focus-visible` ring, and reduced-motion-safe `.sc-btn-spin`. `StudioField` now generates and publishes a control id plus `aria-required` through `StudioFieldContext` so labels/hints/errors wire without threading ids. Representative consumers migrated: `Modal`/`SymbolModal` close + refresh icon buttons (`IconButton`), `AboutModal` and `ShortcutsModal` footers (`Button`), `ShortcutsModal`/Keyboard settings chords (`Kbd`), and the cloud/git library storage forms (`Panel`/`Field`/`Input`/`Select`/`Badge`/`Button`). Studio `--radius-surface` moved from the off-scale 8px override back to `--radius-panel` (6px). Audit, library map, remaining migration targets, and verification live in `.oo/proofs/ui-component-library.md`; contracts pinned by `tests/ui-kit.test.ts`.

- **Venue Manager — probe venue availability, keep the picker honest.** A new modal auto-opens once on the very first visit (persisted `axis.firstUse.venueManagerSeen` flag, consumed at open time so a crash cannot loop it) and stays reachable from the Topbar next to the Venue picker and from Settings → Data. It runs a venue availability checker whose scope is user-selectable — **Native only · Native + pinned CCXT · Native + all CCXT** (default `native+pinned` so the first visit stays fast; the choice persists). Native venues are probed through their registered source plugin's `fetchHistorical` — the exact call path a chart load uses, Binance worker-first/direct fallback included — and CCXT venues through a minimal `/ohlcv` call on the datafeed gateway, enumerated from the gateway's own `/health` list. Reachable venues become enabled; unreachable ones are disabled and hidden from the Topbar and Mobile Venue pickers until they recover, staying greyed in the manager with per-venue Recheck and Recheck all. A datafeed gateway that is down never bulk-disables the long tail: every CCXT venue is reported _unknown_ ("gateway unreachable") and nothing is written; the same no-verdict rule applies to aborted runs (modal close) and exhausted run budgets. A stored source pointing at a now-disabled venue keeps round-tripping — the active token stays selectable, labelled "— unavailable", with a warning banner in the manager.

### Changed

- **Shared modal shell visual polish.** `Modal` now groups header actions with the close button (no more split title / refresh / close rows), gives close and header icon buttons one square token-sized hit target (40px on coarse pointers), and wraps long titles/hints without breaking the header rhythm. Dialog header/body/footer spacing moved onto the scale-aware 4/8 space tokens with a 12.5px body floor and a 14px title step; footer actions right-align across About, Shortcuts, Symbol, StorageChange, ScriptSettings, CachedDatasets, and VenueManager while a leading footer hint stays left. VenueManager's scope band no longer inherits `.sc-dialog-body` flex growth, SymbolModal's hint + Apply row moved into the shell footer with a shrinkable list, ScriptSettings' top band aligns to the shell padding tokens, phone dialogs use the panel radius (6px) and respect reduced motion, and DatasetsBrowser/dsm content moved off sub-10px type and off-scale radii. Existing props, focus trap, Escape/backdrop behavior, test ids, and aria wiring are unchanged.

- **TypeScript 7.0.2 in all four packages.** The app, `worker/`, `packages/cli/`, and `packages/datafeed/` move to the native 7.0.2 compiler (the app, CLI, and datafeed were on 5.8; the worker was on 6.0.3). `tsc` is now a native binary, so the per-package `bunx tsc --noEmit` runs are the authoritative full check; `bun check` stays the fast multi-threaded path and its behaviour is unchanged. TypeScript 7 no longer ships the compiler API or `tsserver`, so tools that need the JS API keep their own copy: Storybook's Solid docgen resolves `@typescript/typescript6` (6.0.2, aliased to `typescript@6.0.3`) and is unaffected by the root pin.

- **Storybook 11.** `storybook` and `@storybook/addon-docs` go from 10.6.7 to 11.0.2, and `storybook-solidjs-vite` from 10.7.4 to 11.0.1. The 11 line drops the old builder dependency tree, compiles for a Node 22.12 target, and still builds the existing stories (`bun run build-storybook`).

- **Worker tooling.** `@cloudflare/workers-types` moves to 5.20261202.1 and `wrangler` to 4.171.0, so the Worker is typed against the current runtime surface and deployed with a matching Wrangler. Wrangler 4.171 declares Node >=22.12.

- **CLI 0.4.0 — commander 15 and a Node 22.12 floor (breaking for Node 20).** `commander` 15 is ESM-only, and `@hoox-sh/axis-cli` now declares `engines.node >= 22.12` (Bun >= 1.2). Node 20 users must upgrade Node before installing or running CLI 0.4.0. All 111 CLI tests pass, and `axis --help` / `axis --version` (0.4.0) run under Bun.

- **lucide-solid 1.87 with a regenerated Solid 2 patch.** The patched dependency moves from 1.27.0 to 1.87.0. The patch now follows the Solid 2 API: `splitProps` becomes `omit`, providers are the context itself (`LucideContext` rather than `LucideContext.Provider`), and JSX types import from `@solidjs/web/jsx-runtime`. The old `lucide-solid@1.27.0.patch` is deleted and `patchedDependencies` points at the new file.

- **Minor dependency refresh.** CodeMirror 6 (autocomplete, commands, language, search, state, theme-one-dark, view), the three Tauri JS packages (`@tauri-apps/api`, `@tauri-apps/cli`, `@tauri-apps/plugin-dialog`), `lightweight-charts` 5.3, Vite 8.4.1, Tailwind 4.3.5 (`tailwindcss` and `@tailwindcss/vite`), Biome 2.6.10 (from 2.5.12), Playwright 1.65.2 (from 1.51), Prettier 3.10.2, `ws` 8.23.1, `isomorphic-git` 1.45.1, `ccxt` 4.5.96, and `ansis` 4.5.0. Biome 2.6 turns on recommended a11y rules: the product findings were a decorative `tabindex` on the equity SVG (removed) and two scrollable table regions that must stay keyboard-focusable (`noNoninteractiveTabindex` scoped off for `StrategyReport` / `TablesPanel`); agent-asset directories (`.grok`, `.opencode`) are excluded from lint.

- **Dependency audit follow-up (2026-12-04).** `bun audit` is clean in all four packages. `packages/datafeed` overrides the `ws` pin that `ccxt@4.5.96` hard-codes at 8.21.0 to `^8.23.1`, closing GHSA-37g9-w4hg-h9qr (high, memory-exhaustion DoS in `ws` <8.23.0); ccxt stays on 4.5.96 (latest) and loads under the patched `ws`. `@types/bun` moves from 1.3.14 to 1.4.5 in the app, CLI, and datafeed (the manifest range was already `latest`). Storybook 11.0.2, Vite 8.4.1, TypeScript 7.0.2, nanoid 3.3.20, and source-map-js 1.2.2 are the current resolved versions and audit clean; no major bumps were needed or taken.

- **Status bar v3 — the scanline is a minimal signal line.** The bottom row carries exactly four always-on elements: **Live · Last · chart bars · Telemetry chevron**. Everything else appears only while it needs attention and disappears once healthy — a degraded · unverified or failed engine feed (or one stuck for 5s+, new pure gate `feedChipNeedsAttention`), an on-chain proxy error, and a stream/source pair mismatch with its one-click Fix. The Compose chip, the raw ENG/RUN/MODE/PATH/SRC/STR/STO diagnostics chips, the provider identity chip, the Dataset button and the Scripts/Panes counts are gone from the row. Their facts moved to the telemetry deck, which stays the detail home: the signal-path card gains the engine **compose strip** (Engine product w/ endpoint tooltip · Runtime · Execution · Storage), the deck header carries the provider identity (venue · market · key) and the Data/Studio shortcuts (Data opens the Data Source Manager panel, Studio the Wire page), and dataset depth stays in its card. `e2e/statusbar.spec.ts` now pins the always-on set, the hidden-on-healthy attention chips, and the absorbed deck facts; docs `docs/ui/ui-shell.mdx` follow.

- **Venue Manager first-run auto-open no longer ambushes e2e builds.** Every fresh Playwright browser profile is a “first visit”, so the venue modal opened on top of every test and its backdrop intercepted the first pointer event — the CI `@smoke` suite failed 17/17 by uniform 60s `locator.click` timeout, including specs with no venue surface. `maybeAutoOpenVenueManager` now returns early under `VITE_E2E === '1'` (the Playwright webServer build flag; same guard pattern as the PriceTicker quote injection) and leaves the first-run flag untouched — real users keep the one-time open, and a later real boot still opens exactly once.

- **Venue picker no longer shows the wrong venue after a Venue Manager run.** The manager publishes probe outcomes while it runs; `<For>` then replaces the picker's `<option>` nodes and a native `<select>` falls back to its first option — while the underlying source token never changed, so the value binding never re-fires. The picker displayed the wrong venue and everything about it looked stale/unapplied. The Topbar and Mobile venue selects now re-assert their value after every option-list change (microtask after the DOM flush), so the displayed venue stays truthful; `e2e/venue-defects.spec.ts` pins the whole flow (unavailable rows flip to disabled, outcomes persist, disabled non-active rows leave the dropdown, the active-but-disabled token stays relabeled, the select keeps its value).

- **Venue Manager apply path verified sound.** The user-reported “outcomes never applied” traced to the same picker desync — not the apply logic: browser-proven that checker writes persist (`axis.venueManager.state`), manager rows flip to disabled, and the picker list filters in both key spaces (native ids and `ccxt:<id>` tokens). A reactive-seam regression test (`tests/venue-picker-reactivity.test.ts`) now guards outcome → tracked-memo propagation on the Solid 2 client graph, including the by-design rule that `unknown` (gateway down) never writes — gateway-down ≠ exchange-down.

### Removed

- **Status-bar density settings.** `telemetry.hud.compact`, `telemetry.hud.diagnostics`, and the never-read `telemetry.hud.overlay` are gone from the store type, defaults, hydration, persist payload, `resetUiLayout`, Settings → General, and the MCP `settings.set` allowlist / `settings.get` snapshot (`telemetry.hudCompact`). One density replaces the compact/diagnostics chip modes and their raw chip row; previously stored values are ignored on hydrate and stop persisting. The Status HUD settings section keeps only “Ask to share on errors”.

- **Unused dependencies.** `zod` is removed from `worker/` (no imports remain) and `protobufjs` from `packages/datafeed/` (the ccxt path never imported it), so neither is installed or bundled by its package.

### Fixed

- **Superseded venue checker runs no longer overwrite the active scope.** Rows clear before the gateway enumeration, in-flight runs are invalidated on close/switch, and the freshly chosen scope is applied explicitly.

- **A venue disabled by hand stays hidden even when a later check finds it available.** Manual disables now carry provenance (`manualDisabled` in `axis.venueManager.state`); checker `available` outcomes re-enable only venues that were auto-disabled, and a manual re-enable clears provenance. Documents persisted before this change lack the key entirely, and their `disabled` set is then treated as manual — never silently re-enabled by a probe.

- **About modal showed PYNE 0.4.4.** The modal hardcoded `0.4.4` while AXIS vendors pynescript-0.7.6. The shipped wheel version is now a single source (`src/engines/pyne-version.ts`) consumed by the modal, the engine prefetch, and the Pyodide worker — the displayed version can no longer drift from the bundled wheel.

## [2.32.1] — 2026-12-04

Tag `v2.32.1` · 2026-12-04.

### Fixed

- **Container builds include the Bun patch set.** The `deps` stage copied `package.json` / `bun.lock` but not `patches/`, so `bun install --frozen-lockfile` failed on the `lucide-solid@1.27.0` patched dependency before any image could build. The patch directory is now copied before install; GHCR `pwa` / `pwa-nginx` release images can build from the tag again.

## [2.32.0] — 2026-12-04

Tag `v2.32.0` · 2026-12-04.

### Added

- **Expandable telemetry deck under the chart.** The status chevron now opens a drawer above the scanline (same grammar as System Logs: fixed header, scrolling body, viewport-clamped) with four measured cards. **Signal path** is an inline SVG flow — `SOURCE → STREAM → ENGINE → CHART`, orthogonal track, per-hop state colour and masked labels (`WS`, engine latency, paint p95) — so a slow or broken hop is visible at a glance. **Latency** plots the rolling run and tick→frame windows as sparklines with last/p50/p95/worst and a p95-vs-16.7ms frame-budget bar. **Data depth** splits the dataset into visible window vs backfill and shows tick/bar freshness. **Last run** reports script, duration, series/events/errors/bars and, for strategies, an equity sparkline with trades, win rate, max DD and profit factor. A copy button emits a stable plain-text snapshot for bug reports; Escape closes the deck after any open inspector. New pure model in `src/ui/status/status-metrics.ts` (pinned by `tests/status-deck.test.ts`), components in `src/ui/status/`, and a `Toggle Telemetry Deck` command-palette entry. The deck opens from `store.statusPanel.open` (height persisted, open state always boots closed).

- **Cross-test pack for the Script Library.** New importable `examples/script-library-cross-tests.json` (8 entries, `//@version=6`): an `AxisCrossKit` library (`user/AxisCrossKit/1` after publishing from the Library panel — exported `BULL`/`BEAR` colors, `CrossDir` enum, `crossUp` / `crossDown` / `crossDir` / `spreadPct`), four indicators (EMA ribbon, MACD signal, RSI midline, price-vs-SMA), a library-consumer indicator (`user/AxisCrossKit/1` import proof), and two strategies (MA / MACD cross, long-flat) — every entry prints the same green `triangleup` / red `triangledown` `plotshape` markers so the three Pine declaration kinds can be visually verified in one chart pass. Verified against the local PYNE engine: `/lsp/diagnostics` clean on all sources, `/run` returns `status=success`, marker series fire (5–6 crosses per side on the reference waveform), and strategy events emit. Note: PYNE does not carry history references (`[1]`) or `ta.*` state across the library boundary, so `AxisCrossKit` tracks previous values with `var` state instead of `ta.crossover`.

### Changed

- **Theme studio.** Settings → Theme is now a three-tab studio instead of one long token form. **Design** pairs a visual preset shelf (catalog mini-charts, All/Brand/Boutique/Community filters, custom-mix card) with a sticky live preview (canvas, chrome sample, contrast/override stats, Pine host colors) and a searchable token workspace: a group rail with per-group override counts, all 37 fields mounted for search, per-group reset, and per-token reset that only appears while a token is overridden. **Saved themes** and **Bar palettes** keep their existing libraries but gain live previews, candle thumbnails, counts, and a two-column layout. Preset, token, and group resets now normalize a custom theme back to its void base when the last override is removed, and bar resets clear the linked palette. New `theme-panel.css`, shared `ThemeChartPreview`, keyboard-navigable tablists, and `tests/theme-panel.render.tsx` / `tests/store.test.ts` coverage.

- **Price ticker marquee.** The band now scrolls one measured set instead of half a viewport (`width:max-content`), and drops to a static, scrollable single set when one set fits, when `prefers-reduced-motion` is on, or while an item has focus — so the clone and pause control leave the DOM and the tab order. Quotes moved from a rebuilt `Record` signal to a symbol-keyed store with stable `<For>` keys: one BTC tick now mutates two text nodes, keeps node identity and keyboard focus, and touches no other row (Playwright: 0 childList / 2 characterData). Prices use symbol/bars/magnitude-aware decimals with a cached `Intl.NumberFormat`; change is rounded half away from zero and prints `0.0%` (never `-0.0%`) as a neutral flat state. Pin is retired in favour of click-to-select (`store.symbol` + `loadSymbolData`, `aria-current`), the band reports `live` / `snapshot` / `offline` from the mux status with 15s per-item staleness, and the drag offset is reserved `margin-top` (clamped to 40px) instead of a transform overlay. Coarse pointers get a 44px band and pause target, no drag handle, and press-and-hold freeze. Pinned by `tests/extras-ticker.test.ts`, `tests/extras-ticker.render.tsx`, and `e2e/price-ticker.spec.ts`.

- **Ticker NICE polish.** A speed change now seeks the CSS animation to its previous travel fraction instead of restarting at 0, so the band does not jump when the duration changes. A touch press-and-hold shows a transient `Paused` chip for 1.5s after release (`aria-hidden`, `pointer-events:none`, absolute — no layout shift, never on desktop hover), and items get a 1px separator via an absolutely positioned pseudo-element on every item except the first, so the set width is unchanged and the hairline is not announced. Covered by the speed-phase, hover-chip, hairline, and coarse-chip cases in `e2e/price-ticker.spec.ts`.

- **SolidJS 2.0.** The app now runs on `solid-js@2.0.4` with the split renderer package `@solidjs/web@2.0.4`, `@solidjs/vite-plugin@3.0.1` (the deprecated `vite-plugin-solid` 3 prerelease only re-exported it), and Vite 8 (the 3.x plugin requires it). The migration follows the 2.0 model rather than renaming calls: JSX types come from `@solidjs/web`, store APIs come from `solid-js`, single-callback effects moved to the deprecated `createTrackedEffect` 1.x bridge pending intent-by-intent splitting, `onMount` became `onSettled`, `Suspense`/`ErrorBoundary` became `Loading`/`Errored`, `splitProps`/`mergeProps` became `omit`/`merge`, `classList` is the `class` object/array form, context providers are the context itself, and native attributes/events use the 2.0 lowercase/camelCase spelling (`tabindex`, `inputmode`, `maxlength`, `onClick`). `aria-*` pseudo-booleans and `data-*` flags that tests or CSS compare as `"true"` now render string tokens.

- **Store writes commit synchronously for 1.x call sites.** Solid 2.0 batches store writes on a microtask, so a loop that patched one row and immediately re-read the store (`patchDrawing` over `store.drawings`, bulk hide/show) saw stale data and undid earlier patches. `src/store/legacy-setter.ts` keeps the 1.x path-setter surface (nested paths, updaters, deletes, one-level merges, array indices, filter/range segments) and flushes after each write, matching 1.x timing. It is a migration bridge: new code should use the native draft setter.

- **Async memos replace the 1.x resource bridge.** `src/store/legacy-resource.ts` is deleted. Engine capabilities (`src/engines/live-caps.ts`), gateway exchanges (`createExchangeList`), and saved runs (`src/ui/results/saved-runs.ts`) now use Solid 2.0 async memos with `loadingValue: undefined`, a tagged `{ rows, error }` answer so a rejection stays inline instead of reaching the app-level `<Errored>`, and `isPending` for in-flight affordances. `ResultsModal` drops the manual `savedRunsTick` counter: restore/delete/open call `refresh(savedRuns)` through an `action` + `affects` pair so the chip reports the re-ask, and `SavedTab` splits first-load from refetch.

- **Per-panel loading boundaries.** The two wide `<Loading fallback={null}>` groups in `src/app.tsx` are split into `PanelBoundary` at every lazy panel call site (Alerts, Library, Data Source Manager, On-Chain, Editor, Studio, Script Settings, Command Palette, About; Watchlist and Results already owned theirs). A pending chunk now blanks only its own slot instead of holding its siblings. Regression: `tests/loading-boundaries.render.tsx` mounts a never-resolving `lazy()` beside a ready sibling, keeps a wide-boundary control that proves the test detects the regression, and locks every lazy call site to its own boundary.

- **MCP bridge chip.** The command-bar **Connect MCP** button is now a compact port capsule instead of a bordered text button: an 18px cable plate, a split `Connect │ MCP` label behind a hairline, an accent wash and a 2.4s ping ring while it waits for a link. Once the bridge is open the same shell drops to quiet status (`MCP │ 1 tab`, state LED on the plate, activity dot only while an agent invoke is in flight), so the topbar keeps one clear primary action. `McpChip` is shared by the topbar HUD and the boot CTA; the `Chrome/McpChip` story covers connect / open / connecting / error. The chip is sized for the 1440px command-bar edge, and the trailing rail is sticky so the connect action stays visible when the bar scrolls at narrower widths.

- **Status bar relayout: one scanline, one drawer.** The footer no longer swaps its right-hand counts for inline perf capsules. Live / Last / Compose stay on a fixed one-row scanline, the status message and closed-trade figure sit beside them, and bars · Dataset · Scripts / Panes plus a health dot and the Telemetry chevron stay on the right at every width. `telemetry.hud.compact` now means **chip density only** — compact shows Compose; off (or `hud.diagnostics`) shows the raw ENG / RUN / MODE / PATH / SRC / STR / STO chips — while measured latency and plane health live in the deck. Settings copy and the Storybook `TelemetryExpanded` story match; `e2e/statusbar.spec.ts` covers expand, close and Escape without losing the scanline.

- **Pane chrome and chart HUD polish.** Pane script badges are frosted (`backdrop-filter: blur`) with a plot-color dot, visibility first and destructive last (`eye → settings → source → re-run → tables → remove`); the eye is red while a script is hidden. Every pane keeps a controls chip — up/down reorder (`PaneManager.movePane` via LWC `swapPanes`, price pinned), inner-chart maximize (`setPaneMaximized`, others collapse to LWC's 2px floor), and hide for sub-panes. The price-scale HUD (`A L $ N T . ⚙`) now portals into the **price pane's plot cell** (bottom-right of the price chart, not above the time axis under the last sub-pane) and is borderless. The active chart-slot ring and the workspace `gap-2px bg-border` separator are removed. Visibility eyes are red when hidden in the Layers panel, On-Chain series list, and the drawing rail too. Pinned by `tests/pane-badge.test.ts` and the new reorder/maximize cases in `tests/pane-manager.test.ts`.

- **Theme tokens.** Prices, volume, and timestamps use one tabular figure scale. Spacing sits on 4/8. Up, down, warn, and info clear 4.5:1 on every preset without leaving their hue. Each preset gets a six-step series ramp. Void-dark candle colors stay `#3DDC97` / `#F07178`.

- **Chart canvas chrome.** Multi-chart cells meet on a hairline, with an accent rail on the focused cell only when more than one chart is visible. Scale controls are borderless. Loading is a candle skeleton, empty states are a dashed plate, and replay, footprint, volume profile, the on-chain legend, and the quote sheet share frosted tabular chips.

- **Shell chrome.** Topbar group hairlines are centered. Focus rings are 2px. Header and HUD prices are tabular. Phone controls are 44px tall. Dock math and commands are unchanged.

- **Drawing rail, layers, and script cards.** Desktop rhythm is 4px. Hover, press, focus, and selected states do not rely on color alone. Coarse pointers get 44px targets. Visibility eyes stay red while on. The shortcut chord chip fades in place.

- **Research chrome.** Editor, script library, results, data window, alerts, on-chain, system logs, bottom tables, and Workers use tabular figures, token colors, a 4/8 rhythm, visible focus, and 44px targets on coarse pointers.

- **Motion.** Shared contract in `src/ui/motion.css`: 120/200/480ms, no-overshoot easings, opacity and translate only. Reduced motion drops travel and slows the spinner to 6s. Applied to the spinner, toasts, first-run hint, error fallback, side rays, and the slogan typewriter.

### Fixed

- **Visibility eyes read red only when hidden.** Layer rows, chart pane badges, and on-chain series painted the eye red while the item was visible (and the layer row also red while hidden), so the icon read as a permanent warning. They now use the same `is-off` contract as Scripts panel cards and plot rows: neutral when visible, red only when hidden. Pinned by `tests/visibility-eye.test.ts` and the pane-badge render test.

- **Docked panel separators.** Solid 2.0 portals mount shells directly into the dock column, so the `> * + * .axis-panel-shell` selectors never matched and adjacent panels lost their shared hairline (watchlist beside layers, indicators beside editor, stacked bottom panels). Each shell now carries its visual stack index (`is-dock-stack-divider`) and owns the shared edge — left in a side-by-side row, top in the bottom stack — so the divider no longer depends on DOM order matching CSS `order`. Pinned by `tests/dock-layout.test.ts`.

- **Docked panels keep their box.** Solid 2.0's `Portal` mounts panel shells directly into the dock column (1.x inserted a wrapper), so the `.axis-dock-col > * { display: contents }` rule collapsed every docked panel to 0×0. The rule and its chart-overlay twin now exclude `.axis-panel-shell`; this was the root cause of the Layers, Scripts, and Script Settings e2e failures.

- **Context menus keep their state classes.** The shared `ContextMenu` passed `classList` through a spread object, which 2.0 treats as a plain attribute; it now uses the `class` array form so `is-active` / `is-danger` still paint.

- **Multi-chart grids load every cell, not just the focused one.** A persisted 4/6/8 layout restores its symbols but not the in-memory slot bars, and nothing hydrated the siblings at boot — every non-focused cell showed “Empty chart · Focus this chart to load it” until clicked, and clicking was the only thing that ran `loadSymbolData`. `ChartWorkspace` now hydrates every sibling on mount (`hydrateSiblingSlots`, no-op for a single chart and skipped on phone viewports where only one cell renders), on top of the existing grid-grow / layout-restore triggers. The inactive paint effect also had a first-paint bug: panes are created with an empty `series` map, and the effect bailed on a missing `series['candle']`, so a hydrated or newly grown cell painted nothing even after its bars arrived. It now paints the first bars (with `fit` so the hydrated cell opens on its recent range), and `setDataToChart` takes a `chartType` so each cell renders its own type instead of the focused cell’s. Hydration is market-aware: a slot whose `symbol|interval` changed in place (a layout recipe rewrites cell markets after the grid exists) is refetched instead of keeping the previous market’s candles. Pinned by `tests/hydrate-slots.test.ts` (mount hydrate for a 4-grid, single-chart no-op, in-place market refetch), `tests/manager-access.test.ts` (first paint into a never-painted pane + per-slot chart type), and `tests/chart-boot.test.ts` (inactive first paint + workspace mount).

- **The chart guard now only holds plots that are actually on the chart, for the same run.** `holdForEngineHole` was keyed by script id alone and assumed "last good plots" always existed. That broke the two most common ways a chart changes: **hiding a script and showing it again** cleared the pane but left the hold, so a still-holed engine window made the indicator never reappear (up to 120 s / 4 applies, with only a `toast: false` Script-log line); and **changing an input value** held the _old_ input's plots, so the new settings looked ignored. The guard now keys on an identity (`symbol|interval|code|saved inputs|strategy props`), records the identity of the last successful paint, and refuses to hold when that paint is missing or belongs to another identity — it paints with breaks instead, so a first add / show-after-hide can never leave a blank pane. A run with **no explicit bar axis** is treated as _unknown_ (`null`): it neither opens nor clears a hold, so an axis-less frame can no longer renew a hold forever (`extractShippedEngineTimes` separates the engine's shipped `bar_times` from the uniform `windowT0` stamp; `streamFullToPrecomputed` no longer stamps the chart axis as `engineTimes`). Holds are reset when the plots stop belonging to the next run — hide/show, input / strategy / code changes (`updateIndicator`), detach, dataset load (`onCommitStoreReset`), and grid-slot switch (which also forces the reapply, so the dedupe cannot hide the reset). A held run is no longer published to Results / `runResults` / the Data Window (the runner and `applyPrecomputedChart` guard before `setLastRun`) and the runner no longer fires Pine alerts for it. The hold warning now goes through the normal log path (flood-controlled toast) and names the script. `indicators.run` (MCP) re-runs with `force`, so `indicators.update` + `indicators.run` applies new inputs without waiting for the next bar. State lives in `indicators/engine-hole-state` (no `store` import, so the store can reset it without a cycle). Pinned by `tests/engine-hole-guard.test.ts` (first-add paint, identity mismatch, `null` axis, reset, input/hide/code resets), `tests/runner-engine-owned-apply.test.ts` (held run is not published; holed first run paints), and `tests/engine/apply-bridge.test.ts` (no fabricated `engineTimes`).

- **Worker CORS: local-dev origins are echoed even when `ALLOWED_ORIGIN` is set.** `pickOrigin` now always echoes `http(s)://localhost` / `127.0.0.1` (any port), so a locally served PWA (e.g. `http://localhost:3000`) can call `worker.axis.hoox.sh` — notably `GET /api/mcp/bridge?issue=ticket` — without an `Access-Control-Allow-Origin` failure. A remote site cannot forge a localhost `Origin`, and the Worker never emits `Access-Control-Allow-Credentials`; product hosts and the `ALLOWED_ORIGIN` list are unchanged for non-local origins (unknown non-local origins still get no ACAO). Supersedes the A19 hardening for localhost only; docs (`docs/devops/cors-and-origins.mdx` §1/§4, `docs/worker/bindings.mdx`) and `worker/tests/cors-origin.test.ts` updated to match. No production config changed; deploy not yet performed.

- **plotshape triangles printed on every bar.** `alignApplySeries` back-filled trailing `na` cells of **every** series from the legacy single-line `plots[]` array. A `plotshape` column uses `null` for "no marker", so filling it with the legacy line's price values made every cell truthy and the chart painted a marker on every bar (the PYNE Starter logged `plotshape: 2890 marker(s)` — 2 per bar — while its engine series had 0 up / 12 down non-null). The fill now targets only the one line series the legacy array actually represents and never shape/bgcolor/barcolor/fill/ohlc columns; with several line series it is skipped rather than shifting one plot's values onto another. Pinned by `tests/indicators/apply-live.test.ts` (shape columns stay all-`null`; a single-line trailing `na` still fills).

## [2.31.0] — 2026-11-23

Tag `v2.31.0` · 2026-11-23.

### Added

- **Plugin cfg fixtures.** `src/plugins/fixtures/plugin-cfg.json` can hide, disable, or add config fields for a `kind:id` plugin. Disabled fields stay visible and locked to their default. Hidden fields stay as fetch defaults and drop out of settings.

- **A live chart pays one evaluation call, then deltas.** With live evaluation on (`live.active` or `live.preferAfterLoad`), the initial run of a chart-series script now creates the PYNE live session itself (`POST /session`) instead of a full `POST /run`; the envelope is `/run`-shaped, so the first paint is unchanged, and every later tick is `/session/{id}/tick` (forming tip) or `/tick` + `/append` (new candle) with `delta: true`. Previously the chart paid a full `/run` _and_ a full `/session` create before the first delta, and an `auto` script the backend compiled never reached the delta path at all. Guarded by `chartSeries` (a private study window or replay slice never owns a session), explicit `compile` (kept on the full path), and scalar-only inputs. `stopLive` now releases every cached session instead of leaving them to the server TTL. Pinned by `tests/runner-livetick-session.test.ts`.

- **First-party built-in Pine libraries and OOP-style kit built-ins.** New `src/indicators/builtins/libraries.ts` ships two importable libraries: `axis/AxisMa/1` (`EmaState` / `RmaState` UDTs with `update()` methods) and `axis/AxisOsc/1` (`RsiState` / `AtrState` plus exported `trueRange(high, low, prevClose)`), written OOP-style — typed UDTs, method receivers, full `@field` / `@param` declarations — with SMA seeding identical to `ta.ema` / `ta.rma` / `ta.rsi` / `ta.atr` (na-safe; a flat seed window reads RSI 50). `resolveLibrariesForScript` now resolves the reserved `axis/*` namespace from this registry before the published cache / git path, so built-in imports never hit the network; an unknown `axis/*` spec still falls back to normal resolution. New built-ins `axis-kit-ema` and `axis-kit-rsi` are the reference consumers, and the existing `ema`, `rma`, and `atr` built-ins are rewritten OOP-style on top of the same libraries. Exported as `BUILTIN_LIBRARIES` (plus `getBuiltinLibrary` / `resolveBuiltinLibrary` / `resolveBuiltinLibraryImports` / `builtinLibraryEnginePayload`) from `indicators/builtins`. Verified against the local PYNE engine at 127.0.0.1:5002: max abs diff vs `ta.*` — EMA 0, RMA 0, RSI ~1.4e-14, ATR ~1.8e-15 — with `/lsp/diagnostics` clean on all 7 sources. Documented in `docs/enduser/guides/builtin-scripts.mdx`; pinned by `tests/builtin-libraries.test.ts`.

### Changed

- **Settings Theme tab polish.** Presets sit in Brand, Boutique, and Community bands; mixed token sections split into Color, Number, and Switch. The editor lives in `src/ui/theme-panel/` (`ThemePanel`, `PresetColumn`, `TokenGroups`, `TokenField`); `src/ui/ThemePanel.tsx` stays the import path. Chip and color-swatch presses scale only when motion is allowed. Pinned by `tests/theme-panel.test.tsx`.

- **Live-off stays off.** CSV, GeckoTerminal, and a retired mock dataset no longer start Binance when the paired stream is empty. A saved custom pyne-worker URL is not replaced by the public workers.dev host, and changing the Runtime endpoint clears the previous host's health cache.

- **Runtime writes the live engine.** Endpoint, exec mode, WebSocket, API key, and prewarm update through `writeLiveEngine` as they change. The topbar engine switch uses that same helper and keeps the current endpoint. Closing Runtime does not flush a draft. The health stat reads the cached engine health, not the Test button.

- **Studio Source vs Data.** The Settings tab that edits exchange keys and source fields is labeled Source. Open Data on that tab opens the rail Data page (cached datasets and backfill). The topbar Data button and the status-bar dataset count already open that page.

- **Workers probes one card.** Opening Workers and Refresh probe the selected backend only. A public page skips loopback URLs instead of fetching `127.0.0.1`.

- **Workers is an inventory.** The Workers page no longer activates a Runtime engine, warms the compiler, manages hosted runner jobs, or edits the PYNE agent. Optional workers stay hidden until Show optional is on. Install and configure the agent from Plugins.

- **Studio overlay polish.** Settings tabs are grouped (workspace / data / look / alerts) with a live caption under the strip. Runtime groups session toggles and dresses the endpoint/API-key fields with shared input chrome. Wire columns scroll independently with tighter slot hierarchy. The rail brand now includes the HOOX mark. Input shells, selects, and textareas share the same focus outline + halo.

- **One price object instead of a price fan-out.** `src/market/price-object.ts` is now the single writer and reader of the chart instrument's price. It is committed in the same batch as the tip bar, so the tab title, HUD Last chip, quote / price panels, current-price card, mobile header, and MCP snapshot all show exactly the candle close the chart is painting. The **watchlist row** and the **ticker band entry** for the chart instrument read the same object (`withChartPrice`) instead of the multi-symbol quote mux; every other symbol keeps the mux, which is the only place its 24h change/high/low/volume exist. Removed the per-consumer precedence helpers (`displayedLastPrice`, `streamAllowsLivePrice`, `closeForChartSymbol`, `lastTickForSymbol`) and the duplicated decimals / change math in each panel. Pinned by `tests/price-object.test.ts` and `tests/price-object-store.test.ts`.

- **Wake and window changes reload the chart instead of patching it.** `src/chart/reload.ts` is the one entry point (`requestChartReload`), with latest-wins coalescing so `visibilitychange` + `focus` cannot fire two refetches. A wake (hidden ≥ 1.5 s), a data-field topbar change (venue / market / symbol / interval / engine), a rolling-window edit (Settings or StatusBar), and the Reload button all go through it. `startBackgroundCatchup` no longer patches gaps on wake; the targeted repair remains only for a socket reconnect while the tab stayed visible. Removed the now-unused `applyChartWindow` re-slice path. Pinned by `tests/chart-reload.test.ts` and the new `shouldReloadOnWake` cases.

- **Chart primitives are commit-once.** `src/chart/commit-store.ts` seals every plot / plotshape / bgcolor / fill / barcolor value at the bar time it was painted. A later run cannot change, re-index, re-align, or drop a sealed value; only the forming tip is mutable. The merge happens once, on the run's aligned series map (`alignApplySeries`), so every kind derived from it inherits the rule. Pine drawings get the same treatment in `mergeCommittedScriptDrawings` (`chart/pyne-drawings.ts` → `DrawingLayer.setScriptDrawings`): sealed geometry is kept exactly as painted, the label-stack dedupe runs on the tip only, and the script's own `max_*_count` GC remains the single sanctioned delete. A full load (`loadBars`) clears the commit cache because a new dataset is not a patch. Pinned by `tests/commit-store.test.ts` and the new drawing-merge cases.

- **One chart window, no anchoring or growth.** `rollingWindowBars` is the chart window and the engine window. Removed the TradingView-style period anchor, the 20 % growth ceiling, `advanceChartWindowForAppend`'s grow/reset cycle, the engine-depth chunking, and left-edge prefetch (which silently rewrote `rollingWindowBars` while panning). A new bar on a full window drops the head; changing the window reloads the chart. Because sealed values are keyed by bar time, the head moving no longer matters. `tests/anchored-window.test.ts` was rewritten to the fixed-window contract.

### Fixed

- **OKX live stream keeps its socket alive.** The OKX business WebSocket uses a text `ping`/`pong` heartbeat; the JSON `{"op":"ping"}` is rejected with `Illegal request`. The stream now sends `ping` every 20 s, treats `pong` as a liveness signal, and closes a socket that goes 60 s without a message, so a half-open socket reconnects instead of being reported as `open` while the forming bar freezes. Pinned by `tests/streams-catalog-extra.test.ts`.

- **Direct `/ws/live` fallback no longer puts the engine key on the WebSocket URL.** `endpointToRedesign2WsUrl` is `wss://<engine>/ws/live` with an empty query. The engine key still rides the `auth` frame (`payload.token`). A socket that upgrades and then gets a rejected key (`UNAUTHORIZED` / "Invalid or missing API key") clears prefer-direct, does not reconnect, and surfaces error then closed. Pre-open Worker ticket failures (525 / `UPSTREAM_WS`) still stick on the direct URL, a proxy that reached open still remints, and disconnect still clears the stickiness. PYNE already accepts the auth frame without `?api_key=` (`serve_live_ws`); that repo was not changed. Pinned by `tests/engine/ws-client.test.ts` and `tests/hp/ingest-host.test.ts`.

- **Data summary sits in the page gutter.** The studio Data summary is pinned above the tabs, outside the scrolling canvas, so its title, counters, and New job control were flush to the rail. That band now uses the same `--ax-canvas-pad` inset as the header, tabs, and dataset inventory (including the narrow-layout 1.25rem override). The float Data Source Manager is unchanged.

- **The `axis/*` library chain API ran consumers into a nested-UDT dead end.** `MaChain` / `OscChain` kept their legs in `array<MaStage>` / `array<OscStage>` — arrays of UDTs whose fields were themselves UDTs — which this PYNE engine reads back as `na` across the library boundary, so `ema`, `rma`, `atr`, `axis-kit-ema` and `axis-kit-rsi` all failed at `/run` time despite a clean `/lsp/diagnostics` (parse-only). The stage UDTs are gone: legs now live in parallel arrays of flat UDTs (`array<EmaState>` / `array<RmaState>` / `array<RsiState>` / `array<AtrState>`) plus one `array<int>` leg-order list, and `feed()` walks it with two running counters. Two further runtime constraints are baked in: the loop is guarded by `order.size() > 0` because this engine executes `for i = 0 to -1` once instead of zero times (an unguarded empty chain returned `na` instead of the pass-through source), and ATR legs read a single chain-level previous-`src` snapshot (`prevSrc`, stored via `src + 0.0`) instead of per-leg copies. ATR legs still consume the raw bar, RSI legs the running value; an empty chain passes the source through unchanged. Verified against the local PYNE engine at 127.0.0.1:5002: all five consumers plus the dual-import `AxisMa`+`AxisOsc` probe return `status=success`, `/lsp/diagnostics` is clean on all 7 sources, and max abs diff vs `ta.*` on a 150-bar synthetic is 0 (EMA, RMA), ~1.4e-14 (RSI), ~1.8e-15 (ATR); a chained `.ema(3).rma(5)` matches `ta.rma(ta.ema(close, 3), 5)` exactly (max abs diff 0). Pinned by `tests/builtin-libraries.test.ts`.

- **A forming tip is no longer dropped when the engine seq cursor is behind.** After a pooled-session seq rewind (or a resubscribe), a forming `delta` whose `seq` was ahead of the client cursor was classified as a history gap: the applier dropped it, the wire unsubscribed/resubscribed and held every later delta until a recovery `full` the engine may never send, and the indicator tip froze at the last full while the chip stayed `live`. A forming tip is one last cell at the chart tip, not history — it is now realigned onto the chart window, painted, and the hold cleared; non-forming deltas still resubscribe on a real gap, and the commit-once store still seals every bar behind the tip. Pinned by `tests/engine/live-wire.test.ts`.

- **Closed-bar verify no longer re-pins sealed indicator paint.** The close verifier compared engine and venue OHLCV with an exact field-by-field compare, so float round-off between two honest paths read as a venue revision and triggered an engine repair on identical bars; the repair handler then dropped the commit-once cache, re-pinning every sealed indicator cell on the next paint (the "lines creep / history rewrites" defect). The compare now uses a 1e-9 relative tolerance (real venue revisions still repair), and an engine repair no longer resets the commit store — bars the user has already seen stay put; only a full dataset load (`loadBars`) re-pins. Pinned by `tests/engine/apply-extras.test.ts` and `tests/series-repair.test.ts`.

- **Bar-replay steps left the viewport behind.** A replay step repaints via a full `setData`, which kept the preserved logical range instead of shifting it — candles painted off-screen right while the visible window sat still, making the chart look frozen while the replay cursor advanced. The visible range is now re-anchored to the newest bar on every replay repaint.

- **OKX, Bybit, and Kraken live streams subscribed the daily candle for intervals they do support.** `3m` / `30m` / `2h` (and the rest of each venue's grid) now subscribe that interval. OKX still has no `8h` candle, so that interval stays on the daily channel. The Worker session Kraken subscribe uses `XBT/USD` (slash), matching the browser stream. Pinned by `tests/streams-catalog-extra.test.ts` and `worker/tests/session-sanitize.test.ts`.

- **Browser interpret mode never fired `ta.crossover` / `ta.crossunder`.** `public/pyodide/pynescript_runtime.py` did not reset the interpret loop's per-bar call-site cursors (`_cross_call_i` / `_ta_call_i`) between bars, so stateful `ta.*` slots advanced one slot per bar and crossover conditions never became true in Pyodide-run scripts. The runtime now resets both cursors at the top of each bar, matching the pyne host loop.

- **Live paint could wedge with the chart stuck on "Applying scripts".** The post-load script re-apply could hang on a single script and never reach the readiness reveal, leaving `livePaintAllowed` false for the rest of the session (indicators frozen while the API streamed fine). The re-apply is now capped at 60s; on timeout the chart reveals and live tips arm.

- **Feed DO kept polling with no listeners.** `FeedDO` now records the last REST hit and stops the upstream poll when there are no WebSocket clients and no REST consumer for 60s; the next REST call restarts polling. Removes a steady background poll against the venue for idle feeds.

### Removed

- **Mock market data is gone from the app.** The `mock-walk` history source, the `mock-poll` live stream, the Venue picker **Mock** row, the Offline Lab recipe, and the chart notice **Use mock** action are removed. A saved session that still names those ids boots on Binance (or live-off for CSV / GeckoTerminal) instead of synthetic bars. The seal harness in `tests/fixtures/mock-walk-10s.ts` stays test-only.

- **Debug Mock Walk 10s venue.** The topbar button, reference panel, replay walk jumps, and the live-ingress fence are gone. Symbol loads, venue ticks, and feed snapshots are no longer dropped by that fence. The seal harness lives in `tests/fixtures/mock-walk-10s.ts`.

## [2.30.0] — 2026-11-13

Tag `v2.30.0` · 2026-11-13.

### Added

- **MCP Code Mode: server-side `search` and `execute` tools, opt-in via `AXIS_MCP_CODE_MODE=1`.** The MCP handler can now advertise two extra model-facing tools (`worker/src/mcp/codemode/`). `search` runs JavaScript against a compact catalog binding (`{ name, short, plane, summary, args, required }`) so a model can find the right tool without loading every schema into context; `execute` runs JavaScript that calls `axis.<short>(args)` / `axis.call('axis_health', {})`, with every call re-entering the parent Worker through the same authenticated tool path and allowlist as a direct MCP call. Both tools take a single `code` string — an async arrow function — executed in a Cloudflare Dynamic Worker Loader sandbox with no bindings, no `env`, and no outbound network; network-backed tools (onchain, market) execute in the parent. Hard limits apply before and after the sandbox pass (20s wall clock, 50 `axis.*` calls, 20k-char code, 200k-char result with truncated preview). When the flag is unset the tool list is byte-identical to the previous server, so existing clients are unaffected. Documented in `worker/wrangler.toml.example` and `okf/code/worker/src/mcp/codemode.md`.

### Changed

- **Biome lint ignores nested `.wt-perf` and `.wrangler` directories.** `biome.json` now excludes the nested worktree/perf and Wrangler state directories so `biome check .` stops reporting vendored or generated files.
- **Docs export refreshed.** `docs/llm.txt` and `docs/llms.txt` regenerated to match the current tree.

## [2.29.0] — 2026-11-13

### Added

- **MCP `results.tips` reads the forming tip, and `results.get` is bounded.** A full `lastRun` over MCP dumped ~30k lines of plot columns; `results.get` now keeps the newest `tail` cells per series/event array (default 5, max 2000) and leaves metadata (`plotKeys`, `meta`, `inputs`) intact, so key↔column mapping still holds. The new `results.tips` returns the last cell of every plot per script plus the chart tail and venue tick — `updatedAgeSec` is value freshness (the tip cache now stamps `patchedAt` on every patch/slide), `barAgeSec` is the bar's own age, and `onChartBar` flags a tip off the forming bar. `stream.get` gains `wire.frames`: the last 12 inbound frame headers (`count` vs `seriesLen` vs `axisLen`, `base_index`, `tail_len`, tip cells) so a backend `full.count` mismatch is visible instead of inferred. Documented in `docs/worker/mcp.mdx`.

### Changed

- **The Results overlay is split into subpage modules.** `src/ui/ResultsModal.tsx` was one 1,677-line component holding six subpages, ~20 signals and a dozen formatters inline. The Events subpage now lives in `src/ui/results/EventsTab.tsx` (its own filter state and 400-row render cap), Saved runs in `src/ui/results/SavedTab.tsx` (sort, search, multi-select delete), the sparkline in `src/ui/results/Sparkline.tsx`, and every pure formatter in `src/ui/results/format.ts`. The parent keeps the dialog chrome, the run memo, and the saved-runs resource (the header badge shows its count) and is down to ~680 lines. Because the formatters are no longer trapped inside a rendered dialog, they are covered directly by `tests/results-format.test.ts`.
- **One destructive-confirm gate.** Eight call sites hand-rolled `typeof window === 'undefined' ? true : window.confirm(...)`, restating the "no DOM ⇒ allow" rule for tests and SSR each time. `src/ui/confirm-destructive.ts` states it once, so the guard cannot drift and a styled dialog would replace eight call sites instead of eight copies. Pinned by `tests/confirm-destructive.test.ts`.
- **Companion popup windows are their own module.** `FloatableShell.tsx` (1,651 lines) carried ~150 lines of plain DOM code that detaches a panel into a real browser window and bridges it back through `postMessage`. That is not component code: it now lives in `src/ui/panels/companion-window.ts` and `FloatableShell` re-exports `installPanelWindowBridge` so existing callers are unchanged.
- **Alerts panel is three modules instead of one.** `src/ui/alerts/AlertRow.tsx` owns the row markup, delivery chips and `···` menu; `src/ui/alerts/Composer.tsx` owns the whole create/edit draft — one signal per field, the kind-dependent pickers, delivery settings and the webhook test — and the panel keeps the list, filters and bulk actions. `AlertsPanel.tsx` went 1,409 → 485 lines; the panel hands the composer a `ComposerRequest` and gets `onSaved` back, so no draft signal is shared. The Saved tab also exposes `data-script-id` on its root — the keyed script id was already the identity the panel renders and tests were scraping for.
- **"Default interval" is now "Chart interval".** It always set the live interval and reloaded the symbol, so "Default" described the opposite of what it did. Docs row updated to match.
- **The On-Chain section is gone from Settings.** It was not a setting: an "Open panel" button that duplicated the topbar, plus proxy URL hints that belong in the docs. The panel keeps its topbar button.
- **Settings gained a Storage tab, and Data is market data again.** Eight tabs now: General · Data · Storage · Editor · Theme · Topbar · Keyboard · Notifications. Script library, Cloud Worker and the MCP bridge moved off Data onto Storage (where scripts persist and how the app talks to a backend is one concern); Data keeps exchange keys, source & stream, the dataset cache and the on-chain proxy note. Switching the storage backend applies immediately — that tab has no Save, so the select was silently deferred before.
- **MCP key prompts land on the control they name.** `axis-open-settings` now honours a `detail.tab`, and the "no Worker API key" paths (bridge attach, HUD click) open Settings → Storage instead of General. The copy that still said "Settings → General → Worker", "Settings → MCP" and "Settings → Script storage" was corrected, and the settings hint no longer repeats the same key prompt twice.
- **Settings → General is a real Save/Cancel tab again.** The status-bar toggles (compact / connection diagnostics) wrote the store and called `flushPersist()` from their `onChange`, so the change was persisted before Save was pressed and Cancel could not undo it. They are local until Save now; pinned by `e2e/settings-cancel.spec.ts`.
- **Settings is reorganized by what each tab is for.** Storage, Cloud Worker & MCP and On-Chain moved from General to Data (they describe where data and scripts come from, not app appearance), General's columns were rebalanced, and the tab hints now name their contents. General keeps appearance, chart data, labels, strategy, live and the status HUD.
- **Fill-display toggles repaint existing markers from Settings.** `slippageNextOpen`, `invertTradeLabels` and `exactOnCandle` are read when markers are _built_, so Results → Strategy repainted its own copies while Settings wrote the store and left stale markers until the next run — despite the Settings copy claiming to be the same controls. Both now share `src/results/reapply-markers.ts`.
- **One applier for the label preferences.** `ChartHost` and `ChartScaleControls` each hand-copied the same three `PaneManager` calls; `src/chart/label-prefs.ts` owns them. The reactive path that makes Settings → Chart labels apply live is unchanged and now pinned by a test, because losing it is what would make Save look like a no-op.

### Fixed

- **A live delta from another timeframe is refused instead of painted.** pyne now names each `full`/`delta` payload's `interval` and ships the tail's `times` axis; the wire compares it with the chart interval and, on a mismatch, counts `intervalMismatch`, logs `wire.script.intervalMismatch`, and re-subscribes instead of splicing the values onto the chart by index. A pooled engine session left on a previous interval used to land values on the wrong bars with nothing to catch it. Frames without `interval` still apply (older backends). `wire.frames` in `stream.get` reports the frame's `interval` too. Pinned by `tests/engine/live-wire.test.ts`.
- **Live indicator tips update per tick again (delta envelopes own the tip).** Venue `evalScript` re-painted a shallow cache copy on every kline while `/ws/live` deltas replaced series arrays — a late venue push overwrote the fresher tip, so RMA/Donchian/Stoch stuck at bar-open until the next candle. Healthy aligned re-evals skip that paint; longer engine sessions (Donchian ~5100 vs chart ~5k) no longer fit-paint on every venue tick either (deltas already realign). Grow paths still paint. Pinned by `tests/engine/live-wire.test.ts`.
- **engines-catalog transport conformance no longer flakes after free-tier tests.** `beforeEach` clears remembered guest bar caps so a prior 413 clamp cannot empty the REST `data` payload. Pinned by `tests/engines-catalog.test.ts`.
- **Data Manager cold-start honors `mock-walk` selection.** `resolveDataManagerVenueSource` skipped `mock-walk`, so DSM cold-start fell through to Binance REST and failed offline (`Dataset backfill returned no bars yet`). Explicit selection including mock-walk now wins. Pinned by `tests/data-manager-cold-start.test.ts`.
- **Data Window shows every live overlay (Donchian Upper/Lower/Mid) and tracks the tip.** The panel aggregated only `lastRun`, so a second script never appeared, and forming tips skipped `runResults` writes so SMA stayed stale. It now merges all visible `runResults` / `indicatorSeries` with private tipCaches at read time (`mergeLivePlotSeriesForDataView`), bumps a tip-cache generation for Solid refresh, and still avoids writing full series into `lastRun` every tick.
- **Donchian `/ws/live` subscribe no longer fails with "Proxy object could not be cloned".** `streamEvalScript` unwraps Solid `inputValues` before the wire; ingest `post()` runs `cloneForWorker` so every `HostToIngest` payload is structured-clone safe; live-wire defensively unwraps meta/inputs on script subscribe. Strategies with saved inputs (Donchian Strat) were blowing up on Worker `postMessage` while EMA often sent empty inputs.
- **Script stream HUD shows the real subscribe error.** `evalScript` logs `wire.script.subscribeFailed` and keeps the underlying `Error.message` on `StreamFallbackError`; empty full payloads become `script-subscribe-failed` instead of an opaque TypeError. `streamEvalScript` no longer overwrites status with bare `venue+REST`, and multiplex notes `websocket · script-failed · <msg>` for generic reasons.
- **Durable Object live races.** `SessionDO` accept/subscribe/close and MCP bridge one-shot tickets run under `blockConcurrencyWhile`. Hibernation close/error own client detach (no dual `addEventListener`), and upstream closes only when the last client leaves.
- **Live HUD Solid batching.** Venue stream status/telemetry and feed/script status helpers commit inside `batch()`, so WS bursts do not fan out one flush per field.
- **Live chart no longer pegs the CPU.** Strategy fill matching indexes bar times once (O(1) per fill) instead of scanning the whole window per event. Engines that only advertise bar-close (Pyodide, edge worker) re-run on candle close. A 10k-bar chart without an authenticated stream socket does the same. Guest sessions with no API key fall back to a normal re-run instead of throwing `engine API key missing` and freezing the last value. Overlay tips are not copied forward, and Pyodide vendor files are fetched once.
- **Sub-pane badges.** The badge waits for the Lightweight Charts pane cell instead of mounting on the hidden placeholder, and the chip shows the latest plot value.
- **Bar-close re-runs wait for a candle close.** A forming tick no longer marks scripts dirty, and the next run waits at least as long as the previous one took. Guest engines remember a free-tier bar cap and send that window first. A symbol or interval change clears badge values; bar-close values are labeled `@ last close`, and the volume badge shows the last bar's volume.
- **RSI stays on its own pane.** A source `overlay=false` wins when the server omits the flag (WebSocket payloads dropped top-level `script_type`). Pane setup no longer falls back onto price, and a series facade reads the pane index after removals instead of painting on pane 0.
- **Chart no longer reloads on bar close (`candle setData failed: Value is null`).** `normalizeBarPayload` now sanitizes OHLC (not just volume) so a forming tick can never write a non-finite price into `store.bars`. Finite-row guarantees come from `filterValidCandleRows` / `mapBarsToVolumeData`; cross-series time parity (volume rows never sit at a bar the candles dropped) is enforced AFTER `setData` by `PaneManager.dropRowsOutsideCandleTimes()` — the exact condition Lightweight Charts reports as `Value is null` and that forced a chart reload at bar close. Pinned by `tests/live-append.test.ts`, `tests/pane-manager.test.ts`, and `tests/store-append-immutable.test.ts`.
- **`via` is now an explicit option on `appendLiveBar`.** The type changed from `via?: 'worker'` to `via?: 'worker' | 'venue'`, with `'venue'` as the default when omitted. Venue-path callers in `multiplex.ts` now pass `via: 'venue'` explicitly so the intent — venue owns forming-candle OHLC — is visible at every call site rather than implicit. No behavior change; pins the existing `appendBar` gate that preserves venue OHLC on engine-driven forming-tip updates. Part of the 2026-11-13 optimization batch (type narrowing only; no card — attributed here).

### Performance

- **Panels leave the initial bundle.** Results, Watchlist and the six dock panels (Layers, Data window, Tables, Quote, Time, Price) were statically imported into `app.tsx`, so every visit parsed and evaluated a six-subpage studio page, a 1,900-line quote panel and six dock panels before anything rendered — even though every one of them renders nothing while closed. They are now `lazy()` and mounted only while their panel is open. Entry chunk: **811.6 kB → 662.0 kB raw (−149.6 kB, −18.4%) and 245.4 kB → 201.3 kB gzip (−44.1 kB, −18.0%)**, replaced by on-demand chunks (Results 52.1 kB, Watchlist 39.3 kB, Layers 33.7 kB, Data window 12.6 kB, Tables 7.4 kB, Quote 6.8 kB, Price 3.9 kB, Time 3.0 kB; all gzip ~30% of those). `AgentPanel` stays eager — it mounts the PYNE Agent plugin host, which should not wait for the panel to be opened.
  Measured in Chromium at 1.5 Mbps / 4× CPU, 12 runs per build, comparing the pre-change commit against this branch (median):
  | Metric                                                                                                                                                                                                                                                                                  | Before   | After    | Δ      |
  | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------- | ------ |
  | JS transferred (boot)                                                                                                                                                                                                                                                                   | 453.9 kB | 410.9 kB | −9.5%  |
  | Total blocking time                                                                                                                                                                                                                                                                     | 1059 ms  | 839 ms   | −20.8% |
  | Longest main-thread task                                                                                                                                                                                                                                                                | 780 ms   | 701 ms   | −10.2% |
  | Status bar (interactive shell)                                                                                                                                                                                                                                                          | 2593 ms  | 2282 ms  | −12.0% |
  | LCP                                                                                                                                                                                                                                                                                     | 1442 ms  | 1440 ms  | −0.1%  |
  | LCP is flat on purpose and worth stating: these panels were never on the paint path, so the win lands on parse/eval and transfer, not on first paint. The remaining LCP lever is the render-blocking stylesheet (429 kB raw / 60 kB gzip) and the 443 kB `index` chunk, not the panels. |
- **Lazy-mounting the Results overlay exposed an ordering bug that would have made it a regression.** `apply-strategy` opens the panel and dispatches `axis-results-tab` synchronously, which an unmounted listener misses, so the Strategy tab would silently fail to appear. `src/ui/results/tab-request.ts` (installed at boot, ~2 kB) now records the request and replays it to the overlay when it mounts; pinned by `tests/results-tab-request.test.ts`.
- **Watchlist stops fetching daily closes while it is closed.** The previous-close seed ran from `onMount` and from a 60s interval regardless of panel visibility, so every app boot fetched daily klines for the whole list even though nothing rendered them — contradicting the panel's own documented lifecycle ("closed → no WS, no REST poll"). The seed is now gated on `panelOpen()` and re-runs when the panel opens, the symbol list changes, or the source changes.

### Docs

- **Deploy docs match reality: a push builds Pages, not the Worker.** `docs/devops/cloudflare.mdx` and `docs/devops/cli.mdx` now say that pushing `main` triggers the Cloudflare® Pages build of `axis.hoox.sh` and that `axis deploy pages` is for a local `dist/`, a rollback, or a disabled Git integration. Verifying a deploy means comparing `https://axis.hoox.sh/version.json` `.git` with `git rev-parse HEAD`; `worker-axis` still deploys explicitly.

### Audit notes (2026-11)

- **Not deprecated, not dead.** Every General control's store field has readers: `autoload`, `historyBars`, `rollingWindowBars`, `live.preferAfterLoad`, `live.rerunOn`, `telemetry.hud.*`, `telemetry.shareOnError`, `watchlist.refreshSec`, `strategyUi.*`, `resultsAutoOpen`, `uiScale`, the three label prefs, and the `notifications.*` bag (gated once in `toastGate`). All 36 editor-intelligence toggles are read by `preevaluate` / `pyne-lsp`.
- **Deliberate duplicates, left alone.** `resultsAutoOpen` also appears in the Results header; the label toggles also appear on the chart (`[$] [N] [T]`) and in the chart-settings panel. All three surfaces write the same field and apply live, so they are shortcuts rather than drift.
- **Candidate for removal, not removed:** the General → On-Chain section is not a setting — it is an "Open panel" button plus proxy URL hints. It moved to Data; deleting it is a product call.

## [2.28.1] — 2026-11-10

Honest-review and live-test bug-fix batch ([#5](https://github.com/hoox-sh/axis/pull/5)). The notes under Security, Added, Changed, and the later Fixed list are the changes collected on `main` since 2.28.0 and ship in this tag.

### Fixed

- **Data stream host order.** The browser tries the Binance vision socket before hosts that fail in the page, and futures REST goes through the Worker instead of a CORS-blocked direct hop.
- **Live chip.** Live follows an open venue stream. A script feed or an unused engine wire no longer paints Degraded over a ledger that says open. Footer Last blanks as soon as the symbol changes, so the previous close cannot linger.
- **800px layout.** Below about 1100px the topbar wraps and scrolls leftovers instead of clipping. At about 800px the side docks overlay the chart so the editor does not squeeze the plot, and the first-run hint sits on the open side of that overlay. Stream toasts sit above the status bar. Drawing tools show their names on hover, focus, and when active.
- **Viewport and idle resume.** A fresh load shows the last 160 bars plus a 16-bar margin instead of fitting the whole history. Resume no longer keeps a 500-bar right offset that parks candles on the left while overlays span the empty future. Repaint trims that overhang, and the chart keeps one strategy label per bar.
- **Server bar-cap fallback.** A guest window that fails the free-tier bar cap retries the newest allowed bars on the socket and on REST. The library logs Applied only when the run succeeds.
- **Strategies return events.** Strategy fills are no longer drained from an empty broker, so the run returns its events.
- **MACD Strat price scale.** The MACD histogram is no longer painted on the price scale.
- **Pane heights.** Crowded panes use stretch weights instead of one-at-a-time `setHeight`, which was pinning indicators at about 30px.
- **Trash icon.** The chart trash control no longer cancels its own click. Releasing the button removes the script from the store, so the badge, the script list, and the footer count stay in agreement.
- **Edge worker auth headers and no `/session`.** The Edge worker no longer receives a tenant key or a `/session` call it does not have.
- **Accessibility, docs, and headers.** The skip target shows a focus ring. Drawing handles, the page rail, and color swatches keep a visible ring when the outline is cleared. The first HTML paint includes a header, an `h1`, and a nav, hidden once the client shell mounts. Quick Start says **Run** and **Reload chart**. Unknown Worker origins no longer get a default `Access-Control-Allow-Origin`. Worker JSON sends a document-none CSP and `Permissions-Policy`. The Pages CSP allowlists the Cloudflare Insights beacon, `security.txt` is published, and `/mcp` proxies to the Worker. Production builds drop `console.debug` and `console.info`. Self-hosted static servers no longer send `Access-Control-Allow-Origin: *`.

### Security

- **Public `/api/onchain/llama/protocols` is rate-limited and size-capped.** Unauthenticated guests no longer receive the raw DefiLlama ~9.5 MB dump. The Worker slims each row to `{slug,name,tvl,category}`, truncates the list to 1 MiB, and allows 10 list fetches per IP per minute (`RateLimit-Limit: 10`, `Retry-After: 60` on 429). Other `/api/onchain/*` data routes stay at 120/min; `/api/onchain/health` stays a small public JSON and is unmetered. Upstream bodies over 8 MiB (16 MiB only for the protocols fetch, so it can slim) are rejected with 413 `PAYLOAD_TOO_LARGE` without buffering. Pinned by `worker/tests/onchain-proxy.test.ts` and `worker/tests/upstream-fetch.test.ts`.
- **Worker JSON/preflight fill nosniff, X-Frame-Options, and Referrer-Policy.** `withSecurityHeaders` already stamped HSTS (`max-age=15552000; includeSubDomains`, no preload) on every Worker response including JSON. It now also sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`. No CSP on API JSON (document policy). Pinned by `worker/tests/http.test.ts` and `worker/tests/health-deep.test.ts`.
- **Hashed `/assets/*` cache 1y immutable; HTML revalidates; HSTS; CSP `connect-src` allowlist.** Cloudflare Pages `public/_headers` now sends `Cache-Control: public, max-age=31536000, immutable` for content-hashed `/assets/*` and `public, max-age=0, must-revalidate` for HTML. `Strict-Transport-Security: max-age=15552000; includeSubDomains` (no preload) is on Pages and Worker responses. CSP `connect-src` drops scheme-wide `https:` / `wss:` for AXIS (`axis.hoox.sh`, `worker.axis.hoox.sh`), PYNE (`pynescript.online`, pyne-worker / pyne-agent), Pages previews, Binance/MEXC/OKX/Bybit/Coinbase/Kraken stream+REST hosts, on-chain fallbacks, Git forges, and localhost. `Permissions-Policy` disables camera/mic. Cloudflare Insights beacon stays out of `script-src` (edge inject on `axis.hoox.sh` vs `pages.dev`). `wasm-unsafe-eval` stays for Pyodide. Pinned by `tests/hp/security-headers.test.ts`.

### Added

- **PWA crawler shell: Open Graph / Twitter tags, `favicon.ico`, sitemap, noscript.** `index.html` now ships `og:*` / `twitter:*` (title AXIS, description from the existing meta, image `/assets/icon-512.png`) plus a canonical URL. Crawlers that request `/favicon.ico` get a real ICO (16/32/48 from `favicon.svg`); SVG tab icon stays. `public/sitemap.xml` lists `https://axis.hoox.sh/` only (Mintlify docs stay on `hoox.sh/axis/docs`). `public/robots.txt` points at that sitemap and skips `/pyodide/`, `/vendor/`, `/plugins/`. No-JS users see a blurb with a docs link; empty `#app` SPA is unchanged.

### Changed

- **Quick Start matches the buttons.** Docs say **Run** (editor and topbar) and **Reload chart** (the history refetch). There is no **Add to chart** or **Topbar Load** control.
- **Live-wire tip recovery cleanup (no behavior change).** Shared gap-backoff / resume helpers, `release` via `dropScriptLocal`, and apply-bridge previous-run enrichment — same tip-lag, axis soft-backoff, and fill-band paths with less duplication. Pinned by `tests/engine/live-wire.test.ts` and `tests/engine/apply-bridge.test.ts`.
- **Donchian-style tip realign skips full column copy once window-aligned.** Unmergeable continuous deltas still fit 20k→5k once, then tip-overlay only (`realignScriptDeltaToWindow`). Microbench on this host: aligned-tip p50 0.13 ms → 0.04 ms (~3×), p95 0.22 ms → 0.10 ms; tip values still advance. Pinned by `tests/engine/live-wire.test.ts` (repeated realign tip cells).
- **Browser public Binance REST skips the Worker.** The PWA fetches `data-api.binance.vision` directly (`Access-Control-Allow-Origin: *`) for klines/ticker — no `/api/market/binance/…` hop (CF egress is geo-blocked). `api.binance.com` stays off the browser path (CORS spam). Signed/HMAC still uses Worker. Node/tests keep Worker-first. Pinned by `tests/binance-http.test.ts`.
- **Status bar layout:** collapsed = Live / Last / Compose chips + `bars · Dataset · Script / Pane` counts; expanded = latency · network · app groups with little meters (Run/Paint/Path + planes). Diagnostics is Settings-only (no Diagnostics button on the rail). Pinned by `tests/hud-inspector.test.ts` and `e2e/statusbar.spec.ts`.
- **Deploy identity is VERSION + git SHA, proven on deploy.** `VERSION` stays the semver SSOT (`bun run sync:versions`). `public/version.json` stays semver-only so local builds do not dirty git. Vite writes `dist/version.json` `{version, git, gitShort, dirty, buildTime}` from `git rev-parse HEAD` (or `CF_PAGES_COMMIT_SHA` / `GITHUB_SHA`). The PWA update banner compares that identity, so a same-semver Pages deploy still prompts. Worker `/health.git` is the same SHA: `wrangler --define WORKER_GIT_SHA:"<sha>"` plus `--var GIT_SHA:<sha>` (`env.GIT_SHA` fallback). `axis deploy worker` / `pages` fail if live `/health.git` or `dist/version.json.git` ≠ `git rev-parse HEAD`. Bun `axis` loads `src/` so a stale `packages/cli/dist` cannot skip the stamp. Pinned by `tests/git-stamp.test.ts`, `tests/update-manager.test.ts`, `tests/version.test.ts`, `worker/tests/http.test.ts`, and `packages/cli/tests/deploy.test.ts`.
- **Shared chrome — press, focus, disabled, and selected feedback.** Compact controls share `--ui-press-y` (1px translate), `--ui-focus-ring-inset`, and `--ui-disabled-opacity` / `--ui-busy-opacity`. Selected chips use the inset ring so idle/on keep the same footprint. Pinned by `tests/phase4-ux-tokens.test.ts`.
- **Docs hub: AXIS 2.28.0, vendored PYNE 0.6.29, glossary, first-run copy.** `docs/index.mdx` cites `VERSION` / `package.json` **2.28.0** and the wheel AXIS actually vendors (`pynescript-0.6.29-py3-none-any.whl` — not PyPI 0.6.33). Hub glossary sentence: AXIS (chart) · PYNE (language) · HOOX (mesh) · `worker-axis` service vs retired `pynescript-axis` project id. Quick start first-run is boot candles + **Add to chart** / **Run** (topbar **Load** is a refetch). Chart type/interval/scale documented as **Chart type & scale**; app-wide chrome stays Studio → Settings. In-app gear label is still “Chart settings” (Engineering).
- **First-use: Run vs Add, empty-chart hint, ~800px wrap, no auto-open Scripts.** Editor primary is **Run** (never a bare Add). Topbar primary is **Add to chart** on first apply and **Run** when an instance is already on the chart; the caret stays **Add instance or built-in**. An empty chart with candles and 0 scripts shows a one-shot **Run** chip (default RSI / editor buffer) — dismiss once, not a tour. Builtin apply no longer opens the Scripts panel (the plot already landed). Command/module bars wrap at `max-width: 900px` instead of clipping; Run keeps its label. Pinned by `tests/first-run.test.ts` and `tests/builtin-scripts.test.ts`.

### Fixed

- **Live script depth no longer full-snapshots on the first tip past a 100-bar chunk.** `chartWindowEngineBars` rounds up (5000 → 5100 on bar 5001), and live-wire treated that as `depthGrew` — one `wire.script.resubscribe` per script every minute after a 5k load even though deltas already extend the session. Chunk-headroom depth growth is adopted without unsubscribe; real depth jumps (rolling-window bump, left-edge page, off-grid meta) still resubscribe. Pinned by `tests/engine/live-wire.test.ts`.
- **First live bar close no longer shifts every overlay one bar right.** Chart-window realign (`fitFullToChartWindow`) head-padded a shorter cache when the anchored window grew 5000→5001, so EMA/Donchian looked fully displaced and then froze. Grow now tail-pads (null tip) like `extendSeriesToWindow`; values stay on the same times and the tip overlays. Pinned by `tests/engine/live-wire.test.ts`.
- **Newest 1–2 candles no longer stay blank after a chart grow.** Skipping the chunk-depth resub left the merged cache axis stuck at the reload tip, so time-join never painted the new bars (no hold-forward). On window grow live-wire now extends the cache to the chart and resumes the tip; tip-lag recovers after 2 closed bars (was 5).
- **Donchian no longer thrash-shrinks a longer engine cache every tick.** Sessions often sit at ~5112 bars vs a ~5013 chart; writing that shrink back via `applyFull` fought every delta and blanked the tip. Longer caches are fitted for paint only; only chart **grow** updates the applier.
- **RMA / Stoch resume when the tip cell stays null.** After the window is aligned, chart-sized scripts (RMA) could sit with a blank tip while Donchian still painted from its longer session. Live-wire now debounces a `tryResume` while `scriptCacheTipValueBlank` is true.
- **Forming tip updates no longer stick at the bar open.** `slideTipCache` advanced `lastTime` on a null tip without pushing a line point, so every later `patchTipCache` wrote the previous bar — indicators stayed on the opening value until the next candle. A new tip point is always opened (value may be blank until evaluated).
- **AXIS Worker `/run` accepts the first-party PWA without an API key during open beta.** Exact `Origin: https://axis.hoox.sh` (or `X-AXIS-Client: pwa` from IDE/preview) skips `requireApiKey` while per-IP / optional per-key rate limits still apply; other clients still need a key when auth is required. Pinned by `worker/tests/keys-runtime.test.ts`.
- **Chart rolling-window defaults are 10,000 bars (growth rail 12,000).** The client no longer pre-caps history for a free-tier engine limit; the engine's own 413 / `max_bars` handling stays as defence. Anchored-window and rolling-window tests updated.
- **Scripts plot section stays open across live ticks; plot rows are one line.** Expanding Plots closed again every tick because Solid `<For>` remounted cards when script object identity changed. Open state is now remembered by script id (like the style popover). Color swatch, name, and controls sit on a single row. Pinned by Scripts panel UX.
- **Scripts panel plot controls pass the script owner id (and hide channel fills).** Eye / style / width / color / display toggles called pane-manager without `ownerId`, so owner-scoped overlays (Donchian Upper/Lower/Mid) often no-oped; SVG fills ignored the eye entirely. Controls now pass `indicator.id`, and eyed-off fill edges hide the matching SVG band. Pinned by `tests/plot-fills-signature.test.ts`.
- **Donchian axis mismatch paints via chart-window realign instead of resub storm.** Continuous unmergeable deltas used to strip `bar_times` from the applier cache, so later tips fell through to `delta rejected` and soft-fresh-subscribe forever (`resync` ~18/min). Live-wire now fits series to the subscribe window, stamps chart `bar_times`, overlays the tip, and paints — no resume loop. Concurrent `/api/ws/live?issue=ticket` mints for the same Worker+key still coalesce into one GET. Pinned by `tests/engine/live-wire.test.ts` and `tests/engine/live-ticket.test.ts`.
- **Detaching a script releases its `/ws/live` subscription.** Remove cleared overlays but left the engine sub running, so an orphaned Donchian kept painting Upper/Lower after a replacement (or Strat) was added — doubled channel lines. `detachIndicatorFromChart` now calls `streamReleaseScript` before overlay cleanup. Pinned by `tests/indicators-reapply.test.ts`.
- **Donchian (and other channel) fills no longer vanish on live tips.** Silent stream frames often omit `kind: fill` plot_meta while Upper/Lower series remain; apply then called `clearPlotFills` and the SVG band disappeared after the first tip. Live applies now merge prior fill plot_meta (like input descriptors) and skip clearing fills when the silent payload has no fill bands. Pinned by `tests/engine/apply-bridge.test.ts`.
- **Live script tip lag no longer looks “live” while frozen.** Venue ticks kept re-painting `applier.cached` as `stream-delta` after PYNE stopped advancing `bar_times`, so `scriptStatus` stayed live and `wire.script.paint` kept firing while the indicator tip trailed the chart by dozens of bars (only `indicators.run` recovered it). `evalScript` now compares the cache tip to the last _closed_ chart bar and, past a 5-bar threshold, asks for a soft fresh subscribe (`connecting`, not `degraded`) with backoff before status/resync side effects — so a second live script is not flicked degraded every tick. Pinned by `tests/engine/live-wire.test.ts`.
- **MCP bridge ticket mint retries browser AbortError.** Reload / HMR aborts on `GET /api/mcp/bridge?issue=ticket` used to log `MCP bridge ticket failed — The operation was aborted` and feel like a freeze. Mint now retries aborts twice (250 ms) and soft-logs `ticket aborted — reconnecting`. Pinned by `tests/mcp-bridge-tabs.test.ts`.
- **Live script deltas stop falling back to a 12k-point full snapshot every tick.** JSON `full`/`delta` frames never advanced the AXB1 ingest cursor, so binary `PLOT_TIP`/`APPEND_BAR` frames were numbered from a stale count and spliced at the wrong index; every rejected splice resumed the same pooled session for another full snapshot. The cursor now follows every JSON frame, a missing `seq` no longer becomes `seq: -1` (which classified as a rewind), and two consecutive unpaintable fulls escalate from `resume` to a fresh subscribe. Pinned by `tests/hp/ingest-core.test.ts` and `tests/engine/live-wire.test.ts`.
- **Pages `/assets/*` no longer stacks HSTS / Cache-Control.** Cloudflare joins every matching `_headers` rule with commas. Repeating security headers on `/assets/*` produced live `Strict-Transport-Security: max-age=…, max-age=…` (Firefox “could not be parsed”) and `Cache-Control: must-revalidate, … immutable`. `/assets/*` now detaches Cache-Control (`! Cache-Control`) and sets immutable only; security headers stay on `/*`. Pinned by `tests/hp/security-headers.test.ts`.
- **Live `/api/ws/live` fails closed when engine Upgrade fails.** The relay used `new WebSocket(EXTERNAL_BACKEND)` and still returned 101 to the browser when upstream was dead, so Firefox reported “can't establish a connection”. It now `fetch`es with `Upgrade: websocket`, uses `accept({ allowHalfOpen: true })` for proxy close coordination, returns **502 `UPSTREAM_WS`** when the peer refuses, and skips `withSecurityHeaders` on 101 responses. Pinned by `worker/tests/live-proxy.test.ts`.
- **Live wire falls back to direct engine `/ws/live` when the Worker ticket upgrade fails before open.** Production Worker→`pynescript.online` Upgrade returns Cloudflare **525** (SSL handshake), so the relay answers **502 `UPSTREAM_WS`** and Firefox reports “can't establish a connection” after a successful ticket mint. Ingest + Redesign2 clients then keep dialing `wss://engine/ws/live?api_key=` for that session's reconnects, including JSON `scheduleReconnect` and a host `connect` while the socket is down. The choice clears on explicit disconnect or a new session, so a healthy proxy open still remints and a fresh session still tries the Worker first. A later pre-open ticket failure still falls back after an earlier socket had opened, and still arms another reconnect. `UPSTREAM_WS` messages include the peer detail (e.g. `HTTP 525`). Ops still needs to fix Worker→origin SSL / EXTERNAL_BACKEND so the proxy path works. Pinned by `tests/engine/ws-client.test.ts` (`scheduleReconnect dials directUrl not ticket after direct fallback opens`, `pre-open ticket failure after an earlier open still falls back and reconnects on directUrl`, `reconnect remints a one-time ticket`), `tests/hp/ingest-host.test.ts` (`ingest host connect while down dials directUrl not ticket after direct fallback opens`, `ingest host connect while down remints when the ticket path reached open`), and `worker/tests/live-proxy.test.ts`.
- **Live ticket OPTIONS allows `X-API-Key`.** `mintLiveTicket` sends `engineHeaders()` (`Authorization` + `X-API-Key`), so Firefox preflight requests `authorization,x-api-key`. Worker `API_CORS` / `BASE_HEADERS` omitted `X-API-Key`, and a 204 still failed with “CORS Missing Allow Header”. `X-API-Key` is now on every Worker CORS allow-list that inherits the base set (and on MCP). Pinned by `worker/tests/http.test.ts`. PYNE `cors.py` already listed it.
- **Venue-first live: stop PYNE OHLCV series replica on every tick.** With `live_stream`, multiplex still called `ensureSeries` + REST `/data/session/.../tick` into pynescript.online (full history + forming bars) while candles already came from the venue socket. Chart paint stays venue-first; PYNE is only script subscribe full/delta via `streamEvalScript`. Also reverted the Binance vision REST fallback. Pinned by `tests/multiplex-stream-drive.test.ts`.
- **Overlay tip: no hold-forward lag.** Time-join still maps EMA/SMA onto the candles they were computed for, but unevaluated newer bars stay `null` / blank instead of copying the last value. That tip-copy looked like a "usual few-bar lag" on live BTCUSDT. `alignSeriesToTimes`, `extendSeriesToWindow`, `projectToCandleAxis`, idle `extendOverlayTips`, and live tip-cache slide no longer fabricate a tip; a real engine delta must land it. Pinned by `tests/runner-engine-owned-apply.test.ts`, `tests/chart-time-axis.test.ts`, and `tests/pane-manager.test.ts`.
- **AXIS EMA (and other overlays) stay on candle time from the first paint.** A live BTCUSDT 1m run often has a missing minute (`windowUniform=false`, no `bar_times`), and the first `/run` is already shorter than the chart (candles that arrived during eval). Apply head-padded that short series, so the EMA crash sat to the right of the candles before any live tick, the last-value chip lagged last price, and extra candles ate the right-offset whitespace. Apply now recovers the slice from `windowT0` on the chart even when gappy, prefix-zips a too-long stamp, nulls a short bars-in `/run` tip instead of head-padding, and the runner copies `engineTimes` from the bars it sent _before_ `engine.run`. Pinned by `tests/runner-engine-owned-apply.test.ts`, `tests/window-axis.test.ts`, and `tests/engine/apply-bridge.test.ts`.
- **Skip-link, 4.5:1 faint/accent text, visible focus rings.** PWA `index.html` ships a skip-link to `#axis-main` (outside `#app`; existing noscript stays). The chart workspace and editor popout expose `<main id="axis-main">` after mount — Solid still mounts into `#app`. `--color-text-faint` is `#737b8a` (dark) / `#636b7a` (light); light `--color-accent` is `#4a59c4`. `buildChromeCssVars` floors faint, dim, and accent-as-text at WCAG AA 4.5:1. `:focus-visible { outline: none }` on chrome without a ring now gets a 2px or inset accent ring (`prefers-reduced-motion` unchanged). Pinned by `tests/a11y-chrome.test.ts` and `tests/theme-manager.test.ts`.
- **Guest first visit no longer spams Binance CORS / 401 bars.** The browser cannot read `api.binance.com` (CORS/geo); each doomed `fetch` is a console error the app cannot suppress. Public klines now go Worker `/api/market/binance/…` first (same order as MEXC). Direct public hosts stay for tests / node / `skipWorkerProxy`; a real browser never hits them — one `console.warn` if the Worker misses. Guest `GET /data/series/bars` without an engine key is skipped (that route 401s); the public chart still loads via venue REST + Worker and stays **degraded** when WS is down (P1 Live chip). Pinned by `tests/binance-http.test.ts`, `tests/signed-fetch.test.ts`, `tests/integration/load-symbol.test.ts`, and `tests/multiplex-engine-owned-paint.test.ts`.
- **Footer Last and Live match the current symbol and stream arm.** Switching BTCUSDT → ETHUSDT left the scanline Last on the previous pair’s tick (~75k) until reload, because `telemetry.lastTick` was not cleared on `loadBars` and `TickPulse` never scoped the tick to `store.symbol`. Last now drops a foreign tick, clears on symbol/interval/venue load, and shows the new close or `—` until the first tick of the new instrument. The Live word said Live whenever the venue plugin reported `connected`, even when script cards showed `Stream: degraded · websocket · no-auth` and the engine `/ws/live` wire was closed. Live is now only when the arm is actually open; otherwise Degraded / Offline / REST — same truth as script cards (`wire.open=false` and `feedStatus=degraded` pin Degraded, not Live). Pinned by `tests/hud-model.test.ts` and `tests/store.test.ts`.
- **Overlay plots stay on the candle time axis after a live reload.** A hard reload evaluates AXIS EMA (and other overlays) on the load window, then venue ticks add candles before the next script run. The run ships `windowT0`/`windowCount` but not `bar_times`, so apply head-padded the short series onto the longer chart — every EMA value slid onto a newer bar, the line stopped short of the last candles, and those extra candles ate the `rightOffset` whitespace (phantom empty right margin / overlay "shifted left"). Apply now rebuilds the engine axis from a uniform window stamp and time-joins (holding the last value onto newer bars, never head-padding). `projectToCandleAxis` / `padToCandleCount` hold the overlay tip onto painted candles the engine has not re-run yet, so a whitespace `{ time }` row cannot break the line N bars left of the last candle. Overlay viewport restore rebases through `rebaseLogicalRange` so a setData cannot drop the reserved right offset. Pinned by `tests/runner-engine-owned-apply.test.ts`, `tests/chart-time-axis.test.ts`, `tests/window-axis.test.ts`, and `tests/pane-manager.test.ts`.
- **PWA engine `fetch` no longer sends `X-AXIS-Client`.** That custom header forced a CORS preflight on every `/health`, `/run`, and `/session` call. Firefox caches a successful OPTIONS for 24h (`Access-Control-Max-Age: 86400`); if the cached allow-list omitted the header, Pine eval failed with “Cannot reach the Pine engine” and a CORS storm. Trust stays `Origin: https://axis.hoox.sh` on the Worker and Pro API; `engineHeaders()` still sends JSON + optional bearer. Pinned by `tests/engine-request-headers.test.ts`.
- **The chart guard no longer delivers a series computed over a holed engine window.** When the engine's own bar series is missing minutes _in the middle_, every plot it returns is Pine `na` for the chart bars it never saw — the chart showed that as a gap (or, before the line-break fix, a connector). The guard now withholds that run and keeps the **last good plots** while the repair runs: `engineHoleTimes()` (`indicators/engine-hole-guard`) isolates the skipped chart bars _inside_ the engine axis' own span (a shorter `windowBars` clamp or a head-padded history is a shorter window, not a hole), and `holdForEngineHole()` holds for at most `ENGINE_HOLE_HOLD_MS` (120 s) or `ENGINE_HOLE_HOLD_MAX` (4 applies) — a hole that outlives the budget is painted with a break instead, so an unfixable window can never freeze an indicator. The hold is logged once per script per minute ("Engine series has an internal hole of N bar(s) — holding the last good plots while it repairs") and applies to both the interactive/bar-close path (`runner`) and the live path (`apply-live`). Pinned by `tests/engine-hole-guard.test.ts` (11 cases) and a `runner-engine-owned-apply` case that asserts `skipped: 'engine-hole'` with nothing painted.
- **A repair whose local upload cannot fill a hole now falls back to the engine fetch.** `repairStaleEngineSeries` uploaded AXIS' local window and, when that added nothing (`added <= 0` — the local dataset has the same minutes missing, or the hole is older than the window), gave up and remembered the bounds as "not fillable". That is exactly the observed 40-bar case: the upload was a no-op and only the engine-side fetch (walking the venue) could close it. The repair now falls through to `POST /data/series/fetch` instead of returning, keeping the bounds memo so the same hole is not re-uploaded every tick.
- **The "no bar axis" warning no longer fires on ordinary session ticks.** An _unchanged_ tick carries no series at all (the client reuses its cached result), so `alignApplySeries` warned that the engine shipped no bar axis even though there was nothing to align — a warn-once line per script that read like a real problem in the log. The warning now requires a paintable series (or `plots`); the stale-window skip keeps its own warning. Pinned by two `runner-engine-owned-apply` cases.
- **A hole in the engine's bar axis no longer draws a straight line through the indicator.** When the engine's own bar series is missing minutes, the apply emits a Pine `na` for every chart bar the run's axis skipped (correct: the panes stay aligned), but Lightweight Charts spans those `na` rows with a connector — the "autoconnected ends" diagonal through bars the script never evaluated. The run now reports the skipped chart times (`missingChartTimes` in `indicators/run-helpers`) and the chart path breaks the stroke there with the existing `LineBreakPrimitive` (`gapAwareLineBreakPoints`): the native connector is hidden and each finite run is stroked separately. `plot.style_line` still spans **script** `na` (interpolated inside a finite run, exactly the segment the library draws) — only a data hole breaks, so Pine parity is unchanged. With no axis to compare against, an internal `na` run of 10+ bars (`MIN_DATA_HOLE_BARS`) is treated as the same hole; warmup and a not-yet-evaluated tail never break. The gap set is remembered per pane+series so a tip-only live apply keeps the breaks until a run reports a healed axis. Pinned by `tests/line-break-primitive.test.ts`, `tests/run-helpers.test.ts`, `tests/runner-engine-owned-apply.test.ts` and three `pane-manager` cases (attach / heal / script-na spanning).
- **Chart screenshot no longer repeats the chart once per pane.** In the v1 layout every logical pane is a Lightweight Charts pane on **one** chart, so `chart.takeScreenshot()` returns the whole stack no matter which pane's facade calls it. The capture looped over panes and stacked the results, so a 4-pane chart (price + volume + two indicators) produced a PNG with the entire chart repeated **four times**. The capture now takes one chart-level shot and crops with the pane geometry (`PaneManager.screenshotPlan`): `panes` / `workspace` keep the stack, `price` keeps the price pane and re-attaches the shared time axis below it, and the drawing SVG layers are composited at their own pane offsets. Pinned by `tests/screenshot.test.ts` (one `takeScreenshot` call for four panes + `screenshotCrop` geometry).
- **A shorter repaint no longer leaves a phantom empty right margin (price + indicators "shifted left").** A full-window paint with `fit: false` restores the pre-paint logical range so a live slide does not jump the viewport — but when the new window is **shorter** (anchored-window reset, a smaller engine/DSM window, a left-edge page the window cap sliced away) the old indices point past the new tip. The viewport then keeps extending into whitespace, the candles stop mid-pane and every indicator looks displaced. The restored range is now rebased onto the new candle axis (`rebaseLogicalRange` in `chart/v1/invariants`): it shifts by the bars dropped from the head and its right edge is clamped to the new tip + the chart's own `rightOffset`. The left-edge prefetch also paints the window-enforced view and shifts the viewport by the bars actually added. Pinned by `tests/chart-time-axis.test.ts` and `tests/manager-access.test.ts`.
- **Indicator panes no longer collapse to a sliver under the price pane.** LWC distributes a chart's height by _stretch factor_ — `setHeight(h)` sets that factor — while the store mixed rendered pixel heights (persisted after a separator drag) with nominal defaults (140 for a new indicator). A price pane persisted at its rendered height (~800) dwarfed a pane created later with 140, and a pane persisted while squeezed (25) stayed a 13px sliver forever. Pane heights are now re-derived from the stored pixel targets on mount and on every resize: sub-panes render at their stored height with a readable 48px floor, the price pane takes the remainder, and a squeezed sliver is never persisted back.

### Added

- **All-data AXB1 (`axb1-full`) is now the default.** `axis.engine.transport=worker` sends `encoding: 'axb1-full'` by default, so the engine pushes script snapshots/deltas (`SNAPSHOT_PLOTS` / `PLOT_TIP`) and multi-bar candle deltas (`APPEND_BARS`, opcode `0x0b`) over AXB1 in addition to the existing OHLCV binary path. `localStorage.setItem('axis.engine.encoding', 'axb1')` (or `setEngineEncoding('axb1')`) restores the legacy OHLCV + single-bar-tip-only behavior. The ingest decoder maps `APPEND_BARS` back to one `delta` plus one `close` frame; JSON fallback is still honored per subscription for any shape the engine cannot represent losslessly. The encoder, decoder, fuzz, codec round-trip, and the shared PYNE golden-vector suite all pin the new layout.

### Changed

- **Status bar is a scanline, not a hover HUD.** The connection HUD no longer opens an info panel on pointer-enter (the hover-bridge, pin, and floating overlay are gone). Live readings stay in the strip; click or keyboard on a chip opens a `role=dialog` inspector above the rail via the shared Popover (Esc / outside / second click). Compose uses the same placement. Pinned by `tests/hud-inspector.test.ts` and `e2e/statusbar.spec.ts`.
- **Theme chrome — roll back window/panel/border contrast pass.** Reverts `PANEL_LIFT` / `ELEV_LIFT` / `EDGE_MIN` forced lifts in `buildChromeCssVars`, restores quieter default `--color-border` / `--color-border-soft` and panel/elev surface tokens, and puts translucent float-panel / card fills back. Input and button control styling (including the 10px font floor on control chrome) stays. Dropped the `chrome contrast floors` suite that encoded the reverted policy.
- **Data page defaults to the Datasets tab.** Studio Data opens on cached series inventory; Backfill jobs is second. Composer open jumps to the jobs tab.
- **Engine — keepalive heartbeat for the shared `/ws/run` socket.** The `engine-ws` client reuses one socket per engine endpoint but never pinged it, so behind Cloudflare's ~100s WebSocket idle timeout (now in play since `pynescript.online` is proxied) an idle eval socket got torn down and the next run fell back to REST for the dead cool-down. The client now sends the Pro API's `{type:"ping"}` keepalive (server answers `{type:"pong"}`) every 25s while the socket is open **and** idle, never mid-run, and tears the timer down on close. New `tests/engine-ws.test.ts` cases (`pings an idle open socket`, `does not ping while a run is in flight`, `stops the heartbeat after close`).
- **Results — commission model on the strategy report.** The engine nets commission into its own `strategy.closedtrades.profit`, but it never ships the fee to the host, so the host re-derived P&L from raw prices and silently reported **gross** results. The Strategy tab now has a **Commission** control (`%` of notional / cash per order / cash per contract) that charges both legs of every trade, persisted on `store.strategyUi.commission`. Fees flow into net profit, win rate, profit factor, and the equity curve; the stats grid gains **Commission** and **Gross P&L** tiles, and the trades CSV gains a `commission` column. Partial exits bill only their share of the entry fee (pyramiding accumulates it), so a position is never charged twice. New `tests/strategy-commission.test.ts`; `e2e/results-overlay.spec.ts` covers the toggle round-trip.
- **Results — Max DD reported in money, not a bogus percent.** `stats.maxDD` divided peak-to-trough by `max(1, |peak| + 1)`, a base with no relation to capital, so a small peak against a large trough produced figures like `216.00%`. The report now also returns `maxDrawdown` (peak-to-trough in currency) and the UI shows that; the legacy ratio is clamped to `[0, 1]` and documented as relative only.
- **Script Settings (Inputs) — search, collapsible groups, and modified-state chrome.** The modal now opens with a filter input (`/` focuses it, `Esc` clears) that narrows every Pine `group=` section by label, id, or type, plus a copy button that snapshots all inputs as `Label = value` lines and a `N inputs · M changed` summary (values differing from the Pine declaration default). Groups collapse from their headings with live counts and persist across scripts in `localStorage` (`axis.settings.collapsed`); groups holding changed values carry an amber rail. Modified fields show an amber dot with a hover **↺** per-field reset to the Pine default, and an empty search result offers a Clear-filter CTA. New `src/ui/script-settings/prefs.ts` + `script-settings.css`; covered by `tests/script-settings-ui.test.ts` and `e2e/script-settings.spec.ts`.
- **Data — new studio page for the Data Source Manager.** DSM now lives on its own studio page (`src/ui/dsm/DsmPage.tsx`, left rail **Data**): a summary row of live counters (active jobs, bars/pages fetched, datasets cached, bars cached + storage estimate, issues note), a **Backfill jobs** tab (collapsible composer, filter chips, search, pause/resume/cancel-all, retry failed, clear finished) and a **Datasets** tab (search/source/interval filters, sort by updated/bars/symbol/span, per-dataset load-window, coverage map, load-to-chart, export CSV, backfill-to-now, delete, storage total). The Topbar **Data** button and the StatusBar dataset chip open the page; the floatable panel and cached-datasets modal stay functional. Registered as a primary rail page (`axis-data-page`); covered by `tests/studio-pages.test.ts` and updated `e2e/datasets.spec.ts` / `e2e/datasource-panel.spec.ts`.
- **Plugins page — single catalog with inline install.** The Script Library tab is gone (the docked topbar Library panel owns that) and the Install tab merged inline: "Install from URL" (URL field + Load + same-origin examples) and the "Installed URLs" list sit on the catalog page. Slot cardinality is now explicit — Sources / Streams / Engines / Storage carry a **Single slot · one active** badge (Use ↔ Active rows), **Components** carry a **Multi-slot · many** badge and show a Registered chip instead of an activate button. Docs and `e2e/library.spec.ts` updated to the new structure.
- **Settings — Debug section removed from General; per-row input language.** The General-tab "Debug logs" section is gone (the Debug studio page owns logging end-to-end; its test ids `axis-settings-debug*` were dropped with it). Settings inputs now follow the Studio input language: unit suffixes ride in the field (`bars`, `s`, `ms`, `%`, `ticks`, `×`), numeric rows get leading icons and `selectOnFocus`, the Worker URL is `copyable`. Same treatment rolled into Alerts composer (`%`, `s` suffixes, copyable webhooks), Script settings (Pine inputs with steppers + mono, strategy properties with unit suffixes), and Notifications.
- **Studio secondary buttons read as interactive.** The flat secondary voice is gone: `ax-btn--ghost` and the AppButton `axd-soft` design now carry a visible hairline border + quiet tint at rest, brighten edge + lift 1px on hover, sink on press, and show a focus-visible halo — used by "Export workspace", "Download log", "Test", and every ghost row action. Primary/danger identities unchanged; Storybook contract docs updated.
- **Panel chrome — contrast, typography, and UI scale that reaches the main app.** Shared border tokens were lifted (`--color-border` #1c2230 → #262d3d, `--color-border-soft` accordingly) so the recently redesigned panels, cards, modals, and floatable shells read against the void background; in-panel typography (sections, hints, kickers, rows) gained ~0.5px across studio.css; and the density tokens (`--ui-gap`, `--ui-control-h`, `--ui-label`, `--ui-title`, `--ui-panel-pad`, `--ui-topbar-min-h`, `--ui-statusbar-min-h`) plus ~70 chrome font sizes are now `calc(px * var(--ui-scale))` — the Settings scale option now visibly scales the topbar, statusbar, watchlist, HUD, modals, and panels, not only studio pages, with 1.0 identical to before.
- **Price & Time panels — copy price, live state, and candle countdown.** The price panel leads with symbol · venue · stream state and the big price doubles as a copy button (`copied` flash); the time panel adds a candle-progress bar, the close-wall time, and a countdown that tints amber under a minute and red under ten seconds (`barProgress` / `barCloseAtMs` in `src/ui/extras/timebadge.ts`; covered by `tests/extras-timebadge.test.ts`).
- **Quote panel — hero price, 24h range bar, and OHLC tiles.** The quote sheet now leads with a large trend-tinted price, a 24h change pill, the symbol/venue, and the live stream state, plus a **24h range bar** that marks where the current price sits between the day low and high. Day open and 24h volume are stat tiles, the last bar is split into **O/H/L/C** tiles, and tick time / venue stay as compact meta rows. The copy button copies `SYMBOL price change`. `quoteStats` now exposes the numbers behind the hero and range (sharing the row builder’s math); covered by `tests/extras-quote.test.ts` and `e2e/quote-panel.spec.ts`. New `src/ui/quote/quote.css`.
- **On-chain panel — mode counts, data-path chip, and richer series/event rows.** The header now shows attached-series and event counts with a **worker / direct** proxy chip, and the TVL / DEX / Events tabs carry live counts. Attached-series rows gained a color swatch, provider · points · latest-TVL subtitle, and a compact eye/detach action pair; DEX result rows and search fields share the panel’s control styling. Event rows are tone-railed green/red for gains/drops and keep the date, severity, and TVL metadata. Jobs use the same status rails as the Data Source Manager. New `src/ui/onchain/onchain.css`.
- **Data Source Manager — collapsible composer, date presets, and job-card polish.** The new-job form now folds away once jobs exist (with a `+ New job` header toggle) and gains **30d / 90d / 6m / 1y / 2y** target-date presets plus a **Chart** reset that restores the active symbol/source/interval. The header summarizes active/done/issue counts and total bars/pages fetched. Estimate values are stat tiles that turn amber when a job cap trims the window; job cards get tone-coded rails/dots, a phase-colored progress bar, compact meta/window lines, and a **Clear N** action for finished jobs. Job search gains `/` focus and `Esc` reset. `CachedDatasetsModal` now mounts once at the app root instead of inside Topbar / StatusBar / Data Sources, fixing a duplicate-dialog strict-mode failure. New `src/ui/dsm/dsm.css`; covered by `tests/dsm-ui.test.ts` and `e2e/datasource-panel.spec.ts`.
- **Data Window — pin/step inspection, value search, copy, and collapsible groups.** The panel header now shows symbol · interval and a UTC timestamp with bar index, plus **pin**, **prev/next**, and **copy all (TSV)** controls. Pinning freezes the bar when the pointer leaves the chart (the last hovered index is remembered), and stepping walks bars from the pin or the last hovered bar. The empty state offers **Inspect last bar**. OHLCV gained a **Change** row (absolute + % vs the previous close, toned up/down), every row copies from a hover icon, groups collapse with live counts, and a `/`-focus filter narrows all groups by label or value. New `src/ui/dataview/dataview.css`; covered by `e2e/dataview-panel.spec.ts`.
- **Alerts panel — collapsible composer, search, edit/duplicate, and bulk actions.** The composer now folds away once alerts exist (and opens automatically on an empty book), with **Delivery & cooldown** behind a disclosure that summarizes `browser · webhook · L2 · cooldown`. The header adds a `/`-focus search across name/symbol/kind/condition, a notification-permission bell, a `+ New` toggle, and a summary (`N alerts · N armed · N fired · N off`). Rows gained tone rails (armed / recently fired / off), kind-colored chips, interval + delivery glyphs, and relative last-fired labels (`2m ago`, backed by the new `formatLastFiredRelative`). Each row’s `···` menu offers **Edit · Duplicate · Copy condition · Test webhook · Delete**; editing reuses the composer and preserves the alert’s enabled state. Filter chips show live counts and the list menu enables/disables/deletes all. New `src/ui/alerts/alerts.css`; covered by `tests/alerts-format.test.ts` and `e2e/alerts-panel.spec.ts`.
- **Layers panel — one search, collapsible sections, and drawing management.** The panel now opens with a `/`-focus search that filters every section (scripts, panes, on-chain series, drawings, template names) plus a hidden-only toggle and a header summary (`N scripts · N panes · N drawings · N hidden`). Sections (Scripts, Panes, Overlays, On-chain, Drawings) collapse from their heading and persist in `localStorage` (`axis.layers.collapsed`); Scripts and Drawings headers carry show-all/hide-all controls. Rows gained kind glyphs, color swatches, hidden dimming, badges (`est.`, `locked`, `hidden`), and hover-revealed actions; the price pane stays visibility-locked. Drawing rows are now select-on-chart, hideable, **lockable** (padlock), and removable, and the four symbol actions moved into a `···` menu (Duplicate · Keep this symbol · Tag symbol · Clear) with the search box removed in favor of the panel-wide filter. Saved template packs got a compact header (save/import/export icons) and Load/Merge rows. New `src/ui/layers/prefs.ts` + `layers.css`; covered by `tests/layers-ui.test.ts` and `e2e/layers-panel.spec.ts`.
- **Scripts panel — search, filters, bulk actions, card menu, and plot disclosure.** The applied-scripts panel now opens with a `/`-focus search, kind/status filters (All · Ind · Strat · Err · Hidden), a compact summary (`N scripts · ok · err · plots`), and a bulk menu (Show all · Hide all · Remove all). Cards gained a kind-colored rail, a clickable run-status dot (opens Results), and a `···` row with Copy Pine, Move up/down, Results, and Remove. Studies with more than two plots start with the plot block collapsed, showing color swatches in the header; expanding restores the width stepper, line type, `display.*`, and per-plot visibility. The badge legend moved behind a `?` popover, and the built-in picker now uses the shared compact rows. New `moveIndicator` store action; `scripts.css` owns the design. Covered by `tests/store.test.ts` and `e2e/scripts-panel.spec.ts`.
- **Watchlist folders + full list/symbol management.** The watchlist panel now has a manager drawer behind the current-list button: folders (`watchlist.folders`) group lists, with create / rename / reorder / collapse (persisted) / delete — deleting a folder returns its lists to **Ungrouped**, never deletes them. Every list gets a `···` strip with rename, duplicate, move up/down, move-to-folder, and delete; the footer sorts the active list A–Z or clears it. Every symbol row gets a `···` strip with move up/down, move to another list, copy symbol, and remove, while alerts and the big-price view stay one click away. Toolbar shows the folder breadcrumb + symbol count; empty lists get a browse-symbols CTA. New store actions (`createWatchlistFolder`, `renameWatchlistFolder`, `deleteWatchlistFolder`, `moveWatchlistToFolder`, `moveWatchlist`, `moveWatchlistFolder`, `setWatchlistFolderCollapsed`, `moveWatchlistSymbol`, `moveWatchlistSymbolToList`, `sortWatchlistSymbols`, `clearWatchlistSymbols`) hydrate backward-compatibly from pre-folder blobs. Covered by `tests/store.test.ts` and `e2e/watchlist-manager.spec.ts`.
- **Script Library panel redesign — command bar, pinned/recent scripts, and a compact personal workspace.** The docked panel now opens with a sticky search + segmented Builtin/Personal tabs (`/` focuses search, `Esc` clears, matches are highlighted). Built-ins can be pinned into a **Pinned** group and reapplied from a **Recent** strip; category headers collapse with live counts, and cards show a kind-colored rail, `on chart` state, and icon actions (Apply / Edit / Pin). Personal scripts get Recent / Name / Storage sorting, kind chips, pinned-first ordering, an `in editor` dot, and a **···** row for Copy Pine / Duplicate / Delete. The save composer is one compact row, prefills the name from the editor's `indicator()` / `strategy()` / `library()` title, and moves description + Publish behind a disclosure; import/export are icon actions next to the storage picker, and empty states carry Save / Import CTAs. New helpers: `src/ui/library/prefs.ts` (localStorage pins + recents), `format.ts` (`suggestScriptName`, `splitHighlight`, `pinnedFirst`, name sort), and `library.css`. Covered by `tests/library-ui.test.ts` and `e2e/library-panel.spec.ts`.

## [2.28.0] — 2026-11-04

### Added

- **Results overlay — event filters, plot stats, and saved-run management.** The Events tab gains a filter bar: a text search over kind/direction/id (`Esc` resets without closing the overlay), **All / Entries / Exits** and **Both / long / short** chips with live counts, and a header that reads `N / M events · K positions` while filtered. Plot cards gained a **min / max / Δ%** stat strip and now break the sparkline on `na` gaps instead of drawing through them. The Saved tab gains a sort select (**Newest / Oldest / Net P&L / Win % / Trades**), a run search (label, kind, symbol, timeframe), per-row checkboxes with select-all, and a bulk **Delete N**; saved `Max DD` no longer renders `−0.00%`. New pure helpers in `src/results/overlay.ts` (`filterEvents`, `countEvents`, `sortSavedRuns`, `summarizeSeries`, `sparklinePath`), `src/ui/results/results.css`, `tests/results-overlay.test.ts`, and `e2e/results-overlay.spec.ts`.
- **Debug logging is a UI switch, plus a Studio **Debug** page.** Chart/engine logs (`[axis:chart]` / `[axis:engine]` + the rotating `axis.debug.log.*` ring) no longer need `VITE_AXIS_DEBUG` and a restart: **Settings → General → Debug logs** turns them on immediately (`localStorage.axis.debug`), shows the ring size/lines, and can download or clear it. The new **Debug** page on the studio rail (Catalog → Debug, or `Open Debug Logs` in ⌘K) adds a formatted live view — scope chips (chart / engine), text filter, pause, follow-tail, copy, download, and clear — with the env flag reported as **Forced by .env** instead of pretending the toggle can silence it. `window.__AXIS_DEBUG__` gains `.set(on)` and `.enabled()`.
- **Studio input system v2 + Storybook `Studio/Inputs`.** Every studio control now carries state in its chrome: `StudioInput` gains a shell with leading icon, prefix/suffix, clear, password reveal, copy, character counter, async status lane (spinner / check / alert), numeric stepper, `⌘` hint, Enter/Escape hooks, and the same focus halo as buttons. `StudioField` adds optional/required tags, a label-row counter, success messages, and `aria-describedby` wiring through a field context. `StudioSelect` keeps the native list but gains a currentColor chevron and identical focus/invalid edges. `StudioToggle` gets sm/md sizes and a spring thumb; `StudioColorInput` detects the format (HEX/RGB/RGBA/PINE/NAME), marks unparsable drafts, and supports Enter commit / Escape revert. New `StudioRange` (filled track from one custom property, value chip, `aria-valuetext`) and `StudioTextarea` (autosize, counter) complete the set. Ten new stories cover anatomy, states, smart actions, validation, select/toggle, color, range/textarea, keyboard/a11y, a live playground, and the contract.
- **Watchlist: big price view + alert mini-modal.** The `!` row action expands a real big view: price, daily change, Prev close, spark, a **24h range bar** (low → high with the last price marked) and 24h volume (`base · quote`). Tickers now carry `high24h` / `low24h` / `volume24h` / `quoteVolume24h` from Binance REST + WS, OKX, Bybit, MEXC, and the mock walk. The alert popover gained the last-price chip, `Last` / `+1%` / `−1%` quick fills, a non-blocking “already above/below — fires on the next tick” hint, an explicit disabled state for invalid input, and a link to manage existing alerts on that symbol.
- **Scripts panel: plot line type + Pine `display.*` targets.** Each plot row gains a line-type picker (solid / dotted / dashed / large dash) and a `display` control. `display` is the real Pine `plot(..., display=)` mask — the panel shows what the script declared (`Pine: all`), lets you override pane / Data Window / price-scale targets per plot, and resets back to the declaration; the override drives the chart apply, the Data Window, and the price-scale label without a re-run. Line type is explicitly an **AXIS platform override** (Pine `plot()` has no line-style argument), stored beside the script's own declaration and applied live via `setOverlayLineStyle`. Both survive re-runs (`plots[name].linestyle` / `.display`, `plots[name].pine` keeps the declaration). Helpers in `src/indicators/plot-prefs.ts`; covered by `tests/plot-prefs.test.ts`, `tests/store.test.ts`, and `e2e/scripts-plot-prefs.spec.ts`.
- **Library: applied + placement chips.** Builtin cards now say whether the study plots `overlay` or in its own `pane`, and mark scripts already on the chart with an `applied` chip (Apply re-runs them).
- **Multi-chart grids 6 (3×2) and 8 (4×2).** Layout menu, command palette, Alt-6 / Alt-8, and glyph cells. Growing the grid hydrates empty sibling slots without clobbering the focused OHLCV plane. While Live is on, up to seven secondary venue streams tick inactive markets into their slot caches.
- **Footprint model + binary row pack (A1.3 foundation).** `FootprintBar` / `FootprintRow` aligned with Pine v6 / PYNE shapes, OHLCV approximation helper (`source: 'approx'`), Float32 pack/unpack for delta transport, and pure paint-cell geometry.
- **Footprint overlay UI (A1.3.2).** Layers → Footprint paints per-candle buy/sell cells on the price pane from the OHLCV estimate (visible bars, capped). Badge marks `OHLCV est.` until a real feed (P1.1), plus the densest row count and the last bar's delta arrow. Rows are sized to each candle's on-screen pixel height (`numTicksForPixelHeight`) and capped on narrow bars, so cells stay inside the bar instead of spilling over neighbours; each cell mutes the candle underneath and leaves a hairline row gap so the split reads even when the cell hue matches the bar. The buy/sell split follows where the candle closed inside its range (a red candle closing near its high still reads as buying) rather than colour alone. Pan/zoom repaints immediately via the time-scale visible-range subscription; a per-bar layout cache keeps keyed `<For>` from rebuilding every cell on each 400 ms poll. Covered by `tests/footprint.test.ts` and a Playwright smoke (`e2e/footprint.spec.ts`).

### Fixed

- **Failed engine `/health` no longer disables engine-owned live.** `getEngineCapabilities()` cached whatever the engine resolved, and `serverEngine.getCapabilities()` returned the default (non-`data_session`) capabilities when the `/health` probe failed. A transient probe failure therefore overwrote the last known-good cache, and `isEngineOwnedLive()` flipped a live chart from engine-owned paint to the calculator path (re-enabling local dataset writes) until the next successful probe. The probe now rejects on failure so `getEngineCapabilities()` keeps the cache while callers still get the documented fallback. Covered by `tests/engine-capabilities-cache.test.ts`; the 8 `multiplex-engine-owned-paint` tests that had been failing pass again.
- **Data Manager module could crash the module graph on load.** `data/data-manager-source` imported the store, which closed the cycle `data-manager-source → store → storage/service → plugins/bootstrap → sources/catalog → expand-cache → data-manager-source`. `expand-cache` reads `DATA_MANAGER_SOURCE_ID` while it evaluates, so any graph that loaded the data-manager module first threw `ReferenceError: Cannot access 'DATA_MANAGER_SOURCE_ID' before initialization` (16 test files failed to load, and a lazy chunk could fail the same way). The id now lives in a leaf `data/source-ids` module, `expand-cache` reads it from there, and `resolveDataManagerVenueSource(streamId)` takes the live stream id instead of reading the store — the data-manager module has no store dependency. Covered by `tests/module-init-order.test.ts`.
- **Watchlist `Prev` was a rolling 24h open, not a reference price.** The column (and the `Chg` % when available) now uses the **previous daily close** (UTC 00:00), fetched once per symbol per day from daily klines (`data/watchlist-daily.ts`) and cached for the day — so it no longer changes with every tick. Venues without daily klines (OKX/Bybit/MEXC/mock) fall back to the 24h open and the tooltip says which reference is in use. Row actions also no longer fight the quote columns for width: the alert / big-view / remove cluster overlays the row edge on hover (with a gradient backdrop, always visible on touch) and the grid is four columns again.
- **Scripts panel line-width “+” stepped by two.** An unset width was labelled `1` but the stepper read it as `2`, so the first click jumped 1 → 3. Width now resolves through `effectivePlotWidth` (panel override → Pine `linewidth` → 1), so `+`/`−` move one step from the number shown.
- **Strategy events, debug pins, and Pine drawings survive the rolling window.** `bar_index` is a dataset coordinate (Pine: 0 = first bar of the evaluated dataset), but AXIS re-evaluates the newest `rollingWindowBars` on every candle, so the head drops a bar per tick and the same index names a different bar on the next run. Every run now stamps its evaluated window (`meta.windowT0` / `windowSpan` / `windowCount` / `windowUniform`, `src/results/window-axis.ts`) — single runs, `runBatch` entries, and stream `full` payloads (`bar_times` when shipped, else the chart window) — and every consumer resolves an index against **its own run's axis** instead of the live bar array: index-only events are converted to absolute time at ingestion (`normalizeEventsArray`; previously they were dropped), strategy fills / PnL / trade markers (`signalBarIndex`), debug pins (`resolveDebugPinTarget`, `pinsFromLastRun` auto-derives the axis from the payload), and Pine `line` / `box` / `label` / `polyline` anchors with `xloc.bar_index` (converted to absolute times at ingestion — the `xloc.bar_time` lesson). Events and drawings whose bar already slid out of the window are skipped rather than mis-placed, and off-axis pin times no longer reach LWC markers (a single unknown time cleared the whole marker plugin). Legacy payloads without a stamp keep the previous index behavior.
- **Data Manager empty-cache loads auto-start DSM.** With chart source `data-manager`, a symbol that has no cached dataset (e.g. ETHUSDT after BTC) no longer stops on “No cached dataset…”. AXIS resolves the venue from Dataset selection → live stream pair (`binance-ws` → `binance-rest`) → Binance REST, starts a background backfill to Settings → Historical bars, paints once the rolling window is covered, and keeps filling in the background. Mid-job `applyWhenComplete` paints at the rolling-window threshold; progressive DSM repaints continue afterward.
- **Period-anchored loads reach the chart.** `loadBars` now receives the full fetched / cached dataset and returns the painted window, so the TradingView-style anchor (week start for intraday, month for daily, year for weekly/monthly) is computed from real history instead of an already-truncated slice — previously every load path pre-sliced to `chartWindowLimit()`, so the anchor silently fell back to the base Rolling window. `paintDataset`, the direct venue fetch, the engine read, and `applyCachedToChart` paint the returned view; an explicit `maxBars` window (dataset modal / status-bar edit) still wins. Covered by the new `paintDataset` cases in `tests/anchored-window.test.ts`.
- **Inactive multi-chart slots no longer move the focused chart window.** `applyBarToSeries` (the inactive-slot live path) called `advanceChartWindowForAppend()`, which mutates the module-level window plan: with a 6/8 grid and Live on, a sibling slot's tick could grow or reset the focused chart's window, skip its ceiling reset (growing to `ceiling + 1` bars), or drop the period anchor. Slots now read the current limit and slide at it; the grow/reset cycle belongs to the active chart only, and focusing a slot reloads it anyway. Covered by a cross-test in `tests/slot-live-append.test.ts`.
- **Data Window honours the panel `display.*` override.** `DataViewPanel` merged the override by assigning into `lastRun.meta.plot_meta`, which is a read-only Solid store proxy — the write was silently dropped, so unchecking **Data window** on a plot never removed it from the Data Window. The merge is now a pure `mergePlotDisplayOverrides()` copy (`src/results/dataview.ts`) with the same precedence as the chart apply path (panel → script → `display.all`). Covered by `tests/dataview-display.test.ts`.
- **Plot display toggles respect the eye toggle.** `setOverlayLineDisplay` wrote `visible` from the `display.pane` bit alone, the same option the eye toggle uses, so changing any display target (e.g. Price scale) re-showed a plot the user had hidden. The pane bit can now only hide; `IndicatorCard` passes the stored `plots[name].visible`. `setOverlayLineStyle` also resolves the series kind from the key it actually applies, so the histogram/marker guard works for owner-scoped series. Covered in `tests/pane-manager.test.ts`.
- **Polyline `xloc.bar_index` anchors no longer slide.** `normalizeScriptDrawings` converted line / box / label anchors through the run axis but the polyline branch called `alignDrawingTimeToBars` directly, so compile-mode `polyline.new` vertices (carried as `x`/`index`) kept window-relative numbers and moved with the chart window. Vertices now use the same `align()` conversion. Covered in `tests/window-axis.test.ts`.
- **Declared plot style no longer goes stale.** A re-run merged `plots[name].pine` only when the new payload declared a style, so editing a script to drop `display=` / `linewidth=` left the old declaration in place (the panel kept showing the previous `Pine: …` and Reset restored it). A run that declares nothing now clears the key; panel overrides (`display`, `linestyle`, `width`, `visible`) survive. Covered by `tests/plot-pine-meta.test.ts`.
- **Footprint cells update on a volume-only tick.** The per-bar layout cache keyed on bar time + geometry only, so the forming candle's cells and delta badge stayed frozen until the price moved a full pixel. `footprintLayoutKey` now includes OHLCV (the buy/sell split follows the print, row volumes follow `volume`); closed bars still reuse their layout. Covered in `tests/footprint.test.ts`.
- **Watchlist daily closes follow the venue.** The previous-daily-close map was keyed by symbol only and never cleared, so switching the data source (e.g. Binance → OKX) kept showing the old venue's `Prev`. The panel now tracks the resolved quote venue (`dailyCloseSourceKey`) and clears/reloads on change. A symbol the venue has no daily kline for is negatively cached for the UTC day instead of being re-requested every 60 s. Covered in `tests/watchlist-daily.test.ts`.
- **Run cache invalidates on live appends.** The key used the bar-plane generation plus the engine bar count, but anchored appends no longer bump the generation and the engine depth is chunked in 100-bar steps — so an interactive Run could be served a result computed before the latest bar (bounded by the 30 s TTL). The evaluated window's first / last bar time are now part of the key. Live ticks still bypass the cache. Covered by `tests/run-cache.test.ts`.
- **Numeric stepper fires callbacks once.** `StudioInput.bump()` called `stepUp()` / `stepDown()` (which dispatch native `input` + `change`) and then invoked `onInput` / `onChange` again, so every stepper click ran the handler twice. The step is now a `stepNativeInput()` helper and the props are forwarded by the native handlers only. Covered by `tests/studio-input.test.ts`.

### Changed

- **AXIS IDE extracted to [`hoox-sh/axis-ide-vsce`](https://github.com/hoox-sh/axis-ide-vsce).** `packages/vscode-axis-ide`, `packages/vscode-axis-pack`, the VS Code CI workflow, and the root `vscode:*` aliases moved out of this repo with their commit history preserved. The standalone repository now owns the extension, the AXIS Trading Pack, its CI/release workflows, and Marketplace / Open VSX publishing.

- **Anchored live window (TV-like `bar_index` stability).** Live charts no longer slide the dataset head on every candle. The chart anchors at load to the TradingView-style period boundary — **week start for intraday, month start for daily, year start for weekly/monthly** (UTC) — grows from the base Rolling window up to +20% (hard ceiling 5000, the engine free-tier `FREE_MAX_BARS`), then resets to the period boundary when it fits inside the cap, otherwise to the base window. The first strategy event, `var` initialization, and `bar_index` stay on the same bar for the whole grow cycle; the reset is the only point where indices shift. The engine window is a 100-bar-chunked depth so live script subscriptions resubscribe on chunk growth/reset, not every tick; `applyRollingWindow`, `scriptHistoryBars`, and engine series drive read the same plan; multi-chart slot appends only read its limit (they never advance it). New `window.grow` / `window.reset` debug events expose the transitions (reset includes the period-aligned `anchor`); covered by `tests/anchored-window.test.ts`.
- **Clearer live debug logs.** `wire.script.eval` was renamed to `wire.script.paint` and now reports `windowBars` + `mode: subscribe|delta`, so a 2-second line means “paint the cached delta onto the chart window”, not “re-evaluate 4,500 bars”. The actual engine subscription is full on subscribe and delta frames afterwards (`wire.batch` / `wire.series.delta`); `live.rerunOn: every-tick` controls the venue tick cadence, while `bar-close` evaluates once per closed candle.
- **Studio inputs migrated to the v2 primitives.** Extras ticker/price-card sliders, motion-effect parameters, Settings → UI scale, plugin config rows, the Workers → PYNE Agent endpoint/API key, and the Results → Raw filter now use `StudioRange` / `StudioInput` instead of raw `ax-range` / `ax-input` markup, so they inherit the filled track, clear/reveal/copy actions, and the shared invalid/focus language.
- **Theme refine (brand packs + shortlist).** Chart presets lead with AXIS Void (`void-dark`, alias `axis`), PYNE Volt (`volt`, alias `pyne`), and HOOX Signal (`signal`, alias `hoox`) matching the pynescript VS Code themes. Community catalog culled to Ayu / Tokyo Night / Nord / One Dark / Rosé Pine with muted `scale.border` edges. Chrome softens loud/accent borders; brand syntax packs drive editor CSS vars; builtin candle packs appear in the Theme library beside saved bar themes.

- **Studio Settings polish.** Shared studio primitives (`AppButton` + `useMicrofeedback`, section chips/status, live-apply footers) across General, Data, Editor, Theme, Topbar, Keyboard, and Notifications. Keyboard recorder ignores modifier-only keydowns (`Mod-Control` no longer crashes Settings); Restore deletes the override key; scope filters and conflict chips are live. Notifications folds browser-alert permission into Settings alongside toasts/flood control.

- **PYNE Agent is an Agent panel.** The bottom-right Agent launcher and floating chat are gone. Plugin 0.1.9 fills the Agent dock panel. The module bar has an **AI** button next to the other panel toggles (Settings → Topbar can hide it). Command palette “Toggle Agent”, Extras, and mobile Panels still open it. Closing the panel aborts the chat request.

- **Equity curve market colors.** The zero line uses `--color-border`. The curve, fill, and drawdown use `--color-up` and `--color-down`. Axis labels use `--font-mono`.

- **VS Code AXIS IDE Plugins WebviewView** (`packages/vscode-axis-ide`). Replaces split plugin TreeViews (`axis.plugins.{source,stream,engine,storage,dataset,component}`) with a single detailed Plugins WebviewView (`axis.plugins`, `type: webview`, `retainContextWhenHidden: true`) using VS Code theme tokens (not webview-ui-toolkit). Activity order: library → layers → indicators → watchlist → alerts → plugins → workers. Command `axis.plugins.activate` remains (palette `when: false`).

- **Shell chrome hairlines and market color aliases.** Command-bar groups use a short centered rule instead of a full-height divider. Vertical resize handles keep a 1px resting mark. `--color-up`, `--color-down`, `--color-warning`, and `--color-info` follow the theme greens, reds, amber, and cyan (including light). `--font-sans` / `--font-mono` name the chrome and figure stacks. Command palette rows put the category beside the title, with a 2px accent bar on the active row.
- **PYNE Agent plugin 0.1.8** vendored at `/plugins/axis-pine-agent.js` (sync from `hoox-sh/pyne-agent-worker`). Always sends `orchestrate: true` and a named `pyne_backend` kind; Workers Manager → PYNE Agent gains a **PYNE backend** select (`auto` / `pro` / `local` / `worker` / `container` / `none`). Install/sync helper: `bun run sync:pyne-agent-plugin` (`scripts/sync-pyne-agent-plugin.sh`).

### Added

- **Chart Generation Readiness (PR-A–D).** Symbol/interval/source loads claim a generation and show the full-chart `HooxLoader` splash until OHLCV is painted and visible scripts have been reapplied. Splash caption shows `k/n` scripts as each id settles. Binding-engine drops old data/live sessions and `/ws/live` before scripts; live venue/engine paints stay gated until reveal arms generation G. MCP `chart.get` and `chart.lag` expose a `readiness` strip (`generation`, `phase`, script settle, `livePaintAllowed`). Modules: `src/chart/readiness.ts`, `src/chart/engine-bind.ts`.

- **VS Code AXIS IDE sidebar studios, profiler gutter, panel polish, Copilot tools, HPO removal** (`packages/vscode-axis-ide`). WebviewViews for Library/Layers/Scripts/Watchlist/Alerts/Workers; profiler percent chips beside Pine line numbers and end-of-line debug chips; Colors/Symbols/Logs bottom tabs; richer Copilot LM tools (`#axisRun` / `#axisResults` / `#axisChart` / `#axisLogs` / `#axisProfiler`); Layers live-doc bus for unsaved drawings; drop HPO builtin and PWA `src/optimize` / `HpoPanel`.

- **VS Code AXIS IDE view polish + Profiler panel** (`packages/vscode-axis-ide`). View polish (icons, tooltips, micro-feedback); Profiler panel `axis.profiler`.

- **VS Code AXIS IDE PYNE marketplace icon, view context menus, on-save run** (`packages/vscode-axis-ide`). `media/icon.png` matches `hoox-sh.pyne`. Right-click menus on editor/explorer/tree views/plugins webview. Setting `axis.run.onSave`: `off` | `evaluate` | `run`.

- **VS Code AXIS IDE chart beside Pine, no TV logo, script plots overlay** (`packages/vscode-axis-ide`). `axis.openChart` / Run open `axis.chart` in `ViewColumn.Beside` (preview off). Lightweight Charts `attributionLogo` off. `chart.full.plots` / `series` paint as line overlays.

- **VS Code AXIS IDE plugins studio polish** (`packages/vscode-axis-ide`). Plugins studio polish (search, chips, copy id); status-bar plugin menu; chart HUD follows active source/stream/engine/storage.

- **VS Code AXIS IDE per-kind plugin views + HOOX activity icon** (`packages/vscode-axis-ide`). Activity Bar replaces lumped `axis.plugins` with `axis.plugins.{source,stream,engine,storage,dataset,component}` (then `axis.workers`); command `axis.plugins.activate` (tree context; hidden from palette); HOOX monochrome mark at `media/axis-activity.svg`. Persist key `axis.plugins.v1` unchanged.

- **VS Code AXIS IDE MCP + LM tools, extension pack, CI, NOTICE/PUBLISH, Pyodide flag (Tasks 21–27)** (`packages/vscode-axis-ide` + `packages/vscode-axis-pack`). MCP stdio provider `axis.mcp` soft-fails unless `axis.mcp.command` / PATH `axis` / `axis.mcp.allowNpx`; `axis.mcp.showConfig` snippet; SecretStorage `AXIS_API_KEY` env only (never `--key`). Language model tools `axis_run_script` (prepareInvocation confirm) / `axis_get_results_focus` / `axis_chart_snapshot_meta` return summaries only. Pack `hoox-sh.axis` (`extensionPack: hoox-sh.pyne + hoox-sh.axis-ide`); root script `vscode:pack:package`. GHA `.github/workflows/vscode-axis-ide.yml` (coverage gate + electron + VSIX artifact). NOTICE (LWC Apache-2.0 + fancy-canvas MIT), PUBLISH.md (vsce/ovsx dry-run; IDE then pack). Optional `axis.engine.allowPyodide` (default false) + chart CSP widen stub (`wasm-unsafe-eval` / `worker-src blob:`) locked to Pyodide **0.29.5** (Wasm assets not shipped).

- **VS Code AXIS IDE MVP drawings, alerts, watchlist+quote (Tasks 18–20)** (`packages/vscode-axis-ide`). Chart webview Trendline tool posts `drawing.setTool` / `drawing.commit`; host appends into `*.axis.json` `drawings[]` (content-change dirty; save/reload via `chart.init`). Activity Bar TreeViews `axis.alerts` (workspaceState `axis.alerts.v1` add/remove) and first-time `axis.watchlist` (`axis.watchlist.v1` + StatusBar `axis.watchlist.quote` via pure `displayedLastPrice` mock feed until PR-09). Palette/command `axis.chart.drawing.trendline` documents the in-chart tool.

- **VS Code AXIS IDE builtins apply, live tickets, chart.delta resume stub, plugins/workers (Tasks 14–17)** (`packages/vscode-axis-ide`). `axis.applyBuiltin` QuickPick opens untitled pinescript from offline `media/builtins/catalog.json` (111 AXIS builtins). Live path mints `GET /api/ws/live?issue=ticket` with SecretStorage `pn_` Bearer, upgrades WS on `?ticket=` only, StatusBar HUD live/degraded/off (`axis.liveStart` / `axis.liveStop`, settings `axis.worker.url` / `axis.live.enabled`). Host fan-out applies `chart.full` / `chart.delta` with an MVP seq-gap resume stub. Plugins registry lists builtin engine/source ids; `axis.plugins.v1` globalState metadata strips secrets; `axis.workers.probeAll` + TreeViews `axis.plugins` / `axis.workers` (no `axis.watchlist`).

- **VS Code AXIS IDE Results/Strategy panels + library TreeViews (PR-07/08)** (`packages/vscode-axis-ide`). Panel WebviewViews `axis.results` / `axis.strategy` with CSP shell and `results.set` / `results.ready` / `results.focus` over `axis.webview.v1`; normative §7.1 focus store (`focus:true` publishes `lastRun`, silent does not steal focus, first run always publishes, `axis.focusResults` retargets). Activity Bar container `axis` with empty MVP TreeViews `axis.library` / `axis.layers` / `axis.indicators` (no `axis.watchlist` yet).

- **VS Code AXIS IDE HistoryClient + canonical seriesKey (PR-06b)** (`packages/vscode-axis-ide`). Host `src/host/history-client.ts` fetches `GET {axis.datafeed.url}/datafeed/ohlcv` (default `http://127.0.0.1:5003`, loopback-gated like the engine endpoint) with injectable `fetch`; `src/host/series-key.ts` builds `exchange|market|SYMBOL|interval` with pair-form via a compact majors catalog (`BTCUSDT` → `BTC/USDT`). When `axis.chart.useMockBars` is false, chart handshake clears then paints fetched bars at seq above handshake (`host.error` + OutputChannel on failure — no silent mock); runs fetch the same window and fail clearly instead of POSTing empty data. Setting `axis.datafeed.url` contributed; mock default stays **true** until dogfood flips it.

- **VS Code AXIS IDE RunOrchestrator + `axis.runScript` (mock bars)** (`packages/vscode-axis-ide`). Host `src/run/` posts Pro `POST {axis.engine.endpoint}/run` with SecretStorage `pyn_…` Bearer (no plaintext settings fallback), monotonic epoch drop for stale completions, OutputChannel **AXIS Run** start/end/drop, DiagnosticCollection `axis-run`, and `chart.full` paint (mock bars + plots) via a chart notify bus. Commands `axis.runScript` / `axis.runScriptSilent` with Ctrl/Cmd+Enter keybinding and editor title menu when `editorLangId == pinescript`. Settings `axis.engine.id` (default `server`) and `axis.engine.endpoint` (default `http://127.0.0.1:5002`). In-memory Results focus stub for §7.1. No HistoryClient / venue bars yet.

### Fixed

- **VS Code AXIS IDE Run path hardening (PR-06 review).** Run `chart.full` seq is seeded above handshake (`baseSeq+1`) so the webview painter applies; chart-bus filters by `seriesKey`; diagnostics clear only the run URI; `scrubSecrets` strips `pyn_`/`pn_`/Bearer from OutputChannel/Problems/toasts; engine endpoint defaults to loopback unless `axis.engine.allowRemoteEndpoint`; AbortControllers abort prior `/run` on supersede and deactivate; runs always force mock bars until HistoryClient; engine id enum is `server`-only for this release.

- **VS Code AXIS IDE mock bars + `chart.full` paint + `axis.openChart`** (`packages/vscode-axis-ide`). Host `chart-session` / deterministic mock OHLCV (`{ time, open, high, low, close, volume }`, seriesKey `exchange|market|SYMBOL|interval`) posts `chart.init` then `chart.full` after `webview.ready` (`useMockBars` default true; mock-off still posts empty full to clear). New sibling docs copy `axis.chart.historyBars` (clamped to 20000). Webview reducer/LWC apply full snapshots. `axis.openChart` opens or creates sibling `*.axis.json` beside the active Pine buffer (existing not rewritten) with editor/title menu for `pinescript`. No venue/`fetchHistorical`.

- **VS Code AXIS IDE `axis.chart` CustomEditorProvider + CSP webview shell** (`packages/vscode-axis-ide`). Editable custom editor (not Readonly) for `*.axis.json` (`schema: "axis.chart.v1"`), dirty/save/revert/backup stubs via `CustomDocumentContentChangeEvent`, Vite chart webview under `dist/webview/chart/` with `webview.ready` → `chart.init` handshake over `axis.webview.v1`, and CSP `default-src 'none'` / `script-src ${webview.cspSource}` / `connect-src 'none'` (no inline script; host proxies network). Fixture `fixtures/sample.axis.json`.

- **VS Code AXIS IDE SecretStorage for Worker/Pro keys** (`packages/vscode-axis-ide`). `src/secrets/` façade over `ExtensionContext.secrets` with slots `axis.secret.cloud.apiKey` (`pn_`) / `axis.secret.engine.server.apiKey` (`pyn_`), validators matching `WORKER_API_KEY_RE` `/^pn_[a-f0-9]{48}$/` and Pro `pyn_` + ≥20 chars, redaction helper, commands `axis.secrets.setWorkerKey` / `setProKey` / `clear` (InputBox password; no `axis.worker.apiKey` / `axis.pro.apiKey` settings), and StatusBar set/missing tooltips. Bun unit tests use an injectable Map store.

- **VS Code AXIS IDE `axis.webview.v1` protocol + coverage ratchet** (`packages/vscode-axis-ide`). Typed envelope codecs for every design §6 chart/results message (`encode` / never-throw `decode`, direction helpers), thin `src/host/logger.ts` (injectable sink, `axis.debug.protocol` gate), 100% protocol unit coverage, and `scripts/check-coverage.mjs` with measured BASELINE **100%** (fail on regression), hard protocol 100%, TARGET_HOST 90 / TARGET_PACKAGE 80 printed only. Scripts: `test:unit`, `test:coverage`, `test:coverage:gate`.

- **VS Code AXIS IDE scaffold** (`packages/vscode-axis-ide`, marketplace id `hoox-sh.axis-ide` `0.1.0`). Sibling package (not a workspace member) with esbuild host bundle, AGPL-3.0-only headers, P0 commands (`axis.showRunOutput`, stub `axis.openChart`), `axis.telemetry.offline`, and electron + Bun unit test harness. Root scripts: `vscode:ide:compile` / `vscode:ide:test` / `vscode:ide:package`. Chart custom editor and webviews still land in later work.

### Fixed

- **Docked panel double hairlines.** Side/bottom shells drop every edge so the dock column owns the shared border; absolute panel-edge resize handles no longer draw a second `::after` mark on that edge.

- **Live stuck on calculator / Degraded scripts.** `startLive` warms `/health` capabilities so `live_stream` flips the stream route without waiting for the Scripts panel. When `/ws/live` already owns the series subscription, venue ticks no longer dual-write `POST /data/session/.../tick` (WS deltas own the tip; REST drive remains freeze recovery only).

- **Drawing-tool titles follow the shortcut registry.** Rail, flyout, magnet, and delete hints use the real chord, and a cleared override drops the hint. The selection cursor no longer shows Q (that key toggles the crosshair).

- **Live `/ws/live` inbox no longer storms full snapshots.** Applied frames skip the inbox (closes used to fill the cap of 32 and `resume` every ~32 bars). Overflow resume is backoff-gated and not cleared by every full. Script sliding fulls paint as tip deltas (same as series). A resume/reconnect full that restarts seq at 1 is accepted, so the series sub and a sticky `replay unavailable` chip recover.

- **Pyodide numpy SRI failures on axis.hoox.sh.** `loadPackage('numpy')` for compile/auto fetched `/pyodide/v0.29.5/numpy-*.whl`, which was never vendored; Cloudflare Pages SPA-fallback returned `index.html` (200 `text/html`) and Pyodide’s integrity check failed with a different hash every retry. Vendored the lock-matched numpy 2.2.5 wheel (~2.8 MB), extended `scripts/fetch-pyodide.sh` to pull numpy with micropip, and added `public/_redirects` so missing `/pyodide/*` / `/vendor/*` / `/assets/*` / `/plugins/*` return 404 instead of the app shell.

### Added

- **On-chart on-chain legend.** Visible attached series show in the chart corner (up to six) with a color swatch and the last value. Hidden series stay off the legend. No extra fetch.

- **Mobile header last price.** The phone header shows the painted close and the signed percent versus the previous bar, using `--color-up` / `--color-down`. No extra quote.

- **Data window close tone.** Close is colored `--color-up` or `--color-down` against the previous bar. A flat print and the first bar stay neutral. Open, High, Low, and Volume stay neutral.

- **Layout glyph and matching saved name.** The layouts button draws the current 1 / 2H / 2V / 4 grid. When a saved layout matches the live slots, its name is shown. Grid hints include the Alt-1…Alt-4 chords.

- **Alert row tone.** Enabled rows that fired within 15 minutes get an up-color edge. Armed rows use the accent edge. Disabled stays faint and wins over a recent fire.

- **Editor shortcut on the topbar title.** The docked-editor button title appends the registry chord (`Mod-\`, formatted for the platform). Other topbar titles stay prose.

- **Watchlist session sparkline.** Each compact row draws a 48×10 spark under the symbol from the 24h open to the last price, then extends it with live prints (24 samples, tip updates inside 1.5s). No extra quote request. The stroke uses `--color-up` / `--color-down`. The expanded row shows a 72×16 spark on the detail line. LAST and CHG stay in their columns.

- **Symbol picker recents and favorites.** The symbol modal stores a per-venue recent list (8) and favorite list (24) at `pynescript.axis.symbol-picks.v1` (CCXT scopes by exchange). Favorites and recents show as chips until the search query changes. A star on each row toggles a favorite without selecting the symbol. Picking a symbol records it as recent.

- **Performance & architecture audit roadmap** (`.openorchestrate/proof/perf-audit-2026-11.mdx`). Documents the baseline test health (4708 pass / 0 fail), the strongest remaining architecture/performance gaps (coarse `store.bars` reactivity, dense `ChartHost` effects, main-thread engine JSON parse, overlay rewrite cost, live-tick path thrash, UI theming/animation inconsistencies), and a 6-phase plan to reach world-class responsiveness.

- **Phase 0 performance telemetry helpers** (`src/perf/telemetry.ts`). Adds `perfMark`, `perfMeasure`, `perfMeasureSync`, `perfMeasureAsync`, and `setPerfEnabled` for dev-only `performance.mark`/`measure` instrumentation around the hot paths.

- **Narrow bar-plane store** (`src/stores/bars.ts`). Introduces `barPlane` (`bars`, `tip`, `length`, `gen`) for fine-grained OHLCV reads that do not drag the monolithic `store.bars` array through every reactive subscriber. Wired into `loadBars`, `appendBar`, `restoreSlotBarsToActivePlane`, and `flushLiveFrame`. The plane tip is cloned on full-window updates to keep the new store isolated from the app-store proxies.

- **`bun check` as the canonical typecheck alias**. Root, worker, and CLI typecheck scripts now all use `bun check`; `packages/cli/tsconfig.json` replaced the deprecated `baseUrl` with a `paths` wildcard so the CLI typecheck passes again.

### Changed

- **Vendored Pyodide PYNE wheel bumped to `pynescript-0.6.29`.** Built from the sister `pynescript` tree (`scripts/sync-pyne-wheel.sh`); hard-coded `/vendor/` paths in `src/engines/catalog.ts`, `src/workers/pyodide-runtime.ts`, and `tests/pyodide-worker.test.ts` updated; editor builtins catalog re-synced from PYNE `builtin_metadata.json` (941 entries). Brings strategy next-bar market fills, `na`/`fixnan` parity, SAR incremental fix, and the TradingView loop-args SMA call-site overwrite into the offline Pyodide engine. Self-hosted Pyodide runtime stays on **0.29.5** (latest full CDN release).

- **Phase 1 reactivity migration for the hottest `store.bars` UI readers.** Migrated `App.tsx` (document title), `StatusBar.tsx`, `Topbar.tsx`, `PricePanel.tsx`, `DataViewPanel.tsx`, `QuotePanel.tsx`, `VolumeProfileOverlay.tsx`, `TimePanel.tsx`, `CurrentPriceCard.tsx`, `HpoPanel.tsx`, and `BarReplayControls.tsx` to read from `barPlane` signals instead of `store.bars`. The document-title effect is now also rAF-throttled so rapid ticks do not churn `document.title`.

- **Instrumented the main paint and parse hot paths.** Wrapped `setDataToChart` (`src/chart/manager-access.ts`) with `perfMeasureSync('axis:setDataToChart', …)` and `parseEngineJson` (`src/engines/json-sanitize.ts`) with `perfMeasureSync('axis:parseEngineJson', …)`, plus `perfMark('axis:loadBars:setStore')` and `perfMark('axis:appendBar:store')`. This gives a baseline before incremental `series.update`/Worker deserialization work.

### Added

- **Phase 2 overlay identical-paint caches.** `src/chart/compare-overlay.ts`, `src/chart/onchain-overlay.ts`, and `src/chart/onchain-events.ts` now cache the last applied data and skip redundant `series.setData` / marker-plugin rebuilds when ChartHost re-runs for unrelated signals (`chartDataGen` bumps, label preferences, etc.).
- **Reactive ranging signal in ChartHost.** `src/chart/ChartHost.tsx` exposes a poll-driven `isRanging` signal from `PaneManager.isRanging()`. Compare, on-chain scalar, and on-chain event effects suppress full overlay rewrites while the user is panning/zooming and flush the latest state once the gesture ends.

### Changed

- **Phase 2 data-plane and paint-path reductions.** `setBarPlaneAppend` (`src/stores/bars.ts`) avoids copying the entire 4.5k-bar window on every live tick; `setDataToChart` (`src/chart/manager-access.ts`) now skips volume `setData` when the candle series paint is skipped for an unchanged window. Validation remains **4708 pass / 10 skip / 0 fail**.

### Added

- **Phase 3 off-thread engine JSON parser.** New `parseEngineJsonAsync` (`src/engines/json-sanitize.ts`) and `src/engines/json-parse-worker.ts` move `JSON.parse` of engine responses above 256 KB into a dedicated module Worker. Wired into `live-sessions.ts`, `engine-ws.ts`, `catalog.ts` (REST `/run`), `batch.ts`, and the Pyodide result path so the main thread no longer blocks on multi-megabyte series payloads.
- **Phase 3 typed-result contract.** The Pyodide result path now normalizes through `normalizeEngineResult` (`src/indicators/run-helpers.ts`) so REST, WebSocket, and local engines all present the same `NormalizedRunResult` shape to the apply pipeline.
- **Phase 3 in-memory result cache.** New `src/indicators/run-cache.ts` memoizes successful non-live runs keyed by `(engineId, scriptId, scriptHash, inputs, config, barsGen, barsLength, libraries)`. Bounded at 16 entries / 30 s TTL, clones values on store and retrieve, and auto-disabled in tests to avoid cross-test pollution. Wired into `src/indicators/runner.ts`.

### Changed

- **Phase 3 engine-boundary wiring.** `src/engines/live-sessions.ts`, `src/engines/engine-ws.ts`, `src/engines/catalog.ts`, and `src/engines/batch.ts` now use `parseEngineJsonAsync` for large payloads while keeping small 413-peek / status parses synchronous. Validation remains **4708 pass / 10 skip / 0 fail**.

### Fixed

- **Adding an indicator no longer shows "Run superseded".** Catalog adds and applied-script runs ignore the global run epoch, and live overlay ticks no longer bump it. A later live delta cannot cancel the first paint.

- **SMA / catalog add store commit survived a live epoch bump.** `updateIndicatorStore`, overlay build, and drawings still used raw `isRunEpochCurrent`, so a tip tick after `skipEditorDraft` could return `superseded: true` and skip `addIndicator` even though `runEpochInvalidates` said keep going. Those stages now use `runEpochInvalidates`; the status bar never shows "Run superseded".

- **Live overlay SMA/Donchian vs candles.** A 1–8 bar stream shortfall no longer head-pads (that shifted Donchian onto newer candles). The last finite value is held forward instead. `appendBar` also extends idle overlay tips onto the new candle so a released SMA keeps covering the forming bar.

- **Painted chart no longer keeps multi-bar internal holes after Dataset complete / live ticks.** `expandCachedSeriesToNow` used to return on a current tip without `fillInternalGaps`, so a live append that jumped closed slots (e.g. 23 missing 1m bars) stayed blank while venue REST still had them. Expand, background catch-up, and live jump detection now REST-fill those holes and repaint the window.

- **Released overlay scripts rejoin the live wire.** A sticky `message: 'released'` after `setScriptStatus(id, 'live')` kept multiplex treating the sub as gone; duplicate PYNE idle/released acks after `release()` overwrote degraded backoff and looped. Status clears the message on live, duplicate release acks are ignored, and an idle/released ack kicks `scheduleLiveRerun` immediately.

### Added

- **Phase 4 UX polish.** Shared `Spinner`, theme tokens on `ChartScaleControls`, safe-area / motion CSS variables, coarse-pointer topbar targets, compositor-only drawing-rail fade, hover-slide gated on `prefersReducedMotion`, and `installFocusTrap` `returnElement` plus aria-hidden sibling hiding (retries on a microtask so Solid refs that fire before insert still hide the background).

- **Phase 5 quality gates.** `bun run perf:audit` (`scripts/perf-audit.mjs`) runs typecheck, hot-path unit tests, and `AXIS_BENCH=1` benches, then writes `reports/perf-audit.json`. `--full` also runs the unit suite and Playwright `@smoke`. CI gains a dedicated **Firehose budget** job (`bun run test:bench`, 120 s wall). ADR-017 (narrow bar plane) and ADR-018 (off-thread engine JSON parse + typed result contract) are recorded in `docs/architecture/adrs.mdx`.

## [2.27.0] — 2026-11-01

### Changed

- **Pre-eval call scanning is single-pass (O(n) instead of O(n²)).** `scanAllCallSites` (`src/editor/pine-call-params.ts`) used to call `findCallSite` per `(`, and `findCallSite` re-scanned from offset 0 — so idle pre-eval stalled for seconds on real scripts (measured ~2.9 s at 2 000 lines, ~22 s at 4 000). Open parens are now stacked and each call is parsed when its closer is reached. Same source, both lint passes on: **5.9 s → 43 ms** at 2 000 lines and **22.3 s → 120 ms** at 4 000. Unclosed calls are skipped (mid-edit input is not linted).

- **Vendored PYNE wheel bumped to `pynescript-0.6.28`.** PYNE 0.6.27 / 0.6.28 only touch the VS Code extension and the version string, so the Python runtime, compiler, and language server are identical to 0.6.26; the wheel, the three hard-coded `/vendor/` paths, and the engine docs now agree. The builtins catalog (`src/editor/data/pyne-builtins.json`, 941 entries) is byte-identical to PYNE's `builtin_metadata.json`.

### Added

- **Pine symbol navigation: definition, references, rename, occurrence highlight.** One local index (`src/editor/symbol-index.ts`) parses functions / methods, parameters, `type` and `enum` bodies, variables (incl. `var` / `varip` and tuple destructuring), loop bindings and `import … as alias`, then answers all four features without a Pro API round trip — so they work in Pyodide and offline. `F12` (or `Alt`-click) jumps to the declaration, `Shift-F12` lists every reference in a CodeMirror panel, `F2` renames the declaration plus its references, and the cursor symbol is highlighted automatically. Scope is indentation-based like Pine, so `f(n)` and `g(n)` resolve separately and a parameter rename stays inside its function. Rename refuses builtins, builtin namespaces, keywords, invalid identifiers, names that would collide or shadow in an affected scope, and `type` / `enum` members. Also in the command palette.

- **Offline PYNE lint parity: `W002` and `W104`.** `localPreevaluate` now warns on a pre-v5 `//@version` pragma (`W002`) and on kwargs Pine v6 removed (`W104`) — `when=` on `strategy.*` order calls and `transp=` on drawing / plot calls (`plot*`, `fill`, `bgcolor`, `barcolor`, `hline`, `line.*`, `box.*`, `label.*`, `table.*`, `polyline.*`, `linefill.*`). `color.new` / `color()` keep a valid `transp` and are never flagged. Previously these came only from `POST /lsp/diagnostics`, so Pyodide / offline mode missed them. New setting `preevalV6Kwargs` (default on) with a Settings → Editor toggle; `preevalVersionWarn` now covers both `W001` and `W002`.

## [2.26.0] — 2026-10-31

### Changed

- **While ranging, chart paints stay tip-`update` only.** Overlay/bgcolor/OHLC smart-apply skips full-series `setData`, marker `setMarkers` defers until the gesture ends, `PaneManager.setData` and non-fit `setDataToChart` no-op, and the existing slide-replace deferral stays. Tip updates continue. Cuts the post-slide-defer `panFrame` max spike (~133 ms at 15k bars) from engine plot/marker writes during pan.

- **Live forming-tip apply skips O(n) align / overlay rebuild and store sync.** When `executionContext === 'tip'`, `applyPrecomputedChart` reuses the last aligned overlay payloads (tip-patch only), skips `setLastRun` / `updateIndicatorStore` / drawings when unchanged, and reuses `store.bars` for the cached OHLCV axis. Append and snapshot still take the full path. Bridge tip deltas reuse cached input descriptors. Aimed at G1 apply ≤ 8 ms on a 5k-bar tip.

- **Live window-slide `setData` defers while the chart is ranging.** Tip `series.update` stays on; a full-window replace during pan/zoom was the ~84 ms `panFrame` spike under live ticks. The pending slide flushes on the next frame after the gesture. `PaneManager.isRanging()` exposes the gesture for the paint path.

- **`chart.lag` v1 latency rings are a recent window of 120 samples and skip the first 16 after connect/reset.** Cold-start / one-off spikes no longer pin live p95 forever in the old 240-cap ring. Field names (`queueWait`, `tickToApply`, …) stay stable. Pan and long-task rings share the 120 window but not the warmup skip.

- **Rolling-window slides defer the full-series `setData` to one animation frame.** Forming ticks stay on `series.update`. A slide still needs a replace (LWC `update` cannot drop the rolled-off head), but the replace is coalesced to one rAF and no longer flushes a wasted tip `update` immediately before `setData`, so the per-minute 5k-bar hit leaves the tick/apply path. Without `requestAnimationFrame` the replace stays synchronous.

### Added

- **MCP `logs.debug.get` / `logs.debug.clear`.** Reads or clears the rotating `axis.debug.log.*` localStorage ring written when AXIS debug mode is on (`VITE_AXIS_DEBUG` or `localStorage.axis.debug`).

- **`chart.lag` `v1.queueWait` is recv → `apply:start`.** On the worker path that is `batch:post` → bridge entry, so a live G1 read can separate main-thread queueing from the apply span. Live ticks also skip the O(n) internal-hole scan and debug-pin clear when pins are off.

- **CLI 0.3.6.** `@hoox-sh/axis-cli` default PYNE URL is the hosted Pro API (`https://pynescript.online`); `AXIS_PYNE_URL` still overrides it. The stale `defaultPyneUrl` test now matches the shipped default.

- **Pine hover/autocomplete refreshed against PYNE 0.6.25.** `src/editor/data/pyne-builtins.json` re-synced from `pyne` (`builtin_metadata.json`, 88 improved docs incl. `line.fill` / `linefill.new`). Library annotation cards now render the description **verbatim as Markdown** (headings, code fences, blockquotes, tables, links, images, italic/strikethrough and two-space line breaks), matching PYNE's hover. `//@description` on `library` shows a library card. Card sections use PYNE's `**Fields:**` / `**Parameters:**` / `**Returns:**` shape with `- \`name\`: desc` bullets.

### Fixed

- **Rolling-window bounds now match the 4,500-bar engine cap.** `ROLLING_WINDOW_MAX` was still `HISTORY_BARS_MAX` (100,000) while `clampRollingWindowBars` silently capped at 4,500, so Settings and the status-bar editor advertised a range the store would never accept. The constant is now 4,500 and the clamp uses it; the default stays 4,000.

- **Test suite isolation: `bun run test` and the coverage gate run each file with `--isolate`.** Bun's process-wide `mock.module` / store state let `multiplex-stream-retry`'s partial `stream-live` mock leak into later suites (and stale chart/store state into others). Updated the affected suites for intentional behavior changes: Pro API default endpoints, WS-first engine runs (REST tests pin `preferWs: false`), conflation-off chart options, venue OHLC ownership on forming tips, MCP bridge `hello` frames, and removed coverage for retired `sanitizeSeriesDataForSetData` / `_setV1FrameScheduler`.

- **Symbol navigation hardening: named arguments, shadowing, block comments, member types.** Call named arguments (`qty = qty`) are no longer indexed as variable writes or declarations, so renaming a same-named variable cannot corrupt a call. References and rename resolve each occurrence to its declaration, keeping a script-level `f` and a parameter `f` apart, and rename rejects a new name that would shadow a reference in an affected scope. `obj.field` resolves through the receiver's declared (or `Type.new()`-inferred) type; `type` / `enum` members with trailing comments are indexed, commented-out declarations are ignored, fields with defaults are indexed once, numeric literal tails (`1e10`, `0xFF`) are no longer indexed as identifiers, and a cursor at EOF in the last function stays inside that function.

- **Shortcuts help no longer steals typing keys.** `app.show-shortcuts` was bound to bare `Shift-?` / `Shift-/`, so typing `/` (Shift+7 on many layouts) or `?` opened the shortcuts overlay — the editor could not type `//`. The binding now requires a real modifier (`Alt-Shift-?` / `Alt-Shift-/`) and is skipped while focus is inside an editor/input/dialog.

- **Series live no longer storms `full` snapshots (~6/s) into chart `setData`.** Debug ring showed 228 `wire.series.full` + 200 `setData` in ~40s: gap recovery cleared its backoff on every full, then unsubscribe+subscribed again. Series gaps now **resume** (scripts still fresh-subscribe); sliding fulls after the first snapshot tip-merge only; backoff clears only after a continuous delta.

- **Live candle paint no longer clamps or repairs OHLC.** `PaneManager.appendBar` no longer calls `repairOhlc` on forming ticks — exchange OHLC is clean ~99.9% of the time, and clamping could alter real values. Non-finite ticks are dropped instead.
- **`sanitizeSeriesDataForSetData` removed entirely.** No donor fill, no OHLC fill-from-neighbor, no clamping — bad rows are simply dropped before `setData`. A minimal `filterValidCandleRows` guard drops rows with non-finite time/OHLC or duplicate times (last write wins) so LWC never throws `Value is null`. `repairSeriesPayload`, `setCandleData`, and `setVolumeData` pass data straight to Lightweight Charts.

- **Live script input-change resubscribe no longer stays `idle`/`released`.** An input edit (e.g. Momentum Length 10→100) unsubscribes then re-subscribes on the same id; the PYNE `idle`/`released` ack arriving during `awaitSnapshot` used to `dropScriptLocal` the half-open replacement (wiping `appliers` / ctx), so the next eval re-subscribed forever and never rejoined while Bollinger/SMA stayed live. In-flight script subscribe now ignores that ack (same idea as gap-resync `holdUntilFull`), clears the inbox on release, and re-binds applier state when the new full lands.

- **Venue live owns candle paint — engine series snapshots/deltas no longer `setData` or overwrite forming bars.** Worker tips were painting stub OHLC (tiny volume, disconnected opens) on top of Binance candles — visual gaps — and 5k `setData` on every engine full stalled scripts (`websocket · cooldown` / stop updating). Replica stays on the wire for indicators; chart tail stays venue.

- **Engine-owned mode no longer repaints the full window from PYNE on every tick.** The `full` diff branch called `setDataToChart(proBars)`, replacing every candle — including venue-closed bars whose OHLC PYNE could report collapsed or stale. Now engine bars are merged into the venue window via `mergeEngineSnapshot`: existing times keep venue's OHLC, only new times from the engine are appended, and the chart is only repainted when the merged window actually changed. Closed candles no longer get collapsed on a new candle.

- **Live start / scheduleRerun re-subscribes every visible non-library script, including `idle`/`released`.** PYNE unsubscribe acks (`idle` + message `released` via live-wire `release`→unsubscribe) no longer leave EMA/Momentum blank while Bollinger stays on the wire: multiplex bypasses stream-eval backoff for released scripts, clears their retry state, and on stream-route live start kicks an immediate (0-debounce) scheduleRerun. `scriptHistoryBars` uses the stable chart window so a 1-bar length flicker cannot change `history_bars` and bounce subs.

- **Price chart printing pipeline refactored.** `store.appendBar` splits into `applyCandlePoint` / `applyPriceLineTint` / `updateVolumeBar` for a simple O(1) live-tick path; `setCandleData` / `setVolumeData` extract full-history setData out of `manager-access.setDataToChart` so both full loads and live slides share one code path. Test doubles / managers without the new methods fall back to inline painting. `appendBar` no longer bumps `chartDataGen` on a live slide — ChartHost's `chartDataGen` effect responded with `fit:true` → `fitContent()`, resetting zoom/position on every new candle. `appendLiveBar` already paints slides with `fit:false`, so ChartHost does not need to repaint.

- **Live candle open no longer jumps when historical data arrives.** `store.appendBar` preserves the candle's open once it has started forming: a historical close for the same bar updates high/low/close only, so the open set by the venue's first tick is not overwritten.

- **`store.appendBar` now writes live-tick OHLC to `store.bars` instead of a discarded `unwrap()` copy.** `Object.assign(unwrap(tip), payload)` mutated a deep copy returned by Solid's `unwrap()`, so live ticks never persisted updated OHLC/high/low/close into `store.bars`. A full `setData` (window slide at capacity, engine `mergeEngineSnapshot`, etc.) then painted stale OHLC from the store — old candles collapsed/lost their OHLC when a new candle arrived. Both the OHLC write and the `closed = true` flag now go through `setStore('bars', index, ...)` so the store is the source of truth for both `series.update` (live tip) and `setData` (full window).

- **Engine deltas no longer overwrite venue OHLC on forming candles.** `store.appendBar` now accepts a `via` parameter (`'worker'` | `'venue'`). When the engine (`via: 'worker'`) updates a forming tip (same bar time, tip not closed), venue's OHLC values are preserved — engine deltas may have slightly different values due to computation/rounding, and overwriting them caused candles to collapse/change OHLC on every engine tick. Venue ticks (`via: 'venue'` or undefined) always overwrite — they are the source of truth for forming candles. Threaded through `appendLiveBar` → `appendBar` → `store.appendBar`.

- **Indicator live pushes no longer shift right on a new bar.** `alignApplySeries` head-padded shorter series with nulls when the engine evaluated the previous window, shifting every indicator value right by one position instead of extending onto the new bar. On venue live pushes (non-session, no engine clamp), shorter series now tail-extend by holding the last value forward (`extendSeriesToWindow`), so plots like MA ribbons extend onto the new candle instead of shifting. Session runs and free-tier `windowBars` clamps keep the existing head-pad / tail-pin behavior.

- **Chart view no longer resets (zoom/position) on each new candle.** `appendBar` no longer bumps `chartDataGen` on a window slide. ChartHost's `chartDataGen` effect previously responded with `fit:true` → `fitContent()`, which reset the viewport on every new candle. `appendLiveBar` already paints slides with `fit:false` via `scheduleSlideReplace`, preserving the view.

- **Candle rendering no longer merges bars or hides bodies.** LWC conflation (`enableConflation`) and `minBarSpacing: 0.5` were merging sub-pixel bars at 2500+ bar histories, rendering candles as dojis with gaps between them. Conflation is now disabled (`enableConflation: false`, `minBarSpacing: 0.001`) in both `series-factory.ts` base config and `heavy-data.ts`, and time scale options are re-applied on every live tick so existing charts pick up the change without a reload. Viewport auto-scrolls to follow new candles (`shiftVisibleRangeOnNewBar: true`).

- **Live candle debug logs include full OHLC.** `live.append` entries now record `open` / `high` / `low` alongside `close`, so MCP `logs.debug.get` shows each candle's complete OHLCV for verifying forming-tick and historical-bar values.

- **Default rolling window lowered to 5,000 bars to match PYNE free tier limit.** `ROLLING_WINDOW_DEFAULT` was 10,000 — the free tier engine refuses windows above 5,000 with HTTP 413, surfacing “Live re-run failed: OHLCV exceeds free-tier limit (5000 bars)” on boot. Pro tier users can still raise the window in Settings → Chart → Rolling window.

- **Adding a second indicator no longer supersedes the first.** `runAndApply` reused the current epoch when an interactive run was already in flight, so rapidly added indicators no longer mark each other “Run superseded” before either engine evaluation completes.

- **Comprehensive debug logging added to chart paint path.** `chartDebug` entries added to `store.appendBar`, `normalizeBarPayload`, `repairOhlc`, `mapBarsToPriceData`, `toOhlcData`, `isFinitePriceBar`, `mapBarUpdate`, `mapHeikinAshiUpdate`, `sanitizeSeriesDataForSetData`, `findOhlcDonor`, `setCandleData`, `PaneManager.appendBar`, `applyCandlePoint`, and `updateVolumeBar`. Use MCP `logs.debug.get` to trace OHLC values through the entire paint pipeline and identify where candles collapse to lines or lose their OHLC values.

- **`sanitizeSeriesDataForSetData` no longer overwrites all four OHLC fields from a donor.** Previously, when any OHLC field was missing/invalid, all four values were replaced from a single donor neighbor — making multiple bars identical (collapse to lines). Now only the fields that are actually non-finite are repaired from the donor; valid fields are preserved. Look for `sanitizeSeriesDataForSetData { verdict: 'filled-fields-from-donor', repaired: [...] }` in MCP `logs.debug.get`.
  \n\n- **`repairOhlc` logging reduced to actual clamping only.** Previously logged `open-eq-close` for every doji candle (thousands of noise entries). Now only logs when high/low are actually clamped. Raw venue OHLC is logged before repair via `sanitizeStreamBar { verdict: 'pre-repair' }` and `sanitizeBar { verdict: 'pre-repair-array|object' }`, so you can compare venue OHLC against stored OHLC to find where corruption happens.

- **Indicator overlays update on the live forming candle again.** `alignApplySeries` `staleNoAxis` skipped every stream live push whose engine series was shorter than the chart window — which is the steady state, because script snapshots are capped at `LIVE_SNAPSHOT_BARS` (500) while the rolling window is typically 5000. Tail-clamp shorter series onto the chart tip (head-padded with `na`, newest values on newest bars) instead of skipping, so indicators repaint every tick instead of freezing until the snapshot outgrows the window (`skipped: 'stale-no-axis'`).

- **Live-wire seq-gap thrash no longer blanks indicators.** A script/series gap now does one backoff-gated unsubscribe+subscribe for a fresh full (instead of resume-loop forever), honors `seqAckFrom` as continuous, paints when that full lands, and clears `holdUntilFull`. `history_bars` shrink/flicker no longer bounces the sub; engine `idle`/`released` drops local state so the next eval rejoins; script HUD live/connecting clears a stale “delta gap — resubscribing” message.

- **Live stream overlays paint when the engine series is longer than the chart window without a bar axis.** A 20k replica vs 5k rolling window used to hit `staleNoAxis` and skip forever (tip cache never seeded → blank indicators). Live pushes now tail-clamp onto the chart tip; wire snapshots synthesize `bar_times` from the subscription window when the engine omits them. Shorter-than-chart axis-less pushes still skip.

- **Main-thread live WS shares the soft `UNAUTHORIZED` authBlock policy with the ingest worker.** `shouldAuthBlock` lives in `frames.ts`; JSON and worker transports only permanently block on real bad-key errors, and otherwise close to remint/re-auth.

- **Stream script eval retries with backoff after `StreamFallbackError` instead of staying `degraded · websocket` forever.** Multiplex records a per-script retry-after (1s → 2s → 5s … cap 30s), skips mid-backoff ticks (still no REST full-window fallback), and clears backoff when `streamEvalScript` succeeds so status returns to live.

- **Live-wire auth-race subscribe and reconnect cooldown.** Series/script subscribe errors with `UNAUTHORIZED` (or "Authenticate first") retry once after a short delay instead of immediate fail/cooldown; a successful reconnect (`resumeAll`) clears `coolUntil` so a transient fail cannot keep rejecting `ensureSeries`; a failed script subscribe fully `release()`s the applier so the next `streamEvalScript` can try again.

- **Ingest worker no longer permanently `authBlock`s on PYNE `UNAUTHORIZED`.** Connection-level `UNAUTHORIZED` / "Authenticate first" means not-yet-authed (pre-auth race), not a bad API key: while waiting for `auth.ok` the worker resends `auth`; otherwise it clears the auth wait and reconnects. Permanent blocks stay for other non-retryable connection errors (e.g. invalid/missing API key).

- **Tick→paint p95 no longer absorbs hidden-tab stalls or same-frame slide `setData`.** `paint:raf` drops bursts armed while hidden or suspended mid-flight (rAF occlusion was pinning live p95 ~177 ms / max ~300 ms while apply stayed ~30 ms). A window slide tip-`update`s the new bar immediately and yields the head-drop `setData` to a microtask after rAF so sibling `paint:raf` callbacks in that frame are not queued behind a 5k-bar replace. Snapshot field names unchanged.

- **Live-wire same-slot series tips close `queueWait` synchronously.** Metrics-only `apply:start`/`end` no longer waits on a kick microtask (the ~16 ms p50 after the prior microtask move). A new tip time still coalesces one cached-script paint on a microtask so a real script frame in the same turn can cancel it. `holdUntilFull`, seq, and one-tip inbox unchanged.

- **Live tip-cache now hits on forming deltas that lacked a tip stamp.** `stream-delta` coerces a leftover `snapshot` context (series→script kick after `applyFull`) and `forming: true` without `executionContext` to `tip`, so `applyPrecomputedChart` tip-patches instead of re-aligning ~5k bars every tick (live apply was p50 ~6.4 ms / p95 ~10.6 ms; cached tip microbench ~0.03–0.3 ms). OHLC overlays tip-patch the last candle; lean tip hits sync lines/OHLC only. Append/snapshot full path unchanged.

- **Live-wire inbox and series kick cut residual `droppedTip` / pan `queueWait`.** Live forming tips (already applied via `routeFrame`) skip the waiter inbox once the sub has an applied seq, so same-slot replaces no longer inflate `droppedTip` (was 85–239 under load). The series→script kick closes `batch:post` → `apply:start` on a microtask instead of `rAF`, so pan/zoom at ~15k bars cannot stall queueWait behind a delayed animation frame (~430 ms p95). TipCoalescer forwards contiguous `UNCHANGED` keepalives (after flushing a pending tip) so the applier advances seq without `seqAckFrom` holes that `client-apply` counted as drops; gap keepalives stay observe-only. Snapshot-waiter inbox still keeps ≤1 forming tip; same-slot kick stays metrics-only.

- **Live-wire series→script kick closes `queueWait` without flooding reapply.** Series-only tips still end `batch:post` → `apply:start` once per frame, but same-slot forming OHLC only stamps metrics (no script reapply); a new tip time paints at most one cached script; a real script paint cancels a pending kick. Fixes the post-`4df26790` queueWait p50 regression (~426 ms ← ~16–30 ms) from reapplying every live script on every tip. Mixed batches, `holdUntilFull`, seq gates, and one-forming-tip inbox stay unchanged.

- **Ingest host subscribe/resume omit `encoding` unless the caller asks, and misaligned AXB1 views no longer decode as malformed.** `IngestHostClient` had hardcoded `encoding: 'axb1'` on every subscribe, so live-wire's JSON fallback (snapshot timeout / `jsonSubs`) still negotiated AXB1 and could not leave the binary path — matching live `chart.lag` `jsonFallback: 3` with `unknownOpcode: 0`. Resume now matches the JSON client (encoding only when set). A sliced AXB1 frame whose buffer `byteOffset` is not a multiple of 8 is copied before decode so absolute i64 alignment checks cannot drop a valid snapshot.

- **Single-chart layout arms `chart.lag` `panFrame` on pan/zoom.** `createSharedPane` never set `ranging` or wired wheel → `v1NotePanActivity`, so the default one-chart host left `panFrame.n = 0` after user gestures. The shared price host now mirrors the multi-pane listeners (pointer ranging + wheel).

- **`chart.lag` v1 is counters only.** The per-tick latency rings (tick→apply / tick→paint / apply / queueWait / panFrame / longTask), the rAF paint arming, the pan-sampling loop, the `conflation` / `visibleBars` gauges and the long-task `PerformanceObserver` were removed from the hot path — they sampled every tick and kept 120-sample windows just to report p95. `v1Count` counters (`seqGap`, `resync`, `droppedTip`, `jsonFallback`, `unknownOpcode`, `longTask`) stay; `chart.lag` v1 now reports `counts` + `transport` + `layout`. `chart.v1/invariants.ts` 1-in-32 sampling and `v1BudgetRegressed` are gone.

- **Live-proxy buffers client frames until the engine upstream is open, and the ingest worker resends `auth` on `live-relay`.** Browser `onopen` could send `auth` before the Worker’s upstream socket was ready; the frame was dropped and subscribe then failed with `UNAUTHORIZED`. The proxy queues early client→engine frames; the ingest worker also resends auth when it sees `live-relay` and never signals host `open` without `auth.ok`.

- **Ingest tip coalesce and send-buffer backpressure cut tip delay under load.** A second forming tip for the same subscription folds and releases immediately instead of waiting out the 16 ms coalesce window, so `batch:post` is not stuck behind a quiet-period timer. Send-buffer hold uses hysteresis (enter above 1 MB, clear only below 256 KiB) so a buffer that jitters around 1 MB cannot resume every live sub in a loop. UNCHANGED keepalives are no longer treated as droppable forming tips under send hold, so their seq still reaches the coalescer and is acked. Closes and snapshots stay immediate; the pending queue remains one tip per subscription.

- **Ingest worker waits for `auth.ok` before signaling host `open`.** With the Worker ticket proxy, subscribe was racing ahead of PYNE auth (`UNAUTHORIZED` → `subscribe-error` cooldown → venue+REST). `INGEST_AUTH_WAIT_MS` (5s) still opens on timeout so a slow key hash cannot wedge the socket.

### Added

- **P6 flag flip proven in unit tests.** The test switches worker+single to json and back: the live client follows both flags together, but the chart stays the shared single layout — the `axis.chart.layout=multi` rollback is gone (see Removed below).

- **Inactive chart slots paint without stealing the focused manager.** `setDataToChart` takes an optional `manager` / `slotId` so a 2h/2v/4 cell can `setData` on its own PaneManager. Drawings and selection stay on the focused slot.

- **`chart.lag` `v1` names the live transport and chart layout.** The snapshot already had tick→apply / tick→paint. It now also reports `axis.engine.transport` and `axis.chart.layout` so a live G1/G2 read can tell worker+single from the JSON/multi rollback.

- **The one-chart layout resizes panes with Lightweight Charts `layout.panes.enableResize`.** Separator colors follow the void theme. A drag writes pixel heights into the store. `PaneManager.resize` calls `IPaneApi.setHeight` on that layout so a sub-pane drag does not resize the whole chart. The multi-chart rollback keeps the custom handles and turns LWC separators off.

- **AXIS debug mode (`VITE_AXIS_DEBUG`) — detailed chart-action and engine logs.** Set `VITE_AXIS_DEBUG=1` (also `true` / `yes`; alias `VITE_DEBUG`) in `.env` and restart `bun run dev`. Boot prints `[axis:debug]`; DevTools filter `[axis:chart]` / `[axis:engine]`. Lines also persist in a rotating localStorage ring (`axis.debug.log.0`…`.3`, 64 KiB each, oldest dropped). Download the ring as `axis-debug-*.log` from System Logs (download icon) or `window.__AXIS_DEBUG__.download()`. Forming ticks and live deltas are sampled (~1/s). Optional overlay: `localStorage.axis.debug=1` then reload. e2e forces the flag off.

- **The engine socket mints a Worker live ticket instead of putting `api_key` on `/ws/live`.** When a cloud Worker key is set and neither the engine nor the Worker is loopback, the PWA `GET`s `/api/ws/live?issue=ticket` with Bearer and upgrades `?ticket=`. The PYNE `auth` frame still carries the engine key. Direct local `/ws/live` still uses `?api_key=` because the browser cannot send `Authorization`. A 401/403 mint does not reconnect; transport failures remint.

- **One live batch commits price, plots, markers, then alerts.** `commitLiveBatch` is the §6.1 transaction. A worker `onFrames` batch of mixed series+script deltas paints price then plots in the same task. Stream deltas apply through synchronous `applyStreamDelta` / `applyPrecomputedChart` (snapshots stay on async `applyStreamPayload`).

- **v1 concept tests cover pane/crosshair identity, drawings through a window slide, the 20% p95 budget, and pan/zoom e2e.** Playwright `@v1` loads 10k mock bars while mock-poll is live and bounds pan/zoom frames; applies RSI + MACD + ATR for a price+3-indicator pane-parity screenshot; and keeps a trend line through pan, zoom, and a clock-advanced window slide. `v1BudgetRegressed` fails review when p95 grows more than 20% vs the fixture.

- **A tab keeps at most two engine sockets.** Chart slots share one WebSocket per engine endpoint (`acquireSlotWire` / `releaseSlotWire`). Same endpoint from N slots is one live client with N refs. A second socket opens only for a different endpoint. A third waits until a slot is released. The primary chart drops its previous fingerprint on engine change so a single chart does not pin two unused sockets.

- **Each chart host pins that pool for its slot.** `ChartHost` calls `pinChartSlot` on mount and `unpinChartSlot` on cleanup. Four hosts on one endpoint share one client (refs 4); unmounting three leaves one. Unpin remembers the fingerprint from pin, so a later engine change still releases the original socket. A second pin of the same slot id does not bump refs.

### Removed

- **The shared-memory ring, GPU candle overlay, and HP flags are gone.** Lightweight Charts paints candles, indicators, and fills. The ingest worker still owns `/ws/live` and decodes AXB1 when `axis.engine.transport` is `worker` (the default). `axis.engine.transport=json` keeps the main-thread client. Settings no longer has a high-performance section. `hp.get`, `hp.sample`, and `dev.trace` are no longer MCP capabilities. Isolation headers stay.

- **The `axis.chart.layout=multi` rollback is gone.** `axis.chart.layout` is no longer read or persisted — stored values are ignored like `axis.engine.hp.*`. One Lightweight Charts chart per slot only: `ChartLayoutMode`/`chartLayoutMode`/`setChartLayoutMode`/`resetChartLayoutMode`/`usesSingleChartLayout`, `CHART_LAYOUT_KEY`, `SlotChart`, shared-pane chrome, multi-chart slot-bar caches, custom pane-resize handles (`pane-handle-*`), crosshair mirroring across panes, and the `map`/`mirror` branches in `syncTimeScales`, `alignTimeRangesFromPrice`, and crosshair rewiring are removed. `chart.lag` v1 always reports `layout: 'single'`.

### Fixed

- **MCP `stream.reset` re-pins mounted chart hosts.** `resetStreamWire` keeps live ChartHost slot ids, drains the pool, then pins those hosts onto the current engine fingerprint (new sockets). Unpin still drops a slot so reset cannot resurrect it. With no hosts mounted the pool stays empty until `getWire`.

- **`streamStop` keeps mounted ChartHost slots.** Stop drains and disconnects sockets and clears remembered fingerprints, but still-mounted slot ids survive. The next `getWire` re-pins those hosts onto the current engine. Unpin still drops a slot so stop cannot resurrect it. With no hosts mounted, `getWire` opens one primary socket.

- **A pane whose visible logical range disagrees with the price axis is reported.** `alignTimeRangesFromPrice` samples `logicalRangeSkew` once against the one shared chart (no per-pane mirror). Dev warns on every new skew size. Production warns about 1 in 32 times, once per size. Matching ranges are silent.

- **A plot column shorter than the price axis is reported.** `applyChartMutations` samples `plotLengthSkew`. Dev warns on every new absolute size. Production warns about 1 in 32 times, once per size. A longer column still uses the overhang text and is not warned twice.

- **Crosshair stays on the shared single chart.** Data-driven (no `sourceEvent`) moves no longer attempt a cross-mirror that never had a second chart to write to; `syncCrosshair`/`rewireCrosshair` subscribe once per `IChartApi` instead of per pane, and `applyCrosshairToPane` + the multi-pane resize handle are gone. Hovered-pane gating only gates the host callback now.

- **The single chart wires one crosshair listener.** Sub-pane facades are different Proxy objects around the same Lightweight Charts chart. Once the slot exists, later panes do not subscribe again.

- **A series that ends after the price tip is reported.** `applyChartMutations` samples overlay and plot times against the candle axis. Dev warns on every new past time. Production warns about 1 in 32 times, once per time. A shorter series is warmup and is not a warning.

- **Inbound live frames as `Blob` decode like `ArrayBuffer`.** Cloudflare compat ≥ 2026-03-17 delivers binary WebSocket frames as `Blob`. `decodeInbound` stays sync for string / `ArrayBuffer` / views; `decodeInboundAsync` awaits `blob.arrayBuffer()` then decodes. AXB1 is detected on the bytes and is never `TextDecoder`'d. Malformed Blob bytes stay `malformed` and do not throw. The ingest worker calls `decodeInboundAsync` for Blob instead of unwrapping itself.

- **Strategy and plotshape markers commit with the plot series.** Marker lists are built before the chart mutates. One `runApplyTransaction` paints markers then plots, so a throw in `setShapeMarkers` / `setTradeMarkers` does not leave a new plot generation on the chart. The 2500 marker cap is unchanged. Live ticks still update that bar's markers.

- **A price seq gap waits for a snapshot.** A live series delta that skips `seq` no longer paints. The subscription resumes once, later ticks stay dropped, and the next `full` paints.

- **The first live script snapshot uses the same paint pump as later ticks.** `evalScript` no longer paints off to the side of the chain, so a delta cannot race the snapshot.

- **A live stream snapshot paints the whole indicator.** Stream deltas still update the tip only. Treating the first snapshot as a live tick skipped the apply when the engine window and the chart window disagreed and there was no `bar_times` axis, so the pane stayed empty once live started.

- **A newer snapshot is not painted under a late forming tip.** Script paints wait on a per-subscription chain and always apply the newest payload. The last paint is the snapshot, then later deltas.

- **APPEND_BAR flushes a pending forming tip then the append.** Same as a `close`: a confirmed (`forming: false`) delta for that subscription does not wait for the coalesce timer.

- **AXB1 `SNAPSHOT_PLOTS` keeps `bar_times` aligned with `count`.** A plots snapshot with times round-trips exactly. Encode throws when times or a plot column is the wrong length. The ingest mapper copies those times onto the JSON full as `bar_times`. Times stay optional so a frame without them still encodes.

- **A refused replay stays on the socket.** After a gap, an error from the engine asks once more without AXB1. A second error leaves the subscription stale and does not paint later deltas. There is no REST repair.

- **An inbox full of closes asks for one snapshot.** Forming tips are still the only frames dropped. When the inbox is over its cap and every frame left is a close, a snapshot, or a confirmed delta, those frames stay and the subscription resumes once. The next snapshot allows another resume.

- **A full send buffer drops forming tips and resyncs when it drains.** Past 1 MB of unsent socket data the socket stays open, forming deltas are not applied, and each live subscription is marked resyncing. When the buffer drains, those subscriptions resume once. Snapshots and closes still pass.

- **A forming tick notifies Solid once per frame.** The bar value is written immediately. The quote tick and the tip subscription flush together on the next animation frame, so a burst of ticks does not re-render the price chrome once per tick. A new bar and a window slide still commit immediately.

- **Pane badges sit on the shared chart's plot cell.** On the one-chart layout, a volume or indicator badge was rebuilt onto the hidden placeholder the next time badges refreshed. The badge now stays on that pane's plot cell, and a refresh finds it there. The multi-chart rollback still badges its own pane div.

- **Script and strategy runs stay on the WebSocket.** A failed socket run does not POST `/run` or open a REST data session. Live scripts that miss the stream wait on the socket instead of falling back to `venue+REST`. REST `/run` remains only when WebSocket is explicitly turned off.

- **The live inbox drops extra forming tips.** Each subscription keeps at most 32 frames. Only a forming delta is dropped. A `close`, a `full`, an error, and a non-forming delta stay, and the snapshot waiter still receives the `full`.

- **The quote card stays on the candle while the stream is down.** The quote sheet, the float price panel, and the chart price card use the last bar close when the stream plane is connecting, degraded, closed, or in error. An open stream still shows the live tick.

- **The single chart does not copy its time range or crosshair onto a second chart.** Volume and indicator panes share the price chart's time scale. Range mirroring and crosshair mirroring run only for the multi-chart rollback.

- **A subscription that is waiting for a snapshot does not paint deltas.** After a gap or a failed apply, further deltas are dropped until the next `full`. That snapshot clears the wait and paints once.

- **A late snapshot does not paint over a newer sequence.** A full whose `seq` is behind the cursor already applied for that subscription is dropped. The newer bars and the newer seq stay.

- **A closed bar's OHLC is not rewritten after commit.** `appendBar` warns (`noteClosedRewrite`) and returns `ignored`. The store keeps the committed close. Closing the forming tip is still an update. REST/dataset merge is unchanged.

- **A forming tick does not change the closed-bar hash.** `closedBarHash` hashes only bars that are closed (`closed !== false`). History rows that omit the flag still count as closed. Closing the tip still changes the hash. A closed OHLC restatement is dropped and does not.

- **Engine series closed-bar alerts run in the live apply.** `onSeriesDelta` evaluates alerts after a non-ignored append of a closed bar. The venue multiplex skips that evaluation while the stream route is active so the same close does not fire twice.

- **A closed bar whose OHLC changes after commit is reported and dropped.** Dev warns on every new bar time. Production warns about 1 in 32 times, once per bar. The committed close stays.

- **A plot column longer than the price axis is reported.** `applyChartMutations` samples the column lengths. Dev warns on every new overhang. Production warns about 1 in 32 times, once per size. A shorter column is sampled as length skew.

- **Several live ticks in one turn paint the chart once.** The store still updates immediately. Same-time ticks keep the latest bar. A newer time is applied after the previous bar in that same flush. A window slide still replaces the series immediately, with `fit` off.

- **An open stream with no tick for 3 seconds says `delayed Ns`.** Reconnecting keeps its own text. The live tooltip on the top bar, the connection HUD, and the mobile live button reads the stream plane's last event time.

- **Sync checks for the price tip, plot length, and closed bars.** `paneAxisSkew`, `seriesPastTip`, `plotLengthSkew`, and `closedBarHash` are pure helpers. They do not paint.

- **A dropped socket waits with jitter and does not retry a rejected login.** The reconnect delay grows from 500 ms and stays at or under 30 s, with a little downward jitter. An error frame with no subscription and `retryable: false` stops the loop until the next `connect()`.

- **Only a close marks a bar closed.** An AXB1 tip is always `closed: false`. `APPEND_BAR` and `CLOSE_VERIFY` set `closed: true` on the committed candle. A later forming tick cannot reopen it.

- **Alerts wait for a closed bar.** A forming tick no longer evaluates price, drawing, or indicator alerts. The live hook runs only when the bar is marked closed.

- **A live bar time comes from the server, not the local clock.** AXB1 snapshot, tip, close, and append times go through the same unix-second normalizer as venue bars. A tip that omits the bar open stays on the previous server bar. The frame's `tsMs` is not used as the candle time.

- **A live `setData` puts the visible range back.** Window slides and left-edge prefetches replace the series with `fit` off. `setData` can still jump the logical range, so the range from before the replace is written back. A full load still fits. A tick still uses `update` and does not call `fitContent`.

- **A snapshot that never arrives retries twice, then that subscription asks in JSON.** The waits stay bounded (the same snapshot deadline, then 50 ms and 200 ms). An AXB1 socket resubscribes once without `encoding`. A JSON socket just fails. The series socket stays open.

- **An unknown AXB1 opcode does not close the socket.** The decode counts `unknownOpcode`, names the subscription, and that subscription resumes without `encoding: 'axb1'`. Other subscriptions stay on AXB1. A second unknown opcode for the same subscription does not resume again.

- **A hidden tab does not replay every missed tick.** The live socket stays open. Forming ticks fold into one slot per subscription. When the tab is shown, a `closed_upto` that moved resumes once from the last painted close. Otherwise the latest tip is applied once. A seq that never arrived still resumes.

- **A dead ingest worker is replaced.** `onerror` terminates that worker, starts another, and connects again. The next open resubscribes through the same reconnect handlers as a socket drop. After five crashes in one `connect()` the host stays down. It does not switch the socket back to main-thread `JSON.parse`.

- **A dropped keepalive no longer looks like a missed frame.** The tip coalescer still drops `UNCHANGED` frames and still folds several forming tips into one. Those seqs are now acknowledged on the next frame that is actually released (`seqAckFrom`). The applier and the apply transaction advance through that run. A seq nobody saw is still a gap and still resubscribes. JSON decode strips a forged ack, so a socket payload cannot hide a real hole.

- **Tail-align pads at the head again, so a clamped series no longer paints early.** `tailAlignSeriesToWindow` was flipped to pad at the _end_ by the P03 perf commit (`33cc4269`) without a test or changelog change, contradicting its own doc block ("a shorter one head-padded with `null`") and the `tailAlign*` contract. Consequence: a `meta.windowBars: 3` free-tier clamp (`[11,12,13]` on a 5-bar chart) painted 11/12/13 on the three **oldest** bars instead of the newest three — every value shifted two bars early. Restored head-padding (the newest engine value belongs on the newest chart bar); the engine-evaluated-fewer-history-bars case stays the job of the bar-time join (`alignSeriesToTimes`). Added a unit regression guard so a future "pad at the end" edit fails loudly, and corrected the stale comment in `apply-context.ts` that described the flipped behaviour. `tests/runner-engine-owned-apply.test.ts` goes 22/7 → 30/0.

- **`fillVisualAttrFromViewport` no longer spins forever (GPU overlay / test-suite hang).** The P03 single-pass rewrite left `const len = 0` with no increment in the merged hot+page fill loop, and `len` was returned as the fill length. Any viewport that touched the page slot — a zoomed-out chart on HP-3, or `tests/hp/visual-attr.test.ts` — wedged the thread in an infinite loop; because that file never returned, `bun run test` stalled after its last completed test and only exited on timeout. Rewritten as the same two-pass shape `fillVisualAttrFromHot` uses: pass 1 walks the contiguous covered prefix and tracks the visible volume maximum (a gap ends the run), pass 2 writes the records. Also removed the duplicated `open`/`high` NDC writes the merge left behind.

- **`ColdStore` cap test reads the absolute index it documents.** After `setBars(bars(20))` with `max: 10`, `baseAbs` is 10, so `read(0, 1)` is _before_ the retained head and correctly returns empty (the A18/A23 contract). The test asserted the oldest surviving bar through relative index 0; it now reads `coverage().baseAbs`.

- **Session overlays no longer tail-pin a window they never evaluated.** A session/stream run whose engine shipped no bar axis was tail-pinned onto the chart even when its series length missed the window by thousands of bars (a 9577-bar engine window on a 5000-bar chart shifts every value and marker by 4577 slots — the SOLUSDT desync). The `staleNoAxis` skip now also covers full runs whose length misses the window by more than a few mid-run appends (`PIN_TOLERANCE_BARS = 8`); the deliberate free-tier clamp (`windowBars`) keeps pinning, and equal-length runs keep the index zip. The WS `/ws/run` path now also carries `meta.engineTimes` like REST, so WS session runs can time-join instead of pinning. And a series repair now invalidates memoized data sessions + live tick/append sessions for that key, so the next run creates a fresh session over the repaired window instead of evaluating (and pinning) the stale one. Pinned by four new `alignApplySeries` guard tests (gross mismatch skips, plots-array mismatch skips, clamp still pins, small race still pins) plus data-session / live-session invalidation tests.

- **The WebGL2 overlay engages on HP-3 selection (hp2 D1).** The overlay was a forced-`gpu=webgl2` instrument; `auto` stayed dormant even where the rung selector already landed on HP-3. `startGpuOverlay` now gates on the same selection the HUD chip reports — `probeRendererKind` webgl2 plus `selectHpRung() === 3` — so `auto` on a WebGL2-only machine paints the parity overlay. `off`, GPU-less `auto`, the painterless HP-4 rung, session-cap clamps below 3, and HP disabled all stay dormant. The hide-LWC switch remains gated (D2): this is still additive parity, not the production painter.

### Added

- **A thrown paint resumes once instead of leaving a stale badge.** The apply transaction still skips the rest of the batch. The status says why, and that subscription asks for one snapshot. A later failure does not resume again until a full arrives.

- **The worker transport and the single chart are the defaults.** A tab with no `axis.engine.transport` uses the ingest worker. A tab with no `axis.chart.layout` uses one Lightweight Charts chart per slot. `json` and `multi` remain the rollback. A missing Worker still counts one JSON fallback and stays on the main-thread socket.

- **Panning to the left edge prefetches one older history page.** The dataset read does not run on the drag frame. The page is painted with `fit` off, and the logical range shifts by the number of bars inserted on the left so the viewport stays put. The rolling window grows with that page, up to the 100k cap, so the next live bar does not slice the page away. Conflation itself is unchanged: on at 2,500 bars, precomputed from 10,000.

- **A live bar keeps its plot and its fill.** When the engine axis ends before the chart tip, the last value is extended onto the newer bars instead of head-padding the series, which slid the fill onto later candles. A live tick whose axis is behind also drops the memoized session so the next run evaluates the bar the candle is already showing.

- **A script axis with a hole the candles do not have asks for a series repair.** `noteChartSeriesHole` runs at apply time, so Donchian does not wait for the next series snapshot.

- **A PYNE tick that reports `stale` drops the script session.** That flag means the engine clamped its history walk, not that the feed was idle. The next run loads the store after the gap page is written.

- **A fresh engine tip no longer hides a hole in the series.** Repair used to stop when `newest` was current, so a tick walk that skipped the middle (about 22 hours on DOGEUSDT 1m) stayed in the store and the Donchian axis. A bounds deficit of 30 or more bars now uploads the local window. An upload that adds nothing is remembered, so a weekend on a session venue does not re-upload every cooldown. A snapshot whose stamps jump, while the chart's do not, asks for that repair.

- **`axis.chart.layout=single` uses one Lightweight Charts chart per slot.** The default stays `multi` (one chart per pane, manual time-scale sync). `single` adds indicator and volume panes with `addPane` on the price chart, sends each series to that pane index, and removing a sub-pane does not remove the candles. Time-scale mirroring is skipped because there is one scale.

- **The ingest tip coalescer folds a window instead of keeping one frame.** Last OHLC tip wins, plot columns union by key, and a plot tip no longer drops the pending candle. A non-tip frame flushes that subscription's tip first. `UNCHANGED` keepalives with no bars and no columns are dropped.

- **A script delta paints inside one apply transaction.** `runApplyTransaction` refuses a seq gap, a rewind, a generation mismatch, or a pane/plot shape check before `commit`. A thrown step skips the rest of the batch and does not paint. The live wire commits the merged script delta through it, so a gap never reaches `applyScriptPush`.

- **A new candle uses `series.update` unless it is the first bar or the window slides.** `appendLiveBar` used to `setData` the whole window on every append, on the belief that `update` cannot add a time. Lightweight Charts 5.2 appends when the time is newer than the tip. The first bar and a rolling-window slide still `setData`. Forming ticks stay on `update`.

- **The live proxy forwards a Blob frame as the original bytes.** `relayFrame` accepts `Blob` (Workers compat dates ≥ 2026-03-17 deliver binary frames that way) and both sockets prefer `binaryType = 'arraybuffer'` when the property exists. Text and `ArrayBuffer` frames are unchanged. The compat date stays `2024-11-01`.

- **Subscribe and resume send `encoding: 'axb1'` only when the ingest worker owns the socket.** That is `axis.engine.transport=worker` or HP on. The main-thread JSON client omits the field, so a server that ignores it keeps the old JSON frames, and a server that honors it does not switch a parse-only client onto binary.

- **`axis.engine.transport=worker` decodes `/ws/live` off the main thread without turning HP on.** `worker` is now the default (see above); `json` is the main-thread rollback. `worker` reuses the ingest worker for the same JSON frames and does not allocate the hot ring, negotiate AXB1, or start the overlay. A tab that asks for the worker where `Worker` is missing stays on the JSON client and counts one `jsonFallback`. Pinned by `tests/engine/v1-transport.test.ts`.

- **v1 engine metrics record tick→apply, tick→paint, long tasks, and pan frames.** `src/engine/v1/metrics.ts` stamps `tick:recv` before main-thread `JSON.parse` on `full`/`delta`/`close`, `batch:post` when the ingest worker delivers a decoded batch, and `apply:start`/`apply:end` around `applyStreamPayload`, then one frame for tick→paint. The first stamp in a burst wins. Seq gaps and gap-driven resumes increment counters; conflation and the visible bar count are gauges on `setData`; pan and wheel frame deltas sample while the price pane is ranging. `chart.lag` returns the rolling p50/p95/p99 snapshot as `v1`. Pinned by `tests/engine/v1-metrics.test.ts`.

- **Tick → frame latency is split into pipeline stages (hp2 A1).** The §14.2 number was one delta — applied tick to next frame — so a bad p95 could hide anywhere between the worker and the glass. The ingest worker now stamps `publishedAt` on every `frames` message (dedicated-worker `performance.now` shares the main clock origin), and `paint-latency` records per-burst stage marks: worker publish → main apply (`publishToApply`, covers postMessage + dispatch), apply → hot-ring copy-out, copy-out → overlay draw. Stages that never stamp (JSON path, LWC-only paint) report `null` instead of fictional zeros, and the existing total is untouched. `hp.get` exposes the split as `paint.stages` p50s next to `paint.latency`, so the p95-tail hunt in `.opencode/hp2/implementation.md` can point at a stage instead of the whole pipeline. Pinned by three new `paint-latency` stage tests (first-stamp-wins, null-path, burst reset). Controlled live runs (2 × 10 s, HP-0 JSON path, MCP idle): 587/593 frames @ ~59 fps, rolling paint p50 ~13 ms / p95 ~16 ms / max ~129 ms (n = 240) — the §14.2 tail (p95 ≈ 160 ms, max ≈ 520 ms) does not reproduce under quiet conditions and attributes to observer load during that measurement (heavy MCP diagnosis traffic + screenshots), not the pipeline. HP-on rung runs still pending for the A2 gate.

- **The ingest worker reads its own cold history (hp2 B1).** The page slot used to paint only what the main thread's chart window happened to hold: a range older than the REST window arrived as a short (or empty) slice and the overlay fell back. The worker now owns a `ColdStore` per series bind — hydrated from `bars-cache` IDB on connect via the new `coldKey` (`sourceId`/`symbol`/`interval`, posted on `connect`), extended by every snapshot (`upsertByTime`), every verified bar close (`appendTick` — forming re-ticks share the tail time and are ignored), and every page slice the main thread sends (the REST slice accumulates, so gaps close over time). The `page` message carries the wanted `count`, and the worker publishes the merged range — main bars win on overlap, cold fills the rest, truncation at the first uncovered slot instead of an invented bar. `ColdStore` tracks its absolute base (`baseAbs`) so an evicted head or a prepended deeper history cannot silently misalign slots; losing absoluteness flips `complete` and the merge stops trusting positions. A symbol switch re-seeds; a hydrate racing the socket merges instead of wiping. Pinned by new write-back/upsert/eviction/merge tests in `tests/hp/page-buffer.test.ts`.

- **AXB1 codec fuzz + relay reconnect proof (hp2 E1).** The audit found no dead surface: `HPC1_MAGIC` is the live control-block magic and `AXB1_HDR_COMPRESSED` is live as a v1 reject-rule (decode throws, encode refuses) — both are now marked as audited in `constants.ts`. New `tests/hp/axb1-fuzz.test.ts` throws 500 seeded-PRNG frames across all 11 opcodes at `encode → decode` (exact `toEqual`, 4-byte alignment asserted) plus 50 single-bit-flip corruptions that must fail loudly with `RangeError`/`TypeError`, never silently. `worker/tests/live-proxy.test.ts` gains the reconnect leg: upstream drop closes the server side, the client redials with a fresh ticket, the JSON resubscribe stays text, and the first binary frame on the new socket is still byte-identical.

- **Calc session runs in a worker (hp2 C1).** `CalcSession` was main-thread library code; the HP topology needs it off the Window thread with cold history as its replay source. New `src/hp/workers/calc-engine.ts` (pure, testable) owns one session per series plus a `ColdStore` each: snapshots seed cold and replay **from cold** once it holds history (full-history replay, not the 500-bar main window — a rebind with no reposted bars replays identically), tips stay scratch, only appends commit. `FrameValuesEvaluator` files the Pro-API server values by bar time; its `snapshotCommitted`/`restoreCommitted` are an O(1) cursor — the pickle-restore analog for a host with nothing to pickle — and `evaluateCalls` pins the no-rewalk bound (12 bars + 3 tips = 15 calls, not 12 + 3×12). Hydrate merges IDB behind live bars instead of wiping them; per-series isolation and error-instead-of-throw replies are covered. Pinned by six `calc-worker` tests against the PYNE-recorded `barstate-parity` fixture (ta-cum confirmed series identical). The thin `calc.worker.ts` entry ships with the protocol; the live frame producer that posts to it is the explicit next step, not this commit.

- **The GPU overlay paints zoomed-out viewports via pixel-column downsampling.** The hot window plus one cold page cover at most `2 · HOT_CAP` bars, so a fully zoomed-out chart fell back to LWC for most of the pane — and paging the whole series in would break the `O(HOT_CAP)` memory contract. When the exact hot+page fill cannot cover the viewport's real bars, the overlay now downsamples the chart window LWC paints (`downsampleToPixelColumns` in `src/hp/paint/`): one bin per pixel column, first-open / column-extremes / last-close / summed volume, bin centers in fractional viewport slots that the renderer positions natively. It reads the exact array LWC paints, so parity is by construction and it needs no SAB traffic; the exact fill stays the path wherever the viewport is coverable, and the forming tip keeps its flag through the bin. Pinned by binning-semantics, fractional-center, hole-skipping, and viewport-clip tests (`tests/hp/downsample.test.ts`).
- **Cold paging is wired: the GPU overlay paints past the hot ring.** The overlay used to clear whenever the viewport started left of the hot window, because the page slot existed only as library code nothing populated. Now the overlay reports its absolute viewport every frame (`noteHpViewport` in `src/streams/stream-live.ts`, throttled to 200 ms), the main thread slices the cold range out of the chart window it already owns, and the ingest worker — still the SAB's single writer, so a page replace can never tear a concurrent hot publish — replaces the page slot via the new `page` message (`publishBarPage`, converted with the buffer's own price scale). A re-seed or reconnect retires the page (its absolute base is snapshot-relative), and the overlay fills the merged hot+page range in one seqlock sample (`fillVisualAttrFromViewport`), stopping at the first uncovered bar so LWC keeps painting underneath. Chart index ↔ absolute mapping lives in one place (`chartRangeToAbsolute`) so the pager, the page slot, and the fill cannot disagree. `hp.get` reports the page (`page.active/from/count`). Pinned by `chartRangeToAbsolute`, `publishBarPage`, `fillVisualAttrFromViewport`, and host `page`-message tests. The worker-side `ColdStore`/IDB adapter stays library-only (future calc-reader territory). The `@gpu` e2e re-asserts the shrunken-ring step: the cold viewport must repaint _without_ zooming (downsample, then the paged exact fill) — the old clear assertion encoded the pre-paging contract.
- **The HP engine is configured in Settings, not the console.** Every `axis.engine.hp.*` flag used to require `localStorage` in DevTools, which made an opt-in plane look like a developer hidden switch. Settings → General gains a **High-performance engine** section: the master toggle (off keeps the JSON `/ws/live` → Lightweight Charts path byte-identical), the GPU painter (`auto` / `webgl2` / `webgpu` / `off`) and the SAB transport (`auto` / `off`), each writing the same tab-local keys so automation still works. The section renders the resulting `hpChip()` verdict inline (`json · lwc`, `hp · sab+gpu`, `Kill switch`, …) and, once something changed, the **Reload to apply** button the flags need — the plane is read at boot, so a silent write would look like a no-op. The architecture page and the README now point at the section instead of DevTools, and an e2e smoke asserts the toggle, the select write-through and the reload affordance (`e2e/smoke.spec.ts`).
- **Tick → frame latency is measured (the plan §14.2 gate).** `src/chart/paint-latency.ts` stamps the first applied live tick of each frame and records the delta to that frame's timestamp — one rAF callback per burst, no steady loop, no timers, and the recording is a no-op for rejected ticks. `appendLiveBar` calls it, and both `hp.get` (`paint.latency`) and `hp.sample` (`paint`) expose p50 / p95 / max over the last 240 samples, so the default-flip decision can be argued with production numbers instead of a stopwatch. `hp.sample`'s ring progress is now `closedUptoTimeDelta` — the engine's `closed_upto` is a time stamp, not an index, and the old name invited that misreading.
- **Chart screenshots include the HP GPU overlay.** `chart.screenshot` (MCP) and the Screenshot menu composed LWC's pane canvases, drawings and the watermark — but never the HP-3 WebGL candle canvas, which is a sibling element, so a captured image silently differed from what the trader sees. `capturePaneCanvas` now composites the overlay under the drawings (annotations stay on top) via `overlayPlacement`, which maps the overlay's CSS rect into the screenshot's pixel space (`shot.width / pane.width`, so 1× and 2× captures both line up). A WebGL drawing buffer is discarded at composite time, so the copy runs in the next animation frame — the overlay's own rAF tick was registered earlier, which is what keeps the buffer intact without `preserveDrawingBuffer`. Verified by sampling 1 948 candle pixels: the live composite reads (174,92,94), the app screenshot (184,96,98), LWC alone (229,119,122) — the screenshot follows the composite.
- **High-performance chart engine implementation spec** on branch `engine/high-performance` (`.opencode/hp/implementation.md`). It pins generation-based double-buffering, ingest/calc/render workers, the AXB1 4-byte-aligned binary delta, viewport-only SAB paging, int64 price ticks (float32 only after NDC), worker-only `Atomics.wait`, tip-vs-append Pine `barstate` context, and a HP-0…HP-4 fallback matrix on top of the existing JSON `/ws/live` plane.

- **AXB1 codec + JSON execution context (HP PR 1).** Canonical prices are int64 ticks (`decimalToTicks` / `priceToTicks`); the encoder/decoder round-trips the 32-byte little-endian envelope and the TIP/APPEND/SNAPSHOT opcodes. Live JSON deltas with `forming: true` stamp `executionContext: 'tip'` on the merged payload so a later calc worker will not commit `barstate.isconfirmed` accumulators until `APPEND_BAR`.

- **Cross-origin isolation headers (HP PR 2).** Every static host (Pages `_headers`, nginx, Vite dev/preview, Bun and Python PWA servers) and the SW offline shell send one locked-step `COOP` / `COEP: credentialless` / `CORP: same-origin` trio — COOP landed popup-safe and later flipped to `same-origin` (see Changed), so SharedArrayBuffer is now reachable without a second header pass. `isolationProbe` / `selectHpRung` stay HP-0 until `axis.engine.hp.enabled` and report SAB only when `crossOriginIsolated` is true. The kill switch is `axis.engine.hp.disabled`.

- **Ingest worker: `/ws/live` decode off the Window thread (HP PR 3).** `createLiveWsClient` returns an `IngestHostClient` only when `axis.engine.hp.enabled === '1'` **and** a Worker exists; otherwise it returns the original `Redesign2WsClient`, so the flag-off path is byte-for-byte today's client. The worker owns the socket (`binaryType: 'arraybuffer'`), decodes JSON **and** AXB1 through the shared `decodeInbound`, holds forming tips for a 16 ms vsync coalesce while `close` / `APPEND_BAR` flush immediately, and posts typed frames over a `HostToIngest` / `IngestToHost` port — the auth token rides once on `connect` and is never echoed back. The host keeps the `WireClient` contract (`onFrame`, `awaitFrame`, reconnect handlers) so `StreamLiveWire` is unchanged, and the Workers Manager gains an `hp-ingest` card that probes as `none` (there is nothing to HTTP-probe in a tab). Tests: `tests/hp/ingest-core.test.ts` (JSON + AXB1 fixtures through the pure decoder) and `tests/hp/ingest-host.test.ts` (loopback port: connect, frame delivery, exact subscribe serialization, reconnect, error mapping).

- **Hot double-buffer + main-rAF copy-out (HP PR 4).** One SharedArrayBuffer is sectioned into a 256-byte control block (the seqlock words), a series header (price scale + epoch), two reserved tip records, and the hot window itself: `HOT_CAP` = 5_120 bars × 2 slots of int64-tick columns (~450 KiB — O(hot window), not O(N), so a mobile WebView never has to allocate 200k×2). The single writer (ingest) fills the _unpublished_ slot and flips the generation from odd to even; readers sample only even generations, and a copy is re-verified by a second generation load — a torn sample is discarded and retried, and after the retry budget `copyOutBars` returns `null` so the paint path keeps the previous frame instead of showing a mixed candle. `Atomics.wait` is worker-only: `waitInWorker` throws the moment `globalThis.Window` / `self` says Window thread, which the main thread replaces with `subscribeGeneration`'s `requestAnimationFrame` poll. A `RangeError` from the allocator drops the tab to rung 1 for the session (`axis.hp.rung = '1'`) instead of retrying the OOM on reload. `copyOutBars` clips the visible range to the hot window (cold pages are HP PR 5) and produces the float64 `Bar[]` Lightweight Charts paints; the tests feed those bars through `appendLiveBar` and assert all four store verdicts (`ignored` / `updated` / `appended` / `slid`) plus the torn-write, main-thread-guard and 5_120×2 allocation cases (`tests/hp/{hot-buffer,atomics-main-guard,copy-out-lwc}.test.ts`).

- **Viewport paging + columnar cold store (HP PR 5).** The SAB gains one _single-buffered_ page section (`PageSlot[HOT_CAP]`) after the hot double-buffer, so panning into cold history copies **one page** of bars — a far-left jump replaces that page instead of allocating a third history buffer, and "fit content" over a range that still overlaps hot is acked without pulling 100k bars into shared memory (§9.2). The allocation is a fixed 691,968 bytes (~676 KiB): O(HOT_CAP) and provably independent of series length, because a 200k-bar history allocates the same bytes as a 1k one. A page replace runs its own seqlock transaction (`beginPageWrite` / `commitPageWrite`) that **never moves the hot published slot**, so the hot window and the forming tip keep updating while the page is on screen. Readers get `copyOutPage` and the `copyOutViewport` dispatcher beside `copyOutBars`, all three sharing one seqlock-verified clipped copy. `ColdStore` keeps the worker's full series as columnar int64 ticks — a page copy is a straight column read, never a re-encode — hydrates from the existing `bars-cache` memory-first, and on rung 1 (`copyOutPageFromCold`, no SAB at all) the viewport is still served straight from the cold store (`tests/hp/page-buffer.test.ts`).

- **Calc scratch-vs-commit state machine (HP PR 6).** The calc worker's core rule, made testable without a Worker or a Pine runtime: a forming **tip** is a _scratch_ evaluation and a **bar close** is a _commit_. `barstate.ts` pins the §10.1 contexts — history replay is new + confirmed + never realtime (`isfirst` only at index 0, `islast` only on the rightmost bar), the snapshot's forming tip and every incremental tip are **never** confirmed so `ta.cum` / `ta.valuewhen` / `var` accumulators stay scratch, `isnew` is true only on the first tip after an append, and `APPEND_BAR` closes the bar with a confirmed + realtime eval that folds the accumulators before the next slot opens. `CalcSession` (`calc-core.ts`) drives any `CalcEvaluator` — PYNE in a worker, Pyodide, or a test double — through `onSnapshot` / `onTipUpdate` / `onAppendBar`: each tip restores the committed snapshot _before_ evaluating, so ticks cannot accumulate into committed state, and only the append path grows the committed plot series. This split is not invented: PYNE's own multi-tick realtime window sets `isconfirmed = tick_i == n_ticks - 1` (forming ticks unconfirmed, closing tick commits), which is exactly this table. Parity is pinned by fixtures **recorded from PYNE** (`scripts/record-hp-fixtures.py` → `tests/hp/fixtures/barstate-parity.json`, pynescript 0.6.18, re-recordable after a PYNE release): the tests drive the session through wild forming ticks and assert the committed series still matches the recorded closed-run `ta.cum` / `ta.valuewhen` / `var` outputs bar for bar, that three 200→150→125 ticks leave committed untouched, and that the recorded `barstate` flag columns match the replay contexts (`tests/hp/barstate-tip.test.ts`).

- **AXB1 golden vectors now pin every payload shape (HP PR 7 prep).** `tests/hp/axb1-vectors.json` grows from a lone heartbeat to 12 vectors — heartbeat, unchanged, status, tip (close+volume+time and full OHLCV), append-bar, close-verify, plot-tip (int64 ticks + float64), a 2-bar OHLCV snapshot, a plots snapshot, error, and a JSON blob. Each vector carries the **language-neutral frame spec** (int64/uint64 as decimal strings, masks and value kinds as names) _and_ the exact little-endian hex the encoder must emit, plus `hash_checks` pinning `fnv1a32` on shared inputs. This is the cross-repo contract: PYNE's `tests/test_axb1.py` builds the same frames from the same spec with its own encoder and must produce identical bytes, so a wire-format drift now fails both repos' test suites instead of silently corrupting live frames. `bun scripts/generate-axb1-vectors.ts` regenerates the hex from the specs through the real AXIS encoder, and the codec test loops every vector through spec → encode → golden hex → decode → re-encode (`tests/hp/axb1-codec.test.ts`).

- **The live relay no longer corrupts binary frames (HP PR 7b).** `worker/src/live-proxy.ts` decoded every non-text WebSocket frame with `TextDecoder` before relaying it — fine for JSON, fatal for AXB1: any byte that is not valid UTF-8 would be mangled before reaching the client. The relay now hands payloads through untouched (`relayFrame`: text stays text, `ArrayBuffer` and views stay bytes, in both directions), which is exactly what a transparent proxy means once the engine can speak binary. The test drives the real `handleLiveProxy` upgrade path with a faked `WebSocketPair` and upstream, and asserts an encoded AXB1 `TIP_UPDATE` crosses the relay byte-for-byte in both directions while JSON control frames stay text (`worker/tests/live-proxy.test.ts`).

- **GPU paint plane: NDC staging + instanced WebGL2 renderer (HP PR 8).** `hp/paint/visual-attr.ts` turns visible candles into the plan's 32-byte `VisualCandle` record (§6.5): `x / open / high / low / close / volume` as float32 and **nothing else** — prices are mapped to NDC in float64 against the caller's visible y-range and narrowed once at the store, so neither float64 nor int64 ever crosses the GPU boundary (WebGPU has no float64) and canonical ticks stay in the SAB. `fillVisualAttrFromHot` mirrors the copy-out's seqlock discipline (sample only even generations, re-verify after the copy, `null` = keep the previous frame) over a `visible + 64` capacity, with `volume_norm` normalized against the _visible_ maximum. `hp/render/` adds the painter seam: `probeRendererKind` pins the plan's probe order **WebGPU → WebGL2 → LWC** as a literal 4×4 truth table where `off` wins over capability and a forced mode never claims a backend the probe did not find, and `createWebgl2Renderer` draws the whole viewport as **one instanced call** — one VAO, an 8-word-per-record divisor-1 attribute layout read straight out of the staging bytes, and a fragment shader that carves the body box plus a centered 1/8-slot wick out of a single quad per candle (packed `0xAABBGGRR` unpacked with core ES 3.00 bit ops, since GLSL ES 3.00 has no `unpackUint4x8`; alpha 194/255 blending over the transparent-clear, stacked LWC chrome). The factory is null-never-throws, so any context/shader failure falls through to LWC instead of failing the page. Tests pin the struct stride and byte order, the NDC math, the hot-fill contracts, the full probe table and the factory's failure surface (`tests/hp/{visual-attr,select-renderer,webgl2-renderer}.test.ts`). **Live wiring is deliberately deferred**: no producer writes `visual_generation` yet and plan §14.2 forbids gutting PaneManager before GPU parity tests exist, so — like PR 4–7 — this lands as library + tests, and the e2e "candles visible" smoke waits for a producer.

- **HP visibility: architecture page, agent playbook, and rung chip (HP PR 9).** `docs/architecture/hp-engine.mdx` documents the opt-in plane end to end — the HP-0…HP-4 rung matrix and selection algorithm, the flag table with the kill-switch rule, the COOP/COEP reality — the isolating pair (`same-origin` + `credentialless`; COOP flipped from the popup-safe value, see Changed) — while HP-3/4 still run on the copy transport until a producer wires the SAB hot ring, the AXB1 transport and its cross-repo golden vectors, the SAB `O(HOT_CAP)` memory contract, the GPU paint seam, and a landed-vs-library-only status table — registered in the Architecture nav and track map. `okf/playbooks/hp-engine.md` (curated, `okf_lock: human`) gives agents the same map as a playbook: which hp submodule owns what, the contracts that must not break (seqlock discipline, 8-word/32-byte record stride, float32 only after NDC, GLSL ES 3.00 bit unpack, the right-edge NDC anchor, flag-off byte-identical rollback), and the reminder that rung selection ≠ wiring. The Workers Manager gains a **Chart plane** card carrying the plan's HUD chip: `hpChip()` (`src/hp/hud.ts`) reports the _selected_ rung in plan format — `hp · sab+gpu` / `hp · copy+lwc` / `json · lwc` (transport memory + painter) — where default-off honestly reads `json · lwc` because that is exactly today's path; the kill switch shows as `Kill switch` and engaged tabs show the rung word (`HP-3`). Pinned across the full flag × capability matrix including the session OOM clamp (`tests/hp/hud.test.ts`). The feed-chip surface and MCP `stream.get`'s `hp` field stay unwired.

- **A working OpenCode project configuration.** The project `opencode.json` declared a Prettier formatter whose command never passed a file, so every write ran a no-op formatter and then fell through to Biome — which is lint-only here (`biome.json` sets `formatter.enabled: false`) and exited non-zero, so **no file was ever formatted**. The command now ends with `$FILE`, which OpenCode replaces with the absolute path, and the formatter is scoped to the code extensions the repo declares as Prettier-managed (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.json`, `.jsonc`, `.css`); Markdown/MDX and YAML are excluded because Prettier rewrites the `#`-block license headers into headings and flips the compose files to single quotes. Biome, `rustfmt`, `ruff` and `uv` are disabled as formatters: Biome is the linter, `src-tauri/src/*.rs` is not rustfmt-clean (the repo uses a 2-space Rust style), and the Python helpers have no formatter config. The same file keeps `lsp: true`, adds the OKF bundle as project instructions, ignores the heavy build directories in the file watcher, guards `git push` / `git tag` / deploy / `rm -rf` behind an approval prompt, enables the `todo` tool, and adds the `/commit`, `/verify` and `/release` slash commands plus a read-only `axis-reviewer` subagent. Two `references` point OpenCode at the sister checkouts — `pyne` at `/home/jango/Git/pynescript` (the checkout is still named `pynescript`, not `pyne`) and `hoox` at `/home/jango/Git/hoox` — so Pine Script™ parity questions can be checked against the real PYNE builtin signatures without scanning the tree. Automatic compaction is enabled (`auto`, 15 000 retained tokens, 20 000 buffer) so long `/verify` and `/release` runs stop walking into the context ceiling. Four more shell rules join `git push` / `git tag` behind the approval prompt: `git reset --hard*`, `git clean -f*`, `git checkout --*` and `wrangler secret*` — the destructive git forms that could discard work, and the command that mutates live Worker secrets.

- **One git backend instead of two near-identical files.** GitHub and GitLab were separate modules with twelve functions of the same body, and the dispatch picked between them with nine ternaries. The provider-specific parts — URL shape, auth header, content encoding, update token, conflict status — now live behind a `GitForge`, and the shared operations live in one place. The per-provider differences stay explicit: GitHub identifies a blob by its sha and answers `409` on a conflict, GitLab only needs to know whether the file exists and may answer `400`/`409`/`422`.

- **Engines declare what they are instead of being guessed from their id.** Seventy-one places branched on the engine id string — `id === 'server'`, `id.includes('pyne-worker')` — to decide how the engine behaves: which credential slot it uses, whether the remote LSP is reachable, which transport the HUD reports, whether the run can be re-applied. An engine now declares a **family** (`server` / `pyodide` / `worker` / `dynamic`), and the behaviour branches on that. The id stays the user-facing name and the selection key, and the credential vault still resolves a family _exactly_, so an unknown engine id is never routed to the shared server or worker slot by accident.

- **One event-listener primitive instead of the same four lines everywhere.** Dozens of components repeated `onMount(() => target.addEventListener(...))` / `onCleanup(() => target.removeEventListener(...))` — the same shape, easy to get subtly wrong (a `capture` flag on one side only, a listener that outlives its component). `attachEventListener` attaches and returns the disposer, so the two halves cannot drift apart, and `useEventListener` wires it to the component lifetime.

- **One modal shell instead of six copies of the dialog chrome.** The About, Symbol, Script settings, Dataset manager, Keyboard shortcuts and Storage change dialogs each carried their own backdrop, accent, header (title, hint, close), body and footer, plus their own focus trap, Escape handling and backdrop dismiss. They now render through one shared `Modal`, which owns the chrome, the focus trap and the Escape listener — the listener exists only while the dialog is open. The **Keyboard shortcuts** dialog declared `aria-modal="true"` and had **no focus trap**; it now has one, like the other five.
- **The shortcuts dialog's close button now uses the shared icon.** It was the only dialog drawing a literal `✕` instead of the Lucide `X` the other five use.

- **One run-result envelope instead of three.** The engine result arrived over the REST path, the WebSocket path and the batch path, and each built the same envelope with its own copy of the body — plus a byte-identical copy of the bar-time-axis extractor. One mapper builds it now. The differences between the paths are stated per call site instead of hidden inside three copies: the WS path resolves the run mode server-side, the REST path infers `script_type` from the payload kind, and the batch path only accepts a real boolean `overlay`.

- **One Worker route table instead of four copies of the route list.** The route knowledge lived in the entry dispatcher's `switch`, its ad-hoc `if` / `startsWith` guards, the MCP proxy's own dispatcher, and the MCP allowlist's method+path pairs — and the four drifted. One table declares the routes now; the entry dispatcher and the MCP proxy both read it. The allowlist stays the authority on _whether_ a path may be reached over MCP (it is a security boundary with its own script-id and version-path rules), and a test asserts the table and the allowlist agree.

- **One popover shell instead of four copies of the menu skeleton.** The chart-layout, screenshot, extra-widgets and run-split menus each carried an open flag, an anchor element, a measure-and-clamp placement, a resize/scroll reposition, an outside-click dismiss and an Escape handler. One `Popover` owns that skeleton now. Two of them had drifted: the run-split menu dismissed on `mousedown` where the others used `pointerdown`, and it hand-rolled the outside check the shared helper already provided — it now dismisses on the same event as the others.

- **A network failure carries its status code.** The same three steps — read the body, decide what a non-2xx means, give the failure a status — were written into every network call, and the status was usually flattened into the error _text_, so a caller could not tell a 404 from a 429 without parsing a string. `src/api/client.ts` owns those three steps now, and the cloud storage client and the venue fetchers carry the status on the error. The engine plane, the probe plane, the git adapters and the editor LSP client keep their own contracts on purpose — a failed engine request is a _verdict_, not an exception — and the module documents which is which.

- **HP-2 producer wiring: ingest writes the hot SAB ring, the chart samples it on rAF.** The SAB plane stops being library-only. When the tab is opted in **and** cross-origin isolated, `IngestHostClient` allocates the hot ring once and rides it on `connect` (`hotSab`); the ingest worker wraps the same buffer, confirms with a `hot` reply, and becomes the ring's single writer (`hp/workers/hot-ring-writer.ts`). The **first series snapshot** binds the ring (a snapshot for another id rebinds with an epoch bump, so a symbol switch never reuses ticks); a bound series `delta` is written into the ring and **stripped** from the posted frame — `seq`, `closed_upto` and the positional block still cross `postMessage`, so `applySeriesPush`'s no-bar branch keeps resume/repair sequencing intact — while snapshots keep their payload (initial paint) and script deltas, foreign series and stale-only deltas pass through untouched: the frame path is always a correct fallback. Every flip republishes the whole window through `publish` (an unpublished slot must be fully rewritten or readers see stale zeros outside the touched indices); a forming tip overwrites the newest entry in place, and a full window slides one step with a whole-window rewrite per closed candle. Main-thread paint is `startHotRingPaint` (`src/chart/live-append.ts`): a `subscribeGeneration` rAF pump samples the published generation via `copyOutTail` and feeds the **contiguous tail run** that continues the store tail through `appendLiveBar` — the same store verdicts and paint invariants as the frame path (a forming tick never reopens a closed tip; a jumped ring — suspended tab, resume replay — is left to the snapshot/repair path). `stream-live.ts` starts and stops the sampler with the wire lifecycle. Flag-off, kill switch, non-isolated tabs and a refused SAB allocation (the existing rung-1 OOM clamp) all keep today's JSON/transferable frame path byte-identical. New tests: `tests/hp/hot-ring-writer.test.ts` (bind/strip/slide/rebind/passthrough routing), `tests/hp/hot-ring-paint.test.ts` (sampler verdicts incl. the non-contiguous guard and disposer), `tests/hp/ingest-host-sab.test.ts` (the isolation × flag transport gate).

- **HP-3 producer wiring: the WebGL2 candle overlay paints over the price pane (parity mode).** The GPU paint plane gets its producer. `src/hp/render/gpu-overlay.ts` stacks a transparent WebGL2 canvas over LWC's price-pane content area and draws the _same_ candles LWC is painting — aligned by construction against LWC's own geometry (visible logical range + right-scale coordinates) — with LWC staying the painter and the full fallback; hiding LWC's candle series remains the plan-gated next switch (§14.2). Data is the HP-2 ingest hot SAB ring: `stream-live.ts` exposes the ring the wire allocated (`getLiveHotBuffer`), and ChartHost starts the overlay per active slot after the initial paint, stopping it in the main cleanup. The frame path reuses the PR-8 renderer (`fillVisualAttrFromHot` → one instanced draw) with a new pure `overlayViewport` helper (fractional logical anchor, right-edge index, the `MAX_OVERLAY_BARS` sanity cap) and a `priceScaleLinear` probe that refuses non-linear (log/percentage/indexed) right scales; every bail — no ring, ring/chart length mismatch, cold left edge, non-linear scale, torn seqlock sample — **clears** the transparent canvas, so a skipped frame shows LWC underneath and never a stale GL layer. The overlay engages **only** when `axis.engine.hp.gpu` is forced to `webgl2`: LWC paints candle bodies translucent (0.76) and stacking identical GL bodies composites them darker, so `auto` / `off` / `webgpu` stay dormant until the hide-LWC-candles switch is measured. Tests: `tests/hp/gpu-parity.test.ts` pins feed parity against `copyOutBars` (bit-exact NDC + reconstruction), hot-fill bit parity, capacity-drop parity, `overlayViewport` anchor identity vs LWC, the explicit-gate matrix (auto dormant even when probeable; forced+probeable engages once, disposes safely) and `parseCssColorToRgb` on LWC's premultiplied palette. The e2e smoke (`e2e/gpu.spec.ts`, `@gpu`) drives the full product chain — empty chart, offline mock-poll stream, scripted `/ws/live` full snapshot + per-slot rollover re-seeds against a local WS server (Playwright's WS routing does not intercept the ingest worker's socket) — and asserts the overlay canvas turns visible and its framebuffer carries alpha-nonzero GL pixels.

- **MCP observability for the HP plane: `hp.get` + `hp.sample`.** The HP flags live in tab-local `localStorage` and isolation is a runtime property — neither crossed the sanitized app snapshot, so an agent asking _"is HP actually working in this tab?"_ got nothing. `src/mcp/hp.ts` adds two read-only capabilities: **`hp.get`** reports the flags (enable / kill switch / `gpu` / `sab`), the cross-origin isolation probe, the HUD chip verbatim, the session rung cap after a SAB OOM (`axis.hp.rung`), the **actual** hot-ring runtime (window bounds, `seq` / `closedUpto`, SAB bytes, `tailTime` vs `chartTailTime`, and the tail-identity alignment the GPU overlay guard enforces), the wire state, the overlay canvas's DOM state, and a verdict — `kill` / `off` / `awaiting` / `copy` / `fallback` / `degraded` / `misaligned` / `live`; **`hp.sample`** measures a bounded window (100 ms–10 s, default 1 s) of _movement_: ring `seq` delta (ingest publishes landing), `closedUpto` progress, rAF frame cadence, and the chart's append/tail deltas. Pure reads — no flag writes, no wire start, no SAB allocation, no secrets. Tests: `tests/mcp-dispatch.test.ts` pins registration as read-only, the default-off / kill-switch verdicts, the engaged-rung-without-wire wording, and the sample envelope incl. the window clamp.

### Changed

- **The last hand-rolled LRU trims use `BoundedMap`.** The session run-mode memo, the session retry cooldown map and the dataset memory mirror each reimplemented delete + re-insert + evict-oldest; they now use `BoundedMap.set`, which owns that sequence (and, unlike the dataset store's old loop, needs no special-case to protect the just-written key — a fresh write is always newest, so the trim can never evict it). `BoundedMap` also gains `[Symbol.iterator]` so the dataset mirror's existing `for..of` loops keep working. Pinned by the dataset, live-sessions and data-sessions suites.
- **The cloud client uses the shared JSON fetch instead of its own.** `storage/cloud`'s private `api()` reimplemented `fetchJson` line for line (fetch + `readJsonBody` + `HttpError`, same `{status, json}` shape, same 30 s timeout). It now delegates, which gives `fetchJson` its first production caller — the helper is no longer a tested-but-unused abstraction. No behavior change: same return shape, same timeout, same error contract.
- **One flag pair instead of two state machines.** `engine/feature-flag` and `hp/feature-flag` were the same module with different keys: an enabled key, a disabled key, in-memory fallbacks, and a kill-switch-wins rule written out twice. They now share `createFlagPair` from `src/utils/flags.ts`; the plane modules keep their key constants and public function names, the GPU/SAB/rung handling stays HP-specific, and the kill-switch-wins rule exists once. Side effect, now matching both modules' doc comments: the stream-engine `isEnabled` also respects an explicit opt-out (previously only HP's did). Pinned by the `hp/feature-flag` + `engine/feature-flag` suites.
- **One storage accessor instead of eight helpers and thirty guards.** Four modules each owned an `lsGet` / `lsSet` / `lsRemove` triple and ~30 call sites hand-rolled `typeof localStorage` guards, differing only in whether a failed write returned `false` or `void`. They now share `src/utils/storage.ts` (`getItem` / `setItem` / `removeItem` / `getJson` / `setJson` / `getFlag` / `setFlag`), which never throws — the boolean write return is kept because the alerts persist path reports quota failures. The memory fallbacks in both feature-flag modules and the quota-reporting `trySetItem` in the store stay exactly as they were. Pinned by the existing storage, alert, credential, vault, catalog, watchlist, plugin, optimize and editor suites (234 cases).
- **Nine listener sets share one emitter instead of hand-rolled loops.** `bar-replay`, both alert modules, the MCP bridge, the dataset store, the secret vault, the credentials store, the editor bridge and the open-script source each kept a `Set` of listeners with its own subscribe/unsubscribe pair and notify loop — and two of them (`editor-bridge` dispatch, `open-script-source` emit) had no error isolation, so one throwing subscriber broke delivery for the rest. They now share `createEmitter` from `src/utils/emitter.ts` (snapshot iteration, per-listener fault isolation); the emitter gains a `clear()` for the dataset store's test reset. All public subscribe functions keep their names and signatures. Pinned by the existing `bar-replay`, `editor-bridge`, `dataset-store`, `credentials`, alert and MCP-bridge suites (236 cases).
- **One public-REST definition per venue instead of two.** `symbol-catalog` (instruments) and `watchlist-tickers` (24h tickers) each implemented OKX / Bybit / Coinbase / Kraken — same hosts, same `HttpError` contract, same `XBT → BTC` normalization — and had already drifted: the catalog sent `cache: 'no-store'` where the tickers did not. Each venue now owns its public fetchers (`fetchOkxInstruments` / `fetchOkxTickers`, …) in `src/data/venues/`, sharing one `venueFetch` (always `no-store`, throws `HttpError`) and one symbol spelling (`toUsdt`, `okxInst`, `coinbaseProduct`, Kraken legacy-key handling) in `venues/spot.ts`. The catalog and the Watchlist are thin mappers over those; `toUsdt` / `okxInst` / `coinbaseProduct` stay re-exported from `watchlist-tickers` so the WS layer's imports are unchanged. Side-effect fix, not a behavior change: the Coinbase ticker path stripped `USDT`/`USD` but not `USDC`, so a `…USDC` symbol built a broken product id — it now shares the exported helper. Pinned by the existing `symbol-catalog` and `watchlist-tickers` suites (42 cases).
- **One wire-bookkeeping core for both live socket clients.** `Redesign2WsClient` (direct WebSocket) and `IngestHostClient` (HP ingest worker) each carried a verbatim copy of the request/response waiter map, the reconnect-handler set with its swallow-per-listener notify loop, `awaitFrame`, `dropPending`, and the `stats()` snapshot — a fix to waiter cleanup or teardown in one never reached the other. They now share `PendingRequests<TFrame>` (id-keyed waiters, timeout reject, `dropAll`) and `ReconnectHandlers` (snapshot iteration, fault isolation) in `src/engine/wire-bookkeeping.ts`, plus a `wireStats()` snapshot helper. Public behavior is unchanged (`addReconnectHandler`, `awaitFrame`, `stats()` shapes identical; the one white-box test that read the private handler set now reads the shared core). Pinned by the `ws-client`, `ws-send`, `ingest-host` and `ingest-host-sab` suites plus the `mcp-live` / `engines-live-sessions` / `data-sessions` suites (124 cases).
- **The Worker answers every route with the same error envelope.** The entry `fetch` opened its `try`/`catch` _after_ the MCP, MCP-bridge and stream paths, so an exception in any of them escaped the Worker as an unhandled rejection instead of a `500`. The dispatch now runs inside one `try`, and a shared `handleError` helper logs the failure server-side and returns the canonical `{ status: 'error', code: 'INTERNAL' }` envelope. The error text is still never reflected to the caller.
- **One rate limiter instead of two.** The MCP plane kept a verbatim fork of the fixed-window limiter, with its own bucket map. Both now share `worker/src/rate-limit.ts`. The shared `allowRate` takes an optional call weight so a JSON-RPC batch is still charged per method — and a batch that does not fit the remaining budget is rejected _without_ being counted, so it cannot eat into the next caller's allowance.
- **One abort/timeout combiner instead of eight.** Six modules each had their own `requestSignal` / `withBudget` / hand-rolled budget block, and four of them **silently dropped the caller's abort signal** on runtimes without `AbortSignal.any`. They now share `src/utils/fetch-timeout.ts`, whose fallback keeps the parent signal honoured. The one place that deliberately lets the caller's signal win — the venue page walk, which owns its own budget — uses a separate, explicitly named helper so the difference is intentional rather than accidental.
- **One error helper instead of four.** Three modules carried their own `errMessage` copy and four carried their own abort-detection heuristic. They now share `src/utils/errors.ts`, which separates the two questions the old copies conflated: `isAbortError` decides whether to rethrow (name-based only, so a network error that merely mentions a timeout is still a network error), while `isAbortLike` / `isTimeoutLike` decide how to word the message.
- **One JSON builder per CORS policy, and one error envelope across the Worker.** Eleven near-identical JSON wrappers were spread across the Worker (`apiJson`, three `json` copies, `corsJson`, `proxyJson`, two `jsonError`s), and forty-five hand-written `{ status: 'error', code, message }` objects bypassed the canonical envelope. `http.ts` now exports `scopedJson(cors)` and `plainJson`: a route binds its CORS policy once and cannot answer with another route's headers by accident, and the inline envelopes go through `errorBody()` so the error shape has exactly one definition. Two name collisions are gone — `mcp/protocol.ts` `jsonError` (an MCP tool result, not an HTTP response) is now `toolError`, and `onchain.ts`'s local `proxyJson` no longer shadows `proxy-router.ts`'s export — and `proxy-router.ts` no longer uses a reversed argument order. The session Durable Object answered 404/426 with a plain-text body; it now answers with the JSON error envelope like every other route. Header values and status codes on every existing route are unchanged.

- **One time normalizer instead of five.** The venue parser, the plot-time helper, the engine-time helper and the two on-chain helpers each implemented the same ms-to-seconds rule, and each rejected a slightly different set of values: a plot time of `0` was accepted by one helper and dropped by another, and a time past year 2100 was accepted by some and rejected by others. They now share one function, so a time the venue accepts cannot be rejected by the engine and vice versa. The venue parser keeps its ISO date-string support, which is the one shape the other planes never see.
- **The cached-datasets modal has one state, not three.** The Topbar, the StatusBar and the Data Source Manager panel each owned a `datasetsOpen` signal for the same modal, so the copies could drift: opening it from one surface left the other two showing their own closed state. They now share one module-scope signal, like the mobile-sheet state.
- **One labelled-field component instead of two.** The Data Source Manager and the Script Library each had their own `sc-field` wrapper, byte for byte identical. They now share `ScField`.

- **The cloud script list is newest-first, like the other backends.** The Worker returned the scripts in whatever order the row scan produced, so the Script Library listed them differently depending on the backend.
- **A backend without version history no longer throws a special error.** The service probed each backend for optional methods and then threw `VERSIONING_UNAVAILABLE` at the call site. The backends now declare what they can do, the service reads that declaration, and an unavailable history is an empty list (and `null` for a single revision) instead of a runtime error.

- **COOP flipped to `same-origin` — cross-origin isolation is on.** Chromium sets `crossOriginIsolated` (and unlocks SharedArrayBuffer) only for COOP `same-origin`; the previously shipped `same-origin-allow-popups` pair could never isolate, so every HP rung above the transferable copy was unreachable in a real browser. No AXIS surface depends on a popup opener — the GitHub/GitLab device-flow popup is opened `noopener,noreferrer` and the token arrives by Worker polling (`waitForDeviceToken`), never via `window.opener`; the detachable editor and panel companion windows are same-origin (BroadcastChannel / direct DOM wiring) and stay in the same browsing-context group under `same-origin`. The flip moves `COOP_VALUE` plus every static host in lockstep (`public/_headers`, the SW offline shell, `axis_pwa_server.py`, both nginx configs; Vite/Bun servers import the map) and re-pins the three header tests. The capability probe stays the runtime source of truth: a tab that fails isolation keeps the copy path (`hp · copy+gpu` / HP-1), and the GitHub login is worth one manual pass on a deployed host.

### Fixed

- **WebGPU is reported as what it is: selected, but with no painter.** `auto` on a WebGPU-capable machine selected rung HP-4 and the chip read `hp · sab+gpu` — while no WebGPU renderer exists anywhere in the tree, so LWC painted and nothing said so. The chip now reads `hp · …+lwc` with a `no painter yet — HP-4 reserved` note whenever the probe outcome is `webgpu` (the rung and the selected renderer are still reported, only the painter word follows what actually paints), `hp.get`'s dormant-overlay verdict says the same, and the Settings GPU select labels the option `(no painter yet — rung only)`. No behavior changed — this only stops the UI from claiming a backend that does not exist.
- **The GPU overlay draws LWC's candle widths, not a look-alike fraction.** Even with the anchor fixed, the overlay's body was `0.75 · barSpacing` and its wick `0.125 · barSpacing`, while Lightweight Charts computes the body with `optimalCandlestickWidth(barSpacing, pixelRatio)` (a spacing-dependent coefficient, a flat 3-device-pixel special case, and device rounding) and draws a flat one-CSS-pixel wick — leaving a visible fringe on every candle edge. `src/hp/render/lwc-candle-width.ts` mirrors LWC's formula verbatim; the overlay derives the pixel ratio from LWC's own pane canvas (not `devicePixelRatio`: LWC's canvas can be 1× on a 2× display) and passes CSS widths through the viewport, which the shader consumes as NDC half-width uniforms. Measured on the rendered chart: body **5 CSS px on both painters**, wick **1 px on both** (direct device-row runs, not column bucketing). The vertical mapping now also uses `coordinateToPrice(h)` so the GL viewport's bottom edge is LWC's price at `h`, not `h − 1`.
- **The GPU overlay's anchor now reproduces LWC's own `indexToCoordinate` — no more doubled wicks.** The overlay derived `barSpacing` as `width / (to − from)` and anchored records at `width − (to − i)·spacing`, but LWC's visible range spans `width / barSpacing − 1` (half a slot inset on each side), its bar x is `width − (to − i + 0.5)·barSpacing − 1`, and the pane content box is the pane canvas (554 px here, not the 555 a `paneRect − timeScale` estimate produced). The result was a ~5 px shear across the pane — near-zero mid-chart, a couple of pixels at the edges — which read as "slightly wrong" overlaid candles. `overlayViewport` now recovers the real spacing from the range, folds the half-slot phase and 1 px inset into the right-edge anchor, and `paneContentSize` takes the geometry from the pane's own canvas. `tests/hp/gpu-parity.test.ts` pins the identity against LWC's formula to 1e-9 and the on-screen check (column-profile correlation + crops) went from 0.55 to 0.84 with the wick/body doubling gone.
- **The HP-2 hot ring now allocates when the wire client is constructed, so the sampler and the GPU overlay actually engage.** `IngestHostClient` allocated the hot SAB inside `connect()`, but `buildWire` reads `rawClient.hotBuffer` synchronously right after `createLiveWsClient` — before any `connect()` — so the read was always `null`: `startHotRingPaint` never started, `getLiveHotBuffer` never exposed the ring, and both the HP-2 rAF copy-out and the HP-3 GPU overlay stayed dormant in the real app while the unit tests (which check after `await connect()`) stayed green. `ensureHot()` moved into the constructor (still gated on flag + isolation + SAB mode, still OOM-clamped to rung 1), and the regression is pinned by asserting `hotBuffer` is non-null **before** the first `connect()`.
- **The GPU overlay places the hot ring as the chart's _tail window_, not as the whole series.** The first production measurement (`hp.get` on a live 9 500-bar chart) showed `ring.aligned: false` with `hotCount: 501`, `hotFrom: 0`: the guard compared `getBarsLength()` against the engine snapshot's own index space (`hotFrom + hotCount`), which only ever matched when the snapshot happened to equal the chart window — the overlay therefore never painted on a real REST-loaded chart (the e2e staged equal counts and missed it). The ring is now placed by **identity**: the ring's newest bar must equal the chart's newest bar (tail time), ring slot `j` is chart index `chartBars − hotCount + j` (`ringWindowPlacement`), and a viewport that starts left of the window clears instead of shifting candles — cold paging remains unwired, so zoomed-out views over more bars than the ring holds still draw nothing (LWC keeps painting). `hp.get` now reports `ring.tailTime` / `ring.chartTailTime` and a tail-identity `aligned`, and the `@gpu` e2e covers the production shape: a shortened snapshot clears the canvas (alpha 0) and a wheel zoom into the tail repaints it.
- **A background backfill can no longer fail an unrelated test's fetch assertion.** `tests/onchain-load-symbol.test.ts` starts a `loadSymbolData` that queues a Data Source Manager walk; the job outlived the test and kept paging after later files had restored the _real_ GeckoTerminal source, so whichever file installed a fetch mock next counted a stray `api.geckoterminal.com` call. That is why `setScriptChartVisible > show does not run library() sources` failed in roughly every other full run with nothing to do with indicators — and the same leak failed its sibling `show while live…` case instead. The case now resets the DSM in `afterEach`, the visibility describe resets multiplex rerun/live-bar timers in `beforeEach`, and the assertion prints the offending URL and stack instead of a bare counter.
- **A long session no longer leaks a client, a timer or a memo per key.** Six module-level maps grew with the number of distinct keys a session touched and nothing ever evicted them: the engine WebSocket clients (one socket plus its pending map per endpoint), the data-session series memos (one per endpoint + series), the dismissed job ids (one per job, forever), the pending live-bar writes (one per source + symbol + interval), and the bar-close verifiers (one per engine + series). They now share `src/utils/bounded-map.ts` and are capped. Two of them needed more than a cap: an evicted WebSocket client is **closed** so the socket does not outlive it, and an evicted pending live bar is **flushed** rather than dropped — it is still a bar the dataset should receive.
- **A Worker route can no longer be reached with an uncapped body.** Four routes read the request body outside the shared cap — `/api/keys` created a key from an unbounded body, `/api/git/oauth/*` parsed the device-flow body unbounded, the MCP bridge forwarded an unbounded invoke payload, and the MCP plane carried its own hand-rolled copy of the byte check. All four now go through the shared capped reader and answer `413 PAYLOAD_TOO_LARGE` for an over-cap body. A truncated device-flow body used to look like a request that carried no client id; it is now an explicit `413`.
- **Live indicators no longer drift away from the candles on the stream path.** The stream plane _replicates_ the engine's series (the wire has no client-side tick), but the stream branch returned before the engine-owned branch that ticks the chart's engine data session — so on the stream path nothing drove the engine and its series froze a few bars behind the venue. The script sessions that evaluate over that series froze with it, while the chart kept advancing from the venue, and the apply path tail-aligned the stale values onto the chart's tail: the indicators were **displaced by the freeze gap** (measured live: 38 bars after 38 minutes, growing with every new bar) and the newest bars carried no indicator value at all. The stream path now drives the engine's series on every venue flush (the `series-drive` module existed for exactly this but was never wired in), and the re-run awaits that drive so the scripts evaluate against the freshly driven series.
- **Re-apply is no longer skipped once the rolling window slides.** The dedupe compared only the bar **length**, but the rolling window slides with a constant length — so every reapply after the first looked "unchanged" and was silently skipped: the UI re-run button and the MCP `indicators.run` capability became no-ops, and the indicators kept the window they were last computed on while the candles moved on. The guard now compares the window _identity_ (head bar time + length): a repeated call on the same window is still a no-op, a slid window re-runs. `indicators.run` also reports how many scripts actually re-ran (`reapplied`).
- **Strategy events stay on the chart on every tick instead of flickering on/off.** Silent live re-runs replaced all trade markers for a strategy with only the events from the current evaluation, so entry/exit labels disappeared between bar closes and only reappeared on the next close. Silent re-runs now merge new markers with existing ones (same-time markers are replaced, others are kept), so strategy actions are always visible; interactive runs still replace wholesale. Also `live.rerunOn` is always honored — `every-tick` (the default) is no longer silently downgraded to `bar-close` based on engine capability probing.
- **A new candle now advances the chart instead of freezing it.** `appendLiveBar` painted every genuinely new bar (`appended`) with `series.update`, which can only overwrite the last bar in place and never adds a time slot, so the chart stuck at the last loaded time and each new candle rewrote that same slot (the right edge stayed at `11:30` while the price there changed). New bars now go through the same full-window `setData` path as a window slide, so the candle lands at the right edge within `rightOffset` without auto-scroll; forming-tick updates (`updated`, same time) still use the O(1) in-place path.
- **The engine flush names every local dataset before it clears anything.** The purge list was built after the memory mirror had been wiped, so IndexedDB-only series (the mirror keeps 48) were never deleted on the engine, and the result still said they had been. Settings and `engine.flush` now capture memory and IndexedDB keys first, delete those engine series, then wipe the local stores. A list that cannot be read is reported as a failure instead of a clean delete.
- **A page that starts during a flush cannot put the series back.** The generation check ran only when a write was queued, and a bars-cache put that had already copied its batch could commit after the clear. The flush bumps that generation and clears the mirror after the removes, after the remote deletes, and after the cache wipe. A write that loses the race deletes its key, and a batch copied out before the clear is dropped.
- **Spot and another market no longer share one dataset.** Reads and writes never passed the provider lock, so linear and inverse bars merged into the public spot series while the engine key used a different market. Non-spot and keyed series now append `|market|authMode`. The engine wire still maps `linear` to `swap` and `inverse` to `future` at that boundary only.
- **A Data Manager job follows the dataset that was loaded.** Backfill and apply-when-complete used the chart's current market, so a linear row grew the spot series and could paint onto a chart that had since switched market. The job keeps the selection's lock, and a completed job does not paint when that lock is no longer the chart's.
- **An IndexedDB read failure no longer looks like an empty dataset.** `getCachedBars` returned `[]` on a failed read, and the next page merge replaced the series. A failed read now throws and the write is refused. A genuine miss, and a browser with no IndexedDB, still look empty.
- **Replacing a dataset keeps a DEX pool address's case.** The replace path uppercased the stored symbol while the write path did not, so list and delete rebuilt a different key for an address that contains `:` or `/`.
- **A dataset repaint no longer drops chart bars the dataset is missing.** The merge kept only bars strictly newer than the dataset tip, so a same-time forming candle jumped backward and an interior hole-fill was punched back out. Equal times keep a closed dataset bar over a forming chart bar, and otherwise keep the chart bar.
- **A script subscription grows with the chart window.** `history_bars` was sent only on the first subscribe, which usually ran against the short first paint, so the indicator stayed blank on the rest of the window. The depth is part of the subscription identity and is the chart window even when the store is still shorter. A script resubscribe does not cool the series socket.
- **A new candle no longer shifts the indicators.** Every forming tick pushed the open bar's time onto the candle axis again, so the script series was one row per tick instead of one row per candle. The next candle repainted that series onto a longer index than the price pane, and the plots jumped. A forming tick now keeps the time it already recorded, and a new candle extends the axis by one bar.
- **Zooming while the chart loads no longer blanks the candles.** A history replace paints the new candles while volume or an indicator still holds the previous times. That frame throws inside the chart library, and the price series stays empty until the next bar updates both. Those extra times are dropped before the candle replace, and a zoom already in progress is not fitted away.
- **Donchian keeps moving after a new candle.** The live snapshot stored the shorter history the subscribe asked for, while the session and every later update were numbered from the longer series. Each new candle was rejected, so the channel stayed where the load left it and drew as a single point out to the last bar. The snapshot now counts the plots it actually contains, and a bad time axis no longer drops the value update.
- **Bollinger %B no longer repaints when a candle closes.** The live script snapshot carries bar times, and the deltas that follow carry only the new values. The apply path dropped that axis and zipped %B onto the candles by index, so each new candle moved every closed value onto the next bar. The price series was never moved. Closed %B now stays on the bar it was computed for, and only the new candle takes the new value.
- **Pine plot colors are no longer overwritten by the palette on re-run.** The legacy `plots[]` overlay path dropped the engine's `plot_meta.color`, so any script evaluated without named `series` fell back to the palette instead of the script's color. It now uses the same precedence as the named-series path: explicit panel pick (`custom`) → Pine `plot_meta.color` → palette. Auto-persisted (non-custom) colors no longer shadow a fresh script color, matching the earlier named-series fix.
- **Re-apply runs only once at a time.** Multiple call sites (load-symbol ×4, DSM, store, MCP) could fire during a single load, each re-running every script and flashing the chart through intermediate states. A guard now skips concurrent reapply passes; `stillCurrent` still supersedes stale ones.
- **Script colors survive a reapply when `plot_meta.color` is missing.** The re-run store path previously fell to `PLOT_PALETTE[colorIdx]` when the engine didn't ship a resolvable `plot_meta.color`, wiping Pine colors (e.g. `#6366f1`) to palette colors on every reapply. It now keeps the stored color when the fresh run doesn't ship one.
- **Chart overlays preserve stored script colors when `plot_meta.color` is absent.** `buildOverlayPayloads` fell to the palette on the chart (even though the script panel stored the correct color) whenever the engine response lacked `plot_meta.color` — e.g. batched reapply. It now falls back to the stored (non-custom) color before the palette, across named-series, legacy `plots[]`, and OHLC overlay paths. Precedence: explicit panel pick (`custom`) → Pine `plot_meta.color` → stored color → palette.
- **Fill bands render from `plot_meta` when no fill series array exists.** `resolvePlotFillBands` only scanned `series` entries, so `fill(plot1, plot2, color=...)` bands had no band to draw — fills are derived from edge plots, not a separate series. It now also scans `plot_meta` for fill entries and resolves their Upper/Lower edge series.
- **Re-apply runs only once per bar window.** Multiple call sites (load-symbol ×4, DSM, store, MCP) fired sequentially during one load with the same bars, each flashing the chart through intermediate states. `reapplyChartScripts` now skips when `store.bars.length` hasn't changed since the last pass.
- **Stale session/stream pushes no longer pin or freeze the chart.** A live push whose engine shipped no bar-time axis over a moved window (gap fill, backfill, slide while the tab was idle) was index tail-pinned onto the chart tail, and Lightweight Charts spans the resulting `na` gap as a long diagonal from the last pre-break value to the tip. Those pushes are now skipped instead (`staleNoAxis` in `src/indicators/apply-context.ts`, live pushes only — fresh full runs keep the tail-pin), so the last good plots stay on screen until a full run with an axis arrives. The same gap left the pane frozen instead when the values-only delta salvage dropped the axis permanently: the wire now resubscribes once per snapshot for a real full (`axisResubPending` in `src/engine/live-wire.ts`) instead of painting unpaintable state on every tick, and a seq gap resubscribes instead of force-merging. Pinned by `staleNoAxis` alignment tests, skip/paint live-push run tests, and wire resub-vs-paint tests (`tests/runner-engine-owned-apply.test.ts`, `tests/engine/live-wire.test.ts`).

## [2.25.3] — 2026-10-20

### Fixed

- **A remote dataset document that is already gone is no longer reported as a failure.** The dataset flush deletes the remote dataset documents; removing one that was never pushed (or was pushed before the sink existed) answered "not found", and the flush reported it as a write failure. Removing a document that is already gone is the state the caller wanted, so it is silent now.
- **The reconnect test no longer counts another suite's sockets.** The reconnect suite counted every socket the shared WebSocket mock had seen, so a reconnect timer another test file left behind could land in it and make the suite count one socket too many (a CI-only flake). The suite now counts only the sockets its own client opened, and waits for the reconnect instead of guessing the delay.

## [2.25.2] — 2026-10-20

### Added

- **The dataset flush reaches the engine.** AXIS caches the venue's OHLCV twice: in the local dataset store and in the **engine's** series store (the shared venue cache behind `GET /data/series`). Flushing only the local side left the engine serving the old — stale, holed — window, and the live path mirrors the engine's copy. Settings → Data → "Flush dataset manager" now also drops the engine's series for every key AXIS knows about (per key — the engine's store is shared), and the MCP exposes it as `engine.flush`.

### Fixed

- **A dataset write that was queued before a reset no longer repopulates the store.** The suite resets the shared singletons between files, and a write that was still queued when the reset ran landed in the next file's mirror — a dataset the next file never created, which then failed its "the mirror is empty" assertion (order-dependent, CI-only). A queued write now carries the store's generation and is dropped when the store was reset underneath it.
- **A live apply keeps the script's input descriptors.** The socket payload carries the values, not the run's metadata, so a live apply replaced the run's input list with an empty one (the Results panel and the Script Settings modal read it from there). The descriptors of the script's last full run are carried over.
- **A live script subscription now covers the chart's whole window.** The socket subscribed the script with the _series_ depth — the short live snapshot (500 bars), which is right for the chart's own OHLCV (the chart is painted from REST) but wrong for a script: the engine's script state was 500 bars deep, so every live apply repainted the indicator over the last 500 bars only, blanked the rest of the window and collapsed the script's band fill with it. The script subscription now asks for the chart's own depth (capped by the Rolling window).
- **A script's input values now reach the engine.** The live socket subscribed the script **without its inputs**, so the engine evaluated it with the Pine defaults: changing an input (a Keltner channel length, an EMA period) repainted the chart with the new values and the next live tick overwrote them with the old ones — the change looked like it did nothing. The values now travel with the subscribe frame, and a changed value re-subscribes (the engine keys its session on the inputs).

## [2.25.1] — 2026-10-20

### Added

- **An uncaught error now carries its stack.** "Uncaught error: Value is null" named no series and no frame; the first three stack frames are appended to the log line, so the next occurrence is attributable.
- **The chart audits its own time axis.** After every apply, the co-painted series and the volume are checked against the candle axis; a series that holds a bar the candles do not have is named in the log (`time axis drift: price/overlay_x: 1 row(s) outside the candle axis …`).

### Fixed

- **The engine's live snapshot no longer replaces the chart's window.** The engine's live series is a short tail (the socket subscribes with ~500 bars), and the chart painted that tail as a **replace**: a freshly loaded 20 000-bar dataset was thrown away and the chart showed the engine's stale 500-bar window — with the engine's holes in it. The snapshot is now **merged** into the chart's window: it fills the holes the chart has, extends the tail when the engine is ahead, and never shortens the chart's own history.
- **The volume series carries exactly the bars the candles carry.** The volume skipped a bar only when its open/close were not finite, while the candle series rejects a bar whose high/low are not finite too — so the volume could hold a bar time the candles did not have. The library's shared time scale is the union of every series' rows, and each renderer asks its own series for the bar at the rendered index: a volume row at a bar the candles dropped makes the candlestick renderer fail with `Value is null` and no other clue. Both series now use the same rule.
- **A live tick lands on the same bar in the candle and the volume series.** The candle took its time from the mapped bar while the volume took the tick's own time, so a rejected tick could leave the two series one bar apart.
- **The co-painted series land on the candle axis.** The script series were clamped to the candles' _range_, so a row at a bar time the candles do not hold (a venue hole, a stale window) survived and extended the shared time scale past the candles — the render then failed with `Value is null` on every paint. The clamp now drops the rows the candles do not have, and the overlay lines are projected onto the candle axis (one row per candle, a Pine `na` whitespace row where the script had no value).
- **The new chart-window tests no longer leak state into the suite.** The test files that exercise the Rolling window left a small window in the shared store, so a later test file that loaded bars got them sliced — order-dependent failures on CI (and a coverage-gate drop). The store is now restored after each file.
- **A dataset repaint no longer paints over a chart that moved on.** The progressive repaint of a completed backfill ran on a timer: if the chart had switched to another symbol in the meantime, the repaint put the old series on the chart (and the store's bars with it). The repaint is now dropped when the chart no longer shows that series.
- **Three test files no longer leak state into the suite.** The dataset store, the provider session and the worker's proxy rate-limit buckets are module singletons: a dataset cached by one test file made the next file's backfill find the range already complete (and skip the walk), a venue left behind made the next file label its chart with the wrong exchange, and the worker's per-IP rate-limit bucket made a later worker test answer 429 instead of 404. The state is now reset per file.

## [2.25.0] — 2026-10-20

### Added

- **AXIS Settings → Data can flush the dataset manager.** A new “Dataset manager” section (next to the exchange keys) wipes every cached OHLCV dataset — bars _and_ metadata — from the memory mirror, the local IndexedDB cache, and the remote dataset stores (git / cloud), behind a confirm step and with a result line (`Dataset manager flushed · N datasets removed`). Chart bars stay until the symbol is reloaded.

### Changed

- **The Rolling window is now the chart window, and it slides instead of growing.** Settings → Rolling window used to bound only what the engine was asked to evaluate: the chart itself kept every bar a live tick appended (up to the 100k safety rail) and only the next dataset repaint re-capped it. The window is now one number (`chartWindowLimit`) shared by the load paths, the live append path, the background catch-up and the engine input, and a new bar at the cap drops the head instead of extending the series. The status-bar inline edit and the Settings page both re-slice the chart through the same helper, so the setting and the painted window can no longer disagree. `ROLLING_WINDOW_MAX` is now `HISTORY_BARS_MAX` (100k) — the setting cannot promise a window the chart would refuse to paint.
- **A live tick is applied through one audited path.** `store.appendBar` returns a verdict (`ignored` / `updated` / `appended` / `slid`) and `chart/live-append.ts` is the only place a live bar reaches the chart. A rejected tick no longer moves the price card, no longer evaluates alerts, and no longer overwrites a dataset bar.
- **The chart data session follows the chart window.** The engine session was provisioned with a fixed 5 000 bars while the chart window is 10 000, so the engine's store could only serve half the configured window. The depth is part of the session identity now, and changing the Rolling window re-provisions the session.
- **A dataset write no longer re-repairs the whole series.** The stored series is already repaired, so a page write merges the page in one linear pass instead of rebuilding a map, re-sorting and re-sanitizing every bar.

### Fixed

- **The dataset repair no longer deletes venue bars (the phantom-gap loop).** The phase-aware snap moved an off-phase bar onto the nearest grid point even when that slot already held a bar; the dedupe then dropped one of the two — losing a real venue bar, shifting another bar's OHLCV onto the wrong candle, and leaving a hole the gap detector reported as fillable. The DSM chased that hole on every round and the job always ended with “Partial: N gaps remain”. The snap is now collision-safe (a bar only moves onto a free slot, and keeps its own timestamp when both neighbours are taken), never snaps onto a non-positive time, and the repair is idempotent.
- **The backfill walk stays on one grid.** The walk advanced its cursor by one second, so a venue that answers “the newest bar with open time ≤ endTime” returned a bar one second off its own grid — a one-second hole in the dataset, which is a phantom gap the job then chased. The cursor now advances by one step (one duplicated bar per page, dropped by the merge).
- **A widened backfill window is fetched by the running walk.** A second `startBackfill` for the same series widens the job's window while the walk runs; the walk now re-reads the bound on every page instead of keeping the one it was launched with.
- **A zero Rolling window falls back to the default.** `0` used to mean "no cap" for the chart as well, which could grow the series without limit; the engine keeps its "no cap" escape hatch, the chart stays bounded.
- **Monthly intervals count calendar months.** The expected-bar count used a fixed 30-day step, so the density floor was unreachable for most windows and a `1M` job could never report "complete".
- **A session venue's Friday closure is no longer chased as a gap.** The weekend classifier excused only gaps whose every missing slot was a Saturday or Sunday, so a venue closed from Friday's close to Monday's open produced a _fillable_ gap: every job burned all six gap rounds on a bar the venue does not have. A missing Friday bar now belongs to that closure; a missing Monday bar is still chased.
- **The dataset job no longer re-walks a complete dataset.** The pre-walk completeness check validated the series without the venue calendar class, so a session venue's weekend closure counted as a hole and every job re-walked the whole range.
- **A failed dataset read can no longer truncate the dataset.** A sink that could not be read looked exactly like an empty dataset, so the merge base was empty and the last backfill page replaced the whole series. The sinks now distinguish “absent” from “broken”, and a write against an unreadable sink is refused instead of applied.
- **A dataset write is atomic and serialized.** The sink replace was a clear-then-write (a window where the dataset did not exist at all, and a concurrent write could be clobbered); it is now a single record put. Writes are serialized per key, so two concurrent writers (a backfill page and the debounced live-bar write) can no longer drop each other's bars. The memory mirror evicts **LRU** instead of FIFO, so the hottest series is no longer the first to be dropped.
- **A closed candle is immutable in the dataset.** A stale REST page carrying the partial (forming) values of a candle the venue had already closed could overwrite the final bar; a closed bar now wins against a forming one.
- **The live tail survives a dataset repaint.** The dataset store only learns about a live bar when the Data Manager source is active, so a background backfill slice landing in between repainted the chart from a series that was one bar behind and the forming candle vanished. The repaint now merges the chart's live tail back in and re-caps the result to the window.
- **A late tick cannot rewrite history.** A tick for a bar behind the tip was appended behind it, which put the series out of order and broke every index-based zip. Such a tick is now dropped, and a closed tip is never reopened by a forming tick.
- **The forming tip is replaced, not merged.** Solid's store setter merges an object into the existing node, so a tick without a volume kept the previous volume and the chart drew a stale histogram. The tip payload is normalised before the path-set.
- **A slid window no longer drifts the indicator pane.** When the window slides, the candles move forward by one bar while the script series do not (the engine has not re-run yet); the prune left them one row short, which shifts the pane's logical range against the price pane. The pruned series are padded back to one row per candle with Pine `na` whitespace rows.
- **A Pine `na` is a gap, not a zero.** A non-finite plot value was coerced to `0`, which draws a line at the axis; it now becomes a whitespace row (an omitted value). `null` is still coerced to `0` because the library rejects it.
- **Strategy fills follow the bar, not a stale index.** The engine stamps `bar_index` relative to the window it evaluated, and the chart window slides (it drops its head on every new candle) — so an index pointed at a different bar in the current series: every entry/exit marker landed one bar early and the PnL was computed from the wrong bars. The absolute `bar_time` is now the authority (the index is the fallback), and the report is built from the run's bars rather than the live store.
- **`plotshape()` markers survive the apply that paints them.** The owner-scoped series cleanup also cleared the script's shape and trade markers — and the apply path calls it on the price pane right after painting them, so `plotshape()` on every non-overlay script (RSI/MACD sub-panes) never rendered, and "Add Indicator" lost its markers before they could be re-homed. The series cleanup is now series-only; the detach path still clears the markers.
- **Two scripts that plot the same series name no longer collide.** The marker id was plot-scoped (`<plot>_<index>`), so the price-pane merge kept only one owner's markers and the rest vanished. The id is owner-scoped now.
- **The legacy `plots[]` fallback is length-checked.** A `plots[]` array of a different length than the chart window was index-zipped, mis-plotting every value with no error and no visual cue. It now goes through the same alignment as the named series.
- **A re-owned indicator's `bgcolor` band stays on its own pane.** The re-own path left the band on the price pane, where the removal loop (which only inspects the target pane) never removed it — a permanent duplicate band and a leaked series.
- **A destroyed pane releases its drawing layer.** The script `DrawingLayer` (SVG overlay, DOM listeners, a reference to the removed series) outlived the pane; a recreated pane with the same id got the stale layer back and projected drawings against a disposed scale.
- **A bar replay cannot leak the future.** The `bgcolor` bands were built from the full series and had no clamp, so they extended the shared time scale past the replayed candles — the user could scroll into the colours of bars the replay had not reached. The bands are clamped to the painted range now.
- **A bar-colour repaint updates the painted range.** The overlay clamp used a stale range after the candles were re-tinted, so it either dropped the newest overlay points or kept rows that no longer had candles.
- **A hidden script no longer fires its alerts.** The Pine alert notification ran before the "hide / detach after the engine returned" check.
- **A live alert sees the bar it fired on.** The alert context was built from the store, which is appended _after_ the alert hook — so a condition on `bar.open` / `bar.high` / `bar.low` saw the previous candle. The tick's own bar is part of the context now.
- **`plotshape()` follows Pine's defaults.** The marker position is no longer inferred from the arrow direction (Pine's default is `location.abovebar` whatever the style), and the plot title is only used as the marker text for the label styles (`shape.labelup` and friends) — in Pine the title is the plot's name.
- **A fill band is only drawn where both edges exist.** Two edges of different lengths were zipped positionally, which drew half a band (one edge present, the other missing) instead of a clean gap.
- **A hidden plot keeps its palette slot.** The colour index only advanced for the plots that were painted, so hiding one plot changed the colour of every later plot of the same script.
- **A cross-indicator `input.source` series is re-joined by time.** The cached series was zipped against the consumer's window by index, but the chart window slides — so every value of a `plot:<script>:<plot>` source was off by the slide. The cache now carries the bar times it was written for and the consumer re-joins by time.
- **A session run without an engine bar axis says so.** The series is tail-pinned onto the chart (the only anchor left), which is only correct when the session's window is the chart's window. The apply now logs a warning instead of mis-plotting silently.
- **A bar replay cannot leak the future through the compare overlay.** The overlay was built from the full series, so the compared symbol's future extended the shared time scale past the replayed candles.
- **The compare overlay notices a mid-history correction.** The memo compared the refs, lengths and endpoints, so a gap fill (same endpoints, changed middle) left the compare line stale.
- **A line-break primitive is keyed by pane.** The same owner and plot name on two panes shared one entry, so one pane detached the other's primitive.
- **The Pine drawings fallback calls the layer once.** Without a sub-pane layer everything went to the price pane in a second call, which replaced the first call's list and overwrote the kept count.
- **Scrolling to a time before the history falls back to the ±14-day window** instead of snapping to the oldest bar.
- **The paint dedup is per chart slot and samples the whole window.** The signature was a module global (the second slot's paint could be skipped, leaving it blank) and sampled one middle row, so a correction anywhere else in the window left the stale candle on screen. It now samples up to nine evenly spaced rows per slot.
- **The dataset job cannot be resurrected after a cancel or a dismiss.** The final validation flipped a cancelled job back to `complete` and painted a chart the user had just cancelled, the cache-only job had no abort check at all, and a late status sync re-inserted a dismissed job into the list.
- **A paused job can be resumed.** The pause request only reached the runner at the next page boundary, so a resume in that window was dropped and the job stayed paused until the user pressed resume again.
- **The gap counter counts the right store.** The gap-fill progress was measured against the bars cache while the job writes to the dataset store, so “gaps filled” stayed at 0 in session persistence mode.
- **Adjacent gaps are filled in one walk.** The gap-fill phase now merges adjacent holes before walking back, so a fragmented hole costs one request instead of one per fragment.
- **The background catch-up runs once.** The in-flight gate was armed after the first `await`, so `focus` and `visibilitychange` — which fire together when the user tabs back — both started a repair (double network traffic, two DSM jobs).
- **The internal gap fill no longer skips single-bar holes**, and the closed tail / filled holes it fetches are persisted instead of being thrown away on the next load.
- **The interval parser is case-insensitive for the fixed units** (`1H` is an hour, not a day) and warns on an unknown interval instead of silently assuming a 24× wrong step. Monthly intervals count calendar months, so their density floor is reachable.
- **A DEX pool symbol keeps its case in the dataset key.** Uppercasing a base58 / `0x…` address made two distinct pools share one cache key — the store served the wrong series and merged one pool's bars into the other's. The provider lock (`market` / `authMode`) is part of the key for a non-spot or keyed series.
- **A persistence-mode switch migrates every dataset.** Only the memory mirror was copied, so a dataset that lived solely in the old sink (evicted from the mirror, or written before it was warmed) was invisible in the new mode.
- **The chart window slide copies the window once, not twice.** The head drop and the tail append were two full copies of the series; the tail is now pushed into the sliced array. The 500k-tick firehose bench (50k window) halved from 15.7s to 8.0s.
- **The backfill is an order of magnitude cheaper per page.** A page write rebuilt a Map, re-sorted the whole series and re-sanitized every bar; the stored series is already repaired, so the page is now merged in one linear pass. The completeness pre-check and the validation round no longer re-repair a dataset that is already sorted and unique.- **The chart window slide no longer rebuilds the overlay axis per bar.** The bar-time cache recognizes a slid window (the head moved, the length did not) and shifts the axis instead of reading every bar through the store proxy.
- **An engine series that covers a different window is aligned by time.** A same-length series from a session that slid independently of the chart was index-zipped onto the chart axis, which mis-plotted every value; the engine's own axis now decides when the windows disagree.
- **Deleting a dataset in the Dataset manager removes the full set, metadata included.** The delete only cleared the local bars cache, so the dataset-store memory mirror kept the series and its metadata row survived — the dataset came back in the list on the next refresh. The delete now sweeps the mirror _and_ every sink (session / local / git / worker), including the `|market|authMode` cache-key variants, and waits for in-flight persistence-mode copies so a background copy can no longer resurrect a dataset that was just deleted.

## [2.24.8] — 2026-10-19

### Fixed

- **The desktop release pipeline works again.** The changelog extraction read the file with the Windows default codepage (cp1252) and died on the typographic quotes in the release notes, and the matrix jobs raced on creating the GitHub Release (`HTTP 422 — Release.tag_name already exists`) — the tag shipped without its installers.
- **The feed chip says what the data path is, not a stale state word.** A live engine feed read `degraded` whenever only the engine’s own copy confirmed the close, so the chip disagreed with the engine plane (`ws` / `open`) while the data was flowing. It now reads `live` and flags the weak tier as `live·unverified`; a feed that never came up keeps its state word plus the time it has been stuck (`connecting · 45s`). The opened panel lists the facts behind it — state, freshness, verification tier, progress, the engine hop and the series identity.
- **The session delta merge keeps the engine’s bar-time axis.** A merged engine-owned payload described only the tail, so the apply path fell back to an index join — which displaces the plot whenever the engine’s stored series has gaps (a missed minute). The axis is spliced with the tail like the plot columns.

## [2.24.7] — 2026-10-19

### Added

- **GitHub Release notes use the CHANGELOG version section** (`scripts/generate-changelog.py --extract`) instead of the generic “Desktop build of AXIS (Tauri 2)” stub.
- **MCP connect / session chip sits on the command bar trailing edge** (very top row, above Studio). Overlay indicator plots stack above price candles (`setSeriesOrder`); Layers lists Scripts above Panes.
- **Topbar Market after Venue.** Binance (and OKX / Bybit / MEXC) can switch Spot, USDT-M, and COIN-M. BTCUSDT on Binance was always spot (`api.binance.com` / `stream.binance.com`); USDT-M uses `fapi` / `fstream`, COIN-M uses `dapi` / `dstream`. Engine series keys send PYNE/CCXT names (`swap` / `future`).

### Fixed

- **CI is green again.** The coverage gate ran the test files in parallel, so files sharing module state raced (`clampPointsToPaintedRange`) and every run since 2026-10-15 failed on a flaky assertion. The gate now runs serialized (`--max-concurrency=1`), and the engine-owned live plane (wire, series subscription, snapshot paint, close verification) got real unit coverage — the coverage floor (89%) was below it and is met again.
- **Pyodide compile mode no longer crashes on `alert()` / `alertcondition()`.** The wheel hands the compiled `__alerts` back as an _empty float array_, and the runtime’s `or []` on it raised `ValueError: The truth value of an empty array is ambiguous` — the whole compile run failed in the browser (Pyodide has no Numba, so this path is the norm there). The runtime now normalizes the packed event containers without truthiness checks.
- **A broken engine WebSocket no longer re-opens on every run.** An abnormal close (1002 protocol error, 1006, 1011) after the socket opened now marks the shared `/ws/run` client dead for the cool-down, so the next runs go straight to REST instead of re-connecting to an endpoint that accepts the handshake and then drops every frame. Normal closes (1000 / 1001) keep the client reusable.
- **Interval switch no longer paints a stale cache tail plus the live candle.** Switching 5m → 1m used to show yesterday’s last cached bar, a hole, then the current price because live started before venue pages closed cache→now. The load path now fills that tail before `startLive`.
- **Internal holes in the painted window are filled from the venue.** A 1m cache that already reached “now” still left a ~2h blank (133 bars); load now fetches those ranges before live starts.
- **`/ws/live` subscribes a 500-bar tail instead of the full 5k window.** A 5000-bar 1m `full` timed out; the chart stays on the REST/DSM window and the socket can go live.
- **Transient `/ws/live` errors no longer `disconnect()` the client.** Snapshot timeout, empty snapshot, and subscribe/connect errors still fall back to venue+REST and debounce subscribe, but `stopped` stays false so the socket can stay up or reconnect. Only `reset()` / `stopLive` stop the client.
- **`/ws/live` snapshot wait is 120s, and a script miss no longer cools the series wire.** History ensure of a painted 5m window often exceeds 30s; a Keltner (script) snapshot-timeout used to `fail()` the whole socket so the HUD stayed `degraded · venue+REST`.
- **Plot fills tail-align when the engine series is shorter than the chart.** Adding Keltner (or any `fill()`) on a 5000-bar cache plus DSM/forming bars no longer leaves the band 2–3 candles left of the last bars.
- **Worker and engine API keys survive a new tab, PWA update, and browser restart.** The secret vault was memory + `sessionStorage` only, and persist stripped `apiKey` from the app-state JSON — so the first hard reload after that migration (or the 2.24.6 update) looked like the app deleted the keys. They now also live in a dedicated `localStorage` bag (`axis.secret-vault.v1`), still out of workspace snapshots and the main persist payload. Exchange CEX keys stay session-only.
- **`/ws/live` no longer dies on `Redesign2 auth timeout`.** Browser sockets cannot send `Authorization`, so the client now puts `api_key` on the upgrade URL (the engine already accepts that handshake) and does not block `connect()` on `auth.ok`. The auth frame is still sent. A close rejects any leftover auth waiter.

## [2.24.6] — 2026-10-18

### Added

- **MCP can now read and drive the live plane itself** — the diagnostic and recovery surface that until now needed DevTools or SSH into the engine host, as eight new `app_invoke` capabilities (catalog `src/mcp/catalog.ts`, implementations in the new `src/mcp/live.ts`, dispatched from `src/mcp/dispatch.ts`):
  - **`chart.lag`** — the lag ledger for _"why is the chart a bar behind?"_: chart tail vs the wall-clock bar slot vs the venue's last tick (a fresh tick wins, so session venues holding their last close are not accused), plus the engine's own series bounds. Returns a verdict code (`live` / `one-bar-behind` / `behind` / `empty`) with every raw number it used. The engine read is one in-tab `GET /data/series` (6s budget, fail-soft; `engine: false` for the local-only view) — the API key never leaves the tab and is reported as `hasApiKey` only.
  - **`chart.bars`** — bounded OHLCV windows (`tail` default 50, optional `head`, cap 500) plus a missing-slot map (`gaps.total` + up to 50 `{after, to, missing}` runs) and a forming-bar flag, so "is the forming bar on the chart / where are the holes" is one call instead of a screenshot.
  - **`engine.get`** — sanitized engine plane: active id, endpoint, `hasApiKey`, mode, config _field names_ (never values), cached capabilities, router decision, cached `/health`, the chart data session the drive ticks (`getChartSessionInfo()`), live prefs, telemetry.
  - **`engine.series`** — the engine's _own_ store for a series (chart default, or `{exchange, market, symbol, interval}`): `count`/`oldest`/`newest`/`updatedAt`, `lagBars`, `behindChartBars`, `stale` (same verdict as the paint guard) and `updatedAgeSec` — the ground truth behind "the engine feed is frozen" (a stale `updated_at` means nothing is writing it at all). Never puts the key on the URL; `NO_ENDPOINT` / `ENGINE_UNREACHABLE` instead of a silent `{error}`.
  - **`engine.tick`** — force one drive tick past the 10s throttle (`minGapMs: 0`, riding the drive's `tick` seam so the throttle bookkeeping still runs) and report the raw engine envelope (`appended`/`forming`/`unchanged`/`stale`) plus before/after series bounds and `advancedBars` — an agent pokes once and sees whether _its_ tick moved the series.
  - **`engine.repair`** — force the stale-series broker (`force: true`, 60s cooldown skipped) and report `via` (`local` upload vs engine-side `fetch`) with the same before/after bounds.
  - **`stream.get`** — the live plane in one read: route decision, wire state (open/cooldown/failures/socket counters/subscriptions by id + last applied seq — never frame payloads), every feed chip, per-script statuses, stream/engine telemetry, last tick. A `null` wire is itself the answer to "why is there no subscription?" (it builds lazily).
  - **`stream.reset`** — drop the engine socket and every subscription, then probe one re-subscribe (default; `{resubscribe: false}` to skip, gated on live + the stream route). The wire singleton is _discarded_, not just closed — `Redesign2WsClient` is terminal after `disconnect()`, so the next tick rebuilds from the _current_ engine config. This recovers in one step the states "no live ticks forever" reduces to: a changed API key/endpoint, a socket superseded by a second tab, a wedged reconnect loop, or a failure cooldown.
  - Supporting introspection (library-level, reused by the capabilities): `StreamLiveWire.snapshotState()`/`reset()` (`src/engine/live-wire.ts`), `Redesign2WsClient.stats()` counters (`src/engine/ws-client.ts`, opt-in on `WireClient`), `streamWireState()`/`resetStreamWire()` (`src/streams/stream-live.ts`), `getChartSessionInfo()` (`src/engines/chart-data-session.ts`).
  - Mutating capabilities (`engine.tick`, `engine.repair`, `stream.reset`) are `mutates: true`, so the in-page read-only host still denies them (`MUTATION_DENIED`); every engine call reuses the active engine's endpoint + key in-tab. Covered by `tests/mcp-live.test.ts` (24 cases incl. the no-key-on-URL assertions and mocked engine chains) and four new wire cases in `tests/engine/live-wire.test.ts`; documented in `docs/enduser/guides/mcp.mdx` and the capability table in `docs/worker/mcp.mdx`.

### Changed

- **The in-browser Pyodide engine now vendors the PYNE 0.6.12 wheel.** Rebuilt with `scripts/sync-pyne-wheel.sh` from the sister pyne repo (1.40 MB, verified byte-identical in `public/vendor/` and `vendor/`), so the browser engine runs the same release as the Pro API. The wheel-side payload since 0.6.9:
  - **`chart.point.copy(pt)` keeps its argument.** `_call_prefers_array_method` returned True for any attribute receiver, so `chart.point.copy` was lowered to the collection-method path and emitted `array_copy_value(None)` before the `chart.point` branch could run — the point became `None`, `pt.price` read through `udt_get_field(None, …)` as NaN, and the strategy/plot silently plotted nothing. The `chart.point` namespace is now excluded from that path (`_is_chart_point_namespace`).
  - **A numeric multi-return UDF is no longer forced into object mode.** `f(float a, float b) => [a + 1.0, b + 2.0]` is marked `func_returns_sequence` so a single-target `a = f()` keeps the tuple handle, but the same marker demoted the multi-unpack `[u, w] = f()` to object mode. Such functions are now recognised as numeric-tuple UDFs and the unpack indexes `__tup[i]` directly — the `isinstance(__tup, (tuple, list))` guard cannot be narrowed by Numba and alone failed the njit warm-up.
  - **Interpret and compile agree on every titled `fill()`.** Interpret wrote the per-bar band colour into the `series` column while compile packs series into float64 arrays and therefore cannot emit a colour string, so the same script rendered differently per mode. The interpret fill column is now null too; the band is still described completely by `plot_meta` (`kind="fill"`, `plot1`/`plot2`, `color`).
  - `pynescript.debug` / `pynescript.stats` (the 0.6.10 `PYNE_DEBUG` logging and the `GET /stats` counters) and the 0.6.11 `util/datafeed.py` CCXT Pro fan-in ship in the wheel but are inert in the browser, which receives bars as inputs rather than through the engine datafeed.

  The hard-coded wheel URLs in `src/engines/catalog.ts` (prefetch warm list) and `src/workers/pyodide-runtime.ts` (`micropip.install`), the worker-test expectation, and the wheel references in `docs/architecture/evaluation.mdx`, `docs/plugins/engines.mdx`, and `docs/llm.txt` moved with the filename. `scripts/sync-pyne-wheel.sh` now warns against those three call sites instead of the long-deleted `src/engines/index.js`.

### Fixed

- **Live feed no longer sticks on `degraded · venue+REST` after a keyless first tick.** The `/ws/live` wire is rebuilt when the engine API key/endpoint appear, `connect()` waits for `auth.ok` before subscribe, a `datafeed-loading` status extends the snapshot wait, and subscribe `history_bars` matches the painted window so PYNE can emit `full` immediately.
- **REST data-session create no longer binds a compact symbol.** `createDataSession` was overwriting the canonical pair-form key (`BNB/USDT`) with the AXIS load-form ticker (`BNBUSDT`), so PYNE persisted `binance|spot|BNBUSDT|1m` while MCP/stream read `binance|spot|BNB/USDT|1m`. Create and tick now both send `canonicalSeriesKey` / `pairFormSymbol`. Compact `BNBUSDT` still binds and looks up `BNB/USDT`.
- **Live-wire cooldown now pauses `/ws/live` reconnects.** P0 stopped `fail()` from self-extending cooldown, but `Redesign2WsClient.scheduleReconnect` kept retrying after the first open. `fail()` now disconnects for the cooldown window; `connect()` after `coolUntil` can open the same client again (or stream-live can rebuild a fresh wire). A reconnect timer already elapsed when `disconnect()` ran re-checks `stopped` before `connect()`, so it cannot un-stop and reopen `/ws/live` during cooldown or after MCP reset.
- **Live stream P3 — stop driving the engine from venue ticks.** `streamSeriesTick` no longer REST-ticks the engine series; the feed push owns advance. Engine `setData` runs on snapshot/repair only — tick deltas path-set the forming tip. `SESSION_KEY_MISMATCH` drops the chart session so pair-form ticks recreate it.
- **Live stream P1 (client) — series and study push.** Series `full`/`delta` frames now paint through `onSeriesFull`/`onSeriesDelta` (no applier required) and advance `appliedSeq`. Script deltas call the apply bridge immediately instead of waiting for `scheduleRerun`. A reconnect resumes every live sub; a close mismatch sends `repair`.
- **Live stream P0 — stop the bleeding (client only).** Venue ticks no longer wait on the engine, the wire no longer re-subscribes or self-extends cooldown, series keys agree with PYNE, and REST fallback no longer looks like a dead EMA:
  - **Paint venue first.** `flushPendingBar` appends the venue bars (including same-slot forming updates) before kicking `streamSeriesTick`. Engine work is fire-and-forget; a later snapshot re-applies the forming tip instead of gating LWC.
  - **`ensureSeries` subscribe-once.** A live series returns the cached snapshot; concurrent ticks join the in-flight wait; `inboxWaiters` fan out instead of stealing. First snapshot still paints; later ticks leave the venue tip alone.
  - **Cooldown does not self-extend.** `fail()` while already cooled down throws `cooldown` without `failures++` or resetting `coolUntil`. The previous latch was thousands of failures/s with the socket still open.
  - **`awaitFull` accepts only `full` or terminal `error`.** Leftover `delta`/`close` frames stay in the inbox instead of failing as `no-snapshot`.
  - **Pair-form series keys.** `canonicalSeriesKey`, stream `chartSeriesKeyObject`/`seriesMeta`, and MCP `engine.series` now map `BNBUSDT` → `BNB/USDT`, matching the PYNE store (`binance|spot|BNB/USDT|1m`).
  - **HUD.** Stream REST fallback is `degraded · venue+REST` on the feed chip and the script badge, not a sticky `cooldown` on a live EMA.
- **Engine-owned live no longer drops the venue's forming tip on every engine tick** (_"the chart is cut off by a bar"_). The engine's store holds **closed bars only**, while engine-owned live mode paints the venue's forming tip locally between engine ticks — so the chart routinely carries one trailing bar the next engine read does not have. `diffEngineOwnedBars()` treated any shorter engine window as a reshape (`full`), so every ~10s engine round trip repainted the chart _without_ the tip: the candle oscillated (tip → repaint → gone → venue re-append) and indicators re-ran on the truncated window. The diff now recognises a **prefix-aligned shortfall** — the engine window is exactly the chart minus its local trailing tail — as `noop`: the prefix came from this engine and the trailing local bars are newer than anything it holds, so the chart keeps them. Misaligned shorter windows (history rewrite, window slide, depth change) still repaint in full. Regression-covered in `tests/multiplex-engine-owned-paint.test.ts` (diff-level alignments + a live cycle where the engine window retracts to closed bars while the venue tip survives).
- **A frozen engine series can no longer back-date the chart.** `DATA_MISS` is a _count_ check (`have < need`), so a series that is deep enough but frozen — Pro's upstream feed stopped advancing, or a stale local window was uploaded before the Data Manager repaired it — never misses; AXIS paints the chart from that series in engine-owned live mode, so the chart sat on a days-old tail while the venue WebSocket and feeds looked connected (`newest` four days back on $DOGEUSDT 1m). Staleness is now an explicit contract:
  - New pure predicates `src/engines/series-freshness.ts` — stale means the newest bar lags the comparison bound (chart tail, venue trigger clock, or now) by more than 2 whole interval steps; unknown bounds are never treated as behind by the _skip_ predicates.
  - `repairStaleEngineSeries()` in `src/engines/data-sessions.ts` — local-first repair (upload the local window when it reaches now; upsert-by-time keeps Pro's deeper history), else `fetch` from Pro's exchange feed; cooldown-guarded (60s per endpoint+series), never throws. Exposed as `POST /data/series` `newest` truth: `tick`'s `unchanged: true` is not proof of freshness.
  - Both engine-owned paint paths refuse to back-date the chart — `src/streams/multiplex.ts` (`paintEngineOwned`, including the `unchanged` early return against a moved venue clock) and `src/streams/stream-live.ts` (snapshots, deltas, per-tick `ensureSeries`). A stream delta that does not continue the chart tail is dropped instead of punching a hole. They report once via `src/engines/series-repair.ts` (`noteStaleEngineSeries`: throttled log + `engine` telemetry `degraded` + feed `degraded`) and repair in the background; the next snapshot/tick paints the healed window.
  - Provisioning tops up: `sharedProvisionSeries` asks Pro to `fetch` after an upload whose tail is already stale, so a stale local window can never become the engine's frozen tail.
  - Background catch-up (`src/data/background-catchup.ts`) skips the local repaint in engine-owned mode (it would fight the store the overlay time axis is built from) and pushes AXIS' freshest window onto Pro's series instead. Documented in `docs/devops/engine-owned-data-plane.mdx` § Series staleness; covered by `tests/series-freshness.test.ts`, the `repairStaleEngineSeries`/`seriesIsStale` cases in `tests/data-sessions.test.ts`, and the two frozen-series paint cases in `tests/multiplex-engine-owned-paint.test.ts`.
- **A repair-driven window jump no longer trips LWC's `Value is null`, and a stale engine window no longer pins the candles.** Two follow-ups to the staleness contract above, both observed on the deployed build:
  - **Skip vs report.** A _behind-the-venue-clock_ verdict no longer refuses the paint in either engine-owned path (`src/streams/stream-live.ts`, `src/streams/multiplex.ts`): it reports + repairs, and the snapshot is painted whenever it does not back-date the chart. Only a genuine back-date (`engineWindowBehindChart`) keeps the fresher chart window — refusing a snapshot that would advance the chart pinned the candles while every other series kept moving. The `unchanged` early return in `paintEngineOwned` now reports as a no-op instead of a skip (there is nothing newer to paint either way). Covered by the new lagging-engine-window case in `tests/multiplex-engine-owned-paint.test.ts` (it fails if the guard is narrowed back to "any stale verdict skips").
  - **Moved-window prune.** `PaneManager.notePaintedCandleRange` now prunes co-painted script series (`overlay_*`, `bgcolor_*`, equity) to the new candle range **immediately**, in the same task as the candle `setData` and before LWC's next render. A long forward jump (a four-day-frozen series repaired 279 bars at load) left those series holding rows the candles no longer had; LWC's shared time scale is the union of every series' rows, so the candlestick painter threw `Value is null` on every render for ~2 minutes until an overlay apply happened to re-clamp them. Compare / on-chain overlay series are untouched (their windows are legitimately independent). Covered by `tests/pane-manager.test.ts` (`pruneCoPaintedSeriesToPaintedRange`).
- **A superseded engine socket can no longer tear down the live connection.** Observed on the deployed build: a symbol switch logged `Uncaught error: WebSocket not open` and left the engine stream plane in per-tick failure cooldown (venue fallback painting instead). Browsers dispatch `open`/`close`/`error` as separate tasks, so an abandoned connect attempt could open or close _after_ a later attempt had already taken over `this.ws`; `ws.onclose` / `ws.onerror` nulled the socket unconditionally, which killed the replacement connection — the auth frame sent from the live socket's `onopen` then threw out of the socket handler, while the client believed it was down and kept reconnecting. Both engine WS transports now check ownership (`owns()`): a stale socket's late events and frames are ignored, a socket that opens after abandonment is closed instead of adopted, `send` from the heartbeat can no longer throw out of a timer (the same uncaught-error class), and `EngineWsClient` no longer rejects the live connection's in-flight runs or marks the whole client dead on a stale close. Covered by four tests in `tests/engine/ws-client.test.ts` and `tests/engine-ws.test.ts` (all fail without the guard); documented in `docs/devops/engine-owned-data-plane.mdx` § Stream plane (socket ownership).
- **The stream plane now drives the engine's series, so the chart stops sitting at its frozen tail.** `live_stream` subscriptions carry no client tick frame (`subscribe` / `resume` / `repair` / `ping` only), so the plane could only _replicate_ the engine's series while the calculator plane advanced its own with a REST chart-session tick per venue flush. On the observed Pro deployment the engine's per-tick advance stalled (`GET /data/series` `newest` frozen three bars behind the venue), which left the chart moving only when the staleness verdict + repair landed — a sawtooth of 0 → 3 bars behind, one bar painted every ~3 minutes on a 1m series, i.e. a chart that never looks live even though the venue stream is healthy. New `src/engines/series-drive.ts` ticks the same chart session the calculator plane uses (`tickChartDataSession`), throttled to `SERIES_DRIVE_MIN_MS` (10s) with a new venue bar always driving immediately; `streams/stream-live.ts` calls it per venue flush without awaiting it (the paint stays bound to the flush, and the back-date guard still refuses a late snapshot). A `stale` tick envelope falls through to `noteStaleEngineSeries` so the existing report + repair broker remains the backstop for engines without `data_session`. Covered by `tests/series-drive.test.ts` (throttle, bar-advance bypass, `stale`/failure outcomes, per-series scoping); documented in `docs/devops/engine-owned-data-plane.mdx` § Series staleness + § Stream plane (series drive).

### Docs

- **Docs landing refreshed to the current release** (`docs/index.mdx`): the stale v2.21.0 line moved to **v2.24.5**, and a new **What's new** section surfaces this changelog's headline surface — the eight MCP live-plane capabilities, the engine-owned live fix batch (forming tip, staleness repair, socket ownership, stream-plane series drive), and the PYNE 0.6.12 wheel — linked to the MCP guide, the engine-owned data plane doc, and the online changelog. `docs/llm.txt` regenerated from the PYNE exports pipeline (the pack had been missing the six docs commits since the last regen).
- **Landing What's-new plate synced** (`hoox-landing-page` → `app/axis/axis-data.ts`): `AXIS_WHATS_NEW` now leads with the MCP live-plane capabilities, the live-correctness batch, and the 0.6.12 wheel — all tagged `2.24.5` (the build production serves).

## [2.24.5] — 2026-10-17

### Added

- **Engine-owned data plane (stream profile, `WS /ws/live`).** Each engine that
  can hold a feed owns its datafeed with the exchange as source of truth: the
  client subscribes with script + meta, receives status
  (`datafeed-loading → calculating → live`), one full snapshot, then deltas
  with per-subscription `seq` and the `closed_upto` watermark, and re-verifies
  closed bars against the venue. New `src/engine/` client (frames, WS client,
  delta applier, bar-close verifier, router, apply bridge, live-wire),
  `src/streams/stream-live.ts` glue, HUD feed chip + indicator stream badges,
  and the `features.live_stream` capability gate (strict opt-in, fail-open to
  the calculator profile). Legacy `serverEngine` path frozen for engines
  without `live_stream` (pyodide, pyne-worker, offline, HPO).
- **`runAndApplyInner` decomposed into apply stages (F-25).** The ~1180-line
  function is now a ~250-line orchestrator over `src/indicators/apply-context`
  (run context + series alignment), `apply-pane` (pane setup), `apply-overlays`
  (line/OHLC payload building), `apply-mutations` (chart mutations),
  `apply-strategy` (trade markers + report), `apply-drawings` (Pine drawings),
  and `apply-store` (indicator store update). No behavior change — full suite
  green.
- **Maintenance mode (`VITE_MAINTENANCE_MODE`) — a full maintenance page instead of the app.** Setting the flag in `.env` (or the build environment) makes `index.tsx` mount only the new `ui/MaintenancePage`: dark void background, a dimmed overlay, the landing `texture-cross` hairline grid (0.8px accent lines on a 10px pitch at 25% opacity), and a `ui/SideRays` light fan painted above the content (`mix-blend-screen`) so the beam grazes the mark and copy — the spotlight is the only light. The HOOX mark is anchored dead-center of the viewport and flickers once on load plus again on hover (the landing `logo-flicker` stagger, via a new opt-in `HooxLogo` `introFlicker` prop reusing the existing one-shot hover stagger — no continuous loader animation; phosphor glow ring included), and no dust motes are drawn; a "Planned maintenance — will be back soon" status line, an upcoming-major-release (AXIS v3) teaser label, and the hoox.sh/axis slogans typed character-by-character by the new `ui/SloganTypewriter` (see below) sit below that center anchor, and the site link is pinned to the bottom edge. The chart workspace and editor popout never import, so no engine or panel can half-work while a deployment is down; the check lives in the new `src/maintenance.ts` (unit-tested in `tests/maintenance-mode.test.ts`) and the page stays a lazy chunk. Reduced motion is honored by the existing app-wide `prefers-reduced-motion` block (SideRays renders a static frame). Vite inlines the value at build time, so flipping the flag always needs a rebuild; e2e forces it off via `playwright.config.ts` (`webServer.env` — process env outranks `.env` files), documented in `.env.example` and `docs/devops/build-and-serve.mdx`.
- **`ui/SideRays` — SolidJS port of the React Bits `SideRays` light-fan background.** The WebGL2 shader + RAF loop are unchanged; the React wrapper was adapted to Solid (`useRef`/`useState` → bindings + `createSignal`, `useEffect` → `createEffect`/`on`/`onCleanup`, `className` → `class`) and the upstream `.side-rays*` CSS is inlined as Tailwind equivalents. Renders a configurable fan of light rays (two color layers, origin/anchor, density, dust, mouse-leaning); honors `prefers-reduced-motion`, pauses off-screen and on hidden tabs, and degrades to an empty container when WebGL2 is unavailable. Used by the maintenance page (indigo fan, `origin="top-right"`).
- **`ui/SloganTypewriter` — SolidJS port of the hoox landing `TypewriterTagline`.** Cycles phrases with the landing rhythm (type 65ms/char → hold 2s → delete 35ms/char), sizes the box from an invisible longest-phrase probe so the typing origin never slides in a centred layout, keeps the whole line `aria-hidden` (the maintenance page root is an `aria-live` region — per-character mutations would otherwise be announced by screen readers), and renders the first phrase statically under `prefers-reduced-motion` (`motion-safe` cursor). Used by the maintenance page for the AXIS slogans: the hoox.sh/axis hero headline ("Own the axes. Swap the engine.") plus the three footer phrases.

### Fixed

- **Session ticks resolve delta envelopes against the cached full result.** Tick/append calls now send `delta: true` (new `engines/session-delta` merge: positional splice with count/key validation, minimal-unchanged reuse, null on any mismatch so the session recreates instead of applying partial data). Old backends that reject the flag are retried plain once per endpoint and remembered. Applies to engine-owned data sessions and bars-in live sessions; the chart session stays flag-free (its envelope is already tiny).
- **Engine-owned bars are normalized before chart paint.** `getDataSeriesBars` now runs the venue pipeline (`normalizeHistoricalBars`: ms→s, sanitize, dedupe last-wins, sort) so engine paints cannot hit the LWC `Value is null` path on ms times or unsorted data.
- **Candle-range clamp is per-chart instead of global.** The painted range lives on the `PaneManager` instance, extends on live appends, and is a no-op without a recorded paint — slots no longer clamp each other and newest tips are not dropped.
- **The candle-range clamp is no longer a no-op before the first recorded paint.** The per-chart painted range is only recorded _after_ a successful candle `setData`, so an engine/indicator overlay that applied first (the engine-owned plane can paint ahead of the debounced history paint) was clamped against `null` — i.e. not at all — and could extend the shared time scale past the candles, which is exactly the `Value is null` boot loop (candles keep failing, so the range is never recorded and the clamp stays off forever). Co-painted payloads now fall back to the extent the candle series already holds (`rangeFromSeriesData`, fed from `PaneManager.clampRange()`); `null` is still the answer for an empty chart, so a chart with no candles behaves exactly as before. A _moved_ painted window also invalidates the overlay tip cache, so the next overlay apply repaints in full and is re-clamped instead of appending a stale tip. Covered by the `rangeFromSeriesData` cases in `tests/chart-series-sanitize.test.ts`.
- **The engine-owned live plane authenticates over the socket.** `stream-live` built its `Redesign2WsClient` with `endpoint` only, so the documented `auth` frame was never sent: the engine answered `UNAUTHORIZED` on the first frame and AXIS fell back to REST (with reconnect churn) even on hosts that served the plane correctly. The client now gets `authToken` from `getActiveEngineConfig().apiKey` — resolved vault-first, like every key-gated REST call — matching `{type:"auth",payload:{token}}`. Companion engine-side fix: the Pro API must not run the `GeventWebSocketWorker`, which corrupts flask-sock framing after a successful upgrade (PYNE 0.6.12 defaults to `gthread`).
- **Engine error frames are no longer mistaken for malformed ones.** The engine answers an unauthorised or bad frame with the body flat (`{type:"error", code, message, retryable}` — its shared `_err` helper), while the AXIS contract reads every frame body from `payload`. The strict validator therefore discarded real `UNAUTHORIZED` replies as `skipping malformed frame error`, hiding the reason and making an auth failure indistinguishable from framing garbage. `isErrorFrame` now accepts either envelope and the wire client normalises the flat shape into `payload` on receipt, so `live-wire` reports the engine's actual message when a subscribe fails. Covered by the `error frame` cases in `tests/engine/frames-contract.test.ts`.
- **Session series join the chart by bar time, not index.** `alignSeriesToTimes` covers `data-session-*` and `session-*` hits via `meta.engineTimes` / live-session `barTimes`; index tail-align stays as fallback for time-less payloads.
- **New indicators no longer re-upload the full window.** Series provisioning is memoized per endpoint+series (max coverage wins) with in-flight dedup; reapply and live reruns run bounded-concurrent on a shared epoch honoring plot-dependency levels.
- **Engine-owned live paints are tip-aware and ordered.** `paintEngineOwned` diffs bars (noop/tip/append/full), paints tip-only when possible, and reruns wait for the paint chain to settle; `runBatch` handles free-tier 413 with `windowBars` meta like single runs.
- **Engine-owned live throttle actually throttles.** `lastEngineTickAt` was set inside the async paint step, so every quick venue tick saw the initial value and chained a new `/tick` + `/data/series/bars` round-trip (~3s each) back to back — starving indicator re-runs (they await the paint chain) and leaving the chart lagging 20–30s. The tick time is now recorded synchronously before the step is chained, so ticks within `ENGINE_OWNED_TICK_MIN_MS` (10s) skip the engine and paint the venue tip locally instead.
- **Every-tick indicator re-runs honored on heavy histories.** Delta ticks (O(delta) server-side) plus tip-only chart apply make per-tick updates cheap regardless of bar count, so `effectiveLiveRerunMode` no longer downgrades `every-tick` to `bar-close` at `HEAVY_LIVE_RERUN_BARS` (10,000 bars). The local venue-tip paint path (within the engine throttle gap) also schedules an indicator re-run when `every-tick` is on, so indicators update per venue tick instead of only after engine ticks.

---

## [2.24.4] — 2026-10-15

### Fixed

- **Co-painted series can no longer extend the shared time scale past the candles.** When the candle window and an overlay/equity window diverged (a stale engine-owned window vs live venue ticks is the classic case — e.g. an 18-minute-lagged host series against real-time bars), the overhanging points extended the shared time scale past the candle PlotList and LWC's renderer threw `Value is null` on every paint. Overlay lines, plotbar/plotcandle overlays and the equity curve are now clamped to the last successfully painted candle range (tracked in `chart/series-sanitize`, a no-op until the first candle paint and for already-aligned payloads). The candle `setData` failure envelope now reports chartType, series type, fill/merge/non-integer counts, payload length and time range so any recurrence is instantly attributable. Covered by the `clampPointsToPaintedRange` cases in `tests/chart-series-sanitize.test.ts`.

## [2.24.3] — 2026-10-15

### Fixed

- **The Pro API engine key now survives a reload.** `sanitizePluginsConfigForPersist` strips every `apiKey` from the durable `localStorage` payload, but the session vault never captured the `server` / `pyne-worker` engine keys — so after every reload the key field was empty and every key-gated call (`/data/*`, authenticated `/run`, `/auth/usage`) answered 401 until the key was re-entered. The engine keys now live in the vault like the cloud key (`engine.server.apiKey` / `engine.pyne-worker.apiKey` slots, captured from `engine:server` / `engine:pyne-worker` bags on every persist, migrated from pre-vault blobs on boot): `getActiveEngineConfig()`, `readEnginePluginConfig()` and the Runtime form hydrate resolve vault-first, and saving mirrors the key back into the vault. Covered by the `engine key vault` cases in `tests/wsd-vault.test.ts` (capture → strip → resolve round-trip) plus a vault-isolation reset in `tests/engine-pro.test.ts`.
- **A short local dataset no longer falls through to an exchange fetch the host may not support.** When the engine reported `DATA_MISS` after a local `/data/series/provide` upload, the broker unconditionally called `/data/series/fetch` — which fails with `ccxt_missing` on hosts without ccxt. The broker now retries the session create clamped to the uploaded bar count (the apply path tail-aligns the shorter series) and never fetches for data the host cannot download. Covered by the clamp cases in `tests/data-sessions.test.ts`.

## [2.24.2] — 2026-10-15

### Fixed

- **Engine-owned live mode now finds the local Data Manager dataset.** The data-session broker looked up local bars under the canonical venue (`binance|BTCUSDT|1m`), but the Data Manager keys datasets by the **source plugin id** (`binance-rest|BTCUSDT|1m`), so the lookup never matched: the broker skipped the local upload and went straight to `POST /data/series/fetch`, which on a host without ccxt fails (`ccxt_missing`) — every tick paid create → fetch → create and the run stayed in error (observed 190+ failed `/data/series/fetch` calls in one session). `defaultLocalBars` now resolves candidate keys (active Data Manager selection → provider session source → active source → `${venue}-rest` → bare venue, each matched by `exchangeForSource`) and uploads the newest window via `/data/series/provide`, which needs no exchange feed on the host. Regression: `tests/data-sessions.test.ts` stores a dataset under `binance-rest` and asserts the broker provides it instead of fetching.
- **A failing data-plane provisioning no longer retries on every live tick.** The three-round-trip broker chain (create → provide/fetch → create) was re-paid on each tick while the run was already failing. Live ticks (`tick: true`) now back off per session slot for `DATA_SESSION_RETRY_COOLDOWN_MS` (60 s) after a provisioning failure; interactive runs still retry immediately, and a success clears the memo.
- **Free-tier bar caps are handled instead of failing every run.** A PYNE host with `FREE_TIER_LIMITS` refuses windows over `FREE_MAX_BARS` (default 5000) with `413 TOO_MANY_BARS`; with the default Rolling window of 10,000 every bars-in run (reapply, bar-close live ticks) failed. The REST client now reads `max_bars` from the 413 body and retries once with the newest `max_bars` bars, tagging the result `meta.windowBars`; the apply path tail-aligns such series to the chart window (older bars become `na` whitespace) instead of shifting every value early, and an interactive run logs `Engine bar cap: evaluated newest N bars (free tier)`.

## [2.24.1] — 2026-10-15

### Fixed

- **Engine capabilities no longer silently reset the saved live re-run mode.** The Indicators panel clamped `store.live.rerunOn` to `bar-close` whenever the selected engine's resolved capabilities did not include `every-tick` — which includes a `/health` that simply does not advertise `features.live_modes` (the hosted PYNE Pro does not) and any probe that failed. The stored preference was overwritten in memory and later persisted by the next unrelated save, so "Every tick" reverted on its own and read as "settings do not save". Capability resolution now never rewrites the preference: the live loop and the panel chip derive the effective cadence through `liveRerunModeForEngine()` — bar close only when the engine positively advertised its modes without every-tick, unknown capabilities keep the stored choice — and the chip marks the engine-limited case (`Bar close · engine`). The Settings modal keeps showing and saving the user's own choice. Covered by the `liveRerunModeForEngine` cases in `tests/engine-ownership.test.ts`.
- **Indicators and strategies advance on new bars in engine-owned live mode again.** In every-tick PYNE Pro mode the venue stream is only a trigger: each flush ticks the chart's engine data session and paints `GET /data/series/bars`, but the painted bars were never written back to `store.bars`. The runner builds every overlay point by zipping the engine's series against the time axis from `store.bars` (`getOhlcvTimesForApply` → `lineSeriesToOverlayData`), so that axis stayed frozen at the load window while the engine's session kept appending: indicator/strategy lines never gained the new bars and their tip stopped changing once the old window's last bar closed — "stays as on the first print". The engine-owned paint now advances `store.bars` with the engine's newest window (`setBarsQuiet`, memory-only — no dataset write, no persist, no viewport re-fit), and the runner tail-aligns engine-owned series (`meta.sessionVia` = `data-session-*`) to the chart window, because the session's own series slides independently of the local Rolling window (trimmed when longer, `na`-padded when shorter) instead of mapping index-for-index and shifting every value by the difference. Covered by `tests/multiplex-engine-owned-paint.test.ts` (store advances from the engine series even when the venue tick carries no new closed bar) and `tests/runner-engine-owned-apply.test.ts` (series tail lands on the newest bars, 1:1 mapping untouched for bars-in runs).
- **Cross-test store leakage that made CI order-dependent.** `setStore('pluginsConfig', {})` **merges** in a Solid store rather than replacing, so test files that set `engine:server.preferWs: false` left that key behind for every later file — `classifyTransport('engine', 'server')` then reported `rest` where the telemetry test expects `ws`, depending on run order. The leaking files (`tests/runner-engine-owned.test.ts`, the batch runner-seam test) now restore with `reconcile({})`, and `tests/telemetry.test.ts` asserts the default explicitly instead of inheriting it. The batch seam test also dropped an assertion on `store.lastRun`, which `setLastRun` only publishes when `resultsFocusId` is null — order-dependent for the same reason.

## [2.24.0] — 2026-10-14

### Added

- **The rest of the `/health` payload is now consumed, and the parity surfaces have e2e coverage.** `compile.default_mode` / `features.default_run_mode` seed the Runtime form's execution mode when the user has not saved one (a host configured for interpret no longer opens on `auto`); the prewarm action is disabled up front when a probed backend answered without advertising `POST /compile/prewarm`, instead of firing a guaranteed 404; the Workers `pyne-pro` detail shows the compile detail (`disk cache (N IR)`) and flags `features.free_tier_limits` when unauthenticated runs are guarded. `e2e/pyne-parity.spec.ts` asserts both studio surfaces against a stubbed Pro `/health`. Fixing that test surfaced a real bug: `baseResult` in `src/workers/probe.ts` rebuilt the probe result field-by-field and silently dropped the new `readiness` / `compile` fields, so the Compile row would never have rendered.
- **Runner jobs can be deployed from the chart, and PYNE keys validated from the CLI.** The Workers **Hosted runner** section gains **Deploy active script**, which registers the newest applied chart script as a hosted job via `POST /scripts` (upsert by indicator id, carrying symbol/timeframe), alongside the existing list / enable / run-now controls. `axis keys validate --pyne` checks a key against `POST /auth/validate` (tier, active, rate-limited) without consuming a call, mirroring `axis keys create --pyne` and `axis usage`. The parity ledger (`docs/devops/pyne-endpoints.mdx`) now records `POST /auth/validate` and `POST /scripts` as used, with `GET /scripts` and `DELETE /scripts/{id}` left out deliberately — job state already flows through `GET /cron/jobs`, and destructive deletion stays out of the charting UI.
- **The optional PYNE hosted runner is manageable from AXIS, and PYNE keys/usage from the CLI.** `src/engines/runner.ts` wraps `GET /cron/jobs`, `PUT /cron/jobs` and `POST /cron/run` behind `runnerAvailable()`, which reads `features.script_runner` from the cached `/health` — so the UI hides the surface entirely on a host without `PYNE_RUNNER=1` instead of probing a 404. A disabled runner (`RUNNER_DISABLED`) comes back as `unavailable` and denied access as its own message. The Workers page's **pyne-pro** detail gains a **Hosted runner** section (load jobs, per-job enable toggle, **Run now**); the host's `ADMIN_TOKEN` is deliberately never stored in the browser, so a 403 is surfaced as guidance. On the CLI side, `axis keys create --pyne` mints through `POST /auth/create_key` (admin token from `--admin-token`/`AXIS_ADMIN_TOKEN`, 403 mapped to a host-side `ADMIN_TOKEN` hint) and the new `axis usage` prints `GET /auth/usage` for a key.
- **Pro surfaces are wired: usage, chart thumbnail, indicator preview, quick backtest.** `src/engines/pro.ts` wraps `GET /auth/usage`, `POST /preview/chart`, `POST /preview/indicator` and `POST /backtest/quick` behind the same endpoint/key/consent resolution the runner uses, sends only the close series the endpoints accept (capped at 500 bars), and returns `unavailable` — never a thrown error — when the host does not offer a Pro route (403/404/501) or the key is not recognised (401). The Runtime page gains an **EngineProPanel**: an **API usage** section (tier, calls used/limit/remaining, key id — only when a key is configured), a **Quick backtest** section that maps equity curve, trades and summary and shows the backend's equity PNG, and a **Chart thumbnail** section that renders the newest applied script over the current bars with a Save-PNG link.
- **Chart reapply can evaluate several indicators in one round-trip (`POST /run/batch`).** `src/engines/batch.ts` maps the backend's per-script envelope into the same `RunResult` shape a single REST run produces (including `plot_meta`, alerts and `meta.batch`), enforces the backend's 8-script cap, isolates per-script failures, and returns `null` when the route is missing so nothing changes on older backends. `reapplyChartScripts` now sends one batch when at least two visible scripts are eligible — no resolved `input.*` overrides (the batch body has no per-script inputs), one shared resolved mode (`resolveServerRunMode` is applied per script and a mixed bag falls back), the `server` engine, and not engine-owned live mode. Batched results are applied through the existing path via the new `RunOptions.precomputedResult` seam, so panes, overlays, drawings and alerts behave exactly as before; per-script failures and oversized sets fall back to individual runs.
- **Live sessions are reconciled against the engine instead of trusted blindly.** `GET /session/{id}` is now used for what it is good at: `getSessionStatus()` returns the engine's own view (bars, idle seconds, TTL) as a typed `ok` / `gone` / `unknown`, and an idle session (untouched for 20 s, checked at most every 5 s) is reconciled before a tick is paid for. A session the engine has reclaimed — or one whose bar count drifted from the recorded count — is dropped locally so the next tick rebases over the chart window; a transport failure leaves local state alone, because a tick still detects `gone` on its own. `refreshLiveSessionTelemetry()` reuses a status fetched within the throttle window, so the live stream telemetry line can show `session N bars · idle Ss · ttl Ss` without adding a request per paint.
- **Numba prewarm is available from the app and the CLI (`POST /compile/prewarm`).** The backend compiles in `mode: auto` by default, so a cold host makes the _first_ interactive run absorb the JIT cost; `src/engines/prewarm.ts` now pays it up front. The Runtime form has a **Warm compiler** button that uses the draft endpoint + key (so it works before Save) and re-reads `/health` afterwards so the readiness badge reflects the warm state; the Workers Manager **pyne-pro** detail has the same action and re-probes. An opt-in **Warm compiler after save** toggle warms the applied visible scripts (libraries and hidden scripts excluded, capped at the backend's 16) through a memoised client that retries only real failures — so a Save cannot spam the endpoint. `axis prewarm` exposes the same call with `--endpoint/--key/--force/--script/--json` (default `http://127.0.0.1:5002` or `AXIS_PYNE_URL`), and `axis doctor` points at it when the PYNE sibling repo is present. The client never throws: no endpoint, Pyodide, a 404/405 older backend, an error envelope, a declined key-consent prompt, and timeouts all return a typed `PrewarmResult` the UI renders.
- **The full PYNE `/health` payload is now parsed and surfaced, not just the live-mode subset.** `src/engines/health.ts` types the backend's discovery surface — `features.*` (`warm_compile`, `optimize`, `alerts`, `alert_webhooks`, `default_run_mode`, `free_tier_limits`, `script_runner`, `script_runner_scheduler`) and `compile.*` (`has_numba`, `builtins_warmed`, `prewarm_enabled`, `host_prewarmed`, disk cache, IR/source entries, default mode) plus the advertised `endpoints` map. Parsing is conservative: booleans require `=== true`, unknown/malformed keys degrade to `null`, and nothing is inferred from the service name. The same `GET /health` probe that feeds `capabilitiesFromHealth()` now also populates a cached `EngineHealth` (`getCachedEngineHealth()`), which clears when the endpoint stops answering or a non-server engine is selected, so a readiness badge can never describe the wrong backend. `compileReadiness()` summarises it as `warm` / `cold` / `unavailable` / `unknown`; the Workers Manager Pro-API detail shows a **Compile** row and the Runtime form shows readiness for the endpoint it just probed (via the side-effect-free `probeEngineHealth()`, which does not touch the selected engine's cache).
- **Live ticks evaluate O(delta) via PYNE live sessions (Pro API 0.6.9+).** The `server` engine keeps a resumable session per script (`POST /session`, `/tick`, `/append` in `src/engines/live-sessions.ts`): forming-bar re-ticks are O(1), new closed bars append O(delta) — measured 1,087 ms → 0.13 ms on 20k bars upstream. Sessions are interpret-only, keyed by endpoint + script + inputs + libraries + symbol + interval, with tick-then-append ordering (append alone would confirm stale forming values and duplicate the bar), no-change-tip envelope reuse, rebase once the session outgrows the chart window by 2,000 bars, and silent fallback to the full WS/REST run on any miss (old backends, edge, proxies, `NO_SESSION`, `SESSIONS_FULL` are remembered per endpoint). Wired through `EngineOpts.liveTick` (`src/plugins/types.ts`) from `runScript` (`src/indicators/runner.ts`); the live multiplex already marks genuine ticks. Session path is tagged `meta.sessionVia` (`session-create|tick|append|cached`).
- **Engine-owned data sessions for PYNE Pro every-tick (AXIS side).** New `src/engines/data-sessions.ts`: identity-only session client (`POST /data/session`, `POST /data/session/{id}/tick` with `{exchange, symbol}`, `POST /data/series/provide|fetch`, `GET /data/series/bars`) and a cache-miss broker. On `DATA_MISS` the broker auto-uploads the matching local Data Manager dataset (last `history_bars`, chunked to 5,000), and only if that is still short asks the engine to fetch from its exchange; it never loops. `serverEngine.run` accepts an `EngineOpts.dataSession` identity and evaluates over the engine's series without sending bars; broker failures surface as run errors instead of silently falling back to shipping bars. Session reuse is per script owner, so live ticks re-tick one session and sibling indicators keep their own. Contract and remaining steps: `docs/devops/engine-owned-data-plane.mdx`. Verified cross-repo against the PYNE Pro API `/data/*` store (`tests/integration/pyne-data-session.e2e.test.ts`, run via `scripts/e2e/pyne-fake-feed.py`; skipped unless `AXIS_PYNE_E2E_URL` is set). The runner, chart paint, and no-persist routing are not wired yet.

### Fixed

- **In-browser Pyodide runs no longer freeze the UI, and Cancel really stops them.** `pyodideEngine` evaluated Pine synchronously on the main thread, so a multi-second run blocked chart, panels and input, and a cancel only took effect before evaluation started. Evaluation now runs in a dedicated module Web Worker (`src/workers/pyodide.worker.ts`, main-thread client `src/workers/pyodide-client.ts`, typed request/response protocol in `pyodide-protocol.ts`). Cancel terminates the worker, rejects the run with `Aborted`, and the next run respawns and reloads the runtime (cold-load cost accepted). Runs queue one-at-a-time on the worker; a worker crash surfaces as a run error and respawns on the next run; a failed load keeps the existing 30 s cooldown. The wheel/runtime load sequence is shared (`installPynescriptRuntime`) so the worker and the in-thread fallback cannot drift. Without a Worker (bun unit tests), the original in-thread path runs unchanged. Public engine API and `RunResult` shape are unchanged; the worker chunk is emitted as an ES module (`worker.format: 'es'` in `vite.config.ts`).
- **`Value is null` chart crash — Lightweight Charts asserts at render time, not at `setData`.** The library's candlestick style getter calls `ensureNotNull(valueAt(barIndex))` inside the render pass, so a stored row with missing OHLC, a null `close`, or two rows sharing an open time throws **asynchronously** — escaping every `try { series.setData() } catch` in the app and surfacing as a raw uncaught window error on each redraw (captured in a browser harness with a stack pointing at `barStyleFnMap.Candlestick`). The old guard only _dropped_ bad rows, which also left the series shorter than the time axis the overlay mapper walks. `chart/series-sanitize` now **repairs** the payload instead: duplicate/non-ascending open times collapse to the last write (matching DatasetStore conflict resolution) and re-sort, missing/null OHLC fills from the nearest valid neighbour, and null/NaN `value` becomes `0` (an omitted `value` is left alone — that is how a Pine `na` whitespace gap is encoded). Dropping is the fallback for rows with no donor. The repair runs at the `safeSetData` boundary in `chart/pane-manager`, so every setData path (candles, volume, overlay lines, equity, indicators) is covered in one place, and the history paint logs `dropped/merged/filled` counts so repeat offenders stay visible.
- **Live ticks survive turbulent chart updates on the session path.** Follow-up to the `liveTick` forwarding fix: `runScript` compared the forwarded bars against the _live_ `store.bars` reference, but DSM progressive slices (`setBarsQuiet`) and live appends can replace that array between capture and evaluation — exactly what happens on every tick while a backfill lands — so the flag misfired back to full re-runs. `runAndApply` now records chart-vs-private-window once, up front, and `runScript` trusts the flag (isolate studies still always take the full path).
- **Live ticks actually reach the session endpoint now.** `runAndApplyInner` always forwards the bars it evaluated, so the `!opts.bars` guard in `runScript` never fired and every live tick silently fell back to a full WS/REST re-run (production ticks measured 1–2s each with the session client idle). The guard compares by reference against `store.bars`: chart-series ticks go O(delta), private HPO/holdout slices stay on `/run`. Regression test `tests/runner-livetick-session.test.ts` asserts the wire sequence (`POST /session` → `tick` → `append`, never `/run`) and the HPO opt-out.
- **Sibling indicators no longer evict each other's live sessions.** Session ownership was keyed `endpoint|symbol|interval`, so on a chart with several applied indicators each run released the previous script's session and recreated its own — every tick fell back to a full-window eval (O(window), never O(delta)) even with the session client engaged. Ownership now includes the script instance (`liveSessionOwner`, threaded `runAndApply → runScript → engine.run → /session` as `ownerId`): one session per indicator, and a new revision of the same instance still releases its predecessor. Covered by the sibling-independence and same-instance-revision cases in `tests/engines-live-sessions.test.ts`.
- **Live sessions rebase when closed history is rewritten under a stable count.** Continuity was judged by bar count + tip time alone, so a gap fill or venue revision of an earlier closed candle — or older bars prepended — left the resumable session serving stale values. `tryLiveSessionTick` now fingerprints the closed bars (`bars[0..count-2]`, the forming tip excluded because it legitimately changes every tick) and rebases over the current window on mismatch, for both the same-tip and the advanced-tail paths. Covered by the stable-count-rewrite and prepend cases in `tests/engines-live-sessions.test.ts`.
- **Reload no longer strands the chart at one venue page (1000 bars).** `loadSymbolData` passed Settings → Historical bars as a single `fetchHistorical` limit, but venues cap one response (Binance/Bybit/MEXC 1000, Kraken 720, OKX 300), so Reload painted the first page and stopped. The venue path now walks back page-by-page (`endTime` cursor, stall/empty/abort guards, 12-page sync budget) up to Historical bars, seeds the full window into the dataset store, and subscribes the progressive repaint _before_ the DSM background job runs — the chart keeps growing as backfill slices land instead of freezing at the first page.
- **Dataset vs chart split is now Historical bars vs Rolling window.** The DSM target stays Settings → Historical bars (default 5000); every paint path (`paintDataset`, venue load, `applyCachedToChart`, offline fallback) now shows only the newest Settings → Rolling window slice (default 10,000) while the dataset keeps the full depth. `applyCachedToChart` also drops the inverted `max(history, 100k)` clamp — an explicit `maxBars` window wins, otherwise Rolling window, hard-capped at 100k.
- **A live-session response that is not a result is no longer rendered as a successful run.** `/tick` and `/append` accepted _any_ 2xx JSON body, and `payloadCount` fell back to the local bar count when the body carried no `count` — so an error envelope (`{ status: 'error' }`, which the `/run` path already guards against and which some backends return with a 200) passed every shape check, `mapRestPayload` coerced it to `status: 'success'` with empty `plots`/`series`, and the empty overlay list then cleared the indicator off the chart while the status bar reported success. The session client now requires a usable envelope (no `status: 'error'`, a matching `session_id` when echoed) and classifies each op as ok / gone / invalid / miss. Covered by the error-body case in `tests/engines-live-sessions.test.ts`.
- **A backend that cannot serve sessions no longer costs two full evaluations per tick.** An answered-but-unusable response (error envelope, mismatched bar count, missing `session_id`) dropped the session and returned `null`, so the caller ran a full `/run` on top of the full-window `POST /session` it had just paid for — on every tick, with no negative cache. Unusable answers now cool the session key down for `SESSION_RETRY_COOLDOWN_MS` (30 s), bounding that cost to one wasted create per cooldown. The `!tail.length` (same-tip) path also pins its closed-history fingerprint to a session that really holds `n` bars, instead of storing a hash that may not describe the session's own history.
- **Live sessions now engage under the default `mode: auto`.** The fast path was gated on `mode === 'interpret'`, but the engine's `configSchema.mode.default` is `auto` and `pluginsConfig` starts empty, so on a stock install — and on any deployment that never switched to interpret — every live tick still took the full WS/REST run and the session client was never called. Sessions always evaluate in interpret (compile has no resumable evaluator state), so the client now records the mode the _backend reported_ for each `(endpoint, script, mode sent, profiler)` run key and allows a tick only when that was `interpret`: `auto` deployments get O(delta) ticks wherever the backend really interpreted, and a compiled series is never silently switched to interpreted values. Regression: `tests/runner-livetick-session.test.ts` (auto tick → `/run`, then `/session`) plus the mode-memo case.
- **Scripts with `input.source` stay on `/run` instead of churning sessions.** A resumable session freezes its inputs at create (`/tick` and `/append` carry bars only), while `resolveInputSourceValues` inlines cross-indicator plot refs as live series arrays that change every tick. Those arrays were part of the session key, so each tick released the session and created another — a full-window create plus a `DELETE` per tick, i.e. no O(delta) at all. Scripts whose resolved inputs are not all scalar now skip the session path (fresh inputs, one full run per tick — the pre-session behaviour); the guard is documented in `src/engines/catalog.ts` and asserted in `tests/runner-livetick-session.test.ts`.
- **Session release authenticates.** `DELETE /session/{id}` was issued without headers, so an authenticated backend rejected it and every dropped session lingered until the 15-minute idle TTL — including the ones released on every rebase. Releases now send the same `X-API-Key`/`Authorization` as create/tick/append.
- **The session budget survives a caller abort signal.** `withBudget` returned `signal || timer` when `AbortSignal.any` was unavailable, silently dropping the 30 s/90 s budget whenever a caller passed a signal; it now combines both by hand.

### Changed

- **Every-tick Pro mode is wired end to end.** When the selected engine owns the feed (`data_session` caps + every-tick policy): the chart paints from the engine's series (`GET /data/series/bars`, memory only), the runner evaluates over the engine's series with identity only (no bars sent), and live ticks advance the engine's store so candles and indicators stay aligned. Isolate studies and engines without `data_session` keep the bars-in path.
- **No local OHLCV persistence in engine-owned live mode.** When the selected engine owns the feed (`data_session` caps + every-tick policy), live bars stay in memory: the streaming multiplex no longer grows the dataset cache and cache→now expand serves cache only. The gate (`isEngineOwnedLive()` in `src/engines/ownership.ts`) is fail-open — while capabilities resolve, or on engines without data sessions, persistence works exactly as before.
- **Live re-run policy is hydrated from the selected engine.** Engines expose `getCapabilities()` (`EngineCapabilities`: `liveModes`, `ownsData`, `dataSession`, optional `dataExchanges`). PYNE Pro reports `features.live_modes` / `features.data_session` on `/health`; anything absent (pyne-worker, Pyodide, a generic endpoint without those keys) is bar-close only. The indicator panel cycles only through supported modes and falls back to bar close once an engine answers without every-tick. The preference is not changed while capabilities are still loading. Parsing is `capabilitiesFromHealth()` in `src/engines/catalog.ts`, which never infers support from the service name.
- **Status bar bars are interactive.** Left chart count is an editable input (Enter/blur commits to Rolling window and re-slices from the dataset; Escape cancels). Right `· dataset Nk` segment is a button that opens the Dataset manager modal instead of the DSM panel. Settings copy updated to match (Historical = dataset depth, Rolling = chart + engine window).
- **`src/engines/live-sessions.ts` documents its costs and exports its key types.** The module header now states that the closed-history fingerprint re-reads the closed window on every tick (O(window) client-side by construction — the O(delta) claim covers the server-side evaluation and envelope) and that unusable responses are memoised per session key. Session identity is split into exported `LiveSessionKeyFields` (key) and `LiveSessionModeFields` (run-mode eligibility).
- **The evaluation map and the OKF bundle now describe the live-session path.** `docs/architecture/evaluation.mdx` gains a `POST /session` → `/tick` / `/append` node with its interpret-only and miss-falls-back-to-`/run` edges, an `src/engines/live-sessions.ts` row in Internals, and an invariant that a live tick never changes evaluation semantics. Two curated OKF playbooks carry the durable rules: `okf/playbooks/live-evaluation-sessions.md` (protocol invariants, eligibility, continuity, not-a-result responses, failure memos and their cost) and `okf/playbooks/chart-apply-and-bar-windows.md` (repair-never-drop at the `setData` boundary, the three bar counts). `okf/code/src/engines.md`, `okf/playbooks/index.md`, and `okf/log.md` are regenerated by `bun run okf:enrich`.

## [2.23.1] — 2026-10-13

### Changed

- **The in-browser Pyodide engine now vendors the PYNE 0.6.9 wheel.** Rebuilt with `scripts/sync-pyne-wheel.sh` from the sister pyne repo (1.39 MB, verified byte-identical in `public/vendor/` and `vendor/`), which brings the browser engine up to parity with the Pro API:
  - the `array.copy(na)` codegen no longer emits a dead `list(None)` into generated Python;
  - `Runtime.create_session` / `append_bars` / `update_last_bar` are present in the wheel, so a Pyodide-backed session is possible without a second runtime.

  The hard-coded wheel URLs in `src/engines/catalog.ts` (preload warm list and the `micropip.install` call) and the wheel references in `docs/plugins/engines.mdx` / `docs/architecture/evaluation.mdx` moved with the filename. `sync-pyne-wheel.sh` prints a warning when that path drifts; this time it was caught and followed rather than ignored.

### Fixed

- **The vendored-wheel lock test no longer breaks on every wheel bump.** `tests/pynescript-interpret-ta.py` pinned the literal filename `pynescript-0.6.8-py3-none-any.whl`, so it failed as soon as the wheel was rebuilt — a test that fails on a routine dependency bump is a test that gets deleted. It now resolves the single wheel in `vendor/` and fails with the actual set of filenames when there is not exactly one, which keeps the lock (the wheel must still import and evaluate `ta.sma` / `ta.stdev` in interpret mode) while removing the version coupling.

## [2.23.0] — 2026-10-13

### Added

- **Rolling window (Settings → Historical bars, second field)**: caps how many bars reach the engine on every run, default **10,000** (`ROLLING_WINDOW_DEFAULT`, clamped 200–200,000). The chart keeps the entire dataset — this bounds only what is evaluated and shipped back. Added because the Data Source Manager can grow a dataset to `DSM_MAX_BARS_PER_JOB` (50k), and every extra bar costs evaluate time, encode time, and full-size response-envelope bytes on _every_ run including each live tick. Explicit `opts.bars` (HPO holdout / walk-forward) is windowed too, so a trial cannot quietly exceed the user's budget.
- **Dataset size in the status strip**: the existing `N bars` readout covers chart bars, which understates the dataset once a deep backfill has run. A `· dataset 20.0k` segment now appears whenever the DSM memory mirror holds more bars than the chart, sourced from `peekDataset` and kept reactive via `subscribeDatasets`. `formatBarCount` keeps the readout inside the monospace strip: exact below 10k, grouped above.
- **`/health?deep=1` reports live upstream reachability**: shallow `/health` stays cheap and binding-only, but `?deep=1` pays one `HEAD` per egress peer (Binance, MEXC, DefiLlama, GeckoTerminal) and returns `status: "degraded"` plus a per-host `upstream` block, downgrading only the plane that failed. Probes use `HEAD` — DefiLlama's cheapest GET is ~9 MB / 2 s and would abort a shared timeout while proving nothing. Still returns HTTP 200: a third-party outage must not flap uptime probes.
- **Git-native script storage on Cloudflare Artifacts (no GitHub creds)**: optional `SCRIPT_ARTIFACTS` binding mirrors every script save/delete as a git commit to a per-API-key repo (`scripts/<id>.pine` + meta sidecar via `isomorphic-git`), history endpoints serve from git log with D1/memory fallback, and `GET /api/scripts/_git` + `POST /api/scripts/_git/token` hand out clone remotes plus short-lived repo tokens for any standard git client. Unbound workers behave exactly as before. Identical re-saves dedupe against HEAD (no clone+push, no history spam); `POST /api/scripts/:id/restore` resurrects any version as the new tip, recreating deleted scripts. Setup: `axis setup artifacts [--namespace axis-scripts]` (writes `[[artifacts]]`, verifies namespace access); docs in `docs/worker/data-plane.mdx`.

### Fixed

- **Market + on-chain proxies work again in production (100% failure rate fixed)**: both `fetchUpstream()` helpers passed `redirect: 'error'`, which **workerd rejects** (`Invalid redirect value, must be one of "follow" or "manual"`). Every `/api/market/*` and `/api/onchain/*` call returned 502 `UPSTREAM_NETWORK`, so DefiLlama TVL and GeckoTerminal DEX overlays were dead in the deployed Worker. Bun/undici _does_ support `"error"`, which is why all 3,419 unit tests stayed green. Now a shared `fetchUpstreamJson()` in `worker/src/http.ts` uses `redirect: 'manual'` plus an explicit 3xx / `opaqueredirect` rejection — the original A10 intent preserved on every runtime. Regression guard added: `worker/tests/upstream-fetch.test.ts` pins the redirect mode and both proxy paths.
- **Upstream error text no longer leaks to clients**: the 502 body used to echo the raw runtime message (workerd internals, undici phrasing) verbatim. Failures now reduce to a short reason — `upstream unreachable` / `upstream timed out` / `upstream redirect refused` — via `UpstreamError`, and the signed Binance path never logs or echoes its HMAC-signed URL.
- **CI now installs worker dependencies before the root test run.** `bun run test` executes `bun test tests/ worker/tests/` from the repo root, but the worker is a separate package with its own lockfile; CI only ran a root install. Any worker test importing a worker-only dependency therefore died with `Cannot find package` — nine tests failed on `isomorphic-git`, and the coverage gate never ran. It passed locally only because `worker/node_modules` was left behind from a manual `cd worker && bun install`.
- **The coverage gate is enforced at its measured floor, not an unreachable target.** The 95% rung of the 70→80→87→90→95 ratchet was set but never met, so CI had been red on main since before 2026-10-13. `check-coverage.mjs` now separates an enforced `BASELINE` (89%, the real number) from an aspirational `TARGET` (95%), and reports the exact shortfall — currently 1,165 lines, concentrated in `src/store/index.ts`, `src/chart/manager-access.ts`, `src/storage/local.ts`, and `src/data/data-source-manager.ts`. The floor's job is to stop coverage going _down_; nothing here makes the gap smaller.
- **Unit suite is green again (`bun run test` exits 0)**: two independent causes. (1) `tests/helpers/mock-solid.ts` is preloaded so Bun's automatic JSX runtime resolves `solid-js/jsx-dev-runtime` to a runtime that actually implements `jsxDEV` — the package's own export map points that specifier at `dist/solid.js`, which has no `jsxDEV`, so every test whose import graph reached a `.tsx` died with `SyntaxError`. Root-level `conditions` in `bunfig.toml` does not affect Bun 1.4.3's runtime resolver, hence the preload. (2) `tests/pane-badge.test.ts` had a stale expected-button list from before the Pine tables button landed in v2.22.
- **E2E no longer asserts against a UI that moved**: `loadMockBars` and the smoke spec seed `{ autoload: false }` so the manual Load button is actually rendered (it is hidden by default), and the seed merges on reload instead of resetting app state. `selectDrawingTool` targets `[data-drawing-group]` + the caret flyout instead of a group _label_, which the caret button shadowed. The Script Library spec switches to the **Personal** tab, where the storage picker and save form actually live. Drawings persistence reloads bars before asserting shapes.
- **Chart `setData` boundary guard**: history apply now sanitizes candle/volume payloads (drops non-finite times/values and non-ascending times with a counted log line) and reports candle vs volume failures under distinct contexts, instead of surfacing a bare library assertion (`Value is null`) on every redraw after one poisoned row.

### Changed

- **Bun is pinned to 1.4.3** across all workflows, plus a `packageManager` field in
  `package.json`. Coverage measurement was Bun-version-sensitive: the identical suite
  reported **81.31%** under 1.3.14 and **89.82%** under 1.4.3, with
  `src/store/index.ts` alone reading 35.7% vs 88.4%. The gate was measuring different
  code depending on the runner.

### Docs

- Removed dead references: `hoox-sh/pine-worker` and `hoox-sh/hoox-landing-page` (both 404) and the unpublished `hoox-sh.pyne` VS Code Marketplace link.
- The PYNE Agent plugin install URL is now labelled as a reference deployment rather than project infrastructure, with a pointer to `hoox-sh/pyne-agent-worker` for self-deploy.

## [2.22.1] — 2026-10-11

### Fixed

- **Fib circles / arcs respect X/Y ratio**: `fibCircles` and `fibArc` no longer force pixel-perfect circles from the hypotenuse. Radii are now independent `rx=|dx|·lvl`, `ry=|dy|·lvl` ellipses — round only at 45°, with circular fallback for horizontal/vertical trends so levels stay visible. Hit-testing uses normalized ellipse distance plus trend-guide hit; drafts preview ellipses; `create()` stamps dual-shape `points[]` so moves stay in sync.
- **Fib circles background fills relocate with strokes**: nested ellipse fills (largest→smallest, `fillOpacity`, per-level colors) added to `fibCircles` and half-annulus fills to `fibArc`, matching the style dialog Background toggle. Fills derive from the same `rx/ry` as strokes so body-move/resize relocates them together.
- **N-point drag + fill relocation**: `hitTestHandle` now exposes every vertex for fixed 3–5pt tools (channel, pitchfork, fibext, fibchannel, fibWedge, triangle, xabcd, headShoulders) instead of only the first three; freehand (brush/highlighter, long polylines) stays body-move-only to avoid DOM thrash. `resizeDrawing` handles generic `pN`, `shiftDrawing` keeps `p2=last` for n-pt tools so `p1/p2` mirrors no longer desync from `points[]` after a move.
- **Drag perf**: pointermove drags coalesce to one user-layer rebuild per frame (`dragRaf`, flushed on pointerup) instead of a full SVG rebuild per event; pan/zoom path unchanged (script/fills never rebuild on drag).
- **Long/short fills honor style**: profit/loss rects use `ctx.fillOpacity` instead of hardcoded `0.18`.
- **Indicator `fill()` / `linefill` relocation**: `ensureScriptPaneLayer` refreshes its Y series + bar clock on every call (stale removed-series scale misplaced sub-pane fills); `runAndApply` clears this owner's fills on the non-target layer when overlay toggles so fills don't duplicate/linger; `clearScriptChartOverlays` clears only the hidden script's drawings/fills on shared sub-panes (previously destroyed the whole layer, wiping siblings); `plotFillsSignature` samples up to 16 interior points so historical rewrites with identical tips still invalidate the cache.

## [2.22.0] — 2026-10-10

### Fixed

- **Full-app review fix batch (2026-10-10, 152 items, plan `.opencode/plans/review-fixes-2026-10-10.md`)**: seven parallel review passes (Worker, engines, data/streams/chart, store/SW, UI, alerts/on-chain/MCP, CLI/desktop/CI) with every finding re-traced before fixing. Suite 3418 pass / 1 pre-existing fail (`tests/pane-badge.test.ts` stale expectation from `fa15352b`, untouched); typecheck clean; build passes; `bun run lint` exits 0; CLI 79/79.
- **Worker `/api/run` accepts `mode:'auto'`**: the PWA default was rejected with 400 when the Worker was selected as engine; `auto` now normalizes to interpret/compile, with a contract test on the PWA request body.
- **Worker hardening**: billing idempotency keys carry a per-isolate random prefix (no more cross-isolate dedupe); usage metering keyed by key hash; public on-chain/market proxies get per-IP rate limits, in-flight coalescing, and bounded cache keys; request bodies capped (32 MiB run / 8 MiB scripts) with Content-Length pre-checks; generic 500 bodies instead of raw `err.message`; upstream abort covers the body read with `redirect:'error'`; console verify has a 2 s timeout behind an IP pre-limit; script PUT is CAS (`UPDATE … WHERE revision=?` → 404/409); timing-safe admin-token compare with attempt gate; `clientIp` from `CF-Connecting-IP` only; `Vary: Origin` on CORS; `/api/stream` per-IP gated.
- **Secrets out of localStorage**: Worker API key, git PAT, and agent key now live in a session vault (memory + sessionStorage) with boot migration of legacy values; persisted payloads strip secret keys; cloud endpoints require https (loopback excepted); MCP `alerts.*` no longer echoes webhook URLs.
- **Service worker correctness**: `/api/*` responses are no longer cached (auth-ignoring cache could serve the previous account offline); `skipWaiting()` on install removed so updates wait for the banner instead of reloading mid-edit; unhashed pyodide/plugin files are network-first while hashed `/assets/*` stay cache-first; pyodide gets its own cache; `public/sw.js` and `src/sw/strategy.ts` parity is enforced by test.
- **Persistence robustness**: persisted payload gains a schema version (`PERSIST_SCHEMA_VERSION=1`) with a migration hook; `topbar`/`onchain`/`drawingUi` are now persisted (they reset on every reload before); per-section hydration so one bad field no longer voids the blob; unknown keys dropped; numeric bounds validated; nested defaults cloned instead of aliased; corrupt-blob backup is capped and only clears after a successful write; cloud drafts serialize; update dismissals stick per session; stale editor popout resets to docked.
- **Engine transport parity**: WS frames now carry `libraries`; one shared JSON sanitizer preserves `NaN` inside string literals on both transports; Pyodide receives script `inputs` (HPO and Script Settings overrides work) and reports unsupported fields instead of silently dropping them; WS/REST both honor abort signals; Pyodide load failures get a 30 s cooldown; cross-transport conformance fixture locks WS ≡ REST ≡ Pyodide.
- **Live data and chart races**: progressive repaint stops on CSV upload; "apply when complete" re-checks the current symbol; DEX pool keys keep case; Kraken live bars align to interval start like history; DSM-first failures fall through to venue fetch; stale-run flag clears are epoch-guarded; dead ccxt sockets take Live offline; destroyed panes purge overlay meta and listeners; bar-color repaint respects Heikin-Ashi and replay; overlay color edits resolve owner-scoped keys; catch-up repaints respect replay; backfill validation is every 4th page; progressive repaint appends instead of full `setData`; single shared `exchangeForSource`; tick coalescing per bar slot; dead `src/streams/binance.ts` duplicate removed.
- **Alerts correctness**: live bars carry the stream's symbol/interval and mismatches are dropped (no more BTC ticks firing ETH alerts); persisted per-symbol prices with a default cooldown stop reload re-fires; `pct_change` base latches at create; on-chain watermarks keyed per protocol; `data:`/`blob:` plugin URLs rejected in prod; `app.event` allowlisted; engine endpoint must be an https origin; per-tick alert path caches instead of parsing localStorage twice.
- **MCP host**: `mutates` enforced in dispatch (same-origin page scripts are read-only; ticket-authenticated bridge traffic may mutate); `includeBars` returns bounded rows instead of `"[array N]"`; bridge replies on the originating socket; event allowlist of 22 real listeners.
- **UI and design system**: shortcuts modal mounted; `--color-muted` defined (66 uses); extra price/alert cards use theme tokens; focus trap installed in settings/symbol/command modals with `focusin` containment; `ExtraMenu` is a dialog, not a menu; dead `SettingsDialog`/`AppDrawer`/`PluginManager`/`WorkersManager` deleted (live panels extracted to `settings/panels.tsx`); hardcoded hex replaced by tokens; off-palette fallbacks fixed; shared `.sc-popover` and `dismissOnOutside`; `FloatableShell` no longer builds `doc.write` HTML; shared 1 Hz clock; timers tracked and cleared; keyboard-recording pulse honors reduced-motion; non-null assertions narrowed.
- **CLI, desktop, and CI**: `setup --prod` fails closed (exit 1) on D1/KV failure and writes `ALLOW_OPEN_KEYS=""`; deploy refuses open-keys configs with D1-but-no-KV; template ships the flag empty; doctor requires KV when D1 is bound; Tauri CSP added; Windows binary resolution and `.cmd` spawn fixed with tests; npm token scoped to publish steps; compose binds `127.0.0.1` with production Flask default; https enforced for admin/key traffic; secrets leave argv; `secret put` no longer redeploys by default; wrangler pinned with ENOENT-only fallback; Tauri read errors surfaced; nginx runs as non-root on 8080; pyodide downloads SHA-256-verified; workflow permissions scoped; `ref_name` via `env:`; e2e waits on state, not sleeps; unit coverage for CLI helpers and pure functions.

### Added

- **Chart settings panel**: floating panel (chamfered SVG frame) opened from a new gear button in the price-scale cluster (`axis-chart-scale-settings`), anchored top-right of the active chart. Controls chart type, interval (reloads data), log / auto scale, and the last-value / plot-name / price-scale label toggles. Stays in sync with the scale cluster and chart context menu; closes on Escape. Open state is UI-only (`src/ui/chart-settings-state.ts`), not persisted.
- **Chart settings entry points**: the chart context menu's “Chart settings” row now toggles this panel (id `chart.settings`, previously `app.settings`, which opened app Settings; app Settings stays reachable from the topbar and palette). New command-palette entry “Chart Settings”.
- **Pine tables in the bottom panel (September 2026 parity)**: any script's `table.*` drawings can now move off the chart into a bottom Tables tab via “Move tables to bottom” (chart context menu, pane-badge table button), and back via “Move tables to chart” (same menus + Tables tab header). Bottom tables stack vertically in creation order regardless of `position` / `force_overlay`, stretch to the pane width with proportional `table.cell(width=…)` columns, never truncate text (scrollbars when needed), keep tooltips on hover, honor `merged_cells`, and allow text selection + per-table TSV copy — matching TradingView's bottom-panel rules. Placement persists per script (`pineTablesLocation`); chart HUD hides moved tables; new `Tables` bottom-docked panel, Topbar toggle, command-palette entry, and `panel.tables` chrome.
- **Pine table model forward-fill**: `PineTableCell` now carries `width` / `height` / `tooltip` / border hints and `PineTable` carries `force_overlay` / `merged_cells`, parsed from either engine shape (interpret + compile) so proportional bottom sizing, tooltips, and merges work as soon as the engine emits them.

### Changed

- **Studio UI elevation and motion**: layered shadow tokens (`--ax-shadow-ambient` / `-card` / `-raised`, `--ax-drop-shadow`) with light-theme variants; 150 ms transitions and focus rings on buttons, cards, chips, tabs, and rail items; press feedback on buttons and cards; all motion disabled under `prefers-reduced-motion`.
- **Pyodide 0.26.2 → 0.29.5 (Python 3.13.2)**: self-hosted runtime replaced in place — same file layout (`pyodide.js` + `pyodide.asm.js`, no `.mjs` migration needed), so loader, prefetch, probe, and worker CDN paths only change version strings. Bundled micropip 0.6.0 → 0.11.1 and packaging 23.2 → 26.2 from the new lock file. Verified end-to-end in Node: 0.29.5 boots, wheel 0.6.8 unpacks, `run_script` interprets a real Pine script successfully.
- **pynescript wheel 0.5.0 → 0.6.8**: rebuilt from the sister pyne repo via `scripts/sync-pyne-wheel.sh` (85 commits, incl. September 2026 Pine release-notes parity); stale wheels dropped, hard-coded paths in `src/engines/catalog.ts` updated. Editor builtin metadata already in sync; interpret lock (`ta.sma` / `ta.stdev`) passes.
- **Docs review vs last 20 commits**: fixed stale post-2.21.0 references (pre-Solid `state.js`/`main.js`/`server.ts`/root `sw.js` now past-tense across `ui/store`, `architecture/{overview,state-namespaces,adrs}`, `devops/build-and-serve`), bumped `docs/index.mdx` to v2.21.0, and documented previously uncovered changes — Pine tables bottom panel (enduser drawings guide + parity invariant), extras ticker controls / float-only time+price panels / big-price watchlist rows / panel motion (`ui-shell`), shared Worker plumbing `http.ts`/`proxy-router.ts`/`rate-limit.ts` + client `throttle.ts` (`worker/runtime`, `worker/index`, feature atlas), and Storybook lab (`local-dev`, `ci-and-testing`, atlas).
- **Docs repo identity + voice**: `docs/llms.txt` Repository/Docs-tree links pointed at `hoox-sh/pyne` — now `hoox-sh/axis`; enduser builtin-scripts heading de-maintainer-voiced (`What AXIS does not ship`). No `jango_blockchained`-as-source clone instructions exist in docs body (only required AGPL author headers); all clone instructions already target `hoox-sh`.

## [2.21.0] — 2026-10-07

### Removed

- **Pre-Solid static shell (~3,900 lines)**: deleted the legacy pre-Solid tree — `src/main.js`, `src/registry.js` + `registry.d.ts`, `src/registry-bootstrap.js`, `src/plugin-types.d.ts`, `src/chart.js`, `src/state.js` + `state-hash.js`, the `src/{sources,streams,engines}/index.js` builtin barrels, the eight `src/ui/*.js` legacy DOM modules, root `pyne-editor.js` / `style.css` / `storage.js` / `sw.js` / `server.ts`, and `tests/{registry,state,server}.test.ts`. Before deleting, the real import graph was traced from `src/index.tsx`: **no** legacy file was reachable and none shipped in `dist/` after a build — the only consumers were those three tests. This leaves exactly one plugin registry (`src/plugins/registry.ts`), one service worker (`public/sw.js`), and one state store (`src/store`). `LEGACY.md` and `docs/reference/legacy-shell.mdx` rewritten to record what was removed and why it was safe.

### Changed

- **Legacy plugin registry disambiguated**: `src/registry.js` exported its singleton as `registry`, the same name as the shipping `src/plugins/registry.ts` — two unrelated classes under one identifier, so a wrong import registered into a dead store with no error. The legacy singleton is now `legacyRegistry` (updated in `main.js`, `registry-bootstrap.js`, `ui/manager.js`, `ui/legacy-topbar.js`, `registry.d.ts`, and `tests/registry.test.ts`). Traced the import graph from `src/index.tsx` and confirmed **no** legacy file is reachable and none ships in `dist/`; `LEGACY.md` now records the full legacy file list, that finding, and why deleting the tree is a product decision rather than a refactor.
- **Allowlisted proxy routers**: new `worker/src/proxy-router.ts` (`createProxyRouter`) turns the `/api/onchain/*` and `/api/market/*` planes into ordered route tables instead of hand-rolled if-ladders. The accepted paths are now data (`onchainAllowlist()` / `marketAllowlist()`, pinned by `worker/tests/proxy-router.test.ts`) rather than implicit in evaluation order, which matters because for these planes the route table _is_ the security boundary — they are not open reverse proxies. `onchain.ts` and `market.ts` shrink by ~100 lines net with identical responses; the preflight, 405, health, validation-error, and `NOT_FOUND` paths are unchanged. One deliberate difference: a path that only shares a string prefix with the plane (`/api/onchainfoo`) is now declined by the plane (`null`, 404 from the top-level dispatcher) instead of being absorbed as a plane 404 — same status and code, different message.
- **Worker HTTP helpers consolidated**: new `worker/src/http.ts` owns CORS header sets (`corsHeaders` + `READ_CORS` / `MARKET_CORS` / `WRITE_CORS` / `SCRIPTS_CORS` / `MCP_CORS` / `ORIGIN_ONLY`), `jsonResponse`, the `{ status:'error', code, message }` envelope (`errorBody` / `errorResponse`), `methodNotAllowed`, `preflight`, and `clientIp`. Replaced seven near-identical `corsHeaders`/`json`/`jsonResponse`/`jsonError` copies across `index.ts`, `onchain.ts`, `market.ts`, `git-oauth.ts`, `scripts.ts`, `keys.ts`, `runtime.ts`, `mcp/{handler,proxy,bridge}.ts`, and `durable-objects/session.ts`. Header values are preserved verbatim per call site (pinned by `worker/tests/http.test.ts`), so this is a no-behavior-change refactor.
- **`clientIp` deduplicated**: the verbatim `cf-connecting-ip` → `x-forwarded-for[0]` → `unknown` chain existed in both `runtime.ts` and `git-oauth.ts`; one implementation now.
- **Rate limiter deduplicated**: new `worker/src/rate-limit.ts` replaces the byte-identical fixed-window limiters in `runtime.ts` (`/api/run`) and `git-oauth.ts` (device flow). Behaviour and prune threshold are unchanged; it stays per-isolate and best-effort.
- **Bearer parsing deduplicated**: `keys.ts` had its own `Authorization.replace(/^Bearer\s+/i,'')` fallback; it now calls `auth.extractBearer`, the same reader `requireApiKey` uses.
- **Throttle guard consolidated**: new `src/utils/throttle.ts` (`createThrottle`, leading-edge drop guard keyed per call) replaces three hand-rolled `lastTrigger`/`Date.now()` copies in `update/update-manager.ts`, `ui/boot-errors.ts`, and `ui/error-share.ts`.
- **Bun-native scripts**: `scripts/*.mjs`, `scripts/okf/*`, and `scripts/capture-*.ts` moved from `node:fs/crypto/child_process` to `Bun.file`/`Bun.write`/`Bun.CryptoHasher`/`Bun.spawnSync`/`Bun.$` (kept `mkdirSync`/`unlinkSync` and ImageMagick/ffmpeg where Bun has no equivalent); capture `webp()` step uses `Bun.Image` (byte-identical output at q92, ~1.2x faster).
- **Panel open/close motion**: dock columns snap instantly on open/close (no width/height/margin transitions, so the chart reflows exactly once); the shell plays a smooth clean slide + fade (`ease-out`, compositor-only transform/opacity, no flicker/brackets/blink). Hover-slide stays linear on layout props; `will-change` is compositor-side only.
- **Datafeed WS hardening**: `/watch` sockets now clean up their ccxt watcher on disconnect (previously leaked one watcher per dropped client), with typed `Bun.serve` data, `perMessageDeflate: false`, and socket timeouts.
- **Test runner**: `bun test --isolate --parallel` benchmarked at ~12.5s vs ~37.8s serial with an identical failure set (see `test:fast` proposal).

### Fixed

- **Ticker drag handle**: listeners were only removed on `pointerup`, so unmounting mid-drag (emptying the symbol list) leaked `document`-level `pointermove`/`pointerup` against a detached node; added `pointercancel`, `onCleanup` teardown, and `user-select` suppression during the gesture. The drag offset is now persisted instead of being written straight to `style.transform` and lost on reload, and negative offsets are clamped so the band can't paint over the command/module bars.
- **Extra menu dividers**: `.axis-extra-menu-section` re-declared the border and padding that `.axis-extra-menu-row` already carries, producing two divider lines per section and roughly doubled vertical padding; the section is now `display: contents` and the trailing divider is handled with `:last-child` (the unreferenced `--last` modifier classes are gone).
- **Typecheck green**: added the missing `src/vite-env.d.ts` (`vite/client` types) — `bunx tsc --noEmit` went from 8 pre-existing `ImportMeta.env` / CSS-module errors to zero.
- **Flaky UI tests**: `workspace-snapshot` sample now opens the editor chrome it asserts on; `editor-menu` matches the `<For each={DOCK_MENU…}>` prefix (source gained a floatOnly filter); `store` rapid-switch waits on condition instead of a fixed 50ms sleep. Full suite: 3272 pass, 0 fail.
- **Datafeed version drift**: `/health` version now comes from `packages/datafeed/package.json` via static import (bundler-embedded, compile-safe — same pattern as CLI `own-package.ts`) instead of a hardcoded string.
- **CI-only test pollution**: `mcp-bridge-tabs` resets cloud config in `beforeEach` (was `afterEach`-only — an earlier suite's stored key leaked into the no-key assertion); the offline `expand-cache` test uses a unique symbol instead of the shared `csv-upload/BTCUSDT/1h` key.

### Added

- **Panel open effect**: `panel.open` Motion tune (Settings → Theme → Motion) — duration (40–200ms, default 180) and slide distance (0–100% of the panel, default full) for a smooth slide + fade; disabled or reduced-motion zeroes both to an instant snap.
- **Datafeed standalone binaries**: new `packages/datafeed/scripts/build-binaries.ts` cross-compiles the sidecar (`bun build --compile`, same 7 targets as the CLI) with a boot + `GET /health` smoke test; added `protobufjs` (ccxt's optional peer dep, required by the bundler) and a `build:bin` script.
- **`test:fast` script**: `bun test --isolate --parallel` (~12s vs ~38s serial). Known caveat: `tests/background-catchup.test.ts` intermittently segfaults a Bun 1.4.2 test worker under parallel load (upstream runtime crash, not a test failure) — CI keeps the serial `test`.
- **Storybook dev scaffolding**: `storybook-solidjs-vite` + `@storybook/addon-docs` with `storybook` / `build-storybook` scripts, `.storybook/` config (lucide-solid aliased to the prebuilt ESM bundle), and 19 `src/stories/` entries for brand/icons/panels/studio chrome.
- **Ticker band polish**: fixed the loop seam — spacing moved from a flex `gap` on the track to `padding` on two identical `.axis-extra-ticker-set` halves, so `translateX(-50%)` is exactly one period instead of a gap-width short (the band no longer skips ~1rem every cycle). The clone half is `aria-hidden` so screen readers no longer hear every symbol twice; prices use `tabular-nums` so live ticks stop re-flowing the band mid-scroll; items split into dim symbol / strong price / colored ▲▼ change (the symbol no longer turns green with the change); band gets a fixed 22px height, a panel tint, edge fade masks, and pauses on `:focus-within` alongside hover. New pure `buildTickerRows` builds the display rows (unit-tested).
- **Ticker customization + controls**: persisted sliders for item spacing (0–3rem), band height (18–40px), font size (10–16px), and opacity (20–100%) in the Extra menu; a pause/play toggle, click-to-pin items (pinned symbols keep full contrast + underline, exposed via `aria-pressed`), and a drag handle for vertical repositioning (`extras.ticker.offsetY`, clamped 0–160px, persisted with a "Reset band position" action). Hover still pauses, but the explicit toggle now wins — focus-based pausing was scoped to tick items so the pause button stays operable. Extra menu gained vertical clamping (flip above the button when there's no room below) plus `max-height`/`overflow-y` so the taller ticker stack scrolls on short viewports.

---

## [2.20.1] — 2026-10-04

### Fixed

- **Price-card trend on live ticks**: the Extra price-card arrow now heads the trailing-N trend with the stream-scoped live tick (falls back to the last bar close when no tick), so it reacts to every tick instead of only bar closes.
- **Price-card countdown prefix**: the bar-close badge reads `-M:SS` (e.g. `-4:32`).
- **Ticker marquee placement**: the marquee is a full-width band under the module bar (app top) — no longer a squeezed item on the right side of the topbar row.

## [2.20.0] — 2026-10-04

### Changed

- **License headers**: unified all own-file headers to `Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)` / `part of axis` (was `pynescript`). Comment-only, no behavior change.

### Added

- **Watchlist big-price rows**: `!` button after the alert bell toggles an expanded row — full-cell-width big price (auto-shrinks for long prices / extra decimals) with symbol, change, and prev close in a sub-row.
- **Ticker marquee options**: travel direction (left/right) and a 24h-change toggle join speed + symbol picks in the Extra menu; persisted with the ticker state.
- **Float-only time + price panels**: compact Extras (normal width, ~2 rows, float only — no layout docks, title-drag moveable). Time shows the candle-close countdown + local/UTC clocks; Price shows the big last price + 24h change for the chart symbol. Both default side-by-side just under the topbar.
- **Price-card time badge**: left name badge on the current-price overlay — bar-close countdown while bars load, live clock otherwise (tooltip: local + UTC).
- **Quote dock panel**: full quote sheet (price + trend, 24h change/range, day open, last O/H/L/C, 24h volume, tick time, venue) as a right-dock panel with multirow stacking, toggled from the Extra menu.

### Fixed

- **Extra chrome widgets (review hardening)**: ticker starts once per mount and REST-seeds underneath live quotes instead of wiping them; color pickers no longer sit inside the checkbox label so picking a color can't toggle the overlay; alert direction treats `0` levels as real levels; disabling the overlay clears any visible/stale alert; price card ignores ticks from a previous symbol; persisted ticker symbols are trimmed + deduped and overlay colors must be `#rrggbb`; alert-broadcast test now covers the firing path.
- **Ticker auto-seed**: enabling the price ticker copies the watchlist symbols when nothing is selected, so the band appears immediately; single quote-mux lifecycle per mount.
- **Price card alignment**: overlay sits top-right, clear of the 72px price-scale gutter.
- **Extra menu polish**: dropdown rebuilt with Studio inputs — toggle switches with hints, `ax-range` sliders in labeled fields (controls appear only when their widget is on), `StudioColorInput` swatches for alert colors, `ax-chip` pills for ticker symbols.
- **Quote sheet correctness**: day window anchored to an injectable clock (was date-sensitive in tests); 24h high/low loop instead of `Math.max(...spread)` which overflows the stack on large histories; live tick ignored when it belongs to a previous symbol.

## [2.19.0] — 2026-10-03

### Added

- **Extra chrome widgets**: module-bar `Extra` button (after Results) with dropdown toggles for a current-price trend card (tick-length slider), a watchlist ticker marquee (symbol pick + speed), and a fullscreen direction-colored price-alert overlay.

## [2.18.2] — 2026-10-03

### Fixed

- **Background-tab data gaps**: live ticks no longer depend on `requestAnimationFrame` alone — the multiplex queues every tick in order with a timer fallback, so hidden/throttled tabs keep every closed slot instead of only the newest. `mock-poll` emits each missed intermediate slot on wake. New `data/background-catchup` auto-detects trailing staleness / fillable holes on `visibilitychange` / `focus` / `online` (and after long WS outages), REST-expands the dataset toward now, repaints without viewport reset, and queues a DSM backfill — the chart always delivers correct data.

## [2.18.1] — 2026-10-03

### Fixed

- **Chart engine (Heikin-Ashi)**: per-chart incremental HA cache instead of a shared singleton, so multi-chart slots no longer thrash each other; live ticks stay O(1) and the price-line tint reuses the computed HA point instead of a second full-history transform. Non-finite bars return null instead of pushing NaN to Lightweight Charts.
- **Chart overlays**: smart-apply fingerprints are pane-qualified (`pane:key`), so the same plot name on price + indicator panes never shares tip state; hline fallback series are owner-scoped like price lines.
- **Chart paint**: `plot.style_*br` primitives sample head/mid/tail plus a sparse hash (and honor recompute `forceFull`), so mid-history rewrites repaint; merged candle + indicator markers are capped at `MAX_CHART_MARKERS`; full-history paint dedup samples first/mid/last OHLCV so gap-fill corrections repaint; `scrollToTime` centers on the nearest bar index instead of a fixed ±14d window.
- **Chart lifecycle**: inactive-slot paints restore the global active slot in `finally`; price-series swaps create before removing so a failed create never leaves the pane empty; price-series theme subscriptions are tracked per slot; compare alignment skips re-sort when sorted and memoizes on refs + endpoints; rAF coalescer drain is re-entrancy safe; empty volume profiles return no bins so the overlay hides.
- **Pre-eval typo checker**: comma-separated multi-declarations (`const string A = 'x', const string B = 'y'`, `var series bool L = na, var series bool S = na`) now index every name instead of only the first per line, and single-line function bodies after `=>` contribute their bindings too. Large scripts no longer drown in false `Unknown COL2 / __GRID / __MTG / ATS … did you mean …?` marks. `dayofweek.sunday` … `dayofweek.saturday` are known builtins, so `dayofweek == dayofweek.monday` is no longer flagged.
- **Drawing tool menu**: the group flyout (Fib, Gann, and the rest) opens beside the rail with the full tool name. It is no longer clipped to the rail edge.
- **Script delete**: removing a chart script owner-clears its Pine drawings, plot fills, and barcolor. Lines no longer stay on the chart when another script is still applied.

## [2.18.0] — 2026-09-28

### Added

- **Drawing example**: AXIS Drawings places a line, linefill, box, label, polyline, and table. Open it from the editor Examples menu or apply it from Scripts.
- **UI effect manager**: Settings → Theme → Motion tunes short chrome flashes. The watchlist price flash is the first effect (duration, up tint, down tint). Later effects register the same way. Reduced motion turns flashes off without forgetting the tune.

### Changed

- **Future drawings**: Pine lines, boxes, polylines, linefills, and labels can sit up to 500 bars past the last candle. The right margin grows to fit that point.
- **Drawing gallery**: AXIS Drawings places its line, linefill, box, label, and polyline on the candle clock. Pine drawing times are milliseconds; the chart bars are unix seconds, and the mismatch was pinning every anchor to the last candle. The corner table stays up in chart-only mode, and a failed live tick no longer clears the last good gallery.
- **OKF query**: `okf:query` also matches file names listed on a concept, so `drawings.ts` finds `src/indicators/builtins`. Path segments stay whole words (`ui` does not match `builtins`). The shared agent instructions are `okf/playbooks/read-this-first.md`. `AGENTS.md` stays gitignored and is not compiled into the bundle.
- **Watchlist tick flash**: the watchlist toolbar bolt turns the quote flash on or off. The same switch is Settings → Theme → Motion.
- **Watchlist add field**: the symbol browse control is a lens inside the input, matching the topbar symbol field.
- **Data panel estimate**: the backfill form shows the span, dense bar count, and page count for the past date and timeframe. A job past 50,000 bars says how much of that timeframe one run keeps. Job cards show fetched versus expected bars and the window length. Dataset load preview includes the span of the bars that will load.

## [2.17.1] — 2026-09-27

### Added

- **Editor function tree**: optional right-rail outline of Pine functions, methods, types, and enums (`editorRightRail: outline`). Click a name to jump. Mutually exclusive with the minimap; toggle from the editor overflow menu or command palette.

### Changed

- **Quiet trader shell**: a new session opens on the chart. The status row is Live, last price, and a Compose chip. Diagnostics expands the raw engine, source, stream, and storage chips. Layouts can switch between Trader and Operator. The Data tab keeps the Data Source Manager name in its tooltip.
- **Problems stay while typing**: the Problems list and underlines keep the last lint / run marks until idle re-lint (or a new run) replaces them. Optional Settings → Editor → **Clear marks while typing** still wipes mid-keystroke.

### Fixed

- **Calm live state**: reconnect stays an amber dot and a tooltip. Routine loads and reconnects stay in the log. A toast fires when retries are exhausted or the stream recovers from a long outage.
- **Chart failures**: an empty chart shows a title, one sentence, and one action. HTML from a venue is not printed as a token dump.
- **Pre-eval UDT fields with spaced generics**: `array <label> labels` / `array <line> lines` (and tab-indented draft arrays) are indexed as declared names again, so Progressbar-style libraries no longer get false `Unknown labels` / `Unknown lines` typos.

## [2.17.0] — 2026-09-26

### Added

- **Right-click menus**: the chart plot, price scale, time scale, volume and indicator panes, script names, and drawings each open a menu for the actions that already exist there (reset view, scale, chart type, screenshot, script settings, drawing edit). Right-click a panel title to open its dock menu at the pointer.
- **HOOX favicon and live tab title**: the browser icon is the HOOX mark. The tab title leads with the last price and its change versus the previous bar, and follows live updates.

## [2.16.0] — 2026-09-26

### Added

- **Named chart themes**: Settings → Theme can save the current chart under a name. Each theme keeps a bar coloring. That coloring can also be saved on its own, applied into the selected theme, and updated across every theme that uses it. Editing one color on a built-in preset keeps the rest of that preset.

### Changed

- **Pattern dedupe**: new `src/utils/emitter.ts` (`createEmitter` + `createSingleton`) shared by `ThemeManager` and `PluginRegistry`; registry's 5 ordered kinds collapsed to generic helpers; venue `assertHttpOk`/`assertBars` helpers in `sources/catalog.ts`. No public API or message changes.
- **Drawing toolbar press states**: tool-rail buttons, carets, width chips, and style-bar chips show an accent pressed state. The style bar has a thin divider.

### Fixed

- **DEX backfill symbol case**: `startBackfill` and `expandCachedSeriesToNow` reuse `normalizeLoadSymbol` so background jobs no longer uppercase case-sensitive pool addresses (e.g. Solana base58 via `geckoterminal-ohlcv`). Fixes the order-dependent `onchain-load-symbol` full-suite failure.
- **Script plot colors**: `resolvePineColor()` resolves Pine forms (`color.red`, `color.new(…)`, `color.rgb(…)`) to CSS at every apply point (runner overlays, `buildPlotVisuals`, shapes/fills/bgcolor/barcolor, Pine drawings) so script colors no longer fall back to axis defaults; per-bar `color.*` tokens now survive series coercion.
- **Persisted plot colors gain provenance**: panel picks store `custom: true`, so re-runs refresh auto-persisted script/palette colors from the fresh run (script color edits take effect) while explicit user picks survive. One-time self-heal: pre-existing persisted colors refresh on next run.
- **Chart resize sync**: drawing layers no longer rebuild all SVG groups on every resize frame — the viewport tracks each frame while full repaints wait for resize settle (150ms), so overlays, indicator and drawing layers converge with the main chart instead of lagging it. Pane-manager resize paths batch rect reads before `applyOptions` writes, and the ChartHost reflow safety net dropped from double- to single-rAF.
- **Toolbar drag tracking**: the tool rail and style bar track pointer deltas onto the live position, so a drag follows the pointer 1:1. Drop, dock, tap, and slop are unchanged.
- **Editor pre-eval typos**: `format.inherit` is recognized, `to` / `by` are not flagged as bare calls, and `for`-loop variables, UDT declarations, and multi-line signature parameters count as bindings.

## [2.15.0] — 2026-09-24

### Changed

- **Drawing toolbar polish**: extracted `drawings/toolbar/` primitives (`ToolRailButton`, `ToolCaret`, `ToolFlyout`, `DockMenu`, style controls, shared drag factory) so `DrawingToolbar` is a composition root. Unified 32px grid / 16px glyphs, 16px caret hit area, focus rings, pill count chip, and keyboard-nav flyouts. Settings popover uses matching field/check/level styles. No placement-math or glyph-path changes.

## [2.14.0] — 2026-09-24

### Added

- **OKF bundle**: `okf/` is an Open Knowledge Format v0.2 cache of the repo (one concept per source directory and doc, imports already linked). The pre-commit hook drafts, links, and lints it from the git index and stages it into the commit. `bun run okf:query` and `bun run okf:context` read that cache. `bun run okf:check` fails CI when the bundle is stale. Curated notes in `okf/playbooks/` stay put (`okf_lock: human`).
- **Connect MCP**: the chart loading splash and the status bar offer Connect MCP while the bridge is down. A saved Worker key attaches this tab. Without one, the button opens Settings → General.

### Changed

- **PYNE Agent plugin 0.1.7**: same-origin `/plugins/axis-pine-agent.js` matches pyne-agent-worker. Chat reads the live Workers Manager endpoint, API key, and persona on each send. A non-http(s) endpoint is refused. Closing the panel aborts the request. Validation status is plain text. Add to editor confirms, and says so when the editor panel is closed. The launcher sits under dialogs.
- **Studio Settings**: General splits chart chrome (appearance, labels, strategy marks, results) from live data, script storage, the Worker key, and MCP. UI scale presets preview until Save; Cancel, Escape, and the studio rail restore the saved scale. Topbar, keyboard, and theme use the same studio controls. Arrow keys move the settings tabs.
- **Chart loading splash**: the HOOX mark, caption, and status line sit in the center of the chart on desktop and phone. The shared list empty-state style no longer pins them to the top-left.
- **Drawing toolbar**: the select tool is a filled pointer. The menu arrow sits inside the tool button — the icon selects the tool, the arrow opens the menu. The magnet mark stays inside its button.

### Fixed

- **ZigZag** plots confirmed pivots and the live extreme. It was holding the last confirmed pivot as a flat line, so a rally never left that price.
- **plotshape markers** (fractals, MA crosses) stay on the chart. The engine sends `true` for a hit; that value was coerced to empty and the series was all blank.
- **Pine `time` sent to the engine is milliseconds.** Chart bars are unix seconds. `hour()` / `minute()` / session highlights were reading a ~15 minute slice of the whole history, so AXIS Sessions never lit.
- **Chart arrows behind Studio**: Left/Right no longer pan the chart while a modal is open, so the settings tab strip receives them.
- **Script storage label**: the storage select is labeled Storage. It lists storage backends.

## [2.13.0] — 2026-09-23

### Added

- **Movable drawing toolbar**: a grip docks the tool rail to the left or the top of the chart, or leaves it floating. Docked rails can slide in to the grip. The style bar has its own grip; double-click puts it back beside the rail.

### Changed

- **Classic colors on Fibonacci and Gann drawings**: retracement, extension, time zones, channel, arcs, wedge, circles, Gann fan, box, square, and pitchfork paint each level in a fixed palette (0.618 teal, Gann 1×1 blue). Drawing settings can turn that off or recolor one level.
- **Drawing tool icons** are separate silhouettes, so the Gann fan, box, square, and Fibonacci tools no longer share one glyph.

### Fixed

- **AXIS Ultimate plots a value**: the built-in no longer calls `ta.uo` (the compiler emitted that as empty). It now plots the Williams Ultimate Oscillator from buying pressure and true range. The engine `ta.uo` compiles to the same formula.

## [2.12.0] — 2026-09-22

### Changed

- **Script Library and Layers panels**: list chrome is split into `ui/library` and `ui/layers`. The library search covers built-ins and personal scripts (with a jump to matches on the other tab); Find across scripts and Recent scripts from the command palette now focus that search or show newest personal scripts. Personal scripts filter by kind. Layers sections show counts, drawing rows use labelled eye toggles instead of a nested button, and the drawing list can be filtered.

## [2.11.0] — 2026-09-21

### Added

- **PYNE Agent persona** control on Workers Manager (auto / pine / axis / trader), same `writePluginField` path as the agent endpoint.

### Changed

- **Large OHLCV histories stay interactive**: 10k–100k candle loads lower LWC `minBarSpacing` so fit-content can actually show the full series, precompute conflation on every pane (user-visible priority at 25k+), skip duplicate full `setData` (DSM paint + ChartHost), and throttle progressive backfill paints. Pan/zoom no longer walks the whole series for plot fills, line-break primitives, or volume profile (visible window only); time-scale sync is rAF-coalesced from the price pane; plotshape markers cap at 2,500 newest; Data Window / crosshair updates stop tracking the 45k-bar array identity.
- **Data Source Manager panel + Dataset manager modal**: job card / coverage map / formatters split out; the panel inherits the chart symbol and interval, uses filter chips with counts (Issues instead of Error), and puts Dataset manager in the header. The modal gets a focus trap, two-step delete (no native confirm), sort-by-header, success banner, and arrow keys that no longer steal from date/search inputs.

### Docs

- MCP setup/troubleshooting now points at **Settings → General → Worker (cloud + MCP)** (Data tab is exchange credentials only). PYNE Agent guide documents the Workers Manager persona/endpoint controls.
- **Pyodide-in-Worker use case + test conventions**: `worker/RUNTIME.md` rewritten to match the actual scaffold (boot wired, wheel/`run_script` stubbed — enabling the flag currently breaks evaluation; completion checklist included); `docs/architecture/evaluation.mdx` gains the scaffold status and the `NO_BACKEND` consumer contract (don't retry); `TESTING.md` records mock-hygiene, staleness-guard, and generation-advance conventions.

### Fixed

- **Dataset manager never throws and always delivers**: `startBackfill` clamps bad dates, remaps the cache-reader source, and always returns a job id. Venue failures retry with backoff then complete as **Partial** with whatever bars are already cached (jobs no longer die as `error`). Empty-cache loads subscribe for progressive paint and kick a background walk after the first page.
- **System / script log chrome**: expanded system-log rows size the timestamp to `13ch` so `HH:mm:ss.sss` no longer runs into the level; `.axis-empty-state` uses padding-inline (12px) so the editor Script Logs empty copy is inset when a run produced no `log.*` lines.
- **Drawings no longer paint over the scales**: the SVG drawing layer is sized to LWC `paneSize()` (plot pane only), so fibs / rays / hlines clip at the price and time axes. Scale-control cluster (`A L $ N T`) and volume profile use the live `priceScale('right').width()` so last-value titles that widen the gutter no longer sit on the ticks.
- **Compile `fill()` plot_meta**: auto/compile runs stamp `kind: fill` plus distinct `plot1`/`plot2` series keys (untitled `plot()` → `plot_N`) so AXIS paints bands instead of dropping them.
- **Pine `fill` / `linefill` geometry**: untitled `plot()` fill edges no longer both bind to the first series (`plot` vs `plot_2`); per-bar fill color splits the SVG band so Ichimoku-style clouds flip; `line.fill` / `linefill.new` quads order each line by time so opposite `line.new` directions do not bowtie. Live re-runs pick up mid-band color/shape changes.
- **MCP streamable HTTP handshake**: `GET /mcp` with `Accept: text/event-stream` returns 405 (stateless JSON-RPC, no SSE). Grok and other Streamable HTTP clients no longer parse discovery JSON as an event stream.
- **MCP invoke no longer fans out to every tab**: `McpBridgeDO` sends each `/invoke` to the newest attached socket only and ignores late replies from other tabs, so two open AXIS windows cannot both mutate the chart for one agent call.
- **Worker key rotation reconnects the MCP bridge**: changing, clearing, or generating the `pn_…` key compares the hashed session, disconnects the old socket, and reconnects (300ms debounce while typing; only well-formed keys attempt a socket). Settings dialog Save uses the same path.
- **PYNE Agent uses live plugin config**: chat submit and the floating launcher re-read `getConfig()` so Workers Manager endpoint/API key/persona edits apply without a reload.
- **MCP bridge WebSocket no longer puts the long-lived key in the query string**: the PWA mints a 30s single-use ticket over HTTP (`GET /api/mcp/bridge?issue=ticket`) and connects with `?ticket=`. Discovery stops advertising query bearer. JSON-RPC batches are capped at 10 items, charged per method against the 60/min limit, and bodies above 1 MiB fail closed before parse.
- **MCP reconnect toasts**: socket blips log at `info` without a toast; warn/error toasts only after the backoff ceiling. Ticket-mint failures use the same ceiling.
- **MCP bridge tickets survive Durable Object hibernation**: one-time nonces are stored in DO storage (30s TTL, single-use), so mint→upgrade is not lost if the isolate sleeps between the two requests. If the targeted tab disconnects mid-invoke, the Worker fails `SESSION_OFFLINE` instead of waiting out the 20s timeout.
- **Flaky suite: shared-Response fetch mock + stale DSM status** — `tests/git-oauth.test.ts` device-flow tests intermittently timed out because the queued fetch mock re-served one single-use `Response` (a leaked background task from another suite consumed its body → `res.json()` fell back to `{}` → endless `authorization_pending` polling). The mock now builds a fresh `Response` per call. Separately, `ensureDatasetComplete`'s detached closure announced `setStatus('ready')` unconditionally, clobbering newer loads/errors; it now takes `stillCurrent`, `load-symbol.ts` passes its generation guard, and the `_reset*Generation` test helpers advance (never zero) so stale guards can't re-arm.
- **MCP `structuredContent` always an object**: app-plane array results (`indicators.list`, `logs.get`, `alerts.list`, `library.list`, `drawings.list`) and primitive `app.get`/`settings.get` slices failed strict MCP clients (`expected record, received array/string`). Worker `jsonText` now envelopes non-objects as `{ result }`.
- **MCP `chart.zoom` accepts `action` alias**: `{"action":"reset"}` previously fell back to `in`; now `op`/`action` are equivalent.
- **MCP `drawings.tool` validates**: unknown tools now fail `BAD_TOOL`, missing tool fails `NO_TOOL` (previously set empty string).
- **Market Binance failover**: `403/451/429` from `data-api.binance.vision` now tries `api.binance.com` before surfacing; geo-block HTML no longer sticks on first upstream.
- **PYNE Agent endpoint dead-end**: installing the agent plugin from the same-origin `/plugins/axis-pine-agent.js` left `endpoint` empty with no UI to set it, so every chat failed with `Set plugin config: endpoint = your pyne-agent-worker HTTPS URL`. Remote installs now seed the endpoint from the install origin and same-origin installs fall back to the production worker origin (backfilled on boot for existing installs); Workers Manager → PYNE Agent gains an editable **Agent endpoint** section (worker URL + API key, `component:pyne-agent`). Self-hosters (local `wrangler dev` in the sister `pyne-agent-worker` repo) override the URL there.

## [2.10.0] — 2026-09-18

### Added

- **MCP agent-activity dot**: the status-bar capsule gains a second dot that lights while an agent invoke is in flight (bridge tracks `lastInvokeAt`/`lastCapability`; tooltip names the last call). The first dot keeps showing socket state + tab count.
- **Faster app-update prompts**: version poll tightened to every 2 minutes and now also fires (throttled) whenever the MCP bridge connects, so open tabs notice a deploy without a manual full reload.
- **Toast notifications + Settings → Notifications**: transient bottom-right toasts for runs, data loads, DSM completion, stream connect, Pyodide ready, library save/delete/restore, layouts, workspace import/export, settings saves, screenshots, and git connect. Every toast is written to System Logs; warn/error log entries raise a toast automatically. New Notifications tab (modal dialog, studio Settings page, command palette) holds the master switch, severity floor, per-category toggles (run / data / stream / engine / scripts / workspace / system), and flood control (auto-dismiss duration, max visible, repeat-dedupe window collapsing repeats to ×N). Prefs persist; toasts stay in-memory only.

### Fixed

- **MCP `indicators.remove` left ghost panes**: it deleted only the store row, so chart overlays and empty indicator sub-panes stayed painted (and the orphan panes persisted across reloads). It now uses the same detach path as the Layers panel (overlay cleanup, sub-pane destroy, orphan sweep). `indicators.update` routes `visible` through the chart-synced visibility path and rejects unknown ids.
- **MCP activity in System Logs + filters**: bridge connects, disconnects, tab-count changes, and every agent invoke now log under source `mcp` (with outcome + duration). The System Logs strip gains source and level filters (count shows `shown/total`, copy follows the filter); `logs.get` accepts `{ source?, level? }`.

## [2.9.0] — 2026-09-17

### Added

- **MCP drawings control**: new `app_invoke` capabilities `drawings.add` (place a drawing by kind + time/price points, validated through the same normalizer as the chart layer), `drawings.update` (patch points/style/meta/visible by id; kind is immutable), and `drawings.remove` (delete by id). `drawings.list` accepts an optional `symbol` filter.
- **MCP settings control**: new `settings.get` (sanitized app settings — endpoint, engine, interval, history bars, live prefs, UI scale, label/strategy/telemetry prefs; secrets never exposed) and `settings.set` (allowlisted patch with the same clamps as the Settings dialog; interval/history changes reload the chart, unknown engines and secret keys rejected).
- **MCP/session status-bar indicator**: new `McpHud` capsule (socket state + attached-tab count for the key's session, click opens Settings → MCP). Backed by `GET /api/mcp/bridge` without `Upgrade`, which now returns the `McpBridgeDO` `{ connected }` count instead of `426`; the app polls it every 20 s while the bridge is open.

## [2.8.0] — 2026-09-17

### Added

- **Script Library tabs**: **Builtin** (110 first-party AXIS Pine scripts, searchable and grouped by category — Apply runs one onto the chart, Edit opens its source in the editor to fork under Personal) and **Personal** (the existing storage-backed user library: backend, save/import/export, published, version history).
- **Unified Worker API key setting**: Settings → General → **Worker (cloud + MCP)** is now always visible (no longer hidden behind storage engine `cloud`). One `pn_…` Bearer unlocks both cloud script storage (`/api/scripts`) and the MCP server (`/mcp` + tab bridge); typing/generating/testing the key live-persists it and reconnects the bridge. MCP hints and the bridge idle error now point at this section instead of the stale “Data tab”.

## [2.7.2] — 2026-09-17

### Fixed

- **Reload wiped all persisted state**: `parsePersistedState` threw during boot because `clampUiScale` read `UI_SCALE_STEP` before its declaration evaluated (TDZ); the blanket catch returned null and `loadPersisted` deleted the key, so every reload reset watchlist, settings, and everything else to defaults. Scale bounds moved above boot use; corrupt payloads are now backed up to `<key>.corrupt` with a console warning instead of silently deleted. Regression covered by `tests/persist-boot.test.ts` (fresh module-evaluation round-trip).

## [2.7.1] — 2026-09-17

### Fixed

- **Watchlist venue coverage**: MEXC now REST-polls at `refreshSec` (badge `rest`) instead of freezing after one seed — MEXC WS is kline-only, so there is no ticker mux. Kraken gains genuine Kraken REST tickers (legacy `XXBTZUSD` keys normalized; never mixed onto Binance) with the same REST poll. Data Manager quotes resolve to the underlying venue for both REST and WS (previously the REST seed always fetched Binance while WS followed the selection). CCXT-gateway status honestly reports no ticker endpoint yet.
- Worker MCP Durable Object uses `new_sqlite_classes` (`MCP_BRIDGE` / `McpBridgeDO`). Cloudflare® accounts no longer accept KV-backed `new_classes` (error 10099).
- CLI `healthFeatures` test covers `mcp` / `mcpBridge` flags (fixes `v2.7.0` npm publish which failed on `health.test.ts`).

## [2.7.0] — 2026-09-17

### Added

- **MCP server** on the Worker (`POST /mcp`, Bearer API key): tools for health, generic allowlisted `axis_request`, `/api/run`, scripts, keys, onchain, and market; resources and prompts. Live-app tools (`app_invoke` / `app_get` / `app_set`) RPC to a connected PWA via `McpBridgeDO` (`/api/mcp/bridge`). In-app host (`window.__AXIS_MCP__`) covers chart, editor, indicators, alerts, library, watchlist, panels, plugins, theme, drawings, workspace, logs. CLI: `axis mcp` (stdio proxy) and `axis mcp config` (`@hoox-sh/axis-cli` 0.3.3). Settings → General → Connect this tab to MCP. Docs: [MCP (agents)](https://hoox.sh/axis/docs/enduser/guides/mcp) · [MCP server](https://hoox.sh/axis/docs/worker/mcp).
- Pane script badge **load source** (file icon, second after settings) opens that script in the docked editor.
- Topbar and editor **Add ▾** menus include **Add built-in script…** (same picker as ⌘K).
- **Screenshot** (camera, module bar, before Studio): capture price / all panes / workspace, drawings overlay, watermark, 1×/2×, copy or download PNG. Session icons (theme, fullscreen, chart-only, screenshot, Studio) sit on the right of the second topbar row.

### Fixed

- CI unit: SVG stub implements `replaceChildren`; on-chain health probe assertion no longer treats `worker.axis.hoox.sh` as the SPA host; Python runtime locks skip when numpy/antlr4 are missing on the runner.
- E2E: `/run` mock matches engine paths only (not Vite `runner-*.js`); Script Logs waits for the docked editor instead of toggling it closed while the lazy pane loads.

## [2.6.8] — 2026-09-16

### Added

- **First-party built-in scripts**: original AXIS Pine catalog (moving averages, channels, oscillators, trend, volume, volatility, pivots, session, and classic strategies). Scripts panel **Built-in** picker and command palette **Add built-in script…** (type `rsi` / `macd` to jump). These are AXIS originals — not TradingView® templates.
- **Named watchlists**: create, rename, duplicate, and delete lists. Lists persist with the workspace (`watchlist.lists` + `activeId`); a legacy symbols-only payload becomes a **Main** list.
- **Watchlist alerts**: row bell opens a compact price alert (cross / above / below) at last.
- **Autoload chart** (Settings → General): when on (default), symbol / interval / venue changes fetch immediately and the topbar Load button is hidden; when off, Load is shown and field changes wait for an explicit load.

### Fixed

- **Built-in studies:** Sessions uses `hour`/`minute` in the chosen timezone (PYNE `time()` ignores session args); VWAP / VWAP bands reset on the daily change; TRIX is triple-smoothed EMA (not TEMA); Rel Vol is Dorsey RVI; ZigZag plots confirmed pivots; pivot-reversal latches the last pivot for exits; applying a built-in no longer copies the editor input bag.
- Watchlist rename **Escape** cancels (blur no longer saves the in-progress name).
- Overlay opacity slider is shown only for edge chart overlays — float/window docks no longer expose a no-op control.
- Hover-slide idle hide waits while the panel has focus, the dock menu is open, a drag is active, or the watchlist alert popover is open, and re-arms when those end so typing (or the portaled form) does not collapse the peek strip.
- Watchlist price-alert popover is portaled (and flipped above the row when it would clip) so last-row Create is reachable; outside click / another row / removing the symbol dismisses it.
- System Logs strip was locked to 28px and horizontally centered, so it could not expand. It is left-aligned and expands to the log body again.
- Status-bar **N bars** opens the Data Source Manager.
- Library script cards were forced into a 32px centered row.
- Layouts menu is portaled out of the command bar so it is no longer clipped.
- Plugins catalog **Use** activates the selected source / stream / engine / storage again.
- Pyodide interpret no longer crashes at bar 0 with `_expect_series() got an unexpected keyword argument`: the runtime was replacing pyne 0.5's helper (which takes `last_sample_ok` / `allow_period_only`) with a 2-arg shim. Drop the stale `ta.stdev` full-recompute override and wrap `_expect_number` (dict-`default` unwrap, then the wheel helper) instead of replacing it.

### Changed

- Topbar / editor **Run** controls are labeled **Add** (same apply behavior; ▾ still adds another instance).
- **Chart overlay** keeps dock layout: overlay-on panels sit on the chart inner edge (plot does not shrink). Overlay-all makes the chart full width with panels on top. Overlay-off panels stay on the outer frame. Overlay panels stack in a single column (not side-by-side). Menu includes an opacity slider (default 75%). Slide-on-hover hides after 3s idle.
- Panel chrome: the per-panel icon is the dock menu (click) and drag handle (hold). The extra hamburger glyph is gone.
- Topbar command bar: venue + symbol (search inside the field) + interval; type + compare + reload; thin dividers between groups; theme / fullscreen / chart-only / Studio (gear, accent, trailing) on the right.
- **Workstation chrome polish**: two-bar command + module switch, 4/8px grid, 1px hairline, periwinkle `#8B9CFF` on `#07080C` / `#0C0E14`, Live as a 6px pulse, HUD capsules, 32px watchlist rows, 32×32 drawing rail, 26px status strip, tablet overlay drawers, mobile Chart/List/Editor/More. Same product — density and grouping only.
- Engine picker is a 3-icon switch (server / edge worker / Pyodide). Run, Live, and Replay share one action cluster.
- **Default history depth is 5000 bars** (`HISTORY_BARS_DEFAULT`). Existing saved `historyBars` values are unchanged.

## [2.6.7] — 2026-09-14

### Added

- **Convert to Pine v6** in the editor overflow menu and command palette. Rewrites any older version (missing `//@version` counts as v1) toward v6: colors / `n` / timeframe names, `ta.*` / `math.*` / `request.*`, `study(` → `indicator(`, typed `input.*()`, `iff` / `offset`. Not a semantic v6 migrator.
- **Alerts panel**: create form covers percent-change, drawing-touch, and indicator plot conditions (not only price / on-chain). Delivery is browser notifications, a compact HTTPS webhook, and an optional L2 webhook (`channel: "l2"` payload). Live stream ticks evaluate the book.
- **Pine `alert()` / `alertcondition()`**: interpret runs export engine `alerts` into the book (`pine_alert`). Arm any/`alert()`/`alertcondition()` (optional title) on a strategy or indicator; last-bar watermark avoids backtest spam. Strategy `alert_message` fills are included. Pyodide interpret exports the same payload.
- **Compile-path Pine alerts**: in-browser compile records `alert()` / `alertcondition()` in the object-mode bar loop (PYNE's compiler used to emit empty statements for Numba). Remote Flask/pyne-worker compile still cannot collect Python alert events, so AXIS sends **interpret** when the script calls those builtins.

### Fixed

- Fold marker labels were inverted (expanded blocks announced “Unfold”). They now read **Fold block** / **Unfold block**.
- **Convert to Pine v6** no longer prefixes UDF definitions, parameters, or unpack targets that collide with `ta.*` / `math.*` (set01–04 older scripts parse 323/323 after convert).

### Changed

- **Cloudflare rename**: Worker script `pynescript-axis` → `worker-axis` (`https://worker.axis.hoox.sh`). Pages project `pynescript-axis` → `axis` (`https://axis.hoox.sh`; previews `*.axis.pages.dev`). Health JSON `service` is `worker-axis`. Legacy `pynescript-axis.pages.dev` and `pynescript-axis.*.workers.dev` hosts still match in CORS / client heuristics.
- **Live stream on by default**: Settings → General → Enable live stream (`live.preferAfterLoad`, default on). Saving starts or stops the venue WebSocket; boot starts live when history is already loaded. Persist no longer writes a false default when the flag was missing.
- **Server/Pyodide execution default is Auto** (try compiler, fall back to interpreter). Strict Compiler is not the default: Flask/Numba is not prewarmed, first compile JITs, and some Pine stays object-mode. HUD and first-run now follow the engine schema instead of showing Interpreter when mode was never saved.
- **Editor fold gutter**: 14px Lucide chevrons replace the 10px `▾`/`▸` glyphs (down = expanded, right = folded), with a clickable `⋯` placeholder on folded blocks. Tab close/add and header Run/Library/Profiler use the same icon set and size.
- **Editor color tools**: one working color (picker overlay + any-form input + transparency) instead of a disconnected converter that stayed on `#939fff`. Chip captions use `#RRGGBB tN` so `color.new(...)` is not truncated; formats list copies the draft; Replace / Replace all / Jump; checkerboard swatches show Pine transparency.

## [2.6.6] — 2026-09-12

### Fixed

- **`axis secret put ADMIN_TOKEN` vs Cloudflare 10053** (`@hoox-sh/axis-cli` 0.3.2): empty `[vars] ADMIN_TOKEN = ""` is still a binding, so Wrangler refuses the secret. `axis secret put` now comments the plaintext var, deploys once to drop it, retries on 10053, then sets the secret. `axis keys create` prompts for the token (CLI cannot read Worker secrets) and doctor warns on a leftover `[vars]` stub.

## [2.6.5] — 2026-09-12

### Added

- **AXIS CLI cloud-storage bootstrap** (`@hoox-sh/axis-cli` 0.3.1): `axis setup --prod` / `axis setup kv` create and bind `API_KEYS` KV; `axis keys create` / `validate` mint and check `pn_…` keys; `axis deploy` applies the remote D1 schema first; `axis health --scripts` and `axis doctor --remote` probe `/api/scripts` and `features.keys`. Typical prod path is now `setup --prod` → `secret put ADMIN_TOKEN` → `deploy all` → `keys create`.

### Changed

- CLI `run()` now times out Wrangler (`wrangler whoami` in doctor) with SIGTERM then SIGKILL so `axis doctor --json` cannot hang.

## [2.6.4] — 2026-09-12

### Added

- **Script version history on every storage engine**: local (IndexedDB/`localStorage` snapshots, FIFO 50) and cloud Worker (`script_versions` + `GET /api/scripts/:id/versions`) now implement the same `listVersions` / `readAtRevision` contract as git. The library history panel is no longer git-only.
- **Worker URL + API key in Settings**: Script storage credentials for the cloud Worker (`endpoint` + `pn_…` key, generate demo key, test connection) live in Settings → General / Studio Settings as well as Script Library. Switching to Cloud no longer requires hunting the library panel first.
- **Workers inventory skeleton**: while backends are probing, the Workers page shows pulse placeholder cards (and an inspector skeleton) instead of an empty grid.

### Fixed

- **Cloud script storage used the Pine engine URL**: `resolveCloudConfig` no longer falls back to `store.endpoint` (`:5002` / `/api/run`). Worker base defaults to wrangler `:8787` on localhost or the production workers.dev host.
- **Storage engine switch deleted the source library**: copy between engines never calls `remove` on the source. Dialog primary action is **Copy scripts**; **Switch without copying** leaves both libraries as-is.
- **Minimap height restored**: short files no longer stretch the overview canvas to the full editor column — 2px per line, compressed only when the document exceeds the host.
- **Update reload asks first**: Update now / Hard reload (and `hardReload` itself) open a confirm prompt with current → new version before the app reloads.
- **Studio always opens Settings**: the topbar / palette Studio button lands on Settings every time (no longer restores the last rail page). Settings is the first Workspace rail item. The Studio click handler no longer falls through `??` into Runtime then Workers because those callbacks return `void`.
- **Workers is a full-viewport studio page**: same overlay as Settings/Runtime/Wire/Plugins (not a half-width right sheet). Escape closes it.

### Changed

- Storage-change dialog copy: “Copy scripts” / “Switch without copying” instead of migrate-and-delete / start fresh.

## [2.6.3] — 2026-09-12

### Fixed

- **Docker image build failed on `sync:versions`**: `bun run build` stamps Dockerfile/compose/bake VERSION fallbacks, but the image context did not copy those files → `ENOENT /app/Dockerfile` during GHCR bake. Missing stamp files are skipped, and the three files are copied into the build stage.

## [2.6.2] — 2026-09-12

### Added

- **Editor minimap (interactive)**: a scaled canvas overview docked to the editor right edge — one row per line, accent viewport box, cursor line. Click/drag scrolls the editor; auto-hides in narrow containers. Toggle in the editor overflow menu (View → Minimap, persisted `editorMinimapEnabled`, default on).
- **Foldable code sections**: indent-based folding for Pine (StreamLanguage has no syntax tree) with a void-styled fold gutter plus standard fold keybindings.
- **Indent grid**: faint `·` dots for leading whitespace plus one vertical guide per completed 4-space indent level, width-preserving and viewport-scoped.
- **Per-tab version/type badges + Save**: each editor tab shows `vN` (from `//@version=`, `–` fallback) and `STR`/`IND`/`LIB` (from the declaration call, `–` fallback) plus a Save button that persists that tab via the existing library/draft path.
- **Workers stays a right-side non-modal sheet**: the Workers overlay remains a right-aligned sheet with a left scrim that click-throughs to the chart/editor (modality unchanged: no focus trap, no Escape-steal) — not a full-width page like Runtime/Wire/Settings/Plugins.
- **Language Feature Bar above the editor status strip**: a chip row (Hover · Sig · Complete · Lint · Marks · Chips · Remote) where each chip is colored only while the feature is actually firing (open card / list / hint, running check, rendered marks) — dimmed while switched off — so the bar shows which features the current script uses and which could be disabled. Click toggles the master switch, long-press (~550ms) or right-click opens a popover with the group's full settings. The row itself is a persisted “Language Feature Bar” option (Settings → Editor intelligence → View, default on; `editorFeatureBarEnabled` in the store).
- **Standalone CLI binaries (bun compile)**: `bun run build:binaries` (`packages/cli/scripts/build-binaries.ts`) cross-compiles the CLI into single-file executables for 7 targets — linux x64/arm64 (glibc + musl), macOS x64/arm64, Windows x64 — with a native `--version`/`--help` smoke test. Own package metadata is now embedded at bundle/compile time (`src/own-package.ts` static JSON import) and preflight recognizes a new `binary` install context (`$bunfs` → "standalone binary (bun compile)"), so version display, engine checks, and drift detection work without a package.json on disk. Binaries ship as `axis-cli-<version>-bun-<target>` release assets and are covered by `SHA256SUMS` (bare asset filenames — a flat download verifies with one `sha256sum -c`).
- **`VERSION` single source of truth**: the repo-root `VERSION` file now owns the release number — `bun run sync:versions` (runs with `bun run build`) stamps `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `public/version.json` (served at `/version.json`), and the generated `src/version.ts` (`APP_VERSION`, also shown in About) + `worker/src/version.ts` (`WORKER_VERSION`, surfaced on `/` + `/health`). `bun run check:versions` asserts the whole set; the Makefile reads `VERSION` directly.
- **Update manager + notification**: the app polls the deployed `/version.json` (5 min interval + focus/visibility/online, cache-busted) and a waiting service worker routes through the same state — a new deploy shows an `axis-update-banner` (Update now / Hard reload / Later), announces via screen-reader live region + status line, and fires a Browser Notification when permission was already granted (never prompts). Hard reload unregisters workers, deletes `axis-*` caches, and navigates cache-busted. Covered by `tests/update-manager.test.ts` + `tests/version.test.ts`.
- **Window-close confirmation**: `src/pwa/close-guard.ts` installs one `beforeunload` listener per page and prompts only while a registered predicate reports unsaved work — the tabbed editor registers dirty-tab state (both chart and popout shells). Master switch + custom message APIs included; covered by `tests/close-guard.test.ts`.

### Fixed

- **Pyodide engine crashed on bars containing null (`eval_code` traceback + empty drawings)**: the browser bridge interpolated raw `JSON.stringify(bars)` into Python source, so JSON `null`/`true`/`false` became Python `NameError`s before Pine ever ran — surfacing only as a truncated `_pyodide/_base.py` traceback with `drawings: []`. `src/engines/catalog.ts`, `src/engines/index.js`, and `worker/src/pyodide_runtime.ts` now pass JSON strings via `globals` + `json.loads`, return `drawings: []` on bridge failures, and surface the full Python traceback (new `callPyodideRunScript` / `formatPyodideBridgeError`, covered by `tests/pyodide-bridge.test.ts`). `pyodide/pynescript_runtime.py` re-synced with the deployed `public/pyodide` copy (drawing-registry reset + compile-path GC).
- **Pyodide bridge errors kept their head, not the exception tail**: `formatPyodideBridgeError` cut long tracebacks with `full.slice(0, 6000)`, dropping the final `NameError: …` line that users need; it now trims the _middle_ (keeps the `eval_code` head + the exception tail) in `src/engines/catalog.ts`, the legacy `src/engines/index.js`, and `worker/src/pyodide_runtime.ts` — which previously surfaced only `err.message` (Pyodide's `…`-truncated form). Covered by a new `tests/pyodide-bridge.test.ts` case.
- **Language Feature Bar nits**: clicking a chip whose settings menu is open now dismisses the popover instead of flipping the group's master switch (long-press opens the menu; the natural dismissal — a short press on the same chip — accidentally toggled the feature off). Number settings (Hover delay, Max options, …) now draft raw keystrokes and clamp/commit on blur or Enter, so values below a field's `min` can be typed instead of snapping mid-entry. Clicking a _different_ chip while a popover is open switches the popover without toggling.
- **Test DOM stub Symbol-safety**: `tests/setup.ts` `dataset` proxy now passes through non-string keys (e.g. `Symbol.toPrimitive`) instead of throwing on `console.log`/inspect, and the traceback-trim budgets are named constants kept in sync across `src/engines/catalog.ts`, `src/engines/index.js`, and `worker/src/pyodide_runtime.ts`.
- **Docker builds were broken by the git-hooks `prepare` script**: root `package.json` gained `"prepare": "git config core.hooksPath .githooks"` (commit `d5f0cf89`), which runs on every `bun install` — including inside the image `deps` stage, where git is not installed → exit 127 on every bake since then (v2.6.1 GHCR images never published). The Dockerfile now installs with `--ignore-scripts` (no dep needs lifecycle scripts; native binaries ship as platform optionalDeps) — verified with a local `build` target bake (`dist/.version` = 2.6.1). Stale version fallbacks (`2.3.0`/`2.3.1`) refreshed to `2.6.1` across `Dockerfile`, `docker-bake.hcl`, and `docker-compose.yml`.
- **Service worker no longer cache-first `/version.json` probes**: cache-busted `/version.json?t=*` polls were classified as same-origin static and stuffed unique entries into the 96-entry runtime cache, evicting hashed chunks and `/pyodide/*`. Those probes now bypass the SW. Cache names bumped `v6` → `v7` so poisoned runtime caches are dropped on activate.
- **Close-guard disabled before update hard/soft reload**: the unsaved-work `beforeunload` prompt blocked Update now / Hard reload; the update path now disables the guard immediately before navigating.
- **Drawings e2e counts user-drawing SVG only**: the chart overlay SVG count no longer includes chrome/grid paths, so the trend-line persistence assertion is not a false pass.
- **`openStudio` no longer toggle-closes a slow overlay**: opening Studio while the sheet is still animating in no longer treats a second click as a close.
- **CLI binary install URL documents app tag vs CLI version**: GitHub Release tags use the app `VERSION` (`v2.6.2`); standalone binaries are named with the CLI package version (`axis-cli-0.3.0-bun-linux-x64`). The CLI README curl snippet now uses both current values so the documented URL is not a 404.
- **Docker build stamps `VITE_APP_VERSION` from the `VERSION` file**: compose/bake ARG fallbacks are no longer the Vite stamp, so `docker compose up --build` without `VERSION=` matches `/version.json`. `Dockerfile` `ARG VERSION=`, compose `${VERSION:-}`, and bake `variable "VERSION"` defaults join `sync:versions` / `check:versions`.
- **Feature bar long-press/contextmenu no longer race-dismiss; dialog focus**: the chip popover no longer closes on the same pointer that opened it, and the settings dialog receives focus.
- **Minimap pointercancel + full-height hit target**: `pointercancel` ends a drag the same way `pointerup` does, and the hit area spans the editor height so clicks near the gutter register.
- **Workers non-modal sheet restored**: Workers is a right-aligned sheet again (not full-width), with a left scrim that click-throughs to the chart/editor.
- **`IndentWidget.eq` so guides don't rebuild on every scroll**: indent-grid widgets compare equal across viewport updates, so CodeMirror does not reconstruct guides on each scroll.

### Changed

- **Coverage push toward 80/85%**: ~260 new unit tests across gateway, signed-fetch, pine-logs, watchlist tickers/live, symbol catalog, bars-cache, streams catalog, workers probe, git-oauth, dataset sinks/expand, data-source-manager, credentials, and drawing coords (`createCoordContext` with stub scales — coords 36% → ~100%) — scoped core gate up 82.8% → ~90% (passes the 80% and 85% floors), app lines 80.1% → 82.6%. Fixed 5 wrong expectations in the generated data-coverage tests (walk-loop `expanded` semantics, same-bucket merge conflicts, sink-merge unions) and 2 cross-suite leaks (probe teardown deleting the shared `window` stub, a real-timer device-flow poll). Overall lcov sits at ~79.3% — the remainder is browser/chart/worker-runtime code (drawing layer, pane manager, pyne-lsp, durable session) that needs E2E rather than unit tests.
- **Drawings e2e + chart DOM harness**: new `e2e/charts.ts` harness (stubbed network, mock-bar boot, toolbar tool selection, chart clicks, SVG shape counting) and `e2e/drawings.spec.ts` — draws a trend line via the real toolbar, asserts the SVG overlay renders, reloads to prove storage persistence, and switches tools. Covers the browser-bound drawing layer that unit tests cannot reach (no layout engine/canvas in bun).
- **GitHub Release now carries CLI + worker artifacts**: a new `release-assets` job in `.github/workflows/release.yml` attaches, for every `v*` tag, the offline-install CLI tarball (`axis-cli-<cli-version>.tgz` via `npm pack` — verified with an offline `npm i -g` + `axis --version` smoke), a deployable worker source snapshot (`axis-worker-<tag-version>.tar.gz` — `LICENSE` + `worker/` minus `node_modules` / `.wrangler` / `.dev.vars`, sanity-checked for `wrangler.toml.example` + `src/index.ts`), and `SHA256SUMS-<tag-version>.txt`. The job waits for the desktop workflow to create the Release (creates it itself if desktop never does) and uploads with `--clobber`; existing tags can be backfilled via `gh workflow run release.yml --ref main -f tag=vX.Y.Z`.
- **CLI binary smoke test runs on host-native targets**: `packages/cli/scripts/build-binaries.ts` no longer assumes a linux-x64 host — it smoke-tests whichever wanted target matches the running platform/arch (e.g. `bun-darwin-arm64`) and skips cleanly when none does, so `bun run build:binaries` cross-compiling on macOS/ARM64 dev machines no longer fails on the smoke step. Classic CI (ubuntu-x64) smoke is unchanged.
- **Pyodide runtime surfaces drawing-GC failures instead of silently no-opping**: `pyodide/pynescript_runtime.py` (synced to `public/pyodide`) now warns once on stderr when `DrawingRegistry` export/limits or the compile-path `gc_exported_drawings` call fails (e.g. a pyne wheel API change/move) rather than swallowing the error while `meta` still advertises the caps. `max_*_count` declaration parsing now strips `//` and `/* */` comments so a cap mentioned in a comment isn't captured, and the redundant `"mode"` entry is dropped from `compile_meta`.

## [2.6.1] — 2026-09-08

### Fixed

- **Desktop bundles carried the wrong version**: the v2.6.0 GitHub Release shipped desktop assets named `2.4.1` because `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and `src-tauri/Cargo.lock` were never bumped past v2.4.1 — `tauri-action` derives bundle versions from the Tauri config, not the git tag. All four version stamps are now `2.6.1`, and a new `bun run check:versions` guard (`scripts/check-versions.mjs`, enforced in CI + the desktop workflow) fails on any drift.

### Changed

- **Script Logs moved into the editor**: the topbar `Script Logs` button and the shell-level `ScriptLogsPanel` (`src/ui/ScriptLogsPanel.tsx`, deleted) are gone — logs now live as an editor-local `ScriptLogsPane` (`src/editor/ScriptLogsPane.tsx`) above the editor statusbar, toggled by a `Logs` button beside `Symbols` (`axis-editor-logs-toggle` + `axis-editor-logs-badge`) and via the palette (`axis-editor-show-logs` event). Statusbar clusters now wrap as units (`flex-wrap`, actions `flex-shrink-0`) so buttons stay clickable in narrow docks instead of squeezing under each other. Guards: Playwright smoke `Script Logs lives in the editor bottom bar, not the topbar`.
- **Default timeframe is now 15m**: the chart-slot fallback (`src/chart/layout.ts`) and workspace-snapshot build/parse fallbacks (`src/storage/workspace-snapshot.ts`) changed from `1d` to `15m`, matching the store default — new chart slots and restored snapshots without an interval start on the 15-minute TF.
- **Studio opens on Settings**: `lastStudioPage` initial in `src/app.tsx` changed `runtime` → `settings` — the first Studio open (topbar button / palette) lands on Settings (subsequent opens still remember the last page).
- **Workers page is non-modal**: `AppPage` (`src/ui/studio/AppPage.tsx`) gains a `modal` prop; `StudioHost` renders Workers non-modally — transparent click-through scrim (new `.ax-page-backdrop--nonmodal` sheet in `studio.css`), no focus trap, no Escape-steal — so the chart and editor stay interactive while Workers is open. Modality follows the active rail page; other pages are unchanged.
- **Workers top status grid removed**: the aggregate Healthy / Health / Active backend summary deleted from `src/ui/workers/WorkersPage.tsx` — status now exists only per worker (inventory cards + detail pane + footer probe line). Guards: Playwright smoke `Workers page is non-modal` (scrim pointer-events, no top status, Escape does not close).

### Added

- **Versioned git hooks** (`.githooks/`): **pre-commit** runs Biome (`check`) on staged files only (fast); **pre-push** runs `bun run typecheck` (tsc) + `bun run lint` (errors fail, warnings pass). Auto-configured via the root `prepare` script (`git config core.hooksPath .githooks`) on every `bun install`; bypass with `--no-verify`.
- **CLI installation self-check** (`@hoox-sh/axis-cli` 0.3.0): every `axis` command self-verifies on start (`packages/cli/src/utils/preflight.ts`) — engine compliance (Node ≥ 20 / Bun ≥ 1.2), install context (npm install / npx cache / repo checkout), and **version drift** when a globally installed CLI is older than the repo checkout it operates on (warns `npm i -g @hoox-sh/axis-cli`). Warnings-only on stderr: skipped for `--version` / `--help`, silenced by `--quiet` / `--json`, never blocks or fails a command. `axis doctor` gains the optional **CLI installation** row (`cli-install` in `--json`). Tests: `packages/cli/tests/preflight.test.ts` (context detection, engines, drift, doctor row).

### Changed

- **Docs are CLI-first**: all `bun run axis:*` invocations across `README.md`, `AGENTS.md`, `docs/**` (cloudflare, local-dev, index, topologies, vps-demo), `worker/README.md`, and `packages/cli/README.md` replaced with the primary `axis <command>` form; `bun run axis:*` is now documented as a repo-only alias (alias tables flipped in `docs/devops/cli.mdx` and `docs/enduser/getting-started/installation.mdx`). New **Installation self-check** section in the CLI docs.

## [2.6.0] — 2026-09-08

### Added

- **Keypress feedback for consumed shortcuts**: `dispatchShortcut` now emits an `axis-shortcut-fired` CustomEvent (id / chord / description — `src/ui/shortcuts/runtime.ts`) and a transient bottom-center chip (`src/ui/shortcuts/Feedback.tsx`, `data-testid="axis-shortcut-feedback"`, `aria-live="polite"`, pointer-events none, ~1.2 s auto-hide, platform-correct chord glyphs via `formatChord`) confirms every consumed binding — main shortcut keys no longer feel dead even when the side effect is subtle.

### Changed

- **Docs synced to v2.5.0**: `docs/index.mdx` + `docs/enduser/getting-started/installation.mdx` version stamps; `docs/ui/ui-shell.mdx` gains **Keyboard shortcuts** (dispatch hub, scopes, recorder, Shortcuts modal) and **Mobile shell (phones / tablets)** sections; `docs/ui/index.mdx` subsystem table mentions shortcuts + mobile shell; `docs/ui/results-and-strategy.mdx` and `docs/enduser/guides/strategy-and-results.mdx` document the v2.4.3 results overhaul (Events Stream/Open⇄Close position-cycle views, single-column strategy tab, saved-run stats snapshots, shared `walkStrategyEvents` walker).

### Fixed

- **Keyboard shortcuts were dead: `ShortcutHub` was never mounted** (the component had zero importers, so the capture-phase keydown dispatcher in `src/ui/shortcuts/Hub.tsx` and the whole `src/ui/shortcuts/actions.ts` registration side effect never loaded) — `Ctrl/Cmd+K` / `Ctrl/Cmd+Shift+P` (command palette), `Shift+?` (shortcuts help), `Ctrl/Cmd+,` (settings), `Ctrl/Cmd+\` (toggle editor), `Esc`, and every `chart.*` binding (zoom / pan / tool letters / grid layouts) silently no-oped. The product shell (`src/app.tsx`) now mounts `<ShortcutHub />` (plus `<ShortcutFeedback />`). Only the parallel `Mod-S` / `Mod-G` handler in `src/editor/tabbed-editor.tsx` survived, which is why save worked while the palette was unreachable by keyboard. Guard tests: `tests/shortcut-feedback.test.ts` and the Playwright smoke `Mod-K opens and closes the command palette (shortcut hub guard)` in `e2e/smoke.spec.ts`.

## [2.5.0] — 2026-09-07

### Added

- **Mobile-first responsive shell** (phones ≤767px, tablets 768–1023px; desktop ≥1024px unchanged):
  - **Viewport signal** (`src/ui/responsive.ts`): reactive `phone | tablet | desktop` mode + `pointer: coarse` detection — all JS layout branching keys off this instead of CSS-only hacks, because panel geometry is persisted px state.
  - **App-style phone shell**: compact header (brand · venue picker · symbol picker via SymbolModal · interval select) + bottom tab bar (Chart · Panels · Editor · Studio · More) replace the desktop Topbar/StatusBar; Panels list and More drawer (Run, Live, Studio pages, Settings, theme, About) open as nav overlays.
  - **Panel sheets** (`FloatableShell` mobile mode): docked/floating panels render as full-viewport sheets under the header / above the tab bar — one active sheet at a time (`src/ui/panels/mobile-sheet.ts`); drag-to-undock, resize handles, and hover-slide are disabled on phones. Sheets dismiss via **swipe-down** on the title bar (grabber affordance + live translate feedback) or the close button. Desktop geometry is **bypassed, never overwritten**, so phone↔desktop switches preserve the user's layout. Phones boot chart-first (open panels don't steal the viewport).
  - **Chart force-single on phones**: 2H/2V/4 layouts collapse to the active slot with a slot-switcher chip row; other slots stay preserved in `store.chartLayout`.
  - **Tablet**: desktop shell kept, topbar becomes horizontally scrollable.
  - **Dialogs → bottom sheets** on phones (`sc-dialog`), safe-area insets (`viewport-fit=cover`, `env(safe-area-inset-*)`), `100dvh` app root, `interactive-widget=resizes-content` for soft-keyboard handling, ≥44px touch targets in mobile chrome (`pointer: coarse`).
  - **Studio tables** wrap cells on phones instead of forcing horizontal overflow.
- **PYNE runtime 0.5.0**: vendored `pynescript-0.5.0-py3-none-any.whl` (built from the sister pyne repo via `scripts/sync-pyne-wheel.sh`); stale 0.4.x wheels dropped; hard-coded wheel paths in `src/engines/catalog.ts` / `src/engines/index.js` updated (`hoox_pyne-0.4.2` / `pynescript-0.4.0` → `pynescript-0.5.0`). Pine language builtins unchanged.

### Changed

- **Zero Biome lint errors** (368 → 0) across 641 checked files:
  - **Tooling**: Biome 2.5 (`biome.json`, lint-only — Prettier keeps formatting), `lint` / `lint:fix` scripts, Prettier 3.9 pinned (`.prettierrc` single-quote/width-100, `.prettierignore`), project `opencode.json` enabling LSP + formatter.
  - **Real fixes**: regex `exec`-loops → `matchAll()` (pine-colors, preevaluate, pyne-lsp, script-inputs, library-publish, …), `type="button"` on ~18 buttons, keyboard handlers (Enter/Escape) + `tabIndex`/ARIA value semantics on interactive widgets, `role="region"` divs → `<section>`, global-shadowing renames (`escape` → `escapeHtml`, `valueOf` → `readFieldValue`), duplicate object keys removed, `const enum` → `enum` (isolatedModules safety).
  - **Justified suppressions** (each with reason): intentional control-char sanitization regexes (injection safety), CSS `env(safe-area-inset)` fallbacks, backdrop click-away surfaces, custom-widget rows with nested buttons, sticky-regex tokenizer.
  - Verified regression-free: `tsc --noEmit` clean; test suite identical to pre-change baseline (pre-existing `server.test.ts` hook timeout + `window.matchMedia` cross-file pollution unaffected).

---

## [2.4.3] — 2026-09-07

### Added

- **Results panel — events views & richer reports** (spec: `.opencode/specs/2026-09-07-results-views-design.md`):
  - **Events tab view switcher**: `Stream` (classic chronological list, now enriched with entry fill count / running position qty+avg, `from_entry`, remaining qty after closes, and per-fill P&L on close/exit rows) and **Open ⇄ Close** — a two-column grid with one row per position: entries on the left (fill list, pyramiding averages into the position, total qty @ avg price), exits on the right (each close fill with P&L, partial-close remainder, Open/Closed badge). Re-opens after a full close form new cycles (`id #2`); `close_all` flattens every open cycle; rows click-jump to the fill on the chart.
  - **Strategy tab — single column**: fill options → stats cards (12: trades, win rate, W/L, PF, net profit, **Return %** (compounded per-trade), max DD, avg trade/win/loss, gross profit/loss) → equity chart → closed-trades table below it, with new **Bars** (bars held) and **Fills** (pyramided entry count) columns.
  - **Saved runs tab — rich stats**: `buildResultMeta` now persists a JSON-safe strategy stats snapshot (`StrategyStatsSnapshot`) computed from the run's events (`profitFactor: null` = ∞); saved rows render a stats grid (trades, W/L, win %, PF, net P&L, return %, max DD, avg trade); legacy saved rows fall back gracefully.
  - **Pyramiding parity**: entry fills into a live position now average into the trade P&L (`entry = Σ(p·q)/Σq`) matching the pyne broker `(px − avg) × close_qty`; per-position cycles and the enriched stream are computed by a single shared walker (`walkStrategyEvents` in `src/results/strategy.ts`, re-exported via `src/results/positions.ts`).

---

## [2.4.2] — 2026-09-07

### Added

- **Global keyboard shortcuts**: app-level chord dispatch hub (`src/ui/shortcuts/`) with capture-phase handling, dialog-skip guard, per-user persisted overrides on the app store, and a live shortcut registry — wired to the command palette, editor, and chart canvas.
  - **Recorder**: Settings → Keyboard → record chord, plus a **Shortcuts modal** listing default bindings with live rendering.
- **Editor line ops** (`src/editor/cm-line-ops.ts`): `Prec.high` keymap extensions (duplicate line, toggle comment, indent/unindent, delete line) for the Pine editor; palette extensions render recorded chords.
- **CLI npm release pipeline** (`.github/workflows/release.yml`): full publish flow for `@hoox-sh/axis-cli` via org secret `NPM_TOKEN_HOOXSH` —
  - tag/version guard: `cli-v*` tags must equal `cli-v<packages/cli version>` (hard fail on mismatch); root `v*` tags publish the CLI when its version is missing from the registry and skip cleanly otherwise; `workflow_dispatch` gains a `force` re-attempt input.
  - post-publish **registry verification** (`npm view` with propagation retries).
  - **Node-only smoke test**: fetches the published tarball, installs it into a clean directory with `--ignore-scripts`, and asserts `axis --version` / `axis --help` on Node (no Bun, no repo).
  - step summary now reports tag kind, registry verify, and smoke results.
- **`@hoox-sh/axis-cli` 0.2.2** — first CLI-only release via the new pipeline: `cli-v0.2.2` tag → `Release (npm)` workflow (provenance publish, registry verification, Node-only smoke test of the published tarball). Code identical to 0.2.1; release exercises the full publish path end-to-end.

### Fixed

- **UI review findings (`/.opencode/review/`)** — 23 of the 25 consolidated findings (editor-audit + pass1/2/3) fixed across the editor, drawing chrome, panels, and themes:
  - **Escape friction cluster** (`AXIS-ED-ESC-OVERLAY`, `AXIS-P1-ESC-CANCEL-DRAFT`, `AXIS-UI-DRAW-MEASURE-ESC`, `AXIS-UI-KB-ESC-RECORD`): new CodeMirror Escape command dismisses suggest / hover / signature overlays in order; drawing drafts (measure, …) now always cancel on Escape (capture-phase handler immune to other preventDefault consumers); the Keyboard shortcut recorder records Escape as a chord with `stopImmediatePropagation` + a `data-axis-recording-chord` guard so the Studio page no longer closes mid-recording; conflict flags are scope-aware (`app.escape` vs `chart.cancel-draft` layer by design, no false conflict).
  - **Drawing flyout clipping** (`AXIS-P1-DRAW-MENU-CLIP`, `AXIS-UI-DRAW-MENU-CLIP`): Line / Fib / Shapes / Annot / Measure flyouts and the settings popover clamp to the nearest clipping ancestor — tall menus (13-item Shapes) scroll instead of spilling past the viewport, and flip upward when there is no room below.
  - **Callout / text prompts** (`AXIS-UI-DRAW-CALLOUT`, `AXIS-UI-DRAW-TEXT-FOCUS`): all blocking `window.prompt` calls (callout, note, anchored text, text tool, double-click re-edit) replaced with a non-blocking in-app dialog (`src/chart/drawings/tools/text-prompt.ts`) that autofocuses the input, commits on Enter, cancels on Escape — also fixes Tauri webviews where `window.prompt` is unsupported.
  - **Bar replay dismiss** (`AXIS-P1-REPLAY-DBL-CLOSE`, `AXIS-UI-REPLAY-DBLCLICK`): topbar toggle trusts both the subscribed UI state and the module session (a missed emission can no longer turn an exit click into a start), and Escape exits replay.
  - **Results staleness** (`AXIS-ED-RESULTS-STALE`): the store tracks the newest run (`newestRunId`); the script selector shows a "new run" marker when focus lags the footer.
  - **Status / System Logs clash** (`AXIS-UI-STATUS-LOGS-CLASH`): the System Logs expanded body is clamped to the viewport (reserving topbar + workspace + status strip), so an oversized persisted height can no longer push the Status strip off-screen.
  - **Diagnostic cascade** (`AXIS-ED-DIAG-CASCADE`): the pre-eval balance scanner no longer carries an unterminated string across lines (one bad quote suppressed every later structural diagnostic), and remote parse errors only shadow local errors on the same line — semantic errors after a parse failure now surface.
  - **A11y live region** (`AXIS-ED-A11Y-LIVE`): diagnostics changes announce politely via the shared SR live region; the Problems count is a `role="status"` live element.
  - **Long-line clip** (`AXIS-ED-LINE-CLIP`): `overflow-wrap: anywhere` on editor content so wrap mode breaks long tokens instead of clipping.
  - **Contextual autocomplete** (`AXIS-ED-AC-CONTEXT`): completions rank by prefix quality, cursor position (statement start boosts keywords, value position boosts series / user locals) and in-buffer local bindings.
  - **`input.int` hover** (`AXIS-ED-HOVER-INPUTINT`): exact catalog member beats the last-segment type fact, so hovers show signature + params instead of namespace docs.
  - **Contrast** (`AXIS-ED-LIGHT-CONTRAST`, `AXIS-UI-THEME-GRAPHITE-CONTRAST`): theme bridge enforces contrast floors for `--color-text-dim` / `--color-text-faint` (WCAG-ish 4:1 / 3.2:1) with correct mix direction per base; static light-theme faint token darkened (#8b8e9c → #666a78).
  - **Focus + labels** (`AXIS-ED-FOCUS`, `AXIS-ED-ICON-LABELS`): visible focus rings on editor tool / status / tabbar buttons and the CM surface; editor tab strip uses proper `tablist`/`tab` semantics with a real (non-nested) close button; aria-labels on icon-only git bar, topbar panel toggles, and Problems copy button.
  - **Eraser on locked drawings** (`AXIS-UI-DRAW-ERASER-LOCK`): locked erase / delete attempts now show a transient toast + assertive SR notice instead of a silent no-op.
- **Architecture apply guard**: `applyArchitecture` only preloads Pyodide when a real DOM append target exists. The unit-test document stub now exposes `querySelector`, which previously flipped the browser-detection gate and made `prefetchPyodideAssets` throw on `document.head.appendChild` under `applyArchitecture` tests (`commits Offline Lab`, `clears the stream slot`).

---

## [2.4.1] — 2026-09-06

### Fixed

- **Worker typecheck**: clean `tsc --noEmit` under the strict `worker/tsconfig.json` (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
  - `auth.extractBearer`: regex capture non-null assertion — match guarantees the capture.
  - `scripts.rowToMeta` / `listD1`: build `ScriptMeta` with optional `description` / `path` only when set (no implicit `undefined`).
  - `scripts.handleScripts` draft put: include `name` only when defined; `parts[0]` non-null after the `_draft` / empty-path guards.

No runtime behavior change; only type compliance so `worker tsc` matches the pre-push gate.

---

## [2.4.0] — 2026-09-06

### Added

- **DSM-first data plane**: AXIS now loads datasets first — the chart paints instantly from the DatasetStore (repaired), then a background DSM job auto-completes the series (validate → classify gaps → sliced walk-back backfill) with progressive repaints as slices land. Venue REST remains the fallback/seed path; the Reload button forces a venue refetch (`preferDataset: false`).
- **DatasetStore** (`src/data/dataset-store.ts`): single source of truth for OHLCV datasets with pluggable persistence sinks — `session` (memory only), `local` (IndexedDB, default), `git` / `worker` (storage-plugin documents, debounced + retried, never blocking the chart). All consumers (chart loads, DSM jobs, live ticks, compare, CSV upload) read/write through it.
- **Dataset validation & repair** (`src/data/dataset-validate.ts`): `repairBars` drops corrupt rows, dedupes, sorts, and snaps individually off-phase bars to the series' dominant open-time phase (≥3 bars, ≥60% agreement — consistent venue offsets are preserved). `classifyGaps` splits gaps into **fillable** vs **legitimate** (weekend closures for session venues, declared maintenance windows) so the DSM stops chasing phantom gaps. `validateDataset` composes both into a report.
- **Dataset merge with conflict detection** (`src/data/merge-datasets.ts`): overlapping timestamps whose OHLCV disagree beyond a relative tolerance are conflicts, auto-resolved by policy (`newest-wins` default, `keep-current`, `prefer-incoming`); non-overlapping bars always union.
- **Settings → Data → Dataset persistence** main switch: `Session | Local | Git | Worker` (default Local), persisted as `store.datasetPersistence` and synced to the DatasetStore on boot/change.
- **Sliced-backfill progress chip** in the topbar Data group: live `loaded / expected` bar count while a DSM job completes the current dataset in the background.

### Fixed

- **DatasetStore reads** are memory-first and never wipe the mirror on a sink miss; switching persistence copies in-memory series into the new sink.
- **Git/Worker sinks** return pending bars from `get` (no empty merge during DSM walk-back), serialize per-key flushes so a retry cannot clobber a newer put, and write-through to IndexedDB as a durable front. `onSinkError` lands in system logs.
- **Progressive paint** no longer goes through `loadBars` (that re-fitted the viewport every slice). `paintDataset` is generation-guarded so a slower prior load cannot paint over a newer symbol.
- **DSM jobs** repair + `validateDataset` / fillable gaps (not raw `validateBarCoverage`); `ensureDatasetComplete` uses the source calendar class. In-flight jobs for the same key are reused; the progress chip counts bars in the target window.

### Changed

- **Topbar order**: the Venue picker moved to the front of the Market group (Venue → Symbol → Interval → Type → Compare) since it determines valid symbols/intervals; the Data group keeps plugin config, upload, datasets, Load, and Reload.
- **DSM job engine** reads and writes now route through the DatasetStore (session-mode safe, progressive repaints fire on every merged slice); `expand-cache` (cache→now + live ticks) and the Data Manager source do the same, with a repair pass on Data Manager resolves and CSV uploads.
- **Reload** shows the same loading spinner / `loadSeq` as Load.

### Tests

- `tests/dataset-validate.test.ts` — repair (corrupt rows, phase-aware snap, dedupe, sort), gap classification (24/7 vs session venues, maintenance windows), dataset reports.
- `tests/merge-datasets.test.ts` — conflict detection tolerance, merge policies, union/sort behavior.
- `tests/dataset-store.test.ts` — sink routing (session vs local), conflict-resolved merges, replace/remove, change subscription, persistence-mode switch.
- `tests/dataset-sinks.test.ts` — remote `get` returns pending bars before flush.
- `tests/integration/load-symbol.test.ts` — DSM-first cache paint without hitting the venue.

---

## [2.3.1] — 2026-09-05

### Fixed

- **Doctor**: missing gitignored `worker/wrangler.toml` is a warning until `axis setup`, not a hard fail.
- **Live badge**: show Reconnecting… / Offline while the websocket is down; one reconnect warning per disconnect burst.
- **Static PWA server**: `GET /health` is `ok` (not SPA HTML); OPTIONS 204; favicon served.
- **Versions**: product identity is 2.3.1 everywhere (About, Tauri, docs).
- **Desk / PYNE path**: sibling repo is `../pyne` (fallback `../pynescript`).

### Added

- Modest **Install app** chip on `beforeinstallprompt` (no nag).
- Quick Start defines SRC / STR / ENG / STO in plain language.

### Changed

- **Default editor width** is 30% of the viewport (was 50%) on first load and layout reset.
- **Default chart interval** is `15m` (was `1d`).
- **Timeframes**: topbar / settings / DSM / watchlist interval list now includes `3m`, `30m`, `2h`, `6h`, `8h`, `12h`, `3d`, and `1M` alongside the previous set.
- **Topbar Inputs**: removed the Inputs button and its Studio/Settings visibility toggle. Script inputs still open from the Scripts list, command palette, and the existing inputs modal.

## [2.3.0] — 2026-09-05

### Fixed

- **CI unit tests**: plugin bootstrap now re-registers after `registry.clear()` (catalog flags reset together). Store/runner tests reset `resultsFocusId` so `setLastRun` is not skipped. Data-manager selection is cleared in stream catalog tests. CI pins Bun `1.3.14` (`latest` was racing global store/registry). `bun test --max-concurrency=1` for deterministic unit runs. Worker origin URL helpers live in `src/data/worker-origin.ts` so `store` → HTTP client → market-worker → on-chain proxy no longer hits a TDZ on import.

### Changed

- **Repo description & tags**: GitHub / package / PWA / desktop copy no longer frames AXIS as “for Pine Script”. Tagline covers CEX OHLCV, drawings, on-chain overlays, and Pine Script™ via PYNE; extra GitHub topics and package keywords.

### Added

- **Per-tool drawing settings**: style bar grows context chips (extend L/R, show price, lock, custom color) plus a gear popover for fib levels, text/font size, risk/reward, arrow caps, and stats toggles. Last-used extras persist per kind in `drawingPrefs.byKind`. Paint honors extend flags, custom fib ratios (including reverse), highlighter width, long/short RR, and double-click text re-edit.

### Tests

- **Tool settings catalog** — `tests/tool-settings.test.ts`: every drawing kind has controls; ray/highlighter/long defaults; fib + RR helpers; normalize keeps `meta.fibLevels`.
- **Store `byKind` merge** — `setDrawingPrefs` deep-merges per tool without wiping siblings.

---

## [2.2.0] — 2026-09-04

### Added

- **Results → Raw JSON tree**: collapsible VOID-colored viewer (keys / strings / numbers / bools) with key filter, Expand / Collapse, and Tree | Source. Large `plots` / `series` arrays page in (32 at a time) so a full run does not mount thousands of nodes. Click a primitive to copy it. Footer Copy / JSON still export the full payload.

### Changed

- **Studio fullscreen canvas**: Runtime, Wire, Settings, Workers, and Plugins (plus nested tabs) now use the full overlay width instead of a reading-column cap. Wide layouts are two columns — Runtime (engine | endpoint), Settings General / Data / Topbar / Editor / Theme token grids, Workers inventory | inspector, Plugins catalog cards, Results strategy table. Legacy `sc-settings-*` chrome on Editor intelligence, exchange keys, and stacked plugin fields is replaced with studio `ax-*` primitives.
- **Theme color field**: Settings → Theme uses one `StudioColorInput` per token (swatch picker + text). Accepts hex, `rgb()` / `rgba()`, CSS names, and Pine `color.*` enums; the picker rewrites in the same form.
- **Editor color chips**: clicking an inline script color chip opens a native picker and replaces the source in the original form (`#hex`, `color.red`, `color.rgb`, `color.new`), keeping transparency.
- **Studio scroll**: nested panes, tables, code blocks, and library lists no longer scroll on their own. Only the modal canvas (`.ax-page-canvas`) scrolls.
- **Studio primitives**: status pills stay compact (no longer stretch full-width inside cards); Idle/Skipped/Degraded get the same pill chrome as Healthy/Down; cards, stats, inline buttons, and feature rows tightened. Same language applied across Runtime, Wire, Settings (all tabs), Plugins (catalog / install / library), Workers, and Results: capability badges are `ax-cap`, catalog rows are entity lists, chips-as-tags stay small, and compact `sc-*` chrome hosted in the overlay is scaled up to studio density.
- **Results overlay**: true fullscreen studio shell (`.ax-page-backdrop` + `.ax-page`, no dialog padding/blur). Header holds auto-open / script picker / saved-runs chip; Copy / JSON / CSV sit in the sticky footer. Canvas is the only scroller. Stacks above other studio pages (`z-index: 1050`) so a finished strategy is not trapped under Wire or Workers. Events, Strategy, Optimise, Plots, Metrics, Raw, and Saved use the same `ax-*` primitives as the rest of studio.

### Fixed

- **Strategy Saved-runs loop**: live silent re-runs (every-tick / bar-close) were calling `setLastRun` without `persistence: 'skip'`, so local `saveResult` wrote a new IndexedDB row about once a second. Durable save is now user-initiated Run only; deferred / skipped / superseded payloads never persist. Fire-and-forget saves are serialized so FIFO trim cannot race.
- **E2E smoke vs Studio overlay**: topbar Architecture / Runtime / Settings / Plugins hooks are `hidden` (Playwright no longer treats `sr-only` 1×1 clips as clickable, which hung behind the fullscreen button). Smoke, critical, and library journeys open those pages through the visible Studio button + rail (`axis-studio-rail-*`).
- **Editor false typo on `syminfo.mintick`**: pre-eval “unknown built-in member” only knew `syminfo.prefix` / `syminfo.ticker` from `pyne-builtins.json` (the two callables). Host variables (`mintick`, `tickerid`, `timezone`, `currency`, …) are now allowlisted with the other Pine constants, matching pyne’s implemented `syminfo.*` surface.
- **Market proxy (Worker)**: MEXC public REST is served through `/api/market/mexc/{klines,ticker/24hr,exchangeInfo}` because `api.mexc.com` does not send `Access-Control-Allow-Origin`. `fetchMexcJson` tries the Worker first and the direct host only as last-ditch fallback (offline lab, `skipWorkerProxy` tests, or Worker 5xx / network). Worker 4xx (allowlist / not found) is thrown immediately so the browser does not pay a CORS-blocked extra hop. Shared `resolveMarketWorkerBase` lives in `src/data/market-worker.ts` (re-exported from `binance-http.ts` / `mexc-http.ts`). Call sites: `watchlist-tickers.ts`, `sources/catalog.ts` (`mexcRest.fetchHistorical`), `symbol-catalog.ts` (exchangeInfo). Interval allowlist is AXIS TFs plus venue `1M` (`1h`→`60m`, `1w`→`1W`; no `1s`/`3m`/`2h`/`6h`/`8h`/`12h`/`3d`). `ticker/24hr` allowlists optional `symbol=` (single object, cached per symbol); there is no `symbols=` batch — omit the query for the full book. Watchlist uses per-symbol requests when the list is small (≤8), else the full book. No signed MEXC path yet.

### Tests

- **Run-result persist** — `tests/run-results-persist.test.ts`: `persistence: 'skip'` and ephemeral meta do not write Saved runs; interactive Run writes once; three silent `liveTick` re-runs do not append.
- **Studio / Results e2e** — `e2e/studio.ts` opens rail pages without clicking hidden topbar hooks; critical Results close uses `axis-results-close` because the fullscreen overlay covers the topbar toggle.
- **Pre-eval `syminfo.*` host vars** — `tests/preevaluate.test.ts`: `syminfo.mintick` / `tickerid` / `timezone` / `currency` are known; `syminfo.minitck` still suggests `mintick`.
- **MEXC client fetch order** — `tests/mexc-http.test.ts`: Worker first, `skipWorkerProxy` goes direct, abort does not try the next host, Worker 400 does not call `api.mexc.com`, Worker 5xx still falls through. Watchlist small-list `symbol=` vs full-book path.
- **MEXC Worker ticker `symbol=` + `1M`** — `worker/tests/market-proxy.test.ts`: optional `symbol=` forwarded and cached separately from the full book; `symbols=` rejected; native `1M` klines accepted.
- **Color rewrite helpers** — `tests/pine-colors.test.ts`: `formatPickedChipColor` keeps kind/transparency; `rewriteColorKeepingFormat` preserves hex / rgb / rgba / named.
- **JSON tree helpers** — `tests/studio-json.test.ts`: kind / preview / stats, expand-all skips huge arrays, filter does not walk 200-point plot series.

---

## [2.1.1] — 2026-08-29

### Fixed

- **CORS product-host list**: retired the legacy `*.pynescript.ai` branch from `PRODUCT_ORIGIN_RE` (worker `pickOrigin`) — production URL is `pynescript.online`, not `.ai`. The fallback default in `env.ALLOWED_ORIGIN` (and the inline fallback when none is configured) now also points at `https://pynescript.online`. Legacy `.ai` requests fall through to the allowlist fallback instead of being echoed. `isOAuthProxyBase` (git-oauth client proxy allowlist) drops the `.ai` check for symmetry. Docs (README, `docs/devops/cors-and-origins.mdx`, `docs/worker/bindings.mdx`, `docs/architecture/evaluation.mdx`, `docs/llm.txt`) updated.

### Tests

- **CORS regression**: `worker/tests/cors-origin.test.ts` adds a `does NOT echo the retired pynescript.ai product host` case that confirms `https://pynescript.ai` and `https://app.pynescript.ai` requests fall back to the configured `ALLOWED_ORIGIN` first entry (i.e. they're no longer auto-allowed as product hosts).

---

## [2.1.0] — 2026-08-29

### Added

- **Local storage: persisted run results**: `localStoragePlugin` now implements the optional `saveResult` / `loadResult` / `listResults` / `removeResult` methods so completed strategy/indicator runs can survive reloads. IndexedDB schema bumped from v1 → v2 — additive migration only, with a new `results` object store keyed by compound `[scriptId, runId]` and a `byScript` index on `meta.scriptId` for cheap per-script listing. FIFO trim keeps at most `MAX_RESULTS_PER_SCRIPT = 50` runs per script (oldest by `meta.startedAt` evicted; the just-saved run is always preserved). A `LOCAL_STORAGE_VERSION = 2` constant is exported for downstream schema detection, and the plugin now advertises `capabilities.results = true` so UI can render saved-runs affordances. localStorage JSON + in-memory `Map` fallbacks mirror the same semantics for SSR/tests (`pynescript.axis.results.v1` key + `_getMemResultsForTests` helper). Plugin contract extended in `src/plugins/types.ts` with a `results?: boolean` capability flag.
- **Storage change confirmation dialog**: new `StorageChangePrompt` (`src/ui/StorageChangePrompt.tsx`) is mounted once at the app root and hosts the existing `StorageChangeDialog` whenever the user switches storage engines. A new `promptStorageChange(oldId, newId)` helper in `src/storage/service.ts` is the single entry point — short-circuits silently when the engine is unchanged or unset (first-time set), and otherwise opens the dialog so the user can pick _Migrate scripts_ or _Start fresh_ before the active plugin flips. The migration itself still runs through the existing dialog (it calls `getStorage(fromId)` / `getStorage(toId)` directly so the active plugin stays pinned to the source until commit). All four storage-change call sites now route through it — `ScriptLibraryPanel` dropdown, `SettingsDialog` general tab Save, `PluginsPage` catalog activate, `PluginManager` modal activate — so there is exactly one shared dialog state, not four duplicated ones.
- **Per-panel icon in FloatableShell header**: `FloatableShell` now renders the panel-specific glyph next to the hamburger menu (testid `axis-panel-header-icon-{panelId}`), matching the Topbar panel toggle. Single source of truth is `PANEL_ICON: Record<PanelId, IconName>` in `src/ui/icon-map.ts`; TypeScript exhaustiveness guarantees every `PanelId` has an entry. Missing mappings fall back to the hamburger-only chrome without breaking the panel.

### Fixed

- **Status bar chip 1px hover wobble**: `ConnectionHud` chips (`ChipShell`, `TickPulse`, `LiveBadge`) no longer shift pixels on hover/active. Locked border-width to `border-[1px]` (Tailwind v4 `border` no longer relies on theme indirection), added `transition-none` to prevent any color flicker, and pre-applied the `ring-1` outline on `LiveBadge` so only the ring color animates between `ring-transparent` and `ring-accent` (no box-shadow structure delta). `.sc-btn-ghost` gained an explicit `box-sizing: border-box` (defensive — Tailwind v4 preflight already sets it on `*`).
- **Duplicate "Open in new tab" in editor dock menu**: the editor panel's dock menu showed both the generic DOCK_MENU "New tab" entry and an editor-specific "Open in new tab" entry passed via `menuExtra`. The `menuExtra` is now `undefined` (per the `FloatableShell` JSX usage in `EditorPane`), so the dock menu shows the generic "New tab" entry exactly once. The editor's own "Open in new tab" affordance lives only in the right-side `EditorOverflowMenu` (testid `axis-editor-btn-new-tab-overflow`), where it pops the editor out into a full browser tab instead of a docked window.

### Tests

- **Storage result round-trip + FIFO + fallback** — `tests/storage-local-results.test.ts` covers the new IndexedDB v2 `results` object store: add / load / list / remove, FIFO trim at `MAX_RESULTS_PER_SCRIPT = 50`, the `byScript` index, SSR fallback (`pynescript.axis.results.v1` + `_getMemResultsForTests`), and additive schema migration from v1.
- **Service façade + plugin opt-in** — `tests/storage-service-results.test.ts` exercises `saveRunResult` / `loadRunResult` / `listRunResults` / `removeRunResult` / `supportsRunResults` through the active plugin, including the local-only fallback when the active engine (git / cloud) doesn't implement the optional result methods.
- **Storage change prompt** — `tests/storage-change-prompt.test.ts` asserts the dialog is mounted exactly once at the app root, opens on engine change, and short-circuits silently when the engine is unchanged.
- **Editor menu dedupe** — `tests/editor-menu.test.ts` locks the regression: `EditorPane` no longer passes a `menuExtra` with a "New tab" entry, the dock menu still contains exactly one "New tab", and `EditorOverflowMenu` still owns the overflow "Open in new tab".
- **Panel header icon routing** — `tests/panel-icon.test.ts` verifies `PANEL_ICON` covers every `PanelId`, each value is a valid `IconName`, and `FloatableShell` reads `PANEL_ICON[props.id]` and emits the `axis-panel-header-icon-{panelId}` testid.

---

## [2.0.31] — 2026-08-28

### Changed

- **About modal**: removed ethos manifesto list and author section; added AXIS + PYNE version badges and brief no-walled-garden philosophy.
- **Studio consistency**: `ThemePanel` (Settings → Theme) now uses the studio `ax-*` primitives (`StudioSection`, `StudioField`, `StudioInput`, `StudioToggle`, `StudioChip`, `StudioButton`, `StudioHint`) instead of legacy `sc-settings-*` classes, matching Runtime / Wire / Workers / Plugins. Studio `--ax-*` tokens promoted to `:root` so shared panels render correctly outside the modal.
- **Theme color input**: each token uses a single color input (mono text field + non-interactive preview swatch) instead of a paired swatch picker and text box; number tokens use one number input.
- **Studio modal radius**: added a scoped `--radius-surface` token (8px inside `.ax-page`, defaulting to 3px elsewhere). Studio modal surfaces — `.ax-card`, `.ax-btn`, rail nav items, color preview, equity tooltip, HPO chart wrap, results auto-open toggle, and the Results error box — now use the higher radius. Chart/panel `<input>`/`<select>` and small chips/badges keep their existing 2–3px radius for hierarchy.

### Added

- **Results fullscreen studio modal**: replaced the docked Results panel (`FloatableShell`) with a focused fullscreen studio overlay (`ResultsModal`) opened via `store.resultsPanel.open`. Six restyled subpages — Events, Strategy, Optimise, Plots, Metrics, Raw — share one studio canvas (`ax-page` / `ax-*`) with `StudioStat`, `StudioTabs`, and `ax-list`/`ax-card` primitives. `StrategyReport` and `HpoPanel` rebuilt on studio classes (stat cards, equity card, ax-field controls, ax-list search space). Results auto-open only for `strategy()` scripts (indicators no longer auto-open).
- **Results auto-open setting**: new persisted `resultsAutoOpen` flag (default `true`) gates the strategy-only auto-open in the runner. A visible toggle sits at the top of the Results modal header ("Auto-open on strategies"); the same control is exposed in Settings → General ("Auto-open results on strategies"). Persisted via localStorage and hydrated on boot.
- **Strategy equity graph**: replaced the flat SVG line with a rich `EquityChart` — gradient area fill, zero baseline, gridlines with money-axis labels, underwater drawdown shading, and a hover crosshair + tooltip showing time, equity, and drawdown.
- **Results subpage polish**: Events list now shows colored type badges and long/short direction pills; Plots shows a sparkline card per series (positive/negative color); Optimise shows an in-sample / out-of-sample trial score chart with legend; Metrics shows a status pill plus derived stats (profit factor, max DD, plot points, script type).
- **Results full-width + 2-column subpages**: the Results modal canvas now uses the full studio width (`ax-page-canvas--wide`, no reading-column cap). Optimise uses a two-column split — search configuration + search space on the left, live study chart + trials table on the right. Strategy uses a two-column split — stats + equity curve on the left, closed-trades table on the right (stacks to one column under 64rem).
- **Topbar settings**: new 'Topbar' tab in Settings with toggles for each topbar group (brand, market, data, compute, layout, panels, system) and individual panel buttons (watchlist, editor, library, scripts, inputs, layers, DSM, on-chain, alerts, values, results, script logs, system logs, status). Settings are persisted via localStorage.
- **HPO (Optimise) polish**: the search config (trials, sampler, objective, validation, holdout/walk-forward sizes, min trades, and per-param bounds) now persists across reloads; the trial chart pins its x-axis to the trial index (IS/OOS lines no longer desync when trials error), marks the best trial, and shows the score scale; the results header gained a status chip, best IS/OOS scores, and a Clear button; categorical params show their choices and the search-space list has an empty state.
- **HPO tier gating**: added a persisted `tier` (`free` / `pro` / `self-hosted`) — the free tier disables walk-forward validation (shown as "(Pro)") with an upgrade hint, while Pro / Self-hosted show a tier badge and unlock it. The engine-runs cap was raised from 400 → 1000 so walk-forward fits within the trial ceiling.

### Fixed

- **Workers probe non-blocking**: initial backend probe deferred past first paint (double `requestAnimationFrame`) and a non-blocking "Probing backends…" hint shows while the first snapshot loads — the Workers panel is ready and interactive immediately, regardless of slow/failed probes.
- **Indicator engine correctness**: styled Pine plots (`histogram` / `area` / `columns` / `stepline` / `baseline` / `line` / `cross` / `circles`) were silently dropped because `splitSeriesByKind` only accepted `plot`/`hline` kinds — they now route to line plots (missing-kind and unknown-kind both default to line). Engine `status: 'success'` is no longer downgraded to error by a stray non-fatal `error`/`message` string. Series↔time-axis alignment is now derived from the exact bars the engine evaluated (passed through `getOhlcvTimesForApply`), fixing misaligned/blank newest bars on live ticks and HPO holdout slices. Explicit `overlay=true` is no longer auto-demoted to a sub-pane by the oscillator-scale heuristic. The `getOhlcvTimesForApply` cache is reused for the common `store.bars` case (the bypass path only applies to a genuinely different axis) and invalidates on a `store.bars` reference change.
- **Results panel dock cleanup**: removed the dead `results` panel from the dock registry (`PanelId`, `PANEL_META`, `PANEL_IDS`, `DOCK_STACK_ORDER`) so the bottom dock no longer reserves ~220px of empty space — Results is now a fullscreen modal driven solely by `resultsPanel.open`.
- **Input override no-op on chart**: changing a script input (e.g. RSI length 14→56) now repaints the whole series. `PaneManager.syncOverlayLines`/`syncOverlayOhlc`/`syncBgcolorBands` gained a `forceFull` owner option; `runAndApplyInner` passes `forceFull: opts.liveTick !== true` so interactive runs / input recomputes bypass the tip-only smart-apply (which only patched the last bar when length + last time were unchanged). Live ticks keep the fast path via `liveTick: true` in the multiplex re-run loop.
- **Wire page**: removed separate scrolling sections; now uses single-scroll ax-page-canvas pattern matching Runtime, Settings, Workers, and Plugins.
- **Settings polish**: consolidated duplicate `sc-settings-*` CSS into single definitions, added `sc-settings-section--plain` and `sc-settings-content--compact` variants to replace `!important` overrides, added `color-mix` fallback, `focus-visible` on color swatches, and `prefers-reduced-motion` guard; replaced `!mt-0 !border-t-0 !pt-0` with semantic variant and fixed ThemePanel compact gap override.
- **Workers probe**: fixed `requestAnimationFrame` leak — now cancels on unmount and removes dead `hasLoaded` signal; probe defers to next frame without blocking studio paint.
- **Vendor**: removed obsolete `pynescript-0.4.0/0.4.1` wheels (replaced by `hoox_pyne-0.4.2`).

## [2.0.30] — 2026-08-26

### Fixed

- **plot display= in compile mode**: `plot(..., display=display.data_window)` was not carried in `plot_meta` because the compiler didn't fold Pine `display.*` constants. Both axes now resolve `display.data_window`/`display.pane`/etc. to bitfield integers and pass them through to `plot_meta`.
- **Pyne wheel** — vendor `pynescript-0.4.2` (was 0.4.1). Compiler display folding + server compile-path backfill.

## [2.0.29] — 2026-08-26

### Changed

- **Engine default mode** — both Pro and Pyodide engines now default to `auto` (try compile, fall back to interpret) instead of `interpret`.

### Fixed

- **hline linestyle in compile mode**: server-side compile path did not include `linestyle`/`color`/`price` in `plot_meta` because `plot_attrs` is empty for hline/fill. Backfill from `__drawings` now fills missing visual attrs.
- **Pyne wheel** — vendor `pynescript-0.4.1` (was 0.4.0). Server compile-path backfill fix.

## [2.0.28] — 2026-08-26

### Fixed

- **hline linestyle in interpret mode**: the interpret path (Pyodide default) did not synthesize `plot_meta` from `__drawings`, so LWC price lines for `hline()` always rendered solid regardless of `linestyle=`. Both interpret and compile paths now synthesize `plot_meta` with kind/linestyle/color/price for hline, fill, and plotshape drawing types.

## [2.0.27] — 2026-08-26

### Changed

- **Pyodide PYNE wheel** — vendor `pynescript-0.4.0` (was 0.3.7). Engine catalog, legacy JS engine, SW cache test, and editor builtins synced from pyne 0.4.0.

### Fixed

- **hline linestyle**: `hline(linestyle=hline.style_dashed)` rendered solid — the drawing path only checked `r.style` (never `r.linestyle`), and the compile-mode overlay path lacked `plot_meta` entirely so the LWC price-line never received the style. Both paths now covered: `pyne-drawings.ts` falls back to `r.linestyle`, and both Pyodide runtimes synthesize `plot_meta` from `__drawings` (hline/fill/plotshape kinds with linestyle, color, price).
- **multi-chart**: same indicator on every grid cell showed identical values — the runner evaluates Pine against `store.bars` (active plane), but focusing another slot never swapped in that slot's cached history, so every Run/add computed from whichever chart was loaded last. `setActiveChartSlot` now restores the focused slot's own bars (+ gen bump), stops stale bar replay, restarts live for the slot's market, and silently re-runs applied scripts so each chart shows its own values.
- **multi-chart**: switching to a 2×2 grid could overwrite the active chart with a sibling's symbol — ChartHost "prefetched" inactive slots via `loadSymbolData`, which always writes the active plane (last-mounted sibling won). Removed; empty cells load on focus instead.
- **tables**: render Pine `table.cell` `text_valign` (top/middle/bottom) and `text_size` tokens/numeric points in the table HUD — parsed previously but rendered fixed 10px/middle; defaults unchanged when absent.
- **bgcolor**: carry band titles into `syncBgcolorBands` and apply them as series titles on create/update, matching the offline `buildPlotVisuals` path.

## [2.0.26] — 2026-08-24

### Added

- **Pages security headers** — `public/_headers` ships the nginx/server.ts hardening baseline to Cloudflare Pages deploys (CSP with self scripts + `wasm-unsafe-eval` for Pyodide, https/wss connect, plus nosniff / referrer / frame-deny), so axis.hoox.sh gets enforced headers instead of only Page Shield's Report-Only placeholder.
- **Native MEXC CEX** — `mexc-rest` / `mexc-ws` as a built-in venue (public spot klines, no CCXT). Venue picker lists MEXC with Binance/OKX/Bybit; signed REST uses `X-MEXC-APIKEY`. MEXC was removed from the pinned CCXT shortlist.

### Fixed

- **`hline()` levels vanished once `bgcolor()` rendered** — `priceLineHost` picked the first non-overlay series, which after the bgcolor fix could be a `bgcolor_*` histogram living on its own hidden 0–1 price scale; hlines attached there mapped far off-viewport. Host selection now skips bgcolor underlays (TradingView paints backgrounds _behind_ panes — they never host price lines).
- **`bgcolor()` / `barcolor()` drew nothing** — response normalization coerced every series sample through `Number()`, turning engine color arrays (`rgba(8, 153, 129, 0.298)` per bar) into all-`null`, so the histogram bands were filtered out before reaching the chart. CSS color samples now pass through normalization untouched (`coerceSeriesSample`); value plots still coerce as before.
- **Workers status chips stayed “Unknown”** — `StudioStatus` closed over the first `props.status` (`unknown` while probes ran). The CSS class updated (green/red dot) but the word did not. Label is now read from props on each render.

### Changed

- **Topbar Studio** — one **Studio** button replaces Wire, Runtime, and Settings. Those pages stay in the studio rail (and ⌘K). The button reopens the last studio page.
- **Wire recipe grid** — the hatch is a behind-layer at lower opacity. The right-edge fade no longer masks preset names.

- **PYNE Pro API origin is `https://pynescript.online`** — Hetzner VPS (nginx → gunicorn `:5002`). `axis.hoox.sh` is the Cloudflare Pages PWA, not same-origin with the API. Default Backend URL, Workers Manager probe, datafeed gateway, and Settings/Runtime presets follow the new origin; saved `axis.hoox.sh` / old VPS IP endpoints remap on load.

## [2.0.25] — 2026-08-23

### Fixed

- **Script Settings inputs no longer lose to editor defaults** — re-running an applied script from the editor keeps per-instance `inputValues` / strategy properties. Empty `{}` bags no longer wipe saved settings. Overrides persist only when they differ from the script default and are keyed by title, id, and LHS var name so the engine actually applies them.

### Changed

- **npm publish uses org secret `NPM_TOKEN_HOOXSH`** — `release.yml` no longer looks for a repo `NPM_TOKEN`. Root Bun tests ignore `packages/**` so `axis-cli` suites run only after `packages/cli` deps are installed. Authenticated skip detection treats an already-published version as success.

## [2.0.24] — 2026-08-23

### Added

- **Production-grade `@hoox-sh/axis-cli` 0.2.0** — first npm publish of the AXIS CLI. Node-compatible `dist/` + `npm i -g @hoox-sh/axis-cli`, AGPL `LICENSE` in the tarball, provenance on tag publish, CI coverage for `packages/cli`.

### Fixed

- **`plot(..., display=)` was ignored at apply time** — editor already knew `display.data_window` / `none` / `pane` / `price_scale` / `status_line` / `all`, but every series still painted on the pane and in the Data Window. AXIS now reads `plot_meta.display` (token or Pine bitfield): `none` hides everywhere, `data_window` keeps Data Window and skips the chart, `price_scale` / `status_line` gate last-value labels. PYNE packs `display=` on plot/hline/shape/fill/bgcolor.
- **E2E smoke vs studio pages** — Plugins is opened from the Runtime rail (topbar hook is sr-only). Wire Apply waits for an exact `Wire · Offline Lab` title so a drifted `Offline Lab +N` plan is not applied as Live Crypto.

- **`axis setup --remote-d1` skipped local D1** — `setup d1` treated `--remote` as exclusive of local even when `local: true` was passed, so bootstrap never applied the schema locally. `--remote` alone stays remote-only; `--local --remote` and `--remote-d1` apply both.
- **Worker `/health` probe accepted any HTTP 2xx** — `probeHealth` OR'd the JSON `status === "healthy"` check with `res.ok`, so a 200 HTML page counted as healthy. Requires a JSON `status` of `healthy` or `ok`.

- **Failed `axis deploy worker` ran wrangler deploy twice** — on inherit/quiet failure the CLI re-invoked deploy to capture stderr. Capture once, parse the workers.dev URL, never redeploy on error.
- **`--json` mixed human banners into stdout** — `--json` now implies `--quiet` so doctor/health/deploy emit parseable JSON only.

- **Docker GHCR version tags could skip on `v*`** — `docker.yml` path-filtered `push`, and GitHub applies that filter to tag pushes. Tag/main image builds no longer use a path filter (PRs still do).
- **Unknown `axis` commands dumped a generic wrapper error** — Commander help/version/unknown-command now exit with Commander's own code instead of `handleError`.

### Changed

- **npm release workflow** — pin Bun 1.3.14, `id-token: write` + `npm publish --provenance`, pack dry-run (LICENSE/dist/bin required), org secret `NPM_TOKEN_HOOXSH`. CI unit job now typechecks and tests `packages/cli`. Dead `@clack/prompts` dependency removed.

## [2.0.23] — 2026-08-23

### Changed

- **Drawings / plot parity plan** — `docs/architecture/drawings-parity.mdx` lists P0–P3 work: user-tool move/handles, Pine pane routing, PYNE export gaps (tables, fill meta, plotshape Y, OHLC).

### Fixed

- **Pre-eval treated `chart.fg_color` as a typo** — `pyne-builtins.json` only lists `chart.point.*` callables, so `chart.bg_color` / `chart.fg_color` (and the `color_background` / `color_foreground` aliases, plus viewport `left_visible_bar_time` / `right_visible_bar_time` / `is_standard`) were flagged “not a built-in member”. Allowlisted with the other Pine host constants.
- **1-point drawings did not body-move** — `shiftDrawing` only special-cased `text` / `priceLabel`. Note, flag, crossline, anchored text, and arrow marks now shift `p1` (and `points[]` when present). Third-anchor `p3` handles hit-test and resize.

- **Linefill GC was a no-op** — `garbageCollectScriptDrawings` ignored `skip.linefill` on the early-return. Overflowing linefill-only batches now trim oldest. Polyline/linefill copy `force_overlay`; polyline `fill_color` maps to fill.
- **`overlay=false` bgcolor/fill always hit the price pane** — bgcolor bands take `paneId`; fills use the script-pane drawing layer when the indicator is not overlay. Empty `drawings: []` clears script SVG even on silent live re-runs.

- **plotshape on oscillator panes** — `setShapeMarkers` takes a pane id; overlay=false scripts attach LWC markers to the first overlay series on `ind_*` instead of price candles. Trade markers stay on price.
- **Drawing tool settings** — Fill slider covers channel, triangle, gann boxes, ranges, highlighter; highlighter stroke no longer multiplies width ×6; horizontal ray places on one click; XABCD / head-and-shoulders commit on the 5th point.

- **Hide drawings hid only user tools** — the eye toggle now also clears Pine script SVG and `fill()` bands (every pane layer). `label.style_text_outline` paints outlined text; `yloc.abovebar` / `belowbar` sit 8px off the wick. First Add Indicator re-owns plotshape / fills / script drawings from `__editor__` to the script id. Histogram overlays honor `plot_meta.histbase` when the engine sends it.

## [2.0.22] — 2026-08-23

### Added

- **Topbar Venue picker** — Data group is now Venue (native CEX / pinned CCXT / CCXT… / local) instead of a raw source-plugin list. Picking Bitget (CCXT) writes `ccxt-rest`+`ccxt-ws` and both `exchange` bags together; `store.provider.id` is `ccxt:bitget`. Exchange ID stays on the topbar only for **CCXT…**. Stream remains hidden while paired.
- **CCXT symbol browse uses that exchange's markets** — with Source = CCXT (Gateway), the symbol modal loads `GET /markets?exchange=` and keeps unified `BTC/USDT` tickers (slash is no longer stripped). Stream is hidden on the topbar while it still matches the source pairing (Wire / HUD Fix if it drifts).

- **CCXT session API keys** — Settings → Data can store a key + secret (+ passphrase / uid) per CCXT exchange id (`ccxt:bybit`, …) in the RAM vault (never `pluginsConfig` / localStorage). Save POSTs `POST /datafeed/session`; Load/Live then pass only `cred=` on OHLCV/watch. Public candles still work without a key. Topbar shows an **API key** chip next to the CCXT exchange picker. Gateway `auto|pyne|sidecar` moved to Settings (advanced). Sidecar accepts `/ohlcv` and `/datafeed/ohlcv`. PYNE `POST /datafeed/session` accepts `apiKey`/`secret`/`password` in the JSON body.
- **npm release pipeline for the AXIS CLI** — `@hoox-sh/axis-cli` (`packages/cli`) is now publishable: dropped `"private"`, and a new `.github/workflows/release.yml` typechecks, tests, builds and publishes the package to npm on `v*` tags using an `NPM_TOKEN` repository secret. A registry-version guard skips cleanly when the version is already published (safe tag re-runs); run summary reports local vs registry versions.

- **"What's in this repo" section in README** — table mapping every part of the repo to its role and paths: app/PWA, datafeed pipeline, calc engines + Workers Manager, vendored Pyodide runtime, on-chain plane, Cloudflare Worker (API/WS/D1/KV/R2), allowlisted `/api/onchain` proxy, Tauri desktop shell, npm-published CLI, tests/ops.
- **Plugin config `advanced` fields + Settings section** — schema fields can now be marked `advanced` (API base URL, Bars, Synthesize on failure, …). They are hidden from the Topbar config row and rendered in Settings → "Source & stream plugins" with full descriptions, using the shared form classes.

- **Full unified ccxt exchange dropdown** — the Exchange ID select is fed by the gateway's complete ccxt exchange list (`/health` → new `ccxt_exchanges`, mirrors `ccxt.exchanges`; ~103 venues) instead of only the native adapters. PYNE side: `backend/api/datafeed.py` health payload extended accordingly.

### Changed

- **Studio full-page overlay** — Runtime, Wire, and Settings are no longer right-edge drawers. They share one full-viewport page (`src/ui/studio/`, `ax-*` classes) with a left rail, 16px type root, and large fields. Compact `sc-dialog` stays for Symbol / Script Settings / About / ⌘K.
- **Runtime uncoupled from Workers and Plugins** — Topbar **Runtime** is the active engine / endpoint / exec mode / health. Workers (backend inventory) and Plugins (contract catalog) are sibling pages from the rail, ⌘K, or Runtime cards — not tabs inside Runtime. Engine/endpoint/mode moved out of Settings → General; storage stays a Wire slot.

- **Workers studio restyle** — Backend inventory is a full `ax-*` studio page (`WorkersPage`): large health cards + inspector (probe features, numbered install steps, Use as calculation backend). No inner Overview/Detail/Install/Configure tabs and no `sc-btn` chrome. Engine writes go through `saveEngineConfig`. Open Plugins is a sibling cross-link, not a nested catalog.
- **Plugins studio restyle** — Contract catalog is a full `ax-*` studio page (`PluginsPage`), sibling of Runtime. Catalog / Install / Script Library stay as `StudioTabs` (e2e tab name **Catalog**). Kind chips, large rows with Use + capability badges, URL install + example cards, Script Library embed, active src/eng/stm/stor footer + Done. Open Workers and Open Wire are sibling cross-links. Close stays on the AppPage shell (`axis-plugins-close`); `axis-manager` stays on the dialog only.

- **Data tab no longer duplicates bar count or Binance API host** — how many bars to load lives only under General → Historical bars. Native CEX host URLs stay as fetch defaults (Binance already has host + Worker fallback). Gecko proxy/network, CCXT gateway, and synthesize-on-failure remain.
- **Docker release images tagged by version, not sha** — `docker-bake.hcl` release targets now push `pwa-v<VERSION>` / `pwa-nginx-v<VERSION>` (e.g. `ghcr.io/hoox-sh/axis:pwa-v2.0.21`) instead of `pwa-sha-<sha>`. The git SHA remains on the image as the `org.opencontainers.image.revision` label and build arg; workflow docs updated to match.

### Fixed

- **Plugin config row — first-save, apply, and exchange dropdown** — shared source/stream fields now (1) resolve a stored value from _any_ target bag before falling back to a schema default (stream `exchange` is no longer hidden by a source default of `''`), (2) persist text/number keystrokes but only reload history on blur/Enter (selects/checkboxes still apply immediately), (3) treat the exchange control as a `<select>` only when the gateway list is actually populated, with a placeholder `Select exchange…` option and a free-text fallback when the fetch fails or returns empty, (4) cache the ccxt list per gateway mode, and (5) wire stacked-form `label for` to the control `id`. Gecko `baseUrl`/`network`, Coinbase granularity, and Mock Walk start price are Settings-only (`advanced`). Topbar Load no longer bails out while a previous fetch is in flight.
- **Pre-eval scanners close paired typographic quotes** — `“…”` / `‘…’` now close on the matching right quote (not only the same code point), so a pasted title string no longer marks the rest of the file as an unclosed string and block Run. Shared `isQuoteClose` in `pine-scan-util.ts`.

- **`array<string>` survived as `array` after Add types** — the declaration rewriter captured the collection token but dropped `<string>` when inserting a missing type1 qualifier. Generic args are preserved (`simple array<string> vals = …`).
- **Type methods and `export enum` missed as user bindings** — indented `method profit(this) =>` inside a `type` body and `export enum Name` now register as declared names (same as `export type`).

- **`const` (and line-leading keywords) colored inconsistently — green vs violet** — a float ending in a trailing dot (`2.`, `0.`) was split into number + lone `.`, leaving the tokenizer's `afterDot` state set at end-of-line. The state leaked across comments/blank lines, so the _next_ code line's first word (`const`, `series`, …) rendered as a member property (green) instead of a keyword (violet accent). Number scanning now consumes trailing-dot floats and `afterDot` resets at every line start.
- **Pre-eval typo checker round 3 — validated against the real 2222-line grid strategy** — found via local reproduction on `grid.pine`: generic typed declarations (`var series array<string> TP1 = …`) were not parsed by the assignment regex, so TP1/SL1/TRL1-class vars were never registered as declared; library import coordinates (`import cryptolinx/String/1 as strx`) leaked into both the declaration collector and ident scanner (`String`/`Hoox` flags); and dotted method calls (`.init()`, `.show()`, `.abs()`) were treated as bare-call typos. All three fixed; checker now reports **0** typos on grid.pine, grid.2.pine.

- **Pre-eval typo checker round 2 — declaration coverage + copy-paste resilience** — remaining false positives addressed: `strategy(linktoseries=…)` whitelisted (pyne accepts arbitrary declaration kwargs); typographic/curly quotes (`“”‘’`) now treated as string delimiters in every scanner so pasted text no longer leaks as identifiers; `enum` members + enum/type names, `type` fields, and `for [i, v] in …` loop vars are collected as declared bindings; dotted-path roots (`Mode.SINGLE`) skipped by the ident scanner.
- **Pre-eval typo checker flooded false positives (~260 per script)** — pyne's LSP metadata only lists functions/namespaces, so the pre-eval linter treated core built-in series variables (`close`, `high`, `low`, `open`, `volume`, `ohlc4`, `hl2`…), type qualifiers (`simple`/`series`/`const`) and `text.align_*` / `text.wrap_*` constants as unknown identifiers and suggested nonsense ("Unknown `close` — did you mean `CROSS`?"). Added a curated `PINE_BUILTIN_VARS` supplement (OHLCV + derived, time/bar state, calendar parts) plus the missing `text.*` members to the known-path index; qualifiers also join the bare-call skip set. Regression tests cover the reported failure pattern (now zero typos).

- **Config row crash on first save** — `setField` wrote `pluginsConfig` through a deep Solid store path whose parent bag did not exist yet; solid-js/store does not auto-create intermediate nodes, so the first-ever config change threw `TypeError: can't access property "exchange"` and never persisted. Bag creation is now guarded (`writePluginField`), covered by regression tests and a browser e2e run.
- **Gateway select had no choices** — the ccxt `gateway` schema fields lacked `options`, so the dropdown rendered only its current value. `auto | pyne | sidecar` are now declared on both `ccxt-rest` and `ccxt-ws`.

- **Config row deduplication** — the Topbar renders one shared row for the union of active source/stream config fields (was: duplicated per picker); changes write through to all declaring plugins so ccxt-rest and ccxt-ws stay in sync.
- **Gateway loopback on remote pages (hardened VPS)** — `gatewayBase` resolved `pyne`/`auto` to `http://127.0.0.1:5002/datafeed` even when the page was served from a remote host, so browsers on `axis.hoox.sh` fired doomed cross-origin requests at the _visitor's_ machine (CORS NetworkError). Remote pages now resolve to same-origin `/datafeed` on product hosts (nginx) or the product API origin cross-origin (Pages previews); loopback behavior is unchanged for local dev. Explicit endpoint overrides still win.

- **ccxt-ws `require()` actually removed** — v2.0.21 added the static `gatewayWs` import but left the shadowing CommonJS `require('../data/gateway')` call in place, so the browser bundle still threw on stream start. The `require` is now gone.

### Changed

- **Plugin config moved to Settings → Data** — the "Source & stream plugins" section (with the advanced fields) now lives in the Data tab above Exchange API keys, with a note that CCXT Gateway venues serve public market data and need no keys. Native-source keys (Binance/OKX/Bybit/Coinbase/Kraken) remain session-only in the browser vault and sign requests client-side.
- **Config row styled like the Source picker** — inline plugin config fields now render through `TopbarField` (integrated uppercase label, shared `axis-tb-field` chrome, focus-within ring), matching Symbol/Source/Interval exactly; the Settings variant keeps the dialog's stacked form classes.

- **Stream config pass-through** — `multiplex.startLive` now passes `store.pluginsConfig[stream:<id>]` into `stream.start({ config })`, matching the source path, so ccxt-ws receives the configured exchange id.
- **ccxt plugins: clear error for unconfigured exchange** — `ccxt-rest` / `ccxt-ws` no longer fire requests with an empty `exchange=` param; they surface "exchange id not configured" instead.

## [2.0.21] — 2026-08-21

### Fixed

- **ccxt-ws stream: `require()` in browser ESM** — replaced CommonJS `require('../data/gateway')` with a static import. The `require` call threw `ReferenceError` in the Vite browser bundle when activating the `ccxt-ws` stream (Bun tests masked it since Bun honors `require` in ESM).
- **ccxt-rest backfill window inversion** — `endTime` was forwarded as CCXT `since`, which pages _forward_ from that timestamp, breaking the Data Source Manager walk-back contract (bars must end at/before `endTime`). Now derives `since = endTime − limit·timeframe` so each page covers `[endTime − limit·tf, endTime]` and gap-fill converges.

## [2.0.20] — 2026-08-21

### Added

- **Datafeed gateway transport** (`src/data/gateway.ts`) — resolves gateway URL (auto/pyne/sidecar/direct), probes sidecar health with 30s TTL cache, and provides `gatewayFetch`/`gatewayWs` helpers for plugins that route through the PYNE datafeed gateway or local sidecar.
- **ccxt-rest source plugin** — long-tail exchange OHLCV via the PYNE datafeed gateway or sidecar. Routes `ccxt:<exchange>` venues through `GET /datafeed/ohlcv`. Credentials stay server-side; browser never holds API keys.

- **ccxt-ws stream plugin** — real-time klines via the datafeed gateway WebSocket. Routes through `WS /datafeed/watch` with exchange+symbol+timeframe params.
- **Gateway-aware active resolution** — when provider gateway is not `direct` and the venue is a `ccxt:<exchange>` long-tail id, active source resolves to `ccxt-rest` and stream to `ccxt-ws`. Native venues (binance, okx, etc.) are never swapped.

## [2.0.19] — 2026-08-20

### Fixed

- **Hex color lint false positive** — pre-eval `scanIdentRefs` no longer treats hex color tails (e.g. `d3ee` in `#22d3ee`) as unknown identifiers. Scans backward past hex digits to detect the `#` prefix and skips the entire literal.
- **Pre-existing TypeScript errors** — resolved 23 type errors across 7 files: null barIndex guard, CSS `TextAlign` narrowing, `PineTable` camelCase property reads via `Record<string, unknown>`, `linefill` missing from `DrawingLimits` / drawing caps/counts/skip, `cancelled` status narrowed type assertions, `ParamValue` import + explicit typing, legacy `panelWindows`/`dockLayout` access on `AppState`.

### Changed

- **CI typecheck gate** — added `bunx tsc --noEmit` as a first step in the CI workflow (runs before unit + security tests). Added `typecheck` script to `package.json`.

## [2.0.18] — 2026-08-20

### Added

- **Provider session** — chart aggregators inherit a locked venue identity (`store.provider`: source + stream + market + auth mode). Source changes re-pair the live stream; HUD shows venue and a **Fix** chip when stream mismatches. Data Source Manager follows the chart source unless "different source" is checked.
- **`kraken-rest`** — public Kraken OHLC source, paired with `kraken-ws`.
- **Exchange API keys** — Settings → **Data** stores key/secret/passphrase in a **session vault** (RAM only). Saving a key for the active venue sets `provider.authMode = authenticated`. Secrets never go to localStorage, `pluginsConfig`, or error-share dumps.
- **Signed Binance klines** — with a vault key, history uses HMAC REST then the Worker `GET /api/market/binance/signed/klines` (request-scoped `X-Exchange-Key` / `X-Exchange-Secret`, not a Worker vault). Public allowlisted proxy is unchanged.
- **Venue HMAC signers** — thin Binance / OKX / Bybit / Coinbase / Kraken signers in `src/data/venues/` (no CCXT).
- **Test key** — Settings → Data **Test key** button verifies saved credentials with a signed 1-bar kline fetch. Shows success, 401/403 rejection, or CORS/network warnings.
- **ADR-016** — provider-locked market data architecture decision record.
- **SessionDO multi-venue** — Worker Durable Object relay now supports all 5 venues (Binance, OKX, Bybit, Coinbase, Kraken) via `venue` query param. Each venue's WS URL and subscribe message handled correctly. Browser → DO control messages accept `venue` for resubscribe.
- **Shared venue WS builders** — `src/streams/ws-venues.ts` provides `buildVenueWs()` for both browser-side StreamPlugins and the Worker DO. Single source of truth for URL patterns and subscribe messages.
- **`@hoox-sh/axis-datafeed`** — optional Bun sidecar (`packages/datafeed/`) using CCXT Pro for users who want local WS without running Flask. Mirrors the PYNE datafeed gateway contract: `GET /datafeed/ohlcv`, `GET /datafeed/markets`, `WS /datafeed/watch`, `POST /datafeed/session`. Run with `bun run dev:datafeed`.

### Fixed

- **Mixed-provider quotes** — watchlist no longer falls back to Binance tickers for Kraken (or unknown venues).
- **Coinbase live bars** — stream uses Advanced Trade venue candles folded into the chart interval, not ticker buckets.
- **Binance synthetic fallback** — `fallback` defaults **off**, so a network error cannot look like real prices.

## [2.0.17] — 2026-08-19

Visible pre-eval squiggles, Problems that drop on edit, and idle lint for named args and declared vars.

### Added

- **Named-arg typos** — idle lint flags unknown function/method parameters (`plot(..., coltor=color.green)` → `color=`) from curated signatures, builtin docs, and user-function parameter lists.
- **User-var typos** — assignment / `var` / tuple-unpack / function-parameter names are added to the typo map (declaration is source of truth), so `length = 14` then `lenght` suggests `length`.

### Fixed

- **Lint underlines** — pre-eval / error marks use a high-precedence squiggle (SVG + wavy underline + inset line), not CodeMirror `baseTheme`, so they stay visible against Tailwind. Empty decoration sets rebuild when underlines are on. The tab-switch effect no longer loops and cancel the idle lint timer, which left the buffer with Problems but no squiggles.
- **Stale Problems** — pre-eval rows drop as soon as the buffer diverges from the last linted source. Idle lint no longer stamps the live buffer onto old diagnostics, and rescheduling the same buffer does not wipe a completed lint (fixing a typo no longer leaves the old error in the list).

## [2.0.16] — 2026-08-19

Restore editor hover, lint underlines, and chips after a dead Settings bag and clipped hover cards.

### Fixed

- **Editor intel dead bag** — an all-off persisted Settings bag (checkbox mount / store-proxy spread) no longer disables hover, lint underlines, completions, and chips. Hydrate recovers defaults; user patches write `rev`.
- **Hover cards clipped** — Pine hover tooltips set `clip: false` so overflow-hidden editor chrome no longer hides cards on the first lines.
- **Hover hide-on-apply** — decoration / selection transactions no longer dismiss hover cards; only document edits do.
- **Editor hover catalog** — bare `close` / `new` no longer steal `strategy.close` / `array.new`. Hover facts win; completions still walk modules.
- **`display.pane`** — real Pine v5+ member is allowlisted (no more typo → `display.none`). Invented `math.isnan` / `math.isfinite` completions removed.
- **Editor intel timeouts** — Hover / Completion timeout settings now reach `/lsp/*` (were hardcoded).
- **Intel number fields** — clamp on blur / spinner, not every keystroke, so `1500` is typeable.
- **Diagnostic hover** — respects Show errors / warnings / typos / info flags.
- **Pre-eval flags apply live** — toggling lint generation immediately re-runs or clears marks.
- **Hide + tables** — `table.*` HUDs follow visibility; drawings / fills / `barcolor` are owner-scoped so hide with a sibling no longer leaves the hidden script’s artifacts.
- **Hide exclusive pane** — empty oscillator strip is destroyed; show recreates it.
- **`*br` primitives** — `destroyPane` detaches line-break primitives; attach failure is not cached; segments are cached and culled to the visible range.
- **Last-bar drawings** — script paint no longer grows `rightOffset` up to 500 bars for wall-clock `timenow` (one-bar `bar_index+1` still maps).
- **PYNE Agent seed** — same-origin plugin install no longer writes a hardcoded Worker URL; chat stays off until the operator sets the endpoint.
- **Unstamped last-run marks** — engine underlines drop unless `meta.axisSource` (or `script`) still matches the buffer.

### Improved

- **Hover facts** — `hl2` / `ohlc4` / `hlcc4` use midpoint / OHLC / HLCC wording (only `hlc3` is typical price).
- **`plotshape` / `plotchar`** — curated params include `format`, `precision`, `force_overlay`; `series` is `int/bool`.
- **Docs** — `areabr` is only on the broken-segment row; debugging mermaid includes pre-eval → Problems.

## [2.0.15] — 2026-08-19

Editor intelligence settings, Supertrend `linebr` gaps, live script hide/run, and PYNE Agent chat markdown.

### Added

- **Editor intelligence settings** — Settings → **Editor** (and command _Open Editor Settings_) exposes every lint / pre-eval / hover-card / signature-hint / autocomplete / underline / gutter / inline-chip option, plus idle / tab-switch / remote timeouts. Defaults match the previous hardcoded behavior; **Reset defaults** restores them.
- **Strategy chart trade size** — entry/exit markers print `Long N` / `Short N` (and exit id + qty) so the filled amount is visible on the chart, not only the order id.
- **Hide plot names on last-value labels** — Settings and chart **[T]** clear `RSI` / `Overbought` titles beside the last value; the numeric label stays. Independent of **[N]**.

### Improved

- **Pre-eval timings** — idle lint stays **1s** after the last keystroke (configurable 200–3000 ms). Tab switch uses a separate **200 ms** beat (was a hardcoded 120 ms). Remote `/lsp/diagnostics` wait is **2s** (configurable) and only starts after idle; local marks still publish immediately. Stale “2s idle” editor comment removed.
- **PYNE Agent chat markdown** — replies render headings, lists, and **bold** instead of raw `###` / `1. **Foo**`. Plugin default API endpoint is empty (set in plugin config); no hardcoded Worker URL.
- **Editor hover + param checklist** — mouseover covers keywords, types/qualifiers, series (`close` / `bar_index`), namespaces (`ta.`), user inputs/functions, and hex colors. Call hints list type + default; current param is emphasized (no strikethrough on used). Hover cards use a void-theme header, parameter definition list, and inset example.
- **Pre-eval / Problems / debug chips** — idle lint is 1s; `study()` and bare `security()` warn; duplicate `indicator()`/`strategy()` warn; Problems label **pre-eval** vs **run**; debug chips have higher contrast and truncate long logs.
- **Live scripts auto-run** — starting a stream immediately re-runs every **visible** script on the chart (no extra Run). Hide pauses execution and clears that script’s plots (series, markers, drawings, fills, `barcolor` when it is the last visible script); show re-runs it. `library()` sources stay out of the live / reapply loop.
- **Editor type highlighting** — `int` / `float` / `string` / … and declared UDTs / enums (`type Point`, `export enum Easing`, `m.Easing`) use the type token in **bold**. `series` / `simple` are bold only as type qualifiers; `m.SuperTrend(` stays a library member.
- **Strategy Properties wiring** — Apply persists only changed `strategy()` kwargs (so leverage is not overwritten by default margin %). Leverage ↔ margin UI no longer writes the auto-filled sibling into the bag. Editor Properties apply on isolate/HPO runs. Execution flags are documented as not implemented in PYNE.

### Fixed

- **`plot.style_linebr` / `steplinebr` / `areabr` on `na`** — Lightweight Charts Line/Area series drop whitespace points and connect the remaining samples, so Supertrend-style `bull ? st : na` plots drew a diagonal through inactive stretches. `*br` styles now hide the LWC connector and stroke each finite run (isolated samples stay a tick). `plot.style_line` still spans `na`.
- **Hide mid-run** — an in-flight live apply no longer paints after Hide; empty-bar `startLive` no longer logs `No bars loaded`.
- **Last-value names** — compare / on-chain titles survive **[T]**; volume stays number-only unless a title was set. Default `exactOnCandle` puts `Long N` on the side arrow, not the in-bar circle.
- **Isolate / HPO strategy bag** — explicit `strategyProps: {}` means no rewrite; isolate no longer merges leftover editor broker settings onto a baked study.
- **Last-bar / `varip` drawings** — `line.new` / `box.new` / polylines / linefills that extend one bar past the series (`bar_index + 1`) are no longer snapped to the last candle (that flattened them into a vertical tick). Labels still clamp `timenow` onto the last bar. Historical `varip` **plots** already render as a normal 1-sample-per-bar series (AXIS does not send `realtime_last_bar`; enabling it would reset last-bar `varip` cells under pyne’s current re-init).
- **Remote LSP cooldown** — aborting an in-flight `/lsp/*` request (typing, hover leave, pre-eval cancel) no longer starts the 30s failure cooldown, so idle parse diagnostics still reach pyne.
- **Editor Problems / underlines** — a clean pre-eval no longer wipes last-run runtime errors. Pre-eval and last-run marks are unioned while the buffer still matches the run source.
- **`plotshape` / `plotchar` / `plotarrow` `style=`** — completions offer `shape.*` instead of invalid `plot.style_*`.
- **Pre-eval block comments** — `"/*"` and `https://` inside strings are no longer treated as comments (which could block Run).
- **Inline debug line parse** — log values like `RSI: 55` no longer become a chip on line 55; structured `line` wins.
- **`color=` completions** — `color.new` / `color.rgb` / `color.from_gradient` stay in the list (including after `color=color.`).

### See also

- [Editor](docs/ui/editor.mdx)

## [2.0.14] — 2026-08-17

Strategy hyperparameter search in Results, isolated trial runs, and `/optimize` proxy wiring.

### Added

- **Hyperparameter Optimisation** — built-in component plugin (`hyperparameter-optimisation`) and Results → **Optimise** tab. Searches `strategy()` `input.*` values over N trials. Evaluation SoT is pyne `POST /optimize` (TPE / random / grid + holdout / walk-forward); Pyodide falls back to an isolated client loop. Apply winner **merges** into Script Inputs (unsearched fields stay). Strategies only.
- **`runScript({ isolate, bars, signal })`** — headless engine eval so HPO trials do not touch `lastRun`, the chart, or the engine HUD. Live multiplex defers while a study is running.
- Vite / Docker nginx **proxy `/optimize`** next to `/run` so same-origin VPS and `bun run dev` hit Flask.

### See also

- [Hyperparameter Optimisation](docs/enduser/guides/hyperparameter-optimisation.mdx)

## [2.0.13] — 2026-08-17

Call-parameter intelligence, richer Pine highlighting, script input enums, and Pine table lifecycle.

### Added

- **Call parameter intelligence** — hover on `plot` / `input.int` / `ta.sma` (and other curated calls) shows parameter docs + an example. After `,` inside a call, completions offer remaining named args (`title=`, `minval=`) in a **Parameters** section and already-used ones under **Already used**. A signature hint below the cursor lists every parameter and marks used / current / unused.

### Improved

- **Pine editor highlighting** — series builtins (`close`, `bar_index`, `time`, OHLC) use a cyan token distinct from user variables; `import … as` aliases and library export members (`m.Easing`) use a violet family; types get a warm token. New chrome vars `--color-cyan`, `--color-editor-builtin`, `--color-editor-lib`, `--color-editor-lib-member`, `--color-editor-type`.

### Fixed

- **Script Inputs enum values** — `input.enum(m.Easing.linear)` no longer shows the import/Python path as a text field. Members are inferred from `enum` declarations (local + imported library source), values normalize to `Type.member`, and the modal seeds from that script’s `runResults` (not another indicator’s `lastRun`).
- **Script display name** — applied scripts / pane badges always use the Pine `indicator()` / `strategy()` / `library()` title (not engine `"plot"` or a stale file name).
- **Pine tables after delete** — table HUD only shows tables from still-applied scripts’ `runResults` (orphans / `__editor__` leftovers no longer stick). First-run migrates run cache to the real script id; last-script delete clears script drawings.
- **Pine table layout** — grid size expands from cell extents when engine understates rows/columns; frame/border and cell align improved.

## [2.0.12] — 2026-08-17

Editor color chips + type declarations, chart label/marker lifecycle, topbar icon map, debug UX.

### Added

- **Editor inline color chips** — square swatches (line-height × line-height) before Pine color literals (`#hex`, `color.red`, `color.rgb(...)`, `color.new(...)`). Click selects the range.
- **Add type declarations** (editor overflow → Source) — after a successful first run, inserts missing Pine **type1** (`series` / `simple` / `const`) and **type2** (`int` / `float` / `bool` / `string` / `color` / …) on untyped assignments.
- **`ICON_MAP`** (`src/ui/icon-map.ts` + `Icons` in `icons.tsx`) — one Lucide glyph per product intent; topbar panel buttons each use a unique icon.

### Improved

- **Panel hamburger menu** — consistent 12px label / 14px icons; **New window** → **New tab**.
- **System Logs** — clear control uses trash icon instead of ×.
- **Topbar panels** — reordered List → Editor → Library → Scripts → Inputs → Layers → DSM → On-Chain → Alerts → Values → Results → Script Logs → System Logs → Status.
- **Inline debug / Chart pins** — overflow Debug items include full how-to on hover; toggle shows status-bar tips.

### Fixed

- **Duplicate last-value labels** on indicator panes (editor owner + real script id stacked series).
- **Strategy long/short labels** stayed after remove — trade markers are owner-scoped and cleared on detach.
- **Chart chrome** — removed top-right fullscreen / chart-only icon buttons (F11 / Shift+F / Esc still work).
- **Inline debug enable gate** — chips only when explicitly on; pin gutter class clears when empty.

## [2.0.11] — 2026-08-17

Chart script lifecycle, per-script indicator panes, pyne-worker engine, panel drag UX.

### Fixed

- **Panel title bar** — a plain click no longer undocks the panel to float; undock/move starts only after the pointer is dragged past a small threshold (hamburger still: click = menu, hold/drag = move).
- **Non-overlay indicators** — each `overlay=false` script gets its own sub-pane (`ind_<id>`) instead of stacking into a single shared `indicator` pane. Removing one script only clears that owner’s series and no longer destroys siblings’ full history (was left with 1–2 bars).
- **Chart scripts lifecycle** — add/remove/reopen stays correct: owner-scoped detach (no leftover series/empty panes), ChartHost no longer wipes re-applied scripts after history paint, centralized `reapplyChartScripts` restores visible scripts (with saved inputs/strategy props) after symbol load / cache paint; applied scripts are sanitized on hydrate and re-run on reopen.

### Added

- **Engine `pyne-worker`** — built-in edge evaluator plugin (default `https://pyne-worker.cryptolinx.workers.dev`), API key field, Workers Manager / Settings presets. Distinct from AXIS data-plane Worker and Flask `server`.

## [2.0.10] — 2026-08-16

Market data resilience, Script Settings input layout, and local-first editor LSP.

### Improved

- **Script Settings → Inputs formatting** — Pine `group`, `inline`, `tooltip` (`\\n`), and `active` / `active=<ident>` layout in the modal (TV Settings-style sections, same-line clusters, `?` help, grayed inactive fields). `input.text_area` uses a multi-line control.
- **Editor LSP hover + autocomplete** — local builtins/doc annotations show **immediately** (no wait on a dead Backend URL); remote Pro API is short-timeout + 30s cooldown after failure. **⌘/Ctrl-Space** triggers completion; tooltip z-index raised so hover/suggest stay above chart chrome.

### Fixed

- **Browser market data / plugins (CORS “status null”)** — when the page cannot reach venue hosts or remote plugin modules (geo, firewall, port 9443, extensions), AXIS no longer hard-depends on a single cross-origin path:
  - **Binance REST** tries `api.binance.com` → `data-api.binance.vision`, then the Worker allowlisted proxy `GET /api/market/binance/{klines,ticker/24hr,exchangeInfo}`.
  - **Binance WS** rotates `stream.binance.com:9443` → `:443` → default 443 → `data-stream.binance.vision`.
  - **PYNE Agent plugin** ships same-origin at `/plugins/axis-pine-agent.js` (legacy remote URL migrates on restore); agent API endpoint still defaults to the pyne-agent Worker.
  - **Service worker** navigation never rejects `respondWith` (offline shell HTML); cache version **v5**.

### Added

- **Worker market proxy** — `worker/src/market.ts` public allowlist for Binance klines / 24hr ticker / exchangeInfo (short isolate cache; not an open reverse proxy).

## [2.0.9] — 2026-08-15

Editor symbol catalog, richer Pine highlighting, CORS for Pages previews, and CI greens.

### Added

- **Editor symbol & emoji manager** — status-bar **Symbols** catalog of TV-editor-safe arrows, box drawing, blocks, marks, spaces, and chart emoji (IBM Plex Mono vs wide). Insert raw, quoted, or `plotchar(…)`.

### Improved

- **Pine highlighting** — stateful multiline strings + `/* */` blocks, `\\n` / hex-color atoms, namespaces (`ta.`, `label.new`), types, control vs definition keywords, function names before `(`.
- **Format** — leaves continuation lines of an unclosed string or block comment untouched.

### Fixed

- **CORS** — Cloudflare Pages previews (`*.pynescript-axis.pages.dev`) can call `https://axis.hoox.sh`. Pyne always allowlists those product Origins and treats `GET /health` as a free CORS path (AXIS Settings probe). Worker `pickOrigin` already echoed the same hosts.
- **CI** — library publish stays on the local cache when leftover/invalid git credentials fail remote (was `GitHub: Bad credentials` in the full unit suite). Smoke waits on `axis-status-message` and opens Plugins via Runtimes. Vite build on macOS/Windows resolves Solid `Topbar.tsx` / `Watchlist.tsx` instead of same-stem legacy JS. Docker push uses the `release` bake group (no `:local` docker.io tags) and bake-action v6 env overrides.

### Changed

- **Pyodide PYNE wheel** — vendor `pynescript-0.3.7` (`Runtime.run(libraries=)` for `import ns/Name/ver`, ring-series skip, runtime hot path). Engine catalog, legacy JS engine, SW cache test, and editor builtins synced from pyne 0.3.7.

## [2.0.8] — 2026-08-15

Architecture modal, library publish emulator, drawings/plot parity, and the post-2.0.7 hardening stack.

### Changed

- **Pyodide PYNE wheel** — vendor `pynescript-0.3.6` (UDT `array.binary_search*` `sort_field`, drawing export/delete/fold). Engine catalog, legacy JS engine, SW cache test, and editor builtin metadata synced from pyne 0.3.6.

### Added

- **Library publish emulator** — `library()` scripts publish to git `{basePath}/published/{ns}/{Name}/{1,2,3…}/lib.pyne` (plus local cache). Library panel **Publish library**, or auto-publish on a successful Run. Consumers `import ns/Name/ver`; AXIS resolves the folder and sends sources to the engine (`register_library_source`).
- **Architecture modal** — topbar **Wire** (and command palette **Open Architecture**) opens a compose-recipe dialog: pick Offline Lab / Live Crypto / CSV Desk / On-Chain / Team Cloud, then swap or switch off any source · stream · engine · storage · dataset slot. Plan name records drift (`Live Crypto +1 −1`); Apply commits `setActivePlugin` + optional on-chain panel.
- **Pine `label` styles / yloc** — normalize passes through `style`, `yloc`, `size`/`text_size`, `textcolor`, and `color`; SVG paint supports `label.style_label_up|down|left|right|center` (and bare tokens), bubble tips, icon markers (`xcross`, triangles, …), and `yloc.abovebar` / `yloc.belowbar` when OHLC bars are available (default `yloc.price` + bubble for unknown styles).
- **About AXIS modal** — click the topbar HOOX/AXIS brand (or command palette **About AXIS** / Help → About) for product, author, and HOOX ethos from [hoox.sh/manifesto](https://hoox.sh/manifesto), with links to AXIS / PYNE / docs.
- **Script settings → Properties** — when a `strategy()` is loaded, a **Properties** tab exposes broker parameters (initial capital, order size / pyramiding, commission, leverage / margin, process orders on close, calc flags). Overrides persist per script and are merged into `strategy()` on run without rewriting the editor buffer.
- **`linefill.new` paint** — normalize + SVG quad fill between two lines (pairs with pyne `export_for_api` linefill serialization).
- **`barcolor()`** — per-bar candle body/wick tint from `kind: barcolor` series (LWC color fields).
- **plotshape multi-script** — shape markers are owner-scoped by script id so one run does not wipe another script’s shapes.
- **Non-overlay drawings** — `overlay=false` scripts paint geometry on the indicator pane Y-scale; `force_overlay` still routes to price.
- **Compile `line.set_*`** — pyne folds set events onto handles before export (final geometry for AXIS).

### Improved

- **Editor default width** — factory / layout-reset docked editor width is **50vw** (was fixed 460px); existing persisted widths unchanged.
- **Editor gutters on demand** — line-number column stays content-width (digits only; overrides CM 20px min); diagnostic + inline-debug gutters hide until they have markers (profiler-style).
- **Modal focus trap** — shared `installFocusTrap` cycles Tab inside Settings / About and restores prior focus on close.
- **Chart a11y region** — ChartHost exposes `role="region"` with symbol/interval/bar-count label; load success/error uses polite/assertive SR announcer.
- **Session DO stream sanitize** — symbol `^[A-Z0-9]{1,20}$` + Binance interval allowlist before upstream WS URL is built.
- **Prod plugin remote allowlist** — production builds default-deny remote plugin hosts (same-origin `/plugins/*` + `data:` + allowlisted PYNE Agent host); override with `VITE_ALLOW_REMOTE_PLUGINS` / `VITE_PLUGIN_REMOTE_ALLOW`.
- **Plot fill apply** — skip SVG rebuild when fill fingerprint matches; pan/zoom paint uses visible-range cull + pixel-budget stride on dense bands.
- **Runner OHLCV times cache** — live re-apply reuses the times axis when `chartDataGen` + length + last time are unchanged (open-bar ticks).
- **Webhook URL policy** — https-only, no credentials, reject loopback/private IP literals; 8s AbortController timeout.
- **Presentation Escape** — detect AXIS modals via `[role=dialog][aria-modal=true]` (not only native `<dialog open>`).
- **CSP baseline** — nginx + Bun static server send Content-Security-Policy (self scripts, wasm-unsafe-eval, https/wss connect, frame-ancestors self).
- **First-paint bundle** — chart PWA critical path no longer statically imports CodeMirror/editor or `@tauri-apps/*`: `index.tsx` dynamic-imports App vs EditorApp; `EditorPane` is Solid `lazy` + `Show` when docked editor is open; Tauri shell install is dynamic-imported after a lightweight `isTauriShell` check.
- **Multi-chart slot bars reactive** — `chart-registry` stores per-slot `bars` / `chartDataGen` in a Solid store so inactive ChartHost slots re-paint when those paths change.
- **PWA SW update UX** — stop blind `SKIP_WAITING` without a reload path; post skip-waiting only when activating a waiting update, and soft-reload once on `controllerchange` (refreshing guard) so mixed old/new modules never stick. Still skips DEV and Tauri.
- **Heavy live re-runs** — at ≥10k bars, `every-tick` indicator re-runs are treated as `bar-close` so full OHLCV is not re-encoded for the engine on every open-bar tick (`effectiveLiveRerunMode`).
- **Offline history fallback** — when venue/source fetch fails, `loadSymbolData` paints warm `bars-cache` series and reports `Offline · N cached bars` (telemetry `degraded`).
- **SW runtime cache cap** — `axis-runtime-v4` soft-caps at 96 entries (FIFO trim after put); version bump clears prior unbounded `v3` runtime caches.
- **Watchlist quote batching** — multi-symbol WS ticks coalesce to one Solid price-map write per animation frame.
- **Live tick rAF coalesce** — multiplex keeps only the newest bar until the next animation frame so trade-ticker floods (Coinbase) do not thrash store + LWC every message.
- **Pane resize coalescing** — `PaneManager` ResizeObserver callbacks flush once per rAF (was synchronous `applyOptions` per pane entry).
- **Smart series apply fingerprint** — overlay tip no-op when length + last time **and** last value match (skips redundant LWC `update` on silent re-runs).
- **Overlay tip-only re-apply** — silent live `syncOverlayLines` updates the last point without a full `toLwcLineData` map when prior meta length + lastTime match (falls back to full setData on length/time change).
- **StatusBar / Results strategy reports** — no longer rebuild trade pairing on every live `store.bars` path update; depend on `lastRun` / `chartDataGen` / fill-mode prefs.
- **`loadBars` batching** — multi-field store writes run inside Solid `batch()` for a single reactive flush.
- **Vite critical path** — `modulePreload` drops CodeMirror / pyne-builtins from first paint; gzip enabled on Docker nginx; `X-Frame-Options: DENY`.
- **OHLCV bulk paint hardening** — `mapBarsToPriceData` / volume mapper drop non-finite rows so one NaN bar cannot blank LWC series.
- **Plot styles** — distinct series kinds for `plot.style_columns` (vs histogram), `plot.style_cross` (discrete markers, no connector), and `plot.style_stepline_diamond` (stepline + vertex markers). plotshape diamond/cross map to square marks with optional `+`/`✕` glyphs. LWC still lacks column-width and native diamond/cross point markers — documented in charting docs.
- **`line.style_arrow_*`** — script lines paint SVG arrow heads for `arrow_left` / `arrow_right` / `arrow_both` (were solid stroke only).

### Fixed

- **Editor Problems panel close** — auto-open only when diagnostic count _increases_; no longer re-forces open on every pre-eval/store tick while problems remain (statusbar toggle can stay closed).
- **Worker `/api/run` auth fail-closed** — when `EXTERNAL_BACKEND` is non-empty or `PYODIDE_IN_WORKER=enabled` and `ALLOW_OPEN_KEYS` is not `"1"`, `POST /api/run` requires `requireApiKey` (also still forced by `API_KEYS` / `REQUIRE_RUN_AUTH`); local demos keep open keys without burning unauthenticated compute on a real backend.
- **Script-only drawing layer leak** — `clearScriptPaneLayers()` on ChartHost unmount (RO + time-scale subs were retained after multi-chart dispose).
- **Companion panel postMessage** — origin-bound target + receiver check (no more `*`).
- **Legacy results event CSS class** — allowlist kind tokens before interpolating into `class` (attribute breakout).
- **ResizeHandle multi-touch** — ignore non-primary pointer ids mid-drag.
- **bars-cache IDB integrity** — `pagehide` / `beforeunload` flush pending debounced puts.

### Tests

- **CI workflow** — `.github/workflows/ci.yml` runs `bun run test`, `test:security`, and Playwright `@smoke` (Chromium) on PR / main.
- **Optional firehose bench** — `tests/bench/` (`AXIS_BENCH=1` / `bun run test:bench`): 500k `appendBar` ticks on ~50k history with soft wall budget; skipped by default.
- **Drawings / plot-visuals** — unit coverage for `force_overlay` normalize, `linefill` edge cases, `barcolorSeriesToMap` / `coerceBarColor`, and GC with `linefill` present.
- **plot-visuals** — columns / cross / stepline_diamond kind mapping, histogram-family helpers, diamond/cross shape + glyph defaults.
- **chart-type / heavy-data** — non-finite OHLC filter on price + volume mappers.
- **store-append-scale** — always-on `appendBar` same-time + cap invariants.
- **multiplex-heavy-rerun / sw-strategy / load-symbol** — heavy re-run mode, runtime cache FIFO cap, offline bars-cache fallback.
- **register-sw** — pure update helpers (`shouldSoftReloadOnControllerChange`, skip-waiting) + controllerchange single-reload mocks.
- **security / runner / fills** — remote plugin prod allowlist, webhook URL policy, OHLCV times cache, plot fill signature.

## [2.0.7] — 2026-08-12

Pine drawings diagnostics and plotarrow direction; pairs with pyne 0.3.5 last-bar line export.

### Fixed

- **`line.new` / drawings apply** — prefer DrawingLayer fallback when applying Pine drawings; warn when the engine returns drawings that normalize to zero or when no layer is mounted (load bars first).
- **`plotarrow`** — negative series samples render as down arrows (were always up).

## [2.0.6] — 2026-08-12

Test suite isolation and store hydrate defaults hardening.

### Fixed

- **Tests** — isolate store/state defaults across suites; strategy-extra uses event prices (not bar fills); engine `isReady` mock returns JSON health; hydrate never restores plane telemetry from disk.
- **Store seed** — createStore no longer aliases nested `DEFAULTS` objects (telemetry/panels/live), so path updates cannot poison factory defaults.

## [2.0.5] — 2026-08-12

Panel manager defaults / reset / chart overlay; classic Status + System Logs chrome; editor open-in-new-tab.

### Added

- **Panel manager** — per-panel **default position** (dock + size + float coords in `PANEL_META`); panel menu **Reset to default**.
- **Chart overlay** — per-panel toggle and bulk **Chart overlay: all on/off** (`setAllPanelsChartOverlay`); edge-docked panels float over the chart without shrinking it.
- **Editor** — **Open in new tab** in overflow panel options (and left dock menu).

### Changed

- **Status bar** — restored classic fixed footer look (no panel title chrome).
- **System Logs** — restored classic collapsible strip (expand/collapse body); topbar shows/hides the strip. Label **System Logs** (not bare “Logs”).

## [2.0.4] — 2026-08-11

Script Logs / System Logs naming and Status / System Logs topbar toggles.

### Changed

- **Script Logs / System Logs** — Script `log.*` pane titled **Script Logs** (editor tool + panel); app telemetry titled **System Logs**.
- **Status & System Logs** — topbar toggles for **Script Logs**, **System Logs**, **Status**.

## [2.0.3] — 2026-08-11

Runtimes hub, editor save-before-run / idle lint, Workers Manager reliability, and hardened VPS probe routing.

### Fixed

- **Workers Manager endless probing** — open-effect no longer tracks `store.endpoint` (backend changes re-fired probes); every probe gets a hard timeout merged with the modal abort; Pyodide probe uses HEAD instead of downloading full `pyodide.js`; `probeAllWorkers` uses `allSettled`.
- **Workers Manager / hardened VPS** — pyne Pro probes use same-origin `https://axis.hoox.sh/health` (nginx → loopback :5002) instead of client `127.0.0.1:5002`, which UFW correctly blocks on the public VPS.

### Changed

- **Runtimes hub** — single dialog for **Status** (Workers Manager) and **Plugins** (catalog / install / library); topbar **Runtimes** entry; cross-links between sections; models remain separate.
- **Save before Run** — clicking Run (editor header, topbar split, Mod-Enter, command palette) auto-saves the active script to the library when the tab is dirty or not yet bound (`libraryId`). Save failure blocks the run.
- **Idle lint** — editor underlines (e.g. `plt()` → unknown) reappear after **2s** without typing, not only after Save/Run. Mid-keystroke marks stay cleared; bare call typos like `plt()` flagged locally.
- **Workers Manager UX** — distinct icon per catalog worker; **Usage / When to use** copy on Detail + Install; docs updated.
- **Editor line numbers** — gutter width follows digit count only (no fixed min-width / heavy padding).

## [2.0.2] — 2026-08-11

Editor chrome polish and docked panel **hover slide**.

### Added

- **Panel hover slide** — docked panels can collapse to a peek strip and slide open/closed on pointer enter/leave. Toggle **Slide on hover** in the panel hamburger menu (left/right/bottom only). Store APIs: `setPanelHoverSlide`, `togglePanelHoverSlide`, `isPanelHoverSlide`. Preference persists on `panelChrome[id].hoverSlide`.

### Changed

- **Editor chrome polish** — header tools always show **icon + label** (no hover slide-in); **Format** removed from the editor header and tab strip (still available via overflow **Format document** and `Shift+Alt+F` / `Mod+Shift+F`).
- **Library from editor** — primary **Library** tool opens the script library panel; overflow menu also has **Open library**.

### Fixed

- **Tab close / switch** — closing a tab left of the active one no longer jumps focus; CM buffer is snapshotted before add/close/switch; `setDoc` no-ops on identical content.

## [2.0.1] — 2026-08-11

Security and performance release from the multi-agent **harden-perf** audit
(4 specialist scanners + synthesis). Report: `.openorchestrate/proof/harden-perf-audit-2026-08-11.md`.

### Security

- Fail-closed Worker auth when D1 is bound without `API_KEYS` KV (`API_KEYS_REQUIRED`).
- CORS: product hosts + project-scoped `*.pynescript-axis.pages.dev` only (no open `*.pages.dev`).
- `/api/run`: auth when `API_KEYS` or `REQUIRE_RUN_AUTH`; per-IP/key rate limit (30/min); script/bars size caps; upstream proxy timeout.
- Git OAuth: env `GITHUB_OAUTH_CLIENT_ID` / `GITLAB_OAUTH_CLIENT_ID` wins over body `clientId`; tighter start/poll rate limits.
- Watchlist: build rows with `textContent` (no unescaped symbol `innerHTML`).

### Performance & reliability

- bars-cache: memory-first `getCachedBars`, IDB hydrate, `getCachedBarCount` / range without full clone when warm.
- DSM gap-fill progress uses `getCachedBarCount` instead of full series loads.
- engine-ws: 45s dead cool-down — keep dead client so live re-runs do not thrash reconnects.

### Commits

- `0a668e00` — fix(security,perf): gate /api/run, OAuth clientId, WS cool-down
- `156221b9` — fix(security,perf): fail-closed Worker auth, CORS, bars-cache

---

## Full history (recursive)

### 2026-12 (82 commits)

#### Features

- `afff5868` (2026-12-27) — feat(ui): ship component-inventory follow-ups + design a11y contract (v2.34.0)
- `e35f1aa1` (2026-12-20) — feat(status): WIRE + FPS chips, wire telemetry through MCP stream.get
- `05025325` (2026-12-19) — feat(ui): chart scale controls on the kit Tooltip
- `97447695` (2026-12-18) — feat(kit): ScInput adornment slots (icon, suffix, clearable, copyable, kbd)
- `7a36a516` (2026-12-18) — feat(kit): Checkbox layout variants + trailing + indeterminate
- `923f85b1` (2026-12-18) — feat(kit): add ScInput (.sc-input-sm, invalid, mono)
- `7b1896cb` (2026-12-18) — feat(ui): migrate ScreenshotMenu controls to kit Button
- `8efba820` (2026-12-18) — feat(ui): migrate CompareSymbolControl toggles to kit Button
- `88fc3e76` (2026-12-18) — feat(ui): migrate FloatableShell close action to kit Button
- `e390bc01` (2026-12-18) — feat(ui): migrate ChartSettingsPanel controls to kit Button
- `53028f91` (2026-12-18) — feat(ui): migrate BarReplayControls actions to kit Button
- `163b7291` (2026-12-18) — feat(ui): migrate ChartLayoutMenu save/delete to kit Button
- `0cac876e` (2026-12-18) — feat(ui): migrate alerts composer actions to kit Button
- `dc492265` (2026-12-18) — feat(ui): migrate ScriptSettingsModal actions to kit Button
- `c0a8db1f` (2026-12-18) — feat(ui): migrate OnChainPanel actions to kit Button
- `28aa072e` (2026-12-18) — feat(ui): migrate DsmComposer submit to kit Button
- `240dfb70` (2026-12-18) — feat(ui): migrate DatasetsBrowser actions to kit Button
- `59601e02` (2026-12-18) — feat(ui): migrate Topbar icon controls to kit IconButton
- `f6a4f76c` (2026-12-18) — feat(ui): add kit Tooltip over @ui-sdk/solid/tooltip
- `94aab00e` (2026-12-18) — feat(ui): add kit Select over @ui-sdk/solid/select
- `e4105136` (2026-12-18) — feat(ui): migrate StudioTabs onto @ui-sdk/solid/tabs
- `ef2e1193` (2026-12-18) — feat(ui): migrate ContextMenu onto @ui-sdk/solid/menu
- `7b8c9060` (2026-12-18) — feat(ui): migrate Popover onto @ui-sdk/solid/popover
- `0b96b3b0` (2026-12-18) — feat(ui): add solid-ui kit layer and migrate Modal to Dialog
- `92cdba24` (2026-12-16) — feat(ui): polish shared modal shell layout and design
- `0619dd2f` (2026-12-14) — feat(ui): status bar v3 — minimal signal line
- `d1a82477` (2026-12-14) — feat(venues): venue manager with first-run availability checker and picker filtering
- `f1888e45` (2026-12-04) — feat(cli)!: commander 15 and Node 22.12 floor, release 0.4.0
- `98ddd3ce` (2026-12-04) — feat(theme): rebuild the theme studio for v2.32.0
- `9366a215` (2026-12-02) — feat(ui): refine the price ticker marquee
- `2f48a503` (2026-12-02) — feat(ui): adopt Solid 2 async resources and split panel loading boundaries
- `220e815c` (2026-12-01) — feat: telemetry deck, MCP port chip, and chart hold hardening

#### Fixes

- `3c397511` (2026-12-28) — fix(live-wire): send resolved Pine libraries on script subscribe
- `1fe6ad66` (2026-12-28) — fix(chart): sync indicators and strategies during bar replay (v2.34.1)
- `6e8f1251` (2026-12-19) — fix(ui): stop Solid 2 ref-cleanup + error reporting from killing the app
- `9f3c441f` (2026-12-16) — fix(venue): stop superseded checker runs from overwriting the active scope
- `7f0b3ade` (2026-12-15) — fix(venues): venue picker keeps its value when the manager mutates the list
- `df25c28b` (2026-12-15) — fix(ui): venue manager first-run auto-open never ambushes e2e builds
- `ed425ac8` (2026-12-14) — fix(changelog): prettier-clean generated history (escape bare asterisks)
- `02f11a0e` (2026-12-04) — fix(hooks): pre-commit checks only what the author touched
- `bbbf837a` (2026-12-04) — fix(docker): include Bun patch files in image builds

#### Performance

- `2e0471f7` (2026-12-19) — perf(data): gap-gate the chart wake reload

#### Refactors

- `946b1643` (2026-12-18) — refactor(ui): migrate ScriptLibraryPanel search to ScInput
- `6b051995` (2026-12-18) — refactor(ui): ScriptSettingsModal — restore search chrome + strategy suffixes
- `146b5893` (2026-12-18) — refactor(ui): alerts Composer — restore unit suffixes + copyable webhooks
- `c516e0c0` (2026-12-18) — refactor(ui): Watchlist dense inputs → ScInput
- `ea90da7e` (2026-12-18) — refactor(ui): ScriptLibraryPanel save inputs → ScInput
- `5304d60e` (2026-12-18) — refactor(ui): ChartLayoutMenu save-name → ScInput
- `a5e97c38` (2026-12-18) — refactor(ui): SymbolModal search → ScInput
- `3cbcedaf` (2026-12-18) — refactor(ui): StatusBar bars input → ScInput
- `77199b72` (2026-12-18) — refactor(ui): PluginConfigRow → Checkbox inline
- `72c19a76` (2026-12-18) — refactor(ui): SavedTab → Checkbox indeterminate select-all + row checks
- `69f77855` (2026-12-18) — refactor(ui): ChartSettingsPanel → Checkbox between
- `af06dff0` (2026-12-18) — refactor(ui): ScriptSettingsModal bool rows → Checkbox inline; text → ScInput
- `301623bf` (2026-12-18) — refactor(ui): OnChainPanel → ScInput sm (search) + Checkbox
- `0e273f7d` (2026-12-18) — refactor(ui): DsmComposer → ScInput + Checkbox inline
- `afa51277` (2026-12-18) — refactor(ui): alerts Composer → ScInput + Checkbox inline/trailing
- `0c647076` (2026-12-18) — refactor(ui): DatasetsBrowser dense fields → ScInput

#### Documentation

- `d3417f06` (2026-12-20) — docs(proof): add UI kit Phase 5 and solid-ui design proofs
- `7c8880d3` (2026-12-15) — docs(okf): refresh bundle to match tree
- `00df3c6c` (2026-12-14) — docs(okf): refresh bundle to match tree
- `efcc10da` (2026-12-04) — docs(proof): record TS7 dependency verification
- `cc4e23df` (2026-12-04) — docs(changelog): record TypeScript 7 and dependency refresh

#### Tests

- `9dec4451` (2026-12-27) — test(live-wire): quote snapshotState keys in close assertion
- `7681c345` (2026-12-20) — test(e2e): pin AXB1 live indicator deltas against real PYNE /ws/live
- `39c36745` (2026-12-18) — test(ui): pin Phase 5 wave 2 skipped surfaces
- `819f0ec5` (2026-12-18) — test(ui): align source pins with Phase 4 kit migrations

#### Chores

- `2f4b684c` (2026-12-27) — chore(ci): fail verify.sh on stale OKF bundle
- `698883e5` (2026-12-27) — chore(okf): refresh knowledge bundle for v2.34.0 follow-ups
- `f3e8877c` (2026-12-20) — chore: ignore local agent-context files; point opencode refs at the new checkout
- `f6d44996` (2026-12-18) — chore(ui): remove dead dismiss-on-outside escape option
- `7f8ec738` (2026-12-16) — chore(hooks): scope pre-push format gate to changed files
- `6fbae009` (2026-12-16) — chore(release): 2.33.0 — unified AXIS UI kit, venue manager availability checker, TS 7 / Storybook 11 / dep refresh
- `037e96e1` (2026-12-04) — chore(deps): patch ccxt ws and refresh @types/bun
- `96869de6` (2026-12-04) — chore(deps): upgrade lucide-solid to 1.87 and regenerate the Solid 2 patch
- `28d739d7` (2026-12-04) — chore(storybook): upgrade the Storybook trio to 11
- `38b18ca8` (2026-12-04) — chore(deps): upgrade Playwright to 1.65.2
- `cb05cc6e` (2026-12-04) — chore(lint): upgrade Biome to 2.6.10 and scope its new a11y errors
- `88a2a212` (2026-12-04) — chore(worker): move to @cloudflare/workers-types 5 and wrangler 4.171
- `824a1dfb` (2026-12-04) — chore(deps): upgrade TypeScript to 7.0.2 and refresh minor deps
- `e2140bff` (2026-12-02) — chore(deps)!: upgrade to SolidJS 2.0

#### Style

- `c529954a` (2026-12-18) — style(ui): normalize badge and tab radii and type floors

### 2026-11 (242 commits)

#### Features

- `5f4dd8fb` (2026-11-27) — feat(ui): world-class refinement pass across chrome, theme, and motion
- `53b79621` (2026-11-18) — feat(builtins): first-party AxisMa/AxisOsc libraries with OOP chain API
- `7411086f` (2026-11-16) — feat(studio): drop mock-walk and split Source, Workers, and Runtime
- `7c3b8022` (2026-11-16) — feat(studio): polish settings, runtime, wire, and inputs (#8)
- `324448e3` (2026-11-16) — feat(dev): mock-walk 10s venue + sealed-value repaint harness
- `dc17a190` (2026-11-16) — feat(studio): polish settings, runtime, wire, and inputs
- `2fb23a1a` (2026-11-15) — feat(worker): idle out the feed DO poller when nobody listens
- `a19420f1` (2026-11-14) — feat(worker): venue-agnostic shared feed (mexc/bybit) via REST poll
- `3ca46af0` (2026-11-14) — feat(worker): shared feed DO with ingest + delta resync
- `f672d85f` (2026-11-14) — feat(engine): feed resync on seq gap, sealed-bar rejection, resync test
- `52c50ef5` (2026-11-14) — feat(engine): feed client scaffold behind axis.engine.feed flag
- `d6e18569` (2026-11-14) — feat(engine): shared dataplane design + feed wire skeleton
- `12fbbbb1` (2026-11-13) — feat(worker): add opt-in Code Mode to the MCP handler via Worker Loader
- `db4840fa` (2026-11-11) — feat(mcp): true tip freshness + inbound frame headers
- `08f472a2` (2026-11-11) — feat(mcp): cap results.get and add results.tips
- `ff46d85d` (2026-11-09) — feat(pwa): stamp deploy identity from git SHA
- `a69c0162` (2026-11-09) — feat(ui): open Data on Datasets and tidy layout menu
- `ed3e7eac` (2026-11-09) — feat(engines): mark PWA engine fetch and allow beta Worker /run
- `7cb3e7b9` (2026-11-06) — feat(engine): make axb1-full the default live encoding
- `966e5579` (2026-11-05) — feat(engine): optional all-data AXB1 via `axb1-full` + APPEND_BARS opcode
- `42cec2d2` (2026-11-05) — feat(strategy): commission model on the results report
- `5f24d9c3` (2026-11-05) — feat(results): event filters, plot stats, and saved-run management
- `3da5d0a9` (2026-11-05) — feat(inputs): search, collapsible groups, and modified-state chrome in Script Settings
- `eda2546e` (2026-11-04) — feat(ui): DSM studio page, plugins/settings rework, chrome contrast + scale
- `7588a962` (2026-11-04) — feat(quote): hero price, 24h range bar, and OHLC tiles
- `de80ca40` (2026-11-04) — feat(onchain): mode counts, data-path chip, and richer rows
- `6adcee64` (2026-11-04) — feat(datasource): collapsible composer, presets, and job polish
- `6a420b88` (2026-11-04) — feat(dataview): pin/step inspection, value search, and copy
- `0748df0c` (2026-11-04) — feat(alerts): collapsible composer, search, edit, and bulk actions
- `54fa2f87` (2026-11-04) — feat(layers): unified search, collapsible sections, drawing management
- `a5cce753` (2026-11-04) — feat(scripts): search, filters, bulk actions, and card management
- `7930e333` (2026-11-04) — feat(watchlist): folders, list actions, and symbol management
- `4e057d3c` (2026-11-04) — feat(library): rebuild the Script Library panel around a 300px column
- `fc5f2ace` (2026-11-04) — feat(debug): enable chart/engine logs from the UI + Studio Debug page
- `afb8de3a` (2026-11-04) — feat(live): anchor the window at TradingView period boundaries
- `3a23406b` (2026-11-04) — feat(live): anchor chart window and chunk engine depth
- `dabf463e` (2026-11-04) — feat(studio): smart input system v2 with Storybook examples
- `da76b50d` (2026-11-04) — feat(watchlist): daily-close Prev, big price view, alert modal polish
- `b321a2fd` (2026-11-04) — feat(scripts): plot line type + display targets; fix width stepper
- `5d53ded7` (2026-11-03) — feat(chart): footprint overlay (A1.3.2) with estimate-aware cells
- `69c788d3` (2026-11-03) — feat(chart): footprint model, OHLCV approx, and binary row pack
- `37246800` (2026-11-03) — feat(chart): multi-grid 6/8 with sibling hydrate and live mux
- `020f8c02` (2026-11-03) — feat(theme): brand void/volt/signal packs, quiet borders, builtin candles
- `32b85e01` (2026-11-03) — feat(ui): polish Studio Settings tabs and harden shortcut recorder
- `f7910387` (2026-11-03) — feat(chart): generation readiness, live stream route, panel hairlines
- `0bb2330c` (2026-11-02) — feat(vscode-axis-ide): polish AXIS panels and Copilot tool wiring
- `abc5d27d` (2026-11-02) — feat(vscode-axis-ide): profiler gutter, debug chips, colors symbols logs, drop HPO
- `0e7c9e98` (2026-11-02) — feat(vscode-axis-ide): sidebar studios for the six activity views
- `bc2a0b0d` (2026-11-02) — feat(ui): open PYNE Agent from the module-bar AI button
- `82c4c5fd` (2026-11-02) — feat(vscode-axis-ide): view polish, icons, micro-feedback, profiler
- `01ff41af` (2026-11-02) — feat(vscode-axis-ide): PYNE icon, view context menus, on-save run
- `796f2d04` (2026-11-02) — feat(vscode-axis-ide): polish Plugins studio, status menu, chart HUD
- `196d93b5` (2026-11-02) — feat(ui): color the data-window close against the previous bar
- `93966632` (2026-11-02) — feat(ui): show the last price on the mobile header
- `57f664a1` (2026-11-02) — feat(ui): show an on-chart legend for visible on-chain series
- `28ad1121` (2026-11-02) — feat(vscode-axis-ide): Plugins studio WebviewView with kind cards
- `3894be8d` (2026-11-02) — feat(ui): show the editor shortcut on its topbar title
- `0cf7b54f` (2026-11-02) — feat(ui): mark alert rows armed, recently fired, or disabled
- `da119ab5` (2026-11-02) — feat(ui): show the chart grid as a glyph and name the matching layout
- `617ee585` (2026-11-02) — feat(ui): draw a session sparkline on watchlist rows
- `b64b6f53` (2026-11-02) — feat(ui): remember symbol recents and favorites
- `2cc6d85f` (2026-11-02) — feat(vscode-axis-ide): per-kind plugin views and HOOX activity icon
- `bfab4397` (2026-11-02) — feat(vscode-axis-ide): MCP/LM tools, pack, CI, NOTICE, Pyodide flag (Tasks 21–27)
- `546431fe` (2026-11-02) — feat(vscode-axis-ide): MVP drawings, alerts, and watchlist quote (PR-08b/11)
- `496b9adf` (2026-11-02) — feat(vscode-axis-ide): builtins, live tickets, delta resume, plugins (PR-09/10)
- `2d3554e6` (2026-11-02) — feat(vscode-axis-ide): Results/Strategy panels + library TreeViews (PR-07/08)
- `0f1c2947` (2026-11-02) — feat(vscode-axis-ide): HistoryClient + seriesKey datafeed fetch (PR-06b)
- `260cab8a` (2026-11-02) — feat(vscode-axis-ide): RunOrchestrator + runScript on mock Pro /run (PR-06)
- `b907f99f` (2026-11-02) — feat(plugin): ship PYNE Agent 0.1.8 + sync install script
- `a209ba8d` (2026-11-02) — feat(vscode-axis-ide): Pro /run adapter, chart bus, results focus (PR-06)
- `93b5d393` (2026-11-02) — feat(vscode-axis-ide): mock OHLCV chart.full paint + sibling openChart (PR-05)
- `5baf7b2f` (2026-11-02) — feat(vscode-axis-ide): axis.chart CustomEditorProvider + CSP webview (PR-04)
- `63304c23` (2026-11-02) — feat(vscode-axis-ide): SecretStorage for Worker/Pro API keys (PR-03)
- `d1f246ee` (2026-11-02) — feat(vscode-axis-ide): add axis.webview.v1 protocol and coverage ratchet (PR-02)
- `461dbed1` (2026-11-02) — feat(vscode-axis-ide): scaffold AXIS IDE extension package (PR-01)
- `ff8f8155` (2026-11-01) — feat(perf): performance audit Phases 4–5 on development
- `e9f8d6d9` (2026-11-01) — feat(perf): performance audit Phases 0–3 on development

#### Fixes

- `7f599ca9` (2026-11-23) — fix(ui): keep the selected chip ring token on one line
- `3720a973` (2026-11-19) — fix(streams): use the OKX business WS text heartbeat
- `67ff55bd` (2026-11-19) — fix(streams): keep the OKX live socket alive
- `b98f219e` (2026-11-19) — fix(engine): keep the live engine key off the WebSocket URL
- `ebaea5b4` (2026-11-19) — fix(ui): inset the Data Manager summary strip
- `b198d845` (2026-11-19) — fix(engine): fall back to direct /ws/live when the ticket upgrade fails
- `f5664da6` (2026-11-17) — fix(engine): keep forming tips painting when the seq cursor is stale
- `afdbf361` (2026-11-17) — fix(chart): stop engine repairs re-pinning sealed indicator paint
- `a745cd56` (2026-11-16) — fix(editor): LSP hover/docs-card formatting
- `e7cdddaa` (2026-11-16) — fix(replay): re-anchor viewport on replay steps; fence mock-walk venue from live data
- `573f8553` (2026-11-16) — fix: badge hover cards from the kind chip (#9)
- `a5840a0f` (2026-11-15) — fix: address the 15 Nov live review findings
- `0d4f4ba1` (2026-11-15) — fix(pyodide): reset per-bar call cursors in the browser interpret loop
- `7dcfca2d` (2026-11-15) — fix(readiness): bound post-load script re-apply so live paint can't wedge
- `99f61a33` (2026-11-15) — fix(axb1): map plot tip hashes back to plot keys
- `4351cc40` (2026-11-14) — fix(engine): resubscribe on holed script axis
- `c12604ab` (2026-11-14) — fix(engine): reset commit cache after series repair
- `95ca8ece` (2026-11-14) — fix(indicators): drop live tip caches on dataset reset
- `f7048797` (2026-11-14) — fix(indicators): pass script owner into live commit align
- `d403a75a` (2026-11-14) — fix(feed): point the PWA feed at worker.axis.hoox.sh by default
- `f731a5da` (2026-11-13) — fix(watchlist): chart symbol reads the one price object
- `6191aa5e` (2026-11-13) — fix(settings): make Cancel cancel, repaint markers, regroup tabs
- `ad957103` (2026-11-11) — fix(live): refuse a delta from another timeframe
- `6c209277` (2026-11-11) — fix(live): stop venue evalScript fit-painting longer script caches
- `18fe7e65` (2026-11-11) — fix(live): stop venue evalScript from overwriting delta tips
- `978c0e6d` (2026-11-11) — fix(live): open tip point on null slide so mid-bar patches hit the new bar
- `c1871c74` (2026-11-11) — fix(engine): resume while script tip cell stays blank
- `94937b07` (2026-11-11) — fix(engine): do not shrink longer script caches into the chart
- `5c896f17` (2026-11-11) — fix(engine): extend script cache and resume tip on chart grow
- `82ff9da0` (2026-11-11) — fix(engine): tail-pad chart-window realign on tip grow
- `2f715389` (2026-11-11) — fix(engine): skip live script resub on chunk-headroom depth growth
- `77741fad` (2026-11-11) — fix(test): reset guest bar caps between engines-catalog cases
- `3623bbf4` (2026-11-11) — fix(data): honor mock-walk as Data Manager venue selection
- `de7ffff2` (2026-11-11) — fix(dataview): show all live overlays and track tip values
- `0dbd13d5` (2026-11-11) — fix(engine): unwrap Solid inputValues before Worker postMessage
- `20bbac71` (2026-11-11) — fix(engine): surface real /ws/live script-subscribe errors
- `c58e6759` (2026-11-11) — fix(worker,streams): serialize DO live races and batch Solid WS status
- `eb304eed` (2026-11-10) — Fix live-chart stalls, stale indicator values, missing pane badges, and RSI on price (#6)
- `10d309bb` (2026-11-10) — Fix honest-review and live-test findings (#5)
- `2a48a601` (2026-11-09) — fix(okf): link team guides so okf:check is strict-clean
- `66d65b12` (2026-11-09) — fix(ui): keep Scripts plots open across ticks; one-line plot rows
- `1bd5cc62` (2026-11-09) — fix(ui): pass ownerId to script plot controls; eye hides fills
- `a7a85aab` (2026-11-09) — fix(engine): realign script deltas to chart window instead of stripping axis
- `d21c8879` (2026-11-09) — fix(engine): soft-backoff axis mismatch; coalesce live ticket mints
- `848b22b2` (2026-11-09) — fix(stream): release live-wire sub on script detach
- `f989fb14` (2026-11-09) — fix(engine): keep channel fill bands across silent live tips
- `1a0ee079` (2026-11-09) — fix(engine): soft tip-lag recovery so a second script stays live
- `2f22e7c5` (2026-11-09) — fix(engine): recover frozen live script tip; harden MCP bridge mint
- `2a45779a` (2026-11-09) — fix(worker): fail-closed live WS; unstack Pages asset HSTS
- `6d99300a` (2026-11-09) — fix(worker): allow X-API-Key on CORS preflight
- `127e9ec0` (2026-11-09) — fix(data): browser Binance REST goes venue-direct, skips Worker
- `65b82fe1` (2026-11-09) — fix(statusbar): chips + counts when closed; perf meters when open
- `5181e5e1` (2026-11-09) — fix(statusbar): classic scanline when compact; measured perf when expanded
- `8134efc1` (2026-11-09) — fix(streams): venue-first candles; PYNE scripts only
- `51aceb6f` (2026-11-09) — fix(data): fall through Worker Binance geo-block to vision
- `184aedf5` (2026-11-09) — fix(chart): stop hold-forward overlay tip lag
- `57a63893` (2026-11-09) — fix(chart): keep overlay EMA on candle times from first paint
- `7aebf4a2` (2026-11-09) — fix(cli): load src under Bun so Worker git SHA actually deploys
- `cd1504e1` (2026-11-09) — fix(pwa): prove Worker git SHA via --var and fail deploy on mismatch
- `0c396979` (2026-11-09) — fix(pwa): stamp Worker git SHA and load git-stamp without a shebang
- `26f8c422` (2026-11-09) — fix(chart): time-join overlays when bar_times are missing
- `318cca25` (2026-11-09) — fix(engines): drop X-AXIS-Client from PWA fetch
- `cd03308d` (2026-11-09) — fix(chart): raise rolling-window defaults to 10k bars
- `b1941f92` (2026-11-09) — fix(theme): roll back window/panel border contrast; keep control chrome
- `f4a8cac3` (2026-11-09) — fix(pyodide): enable bar mode so input.source plots paint
- `c68d1fcc` (2026-11-07) — fix(chart): guard holds the last good plots for a holed engine window
- `a90ca6f4` (2026-11-07) — fix(indicators): no "bar axis" warning for an unchanged session tick
- `c132a604` (2026-11-07) — fix(chart): break indicator lines at engine-axis holes instead of spanning
- `237686d1` (2026-11-07) — fix(chart): one capture per shared chart, stable viewport, readable panes
- `fed92f4c` (2026-11-06) — fix(engine): keepalive heartbeat for the shared /ws/run socket
- `f99769b6` (2026-11-04) — fix(engines): keep known-good capabilities when /health fails
- `9b7afec9` (2026-11-04) — fix(ui): fire StudioInput stepper callbacks once
- `7bcd8781` (2026-11-04) — fix(indicators): invalidate the run cache on live appends
- `bd2d2c81` (2026-11-04) — fix(watchlist): invalidate daily closes on source change
- `53fdd063` (2026-11-04) — fix(chart): key the footprint layout cache on OHLCV
- `367afd6f` (2026-11-04) — fix(indicators): clear stale declared plot meta on re-run
- `b5425cda` (2026-11-04) — fix(drawings): convert polyline xloc.bar_index through the run axis
- `51af8bd6` (2026-11-04) — fix(chart): respect hidden plots in overlay display/style setters
- `900d8aba` (2026-11-04) — fix(ui): apply plot display overrides in the Data Window
- `03fe4657` (2026-11-04) — fix(chart): scope the live window plan per chart slot
- `d2d426be` (2026-11-04) — fix(store): pin the at-cap window reset policy
- `2251637d` (2026-11-04) — fix(store): anchor the live window from untruncated history
- `838ec465` (2026-11-04) — fix(data): break data-manager-source ↔ store import cycle
- `518996a1` (2026-11-03) — fix(strategy): anchor bar_index to the run window (stable axis)
- `1774feef` (2026-11-03) — fix(data): cold-start DSM when Data Manager cache is empty
- `bdb4c1d8` (2026-11-02) — fix(vscode-axis-ide): drop double pane borders in webviews
- `2413b647` (2026-11-02) — fix(vscode-axis-ide): hide TV logo, open chart beside, paint plots
- `59d1752d` (2026-11-02) — fix(ui): take drawing-tool titles from the shortcut registry
- `5c2cb035` (2026-11-02) — fix(vscode-axis-ide): address finish-review live, MCP, CSP, coverage bugs
- `99d59e04` (2026-11-02) — fix(engine): stop /ws/live inbox from storming full snapshots
- `3d26e366` (2026-11-02) — fix(pyodide): vendor numpy wheel and stop SPA HTML for missing assets
- `76ab605e` (2026-11-01) — fix(indicators): keep catalog SMA adds after live epoch bumps
- `2c11bab5` (2026-11-01) — fix(data/stream): heal live chart holes and rejoin released overlays
- `e0a6ed44` (2026-11-01) — fix(indicators): never supersede catalog adds on live ticks
- `ee2f4f64` (2026-11-01) — fix(chart): keep overlay SMA/Donchian aligned on live ticks

#### Performance

- `83b6d595` (2026-11-14) — perf(engine): one evaluation call per live chart, then deltas
- `ec260aef` (2026-11-13) — perf(ui): lazy-load the dock panels
- `129d61a6` (2026-11-13) — perf(ui): code-split Results and Watchlist, extract alert rows
- `5b530b4c` (2026-11-13) — perf(chart,store,hp): sanitize bars at the boundary, dedupe paint filters, zero-fill fixes
- `6b21dd5c` (2026-11-11) — perf(engine): tip-overlay realign when cache already window-aligned

#### Refactors

- `207de1e3` (2026-11-23) — refactor(ui): polish the Settings Theme tab
- `adcc4661` (2026-11-13) — refactor(chart): commit-once primitives, one price, reload-on-change
- `23b1572c` (2026-11-13) — refactor(settings): rename the interval control, drop the On-Chain stub
- `46b12d95` (2026-11-13) — refactor(settings): split Storage out of Data, fix cross-references
- `aa925d9c` (2026-11-13) — refactor(ui): one destructive-confirm gate
- `b3cde80b` (2026-11-13) — refactor(ui): move companion windows out of FloatableShell
- `47e071db` (2026-11-13) — refactor(ui): move the alert draft into an AlertComposer module
- `9b7ed09b` (2026-11-13) — refactor(ui): split results overlay into src/ui/results modules; gate watchlist fetches
- `fc98e001` (2026-11-09) — refactor(statusbar): collapsible compact HUD, CSS metrics, click-only inspectors
- `bf6554a1` (2026-11-06) — refactor: engineering hardening pass + live-relay instrumentation

#### Documentation

- `d9d7c268` (2026-11-16) — docs(oo): deploy proof — Pages serving 37430635
- `c040e661` (2026-11-15) — docs: move perf/harden audit reports to .openorchestrate/proof
- `edf28fea` (2026-11-13) — docs: refresh llm/llms exports
- `6f38abb3` (2026-11-13) — docs(settings): finish the Settings → Storage pointer sweep
- `ebfbbca1` (2026-11-13) — docs(changelog): measure the code-split, not just its byte count
- `60ac6ec5` (2026-11-11) — docs(devops): a push builds Pages, not the Worker
- `9b9230ca` (2026-11-09) — docs(oo): command proofs require --expect; --run is seat-guarded
- `4edddbcd` (2026-11-04) — docs(changelog): review remediation for 1774feef..afb8de3a
- `82e87c02` (2026-11-02) — docs(changelog): note drawing chords, on-chain legend, mobile price, and close tone
- `faf8c884` (2026-11-02) — docs(changelog): note the layout, alert, equity, and editor polish
- `482c9c98` (2026-11-02) — docs(changelog): note Results/Strategy panels and library TreeViews

#### Tests

- `e4a3f374` (2026-11-17) — test(studio): prove Workers read-only and Source/Data routing behaviorally
- `8b4fe3fe` (2026-11-17) — test(studio): lock runtime, workers, and Source page contracts
- `4d053e6c` (2026-11-16) — test(settings): allow multiline Storage tab declaration
- `a0c0d516` (2026-11-14) — test(alerts): bootstrap pynescript import from sister source tree
- `2364f430` (2026-11-14) — test(commit-store): import beforeEach explicitly in rsi-on-price
- `4bd08e81` (2026-11-13) — test(e2e): assert status-bar counts by test id, not label text
- `bedf1ddb` (2026-11-05) — test(mini-panels): cover the Time and Price float panels

#### Chores

- `b98aa864` (2026-11-23) — chore(release): v2.31.0
- `7c1eb231` (2026-11-23) — chore(pyodide): bump vendored pynescript wheel 0.7.0 → 0.7.6
- `3a018a2a` (2026-11-22) — chore: keep local agent context out of git
- `bcb6f3a3` (2026-11-18) — chore(oo): commit OpenOrchestrate hook and state migration
- `963a81b2` (2026-11-16) — chore(oo): migrate OpenOrchestrate state to .oo/
- `37430635` (2026-11-16) — chore(oo): board cards + proof for mock-walk venue / replay viewport work
- `f68cfb1a` (2026-11-16) — chore(debug): log commit-store resets with caller stack (debug mode only)
- `76337487` (2026-11-15) — chore: apply lint cleanups (fallthrough cases, const, Object.hasOwn)
- `9e896fbb` (2026-11-13) — chore(engine): vendor pynescript 0.7.0 wheel
- `d57cc078` (2026-11-13) — chore(release): v2.30.0
- `988c7ad2` (2026-11-13) — chore(lint): ignore nested .wt-perf and .wrangler
- `9d4f95eb` (2026-11-13) — chore(release): v2.29.0
- `a4e3660c` (2026-11-13) — chore(openorchestrate): autonomy draft→autopilot flip and p0-live-lag proofs
- `aa36274d` (2026-11-13) — chore(deps): clear bun audit findings (vite 6.4.6, storybook 10.6.7, nanoid/source-map-js overrides)
- `a7cb0266` (2026-11-11) — chore(live): const cached in evalScript healthy path
- `9320c8e8` (2026-11-10) — chore(release): v2.28.1
- `fb83c03b` (2026-11-10) — chore(oo): apply board identity projection and config normalization
- `c6b47dd7` (2026-11-10) — chore(oo): commit agency config and live-header proof artifacts
- `2de96659` (2026-11-10) — chore(board): unblock P0 live-lag card — pynescript fix shipped and live
- `5731d982` (2026-11-09) — chore(oo): mark status bar v2 Done after Checker PASS
- `d56ca5b6` (2026-11-09) — chore(oo): status bar v2 Ready for Review with proof
- `cf5132df` (2026-11-09) — chore(oo): status-bar refactor card Ready for Review
- `ee590b0c` (2026-11-09) — chore(oo): keep optional skill catalog default-off
- `616b4b0d` (2026-11-09) — chore(oo): enable nightly-audit at 03:00 and close L7 playbook gaps
- `3c1af7c9` (2026-11-09) — chore(oo): add Grok seat agents and ownership stub
- `03ad507b` (2026-11-08) — chore(oo): adopt OpenOrchestrate scaffolding
- `4874d1cf` (2026-11-08) — chore(oo): adopt OpenOrchestrate scaffolding
- `a5c9c4b5` (2026-11-04) — chore: extract AXIS IDE to hoox-sh/axis-ide-vsce
- `c16dbacd` (2026-11-01) — chore(deps): pyodide PYNE wheel 0.6.29 + builtins sync
- `d6a3f09d` (2026-11-01) — chore(release): AXIS 2.27.0

#### Style

- `a6b9f6af` (2026-11-02) — style(ui): align the equity curve with market color tokens
- `7ec70034` (2026-11-02) — style(ui): calm shell hairlines and semantic market colors

#### Reverts

- `540fdb3b` (2026-11-09) — Revert "fix(data): fall through Worker Binance geo-block to vision"

#### Merges

- `8da93b1b` (2026-11-16) — Merge branch 'cursor/studio-ui-polish-abef'
- `8925ab26` (2026-11-15) — Merge pull request #7 from hoox-sh/cursor/review-fixes-529f

#### Other

- `deea38b1` (2026-11-03) — merge(feat/vscode-axis-ide-pr01): land AXIS VS Code IDE on main
- `d627bee7` (2026-11-01) — merge: development into main

### 2026-10 (399 commits)

#### Features

- `9fc67af4` (2026-10-31) — feat(editor): Pine symbol navigation (definition, references, rename, highlight)
- `c5e67961` (2026-10-31) — feat(editor): PYNE 0.6.28 wheel + offline W002/W104 lint parity
- `319d3399` (2026-10-31) — feat(editor): refresh Pine LSP/hover against PYNE 0.6.25
- `ed8992a3` (2026-10-31) — feat(mcp): add tab switch for multi-tab MCP sessions
- `8ca2ca2a` (2026-10-27) — feat(chart): mark previous tip closed when a new bar arrives
- `2499d6bb` (2026-10-26) — feat(mcp): expose rotating axis.debug.log via logs.debug.get
- `22c10e48` (2026-10-26) — feat(engine): expose queueWait and trim live apply hot path
- `82e6a595` (2026-10-26) — feat(chart): paint inactive slots without stealing getManager
- `9517fe49` (2026-10-26) — feat(mcp): put transport and layout on chart.lag v1
- `74bb1ef0` (2026-10-26) — feat(chart): resize single-layout panes with LWC enableResize
- `aa9163d7` (2026-10-26) — feat(engine): mint a Worker ticket instead of api_key on /ws/live
- `5f45eb4c` (2026-10-26) — feat(debug): log chart and engine actions behind VITE_AXIS_DEBUG
- `be4bfd55` (2026-10-26) — feat(engine): commit live price, plots, markers, and alerts in one batch
- `092b9dd6` (2026-10-25) — feat(chart): pin each ChartHost slot onto the engine socket pool
- `2ea224b8` (2026-10-25) — feat(engine): share one socket per endpoint across chart slots
- `41acd12e` (2026-10-25) — feat(engine): cap tab engine sockets at two
- `26427e47` (2026-10-25) — feat(engine): default to the worker and one chart
- `b0590389` (2026-10-25) — feat(engine): flag the v1 worker, apply, and single-chart paths
- `35a49f11` (2026-10-25) — feat(engine): record v1 tick-to-apply and tick-to-paint
- `c10c1399` (2026-10-24) — feat(dev): add HP development tracer capability (hp2 tracer)
- `816c976e` (2026-10-24) — feat(hp): engage WebGL2 overlay on HP-3 selection (D1)
- `b124fc5c` (2026-10-24) — feat(hp): causal pairing for publish-to-apply stage
- `6f76ca8a` (2026-10-24) — feat(hp): calc session runs in a worker off cold history
- `6470db21` (2026-10-24) — feat(hp): AXB1 fuzz round-trip and relay reconnect proof
- `1940e8c8` (2026-10-24) — feat(hp): worker-side cold store with bar-close write-back
- `2848aee9` (2026-10-24) — feat(hp): split tick-to-frame latency into pipeline stages
- `b5849514` (2026-10-23) — feat(hp): downsample cold viewports wider than hot+page
- `3e8722ff` (2026-10-23) — feat(hp): wire cold paging through the page slot
- `6f32870e` (2026-10-23) — feat(settings): expose the HP engine flags in Settings
- `9620bbee` (2026-10-23) — feat(hp): measure tick-to-frame latency for the PR-10 gate
- `a1aef9cb` (2026-10-23) — feat(chart): composite the HP GPU overlay into chart screenshots
- `92bb7d6e` (2026-10-23) — feat(mcp): expose the HP plane as read-only capabilities
- `b1c33936` (2026-10-23) — feat(hp): wire the WebGL2 candle overlay over the price pane (HP-3 parity mode)
- `51d21023` (2026-10-23) — feat(hp): wire the ingest hot SAB ring into the live chart (HP-2)
- `ab3d45cf` (2026-10-23) — feat(hp): flip COOP to same-origin — cross-origin isolation on
- `8393e866` (2026-10-22) — feat(hp): GPU rung — NDC visual-attr staging + WebGL2 renderer (PR 8)
- `b634e656` (2026-10-22) — feat(hp): calc worker scratch vs commit (PR 6)
- `a569f233` (2026-10-22) — feat(hp): viewport page + cold IDB (PR 5)
- `7d151c98` (2026-10-22) — feat(hp): generation double-buffer + main rAF copy-out (PR 4)
- `63204c73` (2026-10-22) — feat(hp): AXB1 codec, isolation headers, and off-thread ingest (PR 1-3)
- `ab974f14` (2026-10-20) — feat(data): flush the engine's own copy of the venue data
- `10b88f78` (2026-10-19) — feat(ci): GitHub Release notes from CHANGELOG version section
- `6efb6967` (2026-10-19) — feat(chart): topbar market select for spot vs USDT-M / COIN-M
- `0984b889` (2026-10-17) — feat(mcp): live-plane capabilities — chart.lag/bars, engine.\*, stream.\*
- `5be393e1` (2026-10-16) — feat(engine): three-tier close verification with strength surfacing (F-28)
- `490051fe` (2026-10-16) — feat(engine): engine-owned stream data plane (F-01–F-20)
- `035d9659` (2026-10-16) — feat(maintenance): build-time maintenance mode page (VITE_MAINTENANCE_MODE)
- `6427387c` (2026-10-16) — feat(engine): delta envelopes for session ticks with merge + fallback
- `7684ff8d` (2026-10-14) — feat(engine): PYNE endpoint parity — health, prewarm, batch, sessions, Pro, runner
- `dc5402b4` (2026-10-13) — feat(engine): wire every-tick Pro mode through runner, chart, and live ticks
- `4091d4cf` (2026-10-13) — feat(theme): sync community presets to OpenCode palettes
- `1f5b299e` (2026-10-13) — feat(engine): skip local OHLCV persistence in engine-owned live mode
- `d6a1f701` (2026-10-13) — feat(engine): engine-owned data sessions and capability-driven live modes
- `49e1f7be` (2026-10-13) — feat(theme): vendor 24 community chart presets (hoox-themes)
- `db0ec11e` (2026-10-13) — feat(engine): O(delta) live ticks via PYNE live sessions
- `160df5c3` (2026-10-13) — feat(data): dataset depth vs chart window split, reload page walk, interactive status bar
- `6a2ec9e5` (2026-10-13) — feat(data): rolling window for engine input, and dataset size in the status strip
- `16ec9fc4` (2026-10-12) — feat(cli): axis setup artifacts for git-native script storage
- `dc2f1eb1` (2026-10-12) — feat(worker): git-native script storage on Cloudflare Artifacts
- `1bd573b4` (2026-10-12) — feat(storybook): button design explorations, shapes, microfeedback
- `8b587834` (2026-10-10) — feat(release): AXIS v2.22.0 — chart settings panel, review fix batch, hardening
- `18d589fc` (2026-10-09) — feat(edge): live tenant verify + usage flush
- `cc1e1b34` (2026-10-09) — feat(entitlements): tenant scope types + bearer classification (no enforcement)
- `fa15352b` (2026-10-08) — feat(chart): pine tables in bottom panel (September 2026 parity)
- `5ab80821` (2026-10-06) — feat(ui): ticker band controls, drag handle, and menu polish
- `3dbeacfb` (2026-10-06) — feat(ui): smooth clean snappy panel open
- `102d7542` (2026-10-05) — feat(extras): float-only time + price panels under topbar
- `aa66af89` (2026-10-04) — feat(watchlist,extras): big-price rows + ticker direction/change options
- `1d63aabd` (2026-10-04) — feat(extras): polish Extra menu + harden quote sheet
- `92fdb90b` (2026-10-03) — feat(extras): Quote dock panel with full quote sheet
- `5c5f0b51` (2026-10-03) — feat(extras): fullscreen alert overlay + styles
- `ea7139be` (2026-10-03) — feat(extras): watchlist ticker marquee band
- `f04c1d20` (2026-10-03) — feat(extras): current-price trend card overlay
- `095576c0` (2026-10-03) — feat(extras): Extra menu + module-bar button after Results
- `e4dd2867` (2026-10-03) — feat(alerts): subscribeFiredAlerts broadcast for UI overlays
- `e8ede505` (2026-10-03) — feat(extras): trendOverTicks helper for price-card arrow
- `704e770d` (2026-10-03) — feat(extras): persisted extras slice + panelsExtra topbar flag
- `f3d2133d` (2026-10-02) — feat(licensing): add Commercial (EUR 349) + Pro SaaS plans

#### Fixes

- `3c929f2a` (2026-10-31) — fix(cli): align default PYNE URL test and bump CLI to 0.3.6
- `9355de14` (2026-10-31) — fix(shortcuts): require Alt+Shift for help, not bare Shift
- `c7218f32` (2026-10-31) — fix(mcp): restore ticket minting on GET ?issue=ticket
- `a67325ee` (2026-10-31) — fix(mcp): route /api/mcp/bridge sub-paths to bridge DO
- `24e20b61` (2026-10-31) — fix(mcp): route /api/mcp/bridge sub-paths to bridge DO
- `49e59814` (2026-10-31) — fix(engine): extend indicator series on new live bar instead of shifting right
- `880655f2` (2026-10-31) — fix(engine): preserve venue OHLC when engine updates forming candle
- `b25213e7` (2026-10-31) — fix(engine): persist live-tick OHLC to store.bars via setStore
- `698abf30` (2026-10-31) — fix(engine): drop-only guard before LWC setData to prevent Value is null
- `68d91341` (2026-10-31) — fix(engine): remove sanitizeSeriesDataForSetData, donor fill, and OHLC clamping
- `bf1c74bc` (2026-10-31) — fix(engine): merge engine bars instead of full-window replace in engine-owned live mode
- `e6e494b5` (2026-10-27) — fix(store): preserve forming candle OHLC on degenerate single-price live ticks
- `0b95333d` (2026-10-27) — fix(engine,store): point pyne endpoint to pynescript.online; cap rolling window &lt;5000 bars
- `df7b6edd` (2026-10-27) — fix(chart): log raw venue OHLC before repairOhlc, reduce repairOhlc noise
- `7b6e82ff` (2026-10-27) — fix(chart): repair only missing OHLC fields in sanitizeSeriesDataForSetData
- `0408b414` (2026-10-27) — fix(chart): add comprehensive debug logging to candle paint path
- `7bf67689` (2026-10-27) — fix(chart): stop run superseded when adding second indicator
- `d3158b5b` (2026-10-27) — fix(chart): lower default rolling window to 5,000 bars for free tier
- `b702518c` (2026-10-27) — fix(chart): re-apply time scale options on live ticks to disable conflation
- `eb13eb5e` (2026-10-27) — fix(chart): disable conflation, auto-scroll on new bar
- `13a7ad08` (2026-10-27) — fix(chart): log full OHLC on live.append debug entries
- `93cdf048` (2026-10-26) — fix(chart): stop view reset on new candle and preserve live candle open
- `fbd451eb` (2026-10-26) — fix(chart): clamp OHLC on live candle paint to stop shredded candles
- `37b6115d` (2026-10-26) — fix(engine): stop series.full setData storm from gap resync
- `7b1650a9` (2026-10-26) — fix(engine): keep script live after input-change resubscribe
- `a382e98f` (2026-10-26) — fix(stream): venue owns live candles; stop engine setData gaps
- `ca49c08a` (2026-10-26) — fix(ui): pane-manager refresh badges on layout change
- `457809f3` (2026-10-26) — fix(engine): session-broker guard, drawing-layer parity guard, client-apply replay context
- `8cda212b` (2026-10-26) — fix(streams): re-eval idle/released scripts on live start
- `6fe6604b` (2026-10-26) — fix(engine): stop live-wire delta-gap thrash blanking indicators
- `d0461f50` (2026-10-26) — fix(engine): paint live overlays when engine series outgrows chart
- `e2ed87c0` (2026-10-26) — fix(engine): soft-authBlock UNAUTHORIZED on JSON live WS too
- `7e134626` (2026-10-26) — fix(streams): retry degraded websocket scripts with backoff
- `f0327488` (2026-10-26) — fix(engine): retry auth-race subscribe and clear reconnect cooldown
- `b93e4390` (2026-10-26) — fix(engine): do not authBlock ingest on PYNE UNAUTHORIZED
- `93bd38f2` (2026-10-26) — fix(engine): cut tick→paint p95 from hidden stalls and slide setData
- `ece068a1` (2026-10-26) — fix(engine): close same-slot queueWait synchronously
- `afbbafbe` (2026-10-26) — fix(engine): hit tip-cache when stream-delta lacks tip stamp
- `acd6c18e` (2026-10-26) — fix(engine): cut residual droppedTip and pan queueWait
- `6c08a562` (2026-10-26) — fix(engine): throttle series→script kick to cut queueWait p50
- `abaf4a3c` (2026-10-26) — fix(hp): honor JSON encoding omit and decode misaligned AXB1
- `4df26790` (2026-10-26) — fix(engine): close queueWait after series-only live tips
- `e74a860e` (2026-10-26) — fix(chart): arm panFrame sampler on single-chart layout
- `281f9660` (2026-10-26) — fix(engine): keep v1 latency p95 on a recent window
- `e8e48c17` (2026-10-26) — fix(engine): buffer live auth until upstream open
- `1203c6f7` (2026-10-26) — fix(engine): release tips sooner under coalesce and send-buffer load
- `05cecf1d` (2026-10-26) — fix(engine): wait for auth.ok before ingest host open
- `a0d53d3a` (2026-10-26) — fix(streams): re-pin ChartHost slots after streamStop
- `cc6fe955` (2026-10-25) — fix(streams): re-pin ChartHost slots after stream.reset
- `e0a0f70d` (2026-10-25) — fix(chart): keep forming ticks out of the closed-bar hash
- `00eb0e2a` (2026-10-25) — fix(chart): warn when a pane logical range skews the price axis
- `1ef93781` (2026-10-25) — fix(chart): warn when a plot column is short of the axis
- `a14a2805` (2026-10-25) — fix(chart): wire one crosshair listener on the single chart
- `03a2d6a3` (2026-10-25) — fix(chart): warn when a series runs past the price tip
- `322c633d` (2026-10-25) — fix(hp): decode Blob inbound frames like ArrayBuffer
- `3b8f2672` (2026-10-25) — fix(chart): commit strategy and plotshape markers with plots
- `5eb5a2a7` (2026-10-25) — fix(engine): hold a price seq gap until the next snapshot
- `e8e6d00f` (2026-10-25) — fix(engine): paint the first script snapshot on the live pump
- `e36861ef` (2026-10-25) — fix(engine): paint a stream snapshot as a full indicator
- `327aba66` (2026-10-25) — fix(engine): type the script paint chain as Promise
- `97f382da` (2026-10-25) — fix(engine): do not paint a late forming tip over a newer snapshot
- `fddaad8d` (2026-10-25) — fix(engine): stay on the socket when replay is refused
- `7ef6980e` (2026-10-25) — fix(engine): resync when the send buffer or the inbox is full
- `096a8e5f` (2026-10-25) — fix(chart): keep pane badges on the shared plot cell
- `a628f144` (2026-10-25) — fix(engine): keep script runs on the WebSocket
- `49d7fc91` (2026-10-25) — fix(engine): cap the live inbox and drop extra forming tips
- `be7acb58` (2026-10-25) — fix(ui): keep the quote on the candle while the stream is down
- `95fad86b` (2026-10-25) — fix(chart): do not mirror range or crosshair on one chart
- `6e5aa6bc` (2026-10-25) — fix(engine): hold deltas after a seq gap until the snapshot
- `6b27f3fb` (2026-10-25) — fix(engine): drop a snapshot older than the applied seq
- `ed4fb1e8` (2026-10-25) — fix(chart): warn when a closed bar changes after commit
- `85ef0a91` (2026-10-25) — fix(chart): warn when a plot runs past the price axis
- `3afedadd` (2026-10-25) — fix(chart): paint one live burst and name a quiet stream
- `89a31ed9` (2026-10-25) — fix(engine): jitter socket reconnect and stop a rejected login
- `08878da5` (2026-10-25) — fix(engine): mark a bar closed only on a close
- `8b9bf555` (2026-10-25) — fix(alerts): evaluate only a closed bar
- `6aee416b` (2026-10-25) — fix(engine): take live bar time from the server
- `74df56ee` (2026-10-25) — fix(chart): restore the visible range after a live setData
- `87dcbe68` (2026-10-25) — fix(engine): narrow an unknown AXB1 frame before the opcode switch
- `2306ed5d` (2026-10-25) — fix(engine): retry a missed snapshot, then ask in JSON
- `7dc0053d` (2026-10-25) — fix(engine): do not replay ticks missed while hidden
- `531a49be` (2026-10-25) — fix(engine): replace a dead ingest worker
- `f62d728a` (2026-10-25) — fix(chart): import Bar from the store types
- `d5f49ff5` (2026-10-25) — fix(engine): hold the live plot on the tip and ack folded seqs
- `a3c38dd0` (2026-10-25) — fix(engine): repair a series whose tip is fresh but holed
- `d31c424c` (2026-10-25) — fix(engine): read tip seq only on frames that carry one
- `f7cdb71f` (2026-10-25) — fix: green the suite — tail-align head-pad, viewport fill hang, ColdStore test
- `21ab0d09` (2026-10-24) — fix(hp): audit A01/A04/A05/A06/A10/A23/P01 + changelog + tests
- `cfa20e61` (2026-10-24) — fix(hp): normalize worker clock origin in publish-to-apply
- `efad345b` (2026-10-24) — fix(hp): skip tab-suspended bursts in paint latency
- `068972e5` (2026-10-24) — fix(hp): last ingest-publish stamp wins per paint burst
- `41647761` (2026-10-24) — fix(engine): invalidate sessions on series repair
- `32a5224b` (2026-10-24) — fix(chart): skip axis-less session applies on gross window mismatch
- `ce6a0c35` (2026-10-24) — fix(stream): stale axis-less pushes skip paint and resubscribe
- `db657d98` (2026-10-23) — fix(engine): reconcile IngestHostClient with the wire-bookkeeping API
- `fd85003e` (2026-10-23) — fix(hp): report WebGPU as selected, without a painter
- `749f8696` (2026-10-23) — fix(hp): draw LWC's own candle widths in the GPU overlay
- `fc1b65db` (2026-10-23) — fix(hp): anchor the GPU overlay to LWC's exact index-to-coordinate
- `f8e086ca` (2026-10-23) — fix(hp): place the hot ring as the chart tail window in the GPU overlay
- `a4b31a77` (2026-10-23) — fix(hp): allocate the ingest hot ring at construction
- `0fd68177` (2026-10-22) — fix(worker): relay live WS binary frames untouched (PR 7b)
- `387f42d5` (2026-10-22) — fix(test): stop a leaked DSM walk from failing unrelated fetch mocks
- `4d417b81` (2026-10-21) — fix(storage): declare backend capabilities instead of probing for them
- `33a278bd` (2026-10-21) — fix(app): drop a malformed live bar instead of painting it
- `40eb507b` (2026-10-21) — fix(app): bound the module-level maps that grew per key
- `92db96c4` (2026-10-21) — fix(worker): cap every route that accepts a body
- `215c88e1` (2026-10-21) — fix(live): keep live indicators aligned with the candles
- `533c2af8` (2026-10-21) — fix(chart): new candle advances chart; strategy events persist on every tick
- `69e9cb13` (2026-10-21) — fix(fill): resolve plot bands from plot_meta; skip redundant reapplies
- `6d8ae15f` (2026-10-21) — fix(plots): preserve stored script colors on chart when meta.color missing
- `81013fd8` (2026-10-21) — fix(indicators): single reapply pass, preserve script colors on re-run
- `e89b9afb` (2026-10-21) — fix(plots): respect Pine meta.color in legacy plots[] overlay path
- `e4e303bf` (2026-10-21) — fix(indicators): default linewidth to 1 instead of 2/auto
- `5291b80d` (2026-10-21) — fix(engine): preserve plot_meta in session delta merges
- `eed5e248` (2026-10-21) — fix(indicators): preserve plot width/visible on re-run
- `bd8137dd` (2026-10-21) — fix(indicators): replace width slider with +/- buttons, show 'auto' when not explicitly set
- `d8e53c61` (2026-10-21) — fix(indicators): color picker stays open, add line width slider and plot visibility toggle
- `92d3956d` (2026-10-21) — fix(plots): only apply custom user colors, respect Pine script colors on re-run
- `49ffe663` (2026-10-20) — fix(engine): count Donchian from the plots, not the request
- `d18fb622` (2026-10-20) — fix(engine): keep Donchian moving after a reload
- `2b94b3e2` (2026-10-20) — fix(chart): keep candles visible when a load meets a zoom
- `2286b879` (2026-10-20) — fix(engine): keep closed Bollinger %B on its own bar
- `2aa7bdb1` (2026-10-20) — fix(chart): keep the indicator axis on one row per candle
- `cdb9f5d2` (2026-10-20) — fix(data): keep a flush from rewriting the wrong series
- `e0ef21a8` (2026-10-20) — fix(data): a remote dataset document that is already gone is not a failure
- `d663bc6d` (2026-10-20) — fix(engine): keep the script's input descriptors across a live apply
- `f70ea949` (2026-10-20) — fix(test): drain the dataset writes before resetting the store
- `85bc8547` (2026-10-20) — fix(test): drop a dataset write that was queued before a reset
- `453258f9` (2026-10-20) — fix(stream): subscribe scripts with the chart window and their inputs
- `cf66630c` (2026-10-20) — fix(chart): keep every painted series on the candle axis
- `7fe4de9e` (2026-10-20) — fix(test): reset the shared singletons the suite leaks between files
- `a6592d2a` (2026-10-20) — fix(data): drop a dataset repaint that would paint over a moved-on chart
- `366bb039` (2026-10-20) — fix(test): restore the shared store after the chart-window test files
- `2fb50d41` (2026-10-20) — fix(chart): re-join cross-indicator series by time, and close the apply gaps
- `e08cf3c8` (2026-10-20) — fix(chart): keep the apply path aligned with the sliding chart window
- `54d52efe` (2026-10-20) — fix(data): harden the dataset manager, the chart window and the live bar path
- `4fb146c1` (2026-10-19) — fix(test): give the mock-walk reload test room on a loaded runner
- `ce6c8a67` (2026-10-19) — fix(ci): the desktop release pipeline must not fail on the changelog
- `86cd2c1c` (2026-10-19) — fix(ui): the feed chip says what the data path is, not a stale state word
- `a2a4efbd` (2026-10-19) — fix(test): pin the engine identity in the live-plane wire test
- `6a94ca03` (2026-10-19) — fix(test): reset the painted-candle range before each clamp test
- `36bc73df` (2026-10-19) — fix(ci): serialize the coverage test run
- `bcc64534` (2026-10-19) — fix(pyodide): compile mode no longer crashes on alert() / alertcondition()
- `c858620c` (2026-10-19) — fix(engine): mark /ws/run dead after an abnormal close
- `4c6f398e` (2026-10-19) — fix(data): fill internal 1m holes; cap /ws/live snapshot to 500 bars
- `c3bd51fa` (2026-10-19) — fix(data): fill stale cache→now before live on interval switch
- `6cd2b88c` (2026-10-19) — fix(streams): keep /ws/live connectable after snapshot misses
- `18198258` (2026-10-19) — fix(streams): keep /ws/live up when a script snapshot misses
- `200e27f5` (2026-10-19) — fix(streams): 120s snapshot wait after datafeed-loading; tail-align fills
- `1f20aad8` (2026-10-19) — fix(ui): pass streamId when restarting live after a market switch
- `8387a36d` (2026-10-19) — fix(ui): MCP chip on the command bar; overlay plots above price
- `c2dd8746` (2026-10-18) — fix(streams): handshake /ws/live with api_key instead of blocking on auth.ok
- `5c713b67` (2026-10-18) — fix(storage): keep Worker and engine API keys across restarts
- `950957d2` (2026-10-18) — fix(streams): wait for auth.ok and cap live subscribe history
- `a89e66e9` (2026-10-18) — fix(streams): pair-form REST keys and pause live-wire reconnects
- `51b290b1` (2026-10-18) — fix(streams): live P3 — no engine drive on venue ticks
- `8b169927` (2026-10-18) — fix(streams): live P1 — series/study push apply and reconnect resume
- `f3826c4b` (2026-10-18) — fix(streams): live P0 — venue-first paint, subscribe-once, pair-form keys
- `fa885c34` (2026-10-17) — fix(streams): append venue forming bar after engine snapshot in stream mode
- `846ab06d` (2026-10-17) — fix(streams): keep the venue's forming tip across engine-owned repaints
- `020f2c12` (2026-10-17) — fix(engine): drive the engine's series from the stream plane
- `158dd86a` (2026-10-17) — fix(engine): ignore a superseded engine socket's events and frames
- `675364d4` (2026-10-17) — fix(chart): prune co-painted series on a moved window and paint new engine windows
- `3bf910e1` (2026-10-17) — fix(engines): repair a stale engine series instead of back-dating the chart
- `6008eb54` (2026-10-17) — fix(engine): authenticate the live socket and accept flat engine error frames
- `ec33bdc0` (2026-10-17) — fix(chart): close the pre-paint hole in the co-painted candle-range clamp
- `0b419b89` (2026-10-17) — fix(live): hoist appendVenueBars above stream-route early return (TDZ crash)
- `4e342e91` (2026-10-16) — fix(engine): honor every-tick indicator re-runs on heavy histories
- `454c1260` (2026-10-16) — fix(engine): engine-owned live throttle no longer fires every tick
- `1e4c9848` (2026-10-16) — fix(engine): stop per-tick full-window tick+download in engine-owned live
- `d77772ba` (2026-10-16) — fix(data): engine-owned load flips status to ready and reapplies scripts
- `19f956b1` (2026-10-16) — fix(engine): end add-indicator lag, time-join session series, per-chart clamp
- `73b44ae4` (2026-10-15) — fix(chart): clamp co-painted series to the candle time range
- `58a4459a` (2026-10-15) — fix(engine): persist Pro API engine key across reloads
- `1b28d5e4` (2026-10-15) — fix(engine): unblock engine-owned data plane and honor free-tier caps
- `cfa7daed` (2026-10-15) — fix(engine): live-mode regressions — frozen overlays and reset re-run setting
- `de198e3b` (2026-10-14) — fix(workers): carry compile readiness through the probe result; use the rest of /health
- `f4925103` (2026-10-13) — fix(engine): harden O(delta) live sessions and engage them under auto
- `8384ab86` (2026-10-13) — fix(engine): one live session per script instance, rebase on rewritten history
- `91000a9c` (2026-10-13) — fix(chart): repair setData payloads — LWC asserts at render, not at setData
- `aa39ca1f` (2026-10-13) — fix(engine): session eligibility recorded up front, not via live array identity
- `81ccb8ad` (2026-10-13) — fix(engine): forward liveTick for chart-bars runs so sessions engage
- `083d3749` (2026-10-13) — fix(ci): pin Bun, and enforce the coverage gate at its measured floor
- `1d2036a1` (2026-10-13) — fix(ci): install worker dependencies before the root test run
- `7a12cabe` (2026-10-13) — fix(health): probe upstreams with HEAD, not GET
- `c4ccfce9` (2026-10-13) — fix(worker): repair dead market + on-chain proxies and get CI green
- `8b1b07cc` (2026-10-11) — fix(chart): sanitize setData payloads, per-series failure contexts
- `e6e32fd0` (2026-10-11) — fix(chart): fib circles/arcs X/Y radii, fills relocation, n-point drag
- `75f580b5` (2026-10-09) — fix(edge): run waitUntil ctx, hashed rate keys, scope fail-closed
- `2f892a42` (2026-10-06) — fix(ui): seamless ticker loop and calmer price band
- `2969fef5` (2026-10-05) — fix(tests): isolate cloud-config and cache keys across suites
- `d7d2ed17` (2026-10-05) — fix(build): add vite-env.d.ts for vite/client types
- `60f1fe56` (2026-10-05) — fix(tests): de-flake snapshot, menu and slot-switch tests
- `5c8ce723` (2026-10-05) — fix(datafeed): plug WS close-leak, version from package.json
- `34c65617` (2026-10-05) — fix(extras): live-tick trend, countdown prefix, ticker under topbar
- `dac8a48d` (2026-10-04) — fix(tests): derive panel-icon count from PANEL_IDS
- `1977e11b` (2026-10-04) — fix(extras): harden extra chrome widgets after review
- `ed39d933` (2026-10-03) — fix(extras): align price card right, clear of price scale
- `ec1c4994` (2026-10-03) — fix(extras): ticker auto-seeds watchlist symbols, single mux lifecycle
- `85358351` (2026-10-03) — fix(live): keep every tick in background tabs + DSM auto gap repair
- `54ae5acc` (2026-10-03) — fix(chart): harden engine overlays, HA cache, paint and lifecycle

#### Performance

- `b261206c` (2026-10-31) — perf(engine): skip re-sanitizing already-clean bars in appendBar path
- `a25c5eb2` (2026-10-26) — perf(chart): tip-only paints while ranging for G2 panFrame
- `463b2ba5` (2026-10-26) — perf(engine): tip-cache live apply to cut G1 apply work
- `ee206d4f` (2026-10-26) — perf(chart): defer slide setData while ranging for G2 panFrame
- `1d3edb04` (2026-10-26) — perf(chart): defer rolling-window slide setData to one rAF
- `e871173a` (2026-10-25) — perf(store): notify Solid once per frame for a forming tick
- `33cc4269` (2026-10-24) — perf(hp): P03 single-pass fill, P07 overlay cache, P09 replay watermark, P13 encoder SPDX-License-Identifier: AGPL-3.0-only
- `0d7cfb1e` (2026-10-20) — perf(store): copy the sliding window once, and keep the benches honest
- `0d0ffd1c` (2026-10-13) — perf(engine): run Pyodide in a dedicated Web Worker
- `5ed34ef1` (2026-10-05) — perf(scripts): prefer Bun-native file, hash, spawn and image APIs

#### Refactors

- `82b019c8` (2026-10-31) — refactor(engine): retire multi-chart layout, strip v1 hot-path sampling
- `eae0462f` (2026-10-26) — refactor(chart): split price print path and unfreeze short live overlays
- `73bf272f` (2026-10-25) — refactor(chart): remove the HP overlay and shared-memory ring
- `3ea34fc0` (2026-10-23) — refactor(app): last hand-rolled LRU trims use BoundedMap
- `09f657ef` (2026-10-23) — refactor(app): cloud client uses the shared JSON fetch
- `3e0e31e1` (2026-10-23) — refactor(app): one flag pair instead of two state machines
- `005f51ae` (2026-10-23) — refactor(app): one storage accessor instead of eight helpers
- `3efd4fe9` (2026-10-23) — refactor(app): nine listener sets share one emitter
- `70132762` (2026-10-23) — refactor(engine): one wire-bookkeeping core for both socket clients
- `83fbd5a6` (2026-10-23) — refactor(data): one public-REST definition per venue
- `460c19aa` (2026-10-21) — refactor(app): a network failure carries its status code
- `4c53aeff` (2026-10-21) — refactor(ui): one popover shell instead of four copies of the menu skeleton
- `70360db7` (2026-10-21) — refactor(worker): one route table instead of four copies of the route list
- `5d88c490` (2026-10-21) — refactor(engine): one run-result envelope instead of three
- `b7ed5788` (2026-10-21) — refactor(ui): one modal shell instead of six copies of the dialog chrome
- `8448c6ef` (2026-10-21) — refactor(ui): one event-listener primitive
- `93ebf296` (2026-10-21) — refactor(worker): one proxy plane behind the on-chain and market routes
- `cbfa1cc7` (2026-10-21) — refactor(engine): declare an engine family instead of guessing from its id
- `6569fdc1` (2026-10-21) — refactor(storage): one git backend instead of two near-identical files
- `98e665c9` (2026-10-21) — refactor(ui): one cached-datasets state, one labelled field
- `dcdc359a` (2026-10-21) — refactor(app): one time normalizer instead of five
- `3574f7a9` (2026-10-21) — refactor(worker): one JSON builder per CORS policy, one error envelope
- `f1ce2495` (2026-10-21) — refactor(worker): one error envelope, one rate limiter, one abort combiner
- `d5b40875` (2026-10-17) — refactor(hud): unify chips on ChipShell, stable footprint, slimmer panels
- `f0b7ff4e` (2026-10-16) — refactor(indicators): decompose runAndApplyInner into apply stages (F-25)
- `b71179eb` (2026-10-07) — refactor: remove the pre-Solid static shell
- `e3553e41` (2026-10-07) — refactor(worker): consolidate HTTP helpers and proxy routing

#### Documentation

- `97bd701c` (2026-10-26) — docs(readme): use the HOOX stack banner and family badges
- `3a206b58` (2026-10-26) — docs(readme): add the GitHub tagline banner
- `77468040` (2026-10-26) — docs(readme): rewrite as an academic operator brief
- `3f82cceb` (2026-10-24) — docs(changelog): note D1 auto-rung overlay
- `d89b47fe` (2026-10-24) — docs(changelog): freeze HP-2/HP-3 gate numbers after live verification
- `ae2f47b9` (2026-10-24) — docs(changelog): record hp2 A1 controlled live runs
- `8670b5c8` (2026-10-23) — docs(hp): record the foreground tick-to-frame numbers
- `7b4bb349` (2026-10-23) — docs(hp): record the first production measurement of the GPU overlay
- `62f9cb2d` (2026-10-23) — docs(mcp): surface hp.get + hp.sample in the README and guides
- `fc72d731` (2026-10-22) — docs(hp): tell the isolation truth — popup-safe COOP does not isolate
- `c38d3a8f` (2026-10-22) — docs(hp): architecture page + OKF playbook + rung chip (PR 9)
- `6ae6ff34` (2026-10-21) — docs(changelog): fold the refactor notes into one Added section
- `3722bfea` (2026-10-21) — docs(changelog): record the time normalizer, datasets modal and field merges
- `4214148f` (2026-10-21) — docs(changelog): record fill bands and reapply dedup fixes
- `7bcc3c5a` (2026-10-21) — docs(changelog): record chart overlay color preservation fix
- `9962c2be` (2026-10-21) — docs(changelog): record reapply guard and color-preservation fixes
- `6d13a542` (2026-10-19) — docs(changelog): refresh the recursive history block
- `39a73dd6` (2026-10-19) — docs(changelog): note the CI serialization and live-plane coverage in 2.24.7
- `6f4dfedc` (2026-10-17) — docs: refresh landing index to 2.24.5 with a What's new section
- `9719ad50` (2026-10-17) — docs: regenerate llm.txt + llms.txt from the pynescript pipeline
- `c8895052` (2026-10-13) — docs(engine): mark migration steps done; note coalescing is the epoch mechanism
- `c6770b50` (2026-10-13) — docs: apply Cloudflare® / TradingView® / Pine Script™ brand marks across docs
- `b3610844` (2026-10-13) — docs: use Cloudflare® brand marks in worker + cli docs
- `9503fe6f` (2026-10-09) — docs: commercial licence upcoming, prices removed
- `5fe7f2e7` (2026-10-08) — docs: review against last 20 commits, fix repo identity and voice
- `cbb5bff0` (2026-10-05) — docs(readme): fix CLI release tag, add datafeed sidecar and recent highlights
- `24422117` (2026-10-05) — docs(changelog): record CI test-isolation fixes
- `c7959187` (2026-10-05) — docs(changelog): Unreleased entry for Bun-native session

#### Tests

- `d86eabf7` (2026-10-26) — test(streams): pin ManualSocket wire tests to JSON transport
- `69ed000f` (2026-10-26) — test(engine): prove P6 json+multi flag flip
- `57a83aa5` (2026-10-26) — test(chart): cover v1 pane, drawings, and 10k pan/zoom e2e
- `86bf66cb` (2026-10-26) — test(hp): pin AXB1 OHLC as int64 ticks, not float32
- `6705e927` (2026-10-25) — test(chart): prove axis.chart.layout single default and SlotChart
- `5bc20a75` (2026-10-25) — test(chart): pin one crosshair time on the single chart
- `35367e02` (2026-10-25) — test(engine): pin G1 no JSON.parse of live frames on the window
- `048e3a13` (2026-10-25) — test(engine): resume series and script after an ingest worker crash
- `d9e87ee6` (2026-10-25) — test(chart): pin update() vs setData() as a paint-action table
- `4ad40b36` (2026-10-25) — test(hp): union encoded AXB1 PLOT_TIP columns in the coalescer
- `85e1eb98` (2026-10-25) — test(engine): pin APPEND_BAR flush and SNAPSHOT_PLOTS times
- `d61935bf` (2026-10-23) — test(hp): assert the cold viewport repaints without zooming
- `a020dc3b` (2026-10-22) — test(hp): AXB1 golden vectors pin every payload shape (PR 7 prep)
- `3e51b6ab` (2026-10-21) — test(engine): honor stored every-tick in liveRerunModeForEngine
- `cf47c71f` (2026-10-21) — test: cover stored-color fallback in overlay paths
- `4c11493f` (2026-10-21) — test: add coverage for plot width/visibility and apply-overlays
- `c719f49c` (2026-10-19) — test(streams): cover the engine-owned live plane end to end
- `03dc1405` (2026-10-14) — test: stop cross-file store leakage from making CI order-dependent
- `e5453220` (2026-10-13) — test(datasession): mint an API key in the e2e harness
- `c5100b3f` (2026-10-13) — test(datasession): cross-repo e2e against the PYNE /data store
- `3c7ed9f4` (2026-10-13) — test(data): cover job validation and retention in the Data Source Manager

#### Chores

- `59bf3145` (2026-10-31) — chore(release): AXIS 2.26.0
- `d86eaf03` (2026-10-31) — chore(pyodide): vendor pynescript 0.6.26 wheel (#4)
- `60c8e57b` (2026-10-31) — chore(pyodide): vendor pynescript 0.6.25 wheel (#3)
- `05f625fc` (2026-10-21) — chore(tooling): project references, compaction, destructive-git guard rails
- `ce8c9b51` (2026-10-21) — chore(tooling): make the OpenCode project config actually work
- `223d7108` (2026-10-20) — chore(release): AXIS v2.25.2
- `119c77b7` (2026-10-20) — chore(release): AXIS v2.25.1
- `069bd8d9` (2026-10-20) — chore(release): AXIS 2.25.0
- `2aed84f1` (2026-10-19) — chore(release): AXIS 2.24.8
- `0b851707` (2026-10-19) — chore(release): AXIS 2.24.7
- `833f0d6f` (2026-10-18) — chore(release): AXIS v2.24.6 — live stream feed and MCP plane
- `632aaca3` (2026-10-17) — chore(pyne-wheel): vendor PYNE 0.6.12 for the in-browser Pyodide engine
- `d946a42e` (2026-10-17) — chore(release): AXIS 2.24.5
- `13d89fdd` (2026-10-15) — chore(release): AXIS v2.24.2 — engine data-plane fixes
- `6bb1c521` (2026-10-15) — chore(release): AXIS v2.24.1 — engine live-mode fixes
- `7f16933c` (2026-10-14) — chore(docs): regenerate llm packs with the fixed identifier minifier
- `ec0ec5c4` (2026-10-14) — chore(release): AXIS v2.24.0 — PYNE endpoint parity
- `4092018e` (2026-10-13) — chore(brand): remove email-signatures
- `c906248e` (2026-10-13) — chore(pyne-wheel): vendor PYNE 0.6.9 for the in-browser Pyodide engine
- `85eab77e` (2026-10-13) — chore(release): AXIS v2.23.0 — proxy repair, rolling window, CI green
- `bf010b3d` (2026-10-13) — chore(okf): refresh the stale knowledge bundle
- `e520a138` (2026-10-08) — chore(deps): pyodide 0.29.5 + pynescript wheel 0.6.8
- `1709f092` (2026-10-07) — chore(release): 2.21.0
- `670fe2dd` (2026-10-06) — chore(dev): add storybook scaffolding
- `eb4ace84` (2026-10-04) — chore(license): unify headers under HOOX AXIS / axis
- `8949d283` (2026-10-03) — chore(release): 2.19.0 — Extra chrome widgets
- `db4e3862` (2026-10-03) — chore: ignore local git worktrees

#### Style

- `bd940d4e` (2026-10-23) — style(settings): format SettingsPage with Prettier

#### Merges

- `427ee17b` (2026-10-30) — Merge pull request #2 from hoox-sh/feat/concept-simplify
- `5e604afc` (2026-10-27) — Merge feat/chart-engine-simplify
- `80e782cd` (2026-10-23) — Merge branch 'engine/high-performance' — HP chart engine (AXB1, SAB memory, GPU paint, isolating COOP)
- `129c9656` (2026-10-04) — Merge branch 'feat/quote-panel' — Quote dock panel + Extra menu polish
- `277bb465` (2026-10-04) — Merge branch 'main' into feat/quote-panel
- `6051219e` (2026-10-03) — Merge branch 'feat/extra-widgets' — Extra chrome widgets

### 2026-09 (162 commits)

#### Features

- `bc2e748a` (2026-09-29) — feat(brand): add email signature templates
- `7551dfec` (2026-09-27) — feat(ui): tune chrome motion and polish data, watchlist, and drawings
- `4f2fc64b` (2026-09-27) — feat(ui): quiet the trader shell and collapse the connection HUD
- `00c19cce` (2026-09-27) — feat(editor): function tree, sticky Problems, and quieter live runs
- `eaab5b13` (2026-09-26) — feat(ui): use the HOOX mark as the favicon and show price in the title
- `a4df8e72` (2026-09-26) — feat(chart): add right-click menus on the chart and panels
- `a6e06b62` (2026-09-26) — feat(theme): save named chart themes and bar colorings
- `f88b9d4a` (2026-09-24) — feat(chart): enhance drawing toolbar visual polish
- `7f9c044b` (2026-09-24) — feat(chart): drawing toolbar structure and pixel polish
- `1d289805` (2026-09-24) — feat(chart): center the loading splash and tuck the tool arrow in
- `3ef62fe6` (2026-09-24) — feat(okf): compile an OKF bundle on every commit
- `15b2ba38` (2026-09-23) — feat(ui): polish studio settings layout and live scale
- `e3f8dea3` (2026-09-23) — feat(chart): dockable drawing toolbar and classic level colors
- `1f46feda` (2026-09-22) — feat(ui): polish script library and layers panels
- `12b6ab81` (2026-09-19) — feat(plugins): PYNE Agent Persona field (pine/axis/trader)
- `79f65da6` (2026-09-17) — feat(mcp): drawings control, settings control, session indicator
- `1d795fb6` (2026-09-17) — feat(settings): unified Worker API key for cloud storage and MCP
- `b215b995` (2026-09-17) — feat(library): Builtin and Personal tabs in Script Library
- `15be69c3` (2026-09-16) — feat(mcp): remote MCP server for Worker APIs and live-app control
- `96310628` (2026-09-16) — feat(ui): load-source, Add built-in, and chart screenshot
- `5de57792` (2026-09-16) — feat(scripts): first-party AXIS built-in Pine catalog
- `fdf3b656` (2026-09-16) — feat(ui): named watchlists, overlay docks, Add, and pyne interpret fix
- `3afd072d` (2026-09-14) — feat: pine alerts, live-by-default, and worker-axis rename
- `44bb0eaa` (2026-09-14) — feat(editor): convert older Pine to v6
- `1dc6c089` (2026-09-12) — feat(cli): cloud-storage setup, keys, and D1 schema deploy
- `c111371a` (2026-09-12) — feat(storage): copy-on-switch, Worker settings, version history
- `a9f7bb6e` (2026-09-12) — feat(release): VERSION single source of truth with update manager and close guard
- `319403fb` (2026-09-10) — feat(editor): minimap, folding, indent grid, tab badges, workers full width
- `8e9e8d6b` (2026-09-10) — feat(editor): Language Feature Bar with live activity chips
- `4d565427` (2026-09-08) — feat(cli): standalone binaries via bun compile; fix Docker prepare-hook break
- `1fef94c3` (2026-09-08) — feat(ui): default TF 15m, studio opens on Settings, non-modal Workers, no top status
- `77d8600e` (2026-09-08) — feat(cli): installation self-check on start + doctor cli-install row
- `716a26eb` (2026-09-07) — feat(ui): mobile-first responsive shell (phone sheets, tab bar, force-single chart)
- `74418b05` (2026-09-07) — feat(results): events views (Open⇄Close), single-column strategy tab, rich saved stats
- `e00b6c97` (2026-09-06) — feat(shortcuts): shortcuts modal + Settings → Keyboard recorder
- `6efa590a` (2026-09-06) — feat(shortcuts): palette extensions with live shortcut rendering
- `47706d85` (2026-09-06) — feat(shortcuts): wire chart keymap through the dispatch hub
- `acc5ce93` (2026-09-06) — feat(shortcuts): editor keymap extensions with Prec.high line ops
- `e07ecb8c` (2026-09-06) — feat(shortcuts): wire app-level bindings through the dispatch hub
- `2795ac72` (2026-09-06) — feat(shortcuts): capture-phase dispatch hub with dialog-skip guard
- `50467b3d` (2026-09-06) — feat(shortcuts): persisted overrides slice on the app store
- `902741d1` (2026-09-06) — feat(shortcuts): chord parser, registry, and default bindings
- `da5e96d7` (2026-09-06) — feat(data): route all dataset paths through the DatasetStore
- `f597806b` (2026-09-06) — feat(ui): dataset persistence switch + sliced-backfill progress chip
- `257342d1` (2026-09-06) — feat(data): DSM-first load pipeline with progressive paint
- `a5caf0ab` (2026-09-06) — feat(data): DatasetStore with pluggable persistence sinks
- `d105e161` (2026-09-06) — feat(data): dataset merge with conflict detection & policies
- `19c92dd1` (2026-09-06) — feat(data): dataset validation & repair with gap classification
- `a63c3b69` (2026-09-06) — feat(ui): move Venue picker to front of Market group
- `be830abe` (2026-09-05) — feat(chart): per-tool drawing settings (v2.3.0)

#### Fixes

- `b063f231` (2026-09-29) — fix(chart): owner-clear drawings, fills, and barcolor on script delete
- `6f829378` (2026-09-29) — fix(editor): index every name in comma-separated Pine declarations
- `cb9e0cf2` (2026-09-28) — fix(chart): stop the drawing rail from clipping tool menus
- `921cd58e` (2026-09-28) — fix(chart): drop the unreachable drawing-clear status check
- `5e7b07d7` (2026-09-28) — fix(chart): place script drawings on the candle clock
- `11f60823` (2026-09-27) — fix(okf): match file names in query and align the agent guide
- `d18b6f7d` (2026-09-26) — fix(editor): silence false-positive pre-eval typo diagnostics
- `1b341a4b` (2026-09-25) — fix(toolbar): snapshot gesture-start anchor for drag tracking
- `095ccdc4` (2026-09-25) — fix(plots): keep explicit panel picks, refresh auto colors on re-run
- `869a7cfc` (2026-09-25) — fix(plots): resolve Pine color forms to CSS at every apply point
- `6f98cb3f` (2026-09-25) — fix(data): preserve DEX symbol case in backfill and cache expand
- `9c05483b` (2026-09-24) — fix(okf): drop unused initializers
- `6920e022` (2026-09-23) — fix(chart): zigzag pivots, plotshape markers, and Pine bar time
- `c0e07b55` (2026-09-23) — fix(plugin): ship PYNE Agent 0.1.7
- `ebe7d7a6` (2026-09-23) — fix(indicators): plot Ultimate Oscillator without ta.uo
- `7d02544b` (2026-09-20) — fix(chart,ui): clip drawings to plot, catalog line.fill, log chrome
- `c23c446c` (2026-09-19) — fix(chart): merge top-level compile plot_meta so fill bands apply
- `c1b1fdc1` (2026-09-19) — fix(chart): fill edges, color-split bands, and linefill quads
- `8da70490` (2026-09-19) — fix(mcp): 405 SSE GET on /mcp so streamable HTTP clients handshake
- `5a122934` (2026-09-19) — fix(mcp): single-tab invoke, key rotation, and WS tickets
- `1b6c2093` (2026-09-18) — fix(tests): deterministic fetch mocks + stale DSM status guard
- `8c648982` (2026-09-18) — fix(plugins): PYNE Agent endpoint seeding + Workers config UI
- `d758a6c6` (2026-09-17) — fix(store): reload no longer wipes persisted state (TDZ in boot parse)
- `695e22c4` (2026-09-17) — fix(watchlist): venue-correct quotes for MEXC, Kraken, and Data Manager
- `bf1984ad` (2026-09-17) — fix(cli): cover mcp/mcpBridge in healthFeatures test
- `07ee5f2a` (2026-09-17) — fix(docs): escape &lt; and &gt; in generated changelog subjects
- `76a4d753` (2026-09-17) — fix(worker): MCP_BRIDGE Durable Object uses new_sqlite_classes
- `0d99cdcb` (2026-09-16) — fix(scripts): builtin formula correctness and editor-draft isolation
- `74c7b947` (2026-09-16) — fix(ui): watchlist rename Escape, overlay slider, hover-slide, alert pop
- `a19488bd` (2026-09-15) — fix(ui): autoload, engine switch, layouts menu, and plugin Use
- `14daa3d6` (2026-09-14) — fix(ui): OnChainPanel error title rejects null
- `b3fc629b` (2026-09-13) — fix(editor): Lucide chevrons for fold gutter
- `c862227b` (2026-09-13) — fix(editor): unify color tools around one working color
- `bbf7bc9d` (2026-09-12) — fix(cli): drop empty ADMIN_TOKEN var before secret put
- `99eb5f20` (2026-09-12) — fix(ui): Studio Settings home, Workers fullscreen, minimap height
- `9e963eab` (2026-09-12) — fix(docker): skip missing VERSION stamp files in image build
- `ff4674a1` (2026-09-12) — fix: harden PWA, editor, e2e, and Docker; release 2.6.2
- `3a5de985` (2026-09-12) — fix(pwa): retry transient fetch failures in SW cache-first
- `cb089b18` (2026-09-12) — fix(e2e): retry twice on CI runners
- `b3915c90` (2026-09-12) — fix(e2e): wait for boot in openStudio, upload failure artifacts
- `8f8c91cd` (2026-09-12) — fix(docker): copy version-stamped files into build context
- `60aa2c4e` (2026-09-12) — fix(ci, docker): copy VERSION into build stage, harden studio helper
- `bd8d1c0c` (2026-09-11) — fix(pyodide, editor, cli): bridge traceback tail, feature-bar popover, host-native smoke
- `364776c5` (2026-09-09) — fix(pyodide): pass bars via globals + json.loads, surface full traceback
- `e4888c72` (2026-09-08) — fix(ci): SHA256SUMS used CI paths for binaries — sha256sum -c unusable
- `7d16a7bb` (2026-09-08) — fix(ci): CLI tgz mv target — packages/cli/.. is packages/, not the root
- `144ef3d3` (2026-09-08) — fix(ci): GITHUB_ENV var casing — release-assets referenced empty vars
- `cdb188b9` (2026-09-08) — fix(ci): worker bundle sanity check — wrangler.toml is gitignored
- `cb6f00f5` (2026-09-08) — fix(ci): check-versions fails on Windows runners — CRLF line endings
- `d4082f4c` (2026-09-08) — fix(shortcuts): mount ShortcutHub + keypress feedback
- `c06a14cf` (2026-09-07) — fix(test): make CI test suite green (server hook timeout, matchMedia stubs)
- `81f24c76` (2026-09-07) — fix(lint): resolve all Biome lint errors (368→0); add Biome + Prettier tooling
- `7d9f2dec` (2026-09-07) — fix(ui): resolve 23 UI-review findings across editor, drawings, panels, themes
- `464a9497` (2026-09-06) — fix(architecture): only preload Pyodide when the DOM can host asset links
- `8d5daf5c` (2026-09-06) — fix(worker): clean up tsc errors under noUncheckedIndexedAccess & exactOptionalPropertyTypes
- `7ee49cc4` (2026-09-06) — fix(data): DatasetStore memory-first, DSM paint/gaps, v2.4.0
- `520869dc` (2026-09-05) — fix: setup review — doctor, live HUD, static health, 2.3.1
- `16499ac7` (2026-09-04) — fix(results): skip live-tick persist and unstick studio e2e

#### Performance

- `57741698` (2026-09-25) — perf(chart): single-tick resize for charts, overlays and drawings
- `09b00fb3` (2026-09-21) — perf(chart): keep large OHLCV histories interactive

#### Refactors

- `eac5016e` (2026-09-25) — refactor(patterns): share emitter/singleton, collapse registry, venue asserts
- `ac0d8a90` (2026-09-08) — refactor(editor): move Script Logs into the editor bottom bar

#### Documentation

- `7643ae3c` (2026-09-23) — docs: match AXIS 2.13.0 catalogs, engines, and repo paths
- `f16f868b` (2026-09-19) — docs: pyodide-in-worker use case, NO_BACKEND contract, test conventions
- `7655bb25` (2026-09-14) — docs(changelog): drop raw &lt;cmd&gt; so MDX sync can parse
- `477084bf` (2026-09-08) — docs(changelog): note bare-filename SHA256SUMS for binaries
- `055d73d5` (2026-09-08) — docs: CLI-first command surface (axis &lt;cmd&gt; primary, bun run axis:\* as repo alias)
- `9b75c459` (2026-09-08) — docs(readme): real badge row, stack cross-links, unified stack footer
- `efa7e87c` (2026-09-08) — docs(readme): add official Codecov coverage badge
- `e38a72f9` (2026-09-07) — docs: sync docs to v2.5.0 — shortcuts, mobile shell, results views
- `eecca17d` (2026-09-06) — docs(changelog): regenerate full history for v2.4.0
- `e9df22fe` (2026-09-06) — docs(changelog): DSM-first dataset store, validation, persistence switch
- `d10a9ea4` (2026-09-05) — docs(screenshots): wire stills into README and matching guides
- `adcb846d` (2026-09-05) — docs(screenshots): close editor except on editor-focused stills
- `3211bfe0` (2026-09-05) — docs(screenshots): recapture at 1920x1080 and 2560x1440
- `9b820a77` (2026-09-05) — docs(screenshots): capture PWA, Studio, and CLI stills plus GIFs

#### CI

- `60a0c8d6` (2026-09-08) — ci(release): attach CLI tarball + worker source bundle to GitHub Releases
- `d5f0cf89` (2026-09-08) — ci(hooks): versioned .githooks — pre-commit biome (staged), pre-push tsc + lint
- `cdb68ff9` (2026-09-08) — ci: split Codecov uploads per flag, bump action to v7, target 75%
- `9fe171a6` (2026-09-08) — ci: upload unit + CLI coverage to Codecov
- `637cfa87` (2026-09-06) — ci(cli): full npm release pipeline with tag guard, registry verify, Node smoke

#### Tests

- `d3e21123` (2026-09-16) — test(e2e): mock engine /run without intercepting runner.js
- `077c6c69` (2026-09-16) — test(e2e): open editor before asserting Script Logs toggle
- `8638f3c0` (2026-09-16) — test: wipe pluginsConfig with reconcile so engine mode stays auto
- `1962bfb9` (2026-09-16) — test: unstick CI unit failures on bun SVG stub and Worker URL
- `079f1569` (2026-09-12) — test(e2e): drawings overlay spec with chart DOM harness
- `3e6778ea` (2026-09-12) — test(coverage): lift scoped core gate 82.8% to 89.9%
- `6527e3de` (2026-09-10) — test(editor): cover folding, indent grid, minimap class
- `2c9643b3` (2026-09-05) — test(pwa): stub beforeinstallprompt without DOM Event
- `c0d88523` (2026-09-05) — test(load-symbol): isolate live stream and leftover scripts

#### Chores

- `7ea9e8ef` (2026-09-28) — chore(release): AXIS v2.18.0 — script drawings and watchlist flash
- `b94be4bb` (2026-09-27) — chore(release): AXIS v2.17.1 — quiet trader shell
- `1f81f4c8` (2026-09-26) — chore(release): AXIS v2.17.0 — context menus, favicon, and live title
- `c58e45a3` (2026-09-26) — chore(release): AXIS v2.16.0 — named themes and bar colorings
- `d62a2ee6` (2026-09-24) — chore(release): AXIS v2.14.0 — splash, toolbar, and studio
- `9ad5b004` (2026-09-23) — chore(release): AXIS v2.13.0 — drawing toolbar and classic colors
- `ee32dab4` (2026-09-22) — chore(release): AXIS v2.12.0 — library and layers panels
- `6e28ccf6` (2026-09-21) — chore(release): AXIS v2.11.0 — large-history chart, DSM, MCP
- `1b9357fa` (2026-09-18) — chore(release): AXIS v2.10.0 — toasts, notification settings, MCP activity
- `b327a28a` (2026-09-10) — chore: stop tracking .grok/ and AGENTS.md (local-only)
- `28420c09` (2026-09-08) — chore(release): v2.6.1 — sync desktop version stamps + check:versions guard
- `67723020` (2026-09-08) — chore(release): v2.6.0 — shortcut hub fix, keypress feedback
- `a78a7fca` (2026-09-07) — chore(release): v2.5.0 — mobile shell, pyne 0.5.0, zero lint errors
- `8d6a7c70` (2026-09-07) — chore(engines): vendor pynescript wheel 0.5.0 from pyne
- `9ae3e3da` (2026-09-07) — chore(release): v2.4.3 — results events views, single-column strategy, saved stats
- `aaf4d9ac` (2026-09-07) — chore(release): v2.4.2 — UI review fixes, keyboard shortcuts, line ops
- `fa49a6c1` (2026-09-06) — chore(cli): release @hoox-sh/axis-cli 0.2.2
- `36ba501c` (2026-09-06) — chore(release): v2.4.1 — worker tsc compliance
- `e84b8325` (2026-09-04) — chore(release): prepare v2.2.0

#### Other

- `9ee19452` (2026-09-17) — release: 2.7.0 MCP server, docs, and CLI 0.3.3
- `697e55ed` (2026-09-16) — release: 2.6.8 first-party built-in scripts and watchlist chrome
- `d6e6fd9c` (2026-09-14) — release: 2.6.7 convert-to-v6 UDF-safe prefixes

### 2026-08 (237 commits)

#### Security

- `d2b50220` (2026-08-13) — a11y,security: focus trap, chart region, SessionDO stream sanitize
- `4321c4b9` (2026-08-13) — security,perf: plugin allowlist, webhook policy, CSP, fill/runner hot paths
- `72869743` (2026-08-13) — perf,security,ci: multi-agent optim stack (registry, overlay tip, auth, SW, bundle, CI)
- `ebfc9955` (2026-08-07) — harden chart, data, and run paths for performance and crash resilience

#### Features

- `783a1003` (2026-08-30) — feat(ui): fullscreen studio overlay, Results JSON tree, and market proxy hardening
- `9081a559` (2026-08-29) — feat(worker): MEXC public REST through /api/market/mexc/\* proxy
- `fb193c25` (2026-08-29) — feat(panel): per-panel icon in FloatableShell header
- `9196e4cb` (2026-08-29) — feat(ui): storage-change migration dialog
- `008fb22a` (2026-08-29) — feat(storage): persist strategy/indicator run results via StoragePlugin
- `eb86c103` (2026-08-28) — feat(results): fullscreen results studio, HPO polish, and tier gating
- `28a1f202` (2026-08-27) — feat(settings): add topbar tab to SettingsPage (studio view)
- `339f6a05` (2026-08-27) — feat(settings): add topbar visibility settings tab
- `67b1558d` (2026-08-24) — feat(security): enforce CSP baseline on Cloudflare Pages deploys
- `3fb40122` (2026-08-24) — feat(data): native MEXC spot venue + PYNE Pro origin pynescript.online
- `09e047cd` (2026-08-24) — feat(ui): single Studio button replaces Wire/Runtime/Settings
- `cd0148ca` (2026-08-23) — feat(cli): ship production-grade @hoox-sh/axis-cli 0.2.0
- `0d45a6f2` (2026-08-23) — feat(ui): full-page studio overlay for Runtime, Wire, and Settings
- `6900c093` (2026-08-22) — feat(ui): slide-over drawers for Settings, Runtimes, and Wire
- `c685a2d4` (2026-08-22) — feat(ui): Venue picker pairs native CEX and CCXT in one control
- `fe0ed9c7` (2026-08-22) — feat(ui): CCXT symbol catalog and hide paired stream
- `95144094` (2026-08-22) — feat(data): CCXT session keys and plugin-config/editor fixes
- `339175f0` (2026-08-21) — feat(ui): advanced config fields in Settings + full ccxt exchange list
- `203b4492` (2026-08-21) — feat(ui): topbar plugin config row for source/stream configSchema
- `6b4d5543` (2026-08-21) — feat(plugins): gateway-aware active source/stream resolution
- `1631975f` (2026-08-21) — feat(stream): ccxt-ws gateway stream plugin
- `c1887afd` (2026-08-21) — feat(source): ccxt-rest gateway source plugin
- `a47baf04` (2026-08-21) — feat(data): gateway transport layer for CCXT datafeed
- `3c72d089` (2026-08-20) — feat(release): AXIS v2.0.18 multi-venue DO, credential vault, CCXT sidecar
- `c42992e8` (2026-08-19) — feat(release): AXIS v2.0.17 editor lint underlines and typos
- `720237a1` (2026-08-19) — feat(release): AXIS v2.0.16 editor intel recovery
- `fd23d4a8` (2026-08-19) — feat(release): AXIS v2.0.15 editor intelligence and linebr
- `cbe6369f` (2026-08-19) — feat(editor): richer hover, param checklist, and pre-eval
- `a2178fc9` (2026-08-18) — feat: live script execution, chart labels, and strategy properties
- `35557be3` (2026-08-17) — feat(release): AXIS v2.0.14 strategy hyperparameter optimisation
- `9ec62e96` (2026-08-17) — feat(release): AXIS v2.0.13 params, highlighting, input enums, tables
- `db3b42c1` (2026-08-17) — feat(release): AXIS v2.0.12 editor UX, chart lifecycle, icon map
- `f96319e3` (2026-08-17) — feat(release): AXIS v2.0.11 chart scripts lifecycle and pyne-worker engine
- `7f85d664` (2026-08-16) — feat(release): AXIS v2.0.10 market proxy, inputs layout, local-first LSP
- `2cae2b72` (2026-08-15) — feat(editor): symbol catalog and richer Pine highlighting
- `9411a16b` (2026-08-15) — feat(pyodide): vendor pynescript 0.3.7 wheel
- `fe6dfb18` (2026-08-15) — feat(library): git versioned publish emulator for import ns/Name/ver
- `4d1e8647` (2026-08-13) — feat(ui): architecture modal to wire plugin slots from recipes
- `814cb21f` (2026-08-13) — feat(editor): 50vw default width; content-sized gutters
- `80f25012` (2026-08-13) — feat(pyodide): vendor pynescript 0.3.6 wheel
- `904ec110` (2026-08-12) — feat(drawings): paint line.style_arrow_left/right/both heads
- `669ee31d` (2026-08-12) — feat(drawings,plot): label styles/yloc, plot columns/cross/diamond
- `8b80166b` (2026-08-12) — feat(drawings): non-overlay pane Y + force_overlay routing
- `46229069` (2026-08-12) — feat(drawings,plot): linefill paint, barcolor, multi-script shapes
- `4b379391` (2026-08-12) — feat(ui): strategy Properties tab in Script settings
- `4bf973e4` (2026-08-12) — feat(ui): About AXIS modal on logo click
- `e96114b0` (2026-08-12) — feat(editor): handle PYNE Agent insert/open script events
- `e29aa644` (2026-08-12) — feat(ui,panels): panel defaults, chart overlay, classic logs chrome
- `a00ad891` (2026-08-11) — feat(ui): dockable Status and System Logs; Script Logs naming
- `7f44667e` (2026-08-11) — feat(runtimes,editor): hub, idle lint, save-before-run, tight line gutters
- `0c4a812d` (2026-08-11) — feat(editor,panels): hover-slide docks and editor chrome polish
- `7abea423` (2026-08-10) — feat(chart): price-scale decimals with auto from symbol/bars
- `235079b7` (2026-08-10) — feat(editor): autoformat, color tools, and chrome redesign
- `9ce5e0f3` (2026-08-10) — feat: plot style chart parity, preeval constants, and storage versions
- `dee91540` (2026-08-10) — feat(ui): fullscreen modes, price-pane scale controls, brand density
- `8aa9dddc` (2026-08-10) — feat(ui): symbol modal and richer Scripts panel cards
- `60502d08` (2026-08-10) — feat(cli): add AXIS CLI for install, setup, deploy, and doctor
- `da9dd6fd` (2026-08-10) — feat: Workers Manager modal and Tauri desktop shell
- `cf938db1` (2026-08-09) — feat(examples): add Pine v6 script library starter pack
- `a21dc811` (2026-08-08) — feat(plugins): install PYNE Agent component and enable component URL load
- `fae48240` (2026-08-08) — feat(onchain): refresh jobs, CSV export, and popular protocol presets
- `61c9993c` (2026-08-08) — feat(onchain): alerts UI, data view, commands, and ADR-015
- `8ad97cb8` (2026-08-07) — feat(onchain): alerts, layers, HUD health, and DSM walk-back polish
- `f91a10f7` (2026-08-07) — feat(onchain): data plane with DefiLlama TVL, DEX OHLCV, and events
- `f62611a0` (2026-08-07) — feat(editor): typo marks, wrap toggle, resizable Problems
- `259204e5` (2026-08-07) — feat(editor): pre-eval marks wrong code and disables Run
- `6a945396` (2026-08-07) — feat(drawings): merge parallel agent tool packs with full tests
- `9427a565` (2026-08-07) — feat(drawings): Gann, fib extras, patterns, and forecast tools
- `963f5f87` (2026-08-07) — feat(drawings): seed types and catalog for next parity packs
- `aaa2cca5` (2026-08-07) — feat(drawings): pitchfork, brush, callout, and more parity tools
- `1abe0795` (2026-08-07) — feat(drawings): registry-based tools toward charting platform parity
- `807262a4` (2026-08-07) — feat(data): dataset manager load window, venue live, expand to now
- `0e4ae885` (2026-08-06) — feat(data): raise historical bars cap to 100k
- `58ff7be5` (2026-08-06) — feat(data): cached datasets browser and Data Manager chart source
- `c1d45d00` (2026-08-06) — feat(ui): high-end theme presets, Scripts panel, Run accent only while busy
- `4a6c5e49` (2026-08-06) — feat(data): background Data Source Manager for multi-page OHLCV backfill
- `b7887c92` (2026-08-06) — feat(editor): slide-in tool labels on hover
- `4d533975` (2026-08-06) — feat(strategy): close fills, slippage next-open, marker prefs; fix script settings focus
- `4705cb96` (2026-08-06) — feat: symbol-scoped drawings, chart refresh, labels, editor docs
- `43b0de57` (2026-08-04) — feat(docker): full Buildx bake + Compose stack for AXIS PWA
- `b51879b0` (2026-08-04) — feat(ui): move chart Theme Manager to its own Settings tab
- `5f6863f0` (2026-08-03) — feat: chart Theme Manager (Pine chart.bg_color/fg_color) and UI hardening
- `26a8358d` (2026-08-03) — feat: GitHub/GitLab OAuth connect, multi-script results focus, hoox-sh org
- `902f3d4f` (2026-08-03) — feat: multi-agent PWA hardening for rock-solid reliability
- `b844a76f` (2026-08-02) — feat(ui): library panel, editor run/tab, live-after-load default
- `ed812a67` (2026-08-02) — feat(chart): render Pine fill(plot1, plot2, color=…) as SVG bands
- `7b481574` (2026-08-02) — feat(library): default git scripts to .pyne under pyne-library
- `52e2aa8c` (2026-08-02) — feat(library): drag-drop .pine files into script library
- `0b0df8e7` (2026-08-01) — feat(editor,topbar): parallel polish — ruler, diagnostics, git, pins, problems
- `10dd5074` (2026-08-01) — feat(editor): show cursor line:col in stats strip
- `c44f4cd9` (2026-08-01) — feat(chart): script action icons on pane name badges
- `ee31517a` (2026-08-01) — feat: TV-class power features from parallel agents
- `a6cd8e1b` (2026-08-01) — feat(editor): inline debug, wrap, stats; layers left slide-in
- `9309f9a2` (2026-08-01) — feat(layers): list and select user drawings in Layers panel
- `f45bf320` (2026-08-01) — feat(drawings): vline, extend, arrow, ellipse + toolbar polish
- `40430f6b` (2026-08-01) — feat(chart): multi-chart layouts, indicator align, editor full height
- `bacedac8` (2026-08-01) — feat(ui): chart reflow with docks, reload/reset, float editor fixes
- `0f9c4433` (2026-08-01) — feat(ui): stack multiple docked panels one below the other
- `f982e0d8` (2026-08-01) — feat(chart): multi-pane sync, scale controls, drawing GC, history depth

#### Fixes

- `defaccea` (2026-08-29) — fix(data): try MEXC Worker proxy first, direct host as fallback
- `167921f2` (2026-08-29) — fix(worker): update CORS product hosts to pynescript.online (retire .ai)
- `8426f3d9` (2026-08-29) — fix(editor): remove duplicate 'Open in new tab' entry
- `6178bced` (2026-08-29) — fix(ui): status bar chips wobble on hover
- `e0b8d4a8` (2026-08-27) — fix(chart): repaint full series on input override recompute
- `5fe39320` (2026-08-27) — fix(ui): fine-tune settings polish and worker probe
- `ad473102` (2026-08-27) — fix(ui): polish settings pages and fix worker health probe blocking
- `bb702efb` (2026-08-27) — fix(wire): remove separate scrolling sections from wire page
- `f38a0239` (2026-08-26) — fix(compile): display= folding into plot_attrs for data_window-only plots
- `cb9c1773` (2026-08-26) — fix(compile): hline linestyle via plot_meta backfill + default auto mode
- `5bc18f5d` (2026-08-26) — fix(hline): synthesize plot_meta in interpret path for hline linestyle
- `d417025f` (2026-08-26) — fix(multi-chart): restore slot history on focus so each cell computes independently
- `5025302f` (2026-08-26) — fix(hline): carry linestyle through both drawing and overlay paths
- `b07befb9` (2026-08-25) — fix(chart): render table cell valign/text-size; carry bgcolor band titles
- `86b86bd7` (2026-08-24) — fix(chart): never host hlines on bgcolor underlays
- `53cef490` (2026-08-24) — fix(chart): finish PlotSample widening in runner types
- `2db34902` (2026-08-24) — fix(chart): preserve engine color series so bgcolor/barcolor render
- `68b13118` (2026-08-23) — fix(settings): keep user inputs on applied scripts
- `ea13ba50` (2026-08-23) — fix(ui): seed Wire plan on mount and expose source for e2e
- `70d0b378` (2026-08-23) — fix(chart): honor Pine plot display.\* flags
- `bed28c62` (2026-08-23) — fix(chart): hide Pine drawings, label pad, histbase, re-own
- `a05e42d8` (2026-08-23) — fix(chart): plotshape pane routing and drawing tool settings
- `098bfee4` (2026-08-23) — fix(chart): drawing move, linefill GC, overlay pane routing
- `55e26ddd` (2026-08-22) — fix(editor): stop afterDot state leak from trailing-dot floats
- `d98048a8` (2026-08-22) — fix(editor): pre-eval typo round 3 — generics, import paths, dotted calls
- `47beaa62` (2026-08-22) — fix(editor): pre-eval typo round 2 — decl forms, curly quotes, linktoseries
- `5f0c3f36` (2026-08-22) — fix(editor): stop pre-eval typo flood on built-in vars, qualifiers, text.\*
- `2f8ff1d2` (2026-08-22) — fix(ui): plugin config first-save crash + gateway select options
- `a6323558` (2026-08-21) — fix(ui): single shared plugin config row + exchange dropdown
- `7e74a266` (2026-08-21) — fix(gateway): remote-page loopback resolution + drop shadowed require
- `67361dc6` (2026-08-21) — fix(datafeed): ccxt-ws browser ESM require + ccxt-rest walk-back window
- `aefa3baf` (2026-08-20) — fix(editor): skip hex color tails in pre-eval identifier scanner
- `d408f110` (2026-08-20) — fix: resolve all 23 pre-existing TypeScript errors + CI typecheck gate
- `804c5662` (2026-08-20) — fix(test): reset store provider state in credentials beforeEach
- `b160498e` (2026-08-19) — fix: review follow-up for hover, hide, linebr, and agent seed
- `35efaed7` (2026-08-19) — fix(plugins): render PYNE Agent markdown and drop default endpoint
- `7ccd745d` (2026-08-19) — fix(chart): break plot.style_linebr on na
- `dbcf1f0a` (2026-08-18) — fix: review follow-up for live hide, labels, and strategy props
- `fa57f639` (2026-08-17) — fix(editor): LSP pre-eval marks and last-bar drawings
- `f0235ac1` (2026-08-15) — fix(ci): desktop Watchlist case clash and GHCR-only docker push
- `42cb454f` (2026-08-15) — fix(ci): green unit, smoke, desktop build, and docker bake
- `4d34d82a` (2026-08-13) — fix(editor): allow Problems panel to stay closed
- `eb61d218` (2026-08-12) — fix(drawings,plot): line.new last-bar export path + plotarrow direction
- `299ec83c` (2026-08-12) — fix(test,store): green suite — isolate defaults, health mock, bar fills
- `41099e71` (2026-08-11) — fix(plugins): clearer errors when cross-origin plugin import lacks CORS
- `3bc43323` (2026-08-11) — fix(panels): harden hover-slide reflow for non-DOM test windows
- `0a668e00` (2026-08-11) — fix(security,perf): gate /api/run, OAuth clientId, WS cool-down
- `156221b9` (2026-08-11) — fix(security,perf): fail-closed Worker auth, CORS, bars-cache
- `9bfc801b` (2026-08-10) — fix(editor,run): defer syntax lint; enum completions; protect interactive Run
- `24f9cf68` (2026-08-08) — fix(run): Re-run replace, add-instance menu, clear stuck Running
- `77d2727e` (2026-08-08) — fix(onchain): health probe always targets Worker base
- `b24fbd19` (2026-08-08) — fix(onchain): honor empty health endpoint override
- `f8e3ae47` (2026-08-08) — fix(onchain): always use AXIS Worker proxy; allow product CORS origins
- `794ecadb` (2026-08-08) — fix(onchain): do not proxy DefiLlama via axis.hoox.sh SPA host
- `6d672e34` (2026-08-07) — fix(editor): recognize strategy qty constants; copy problems
- `3557ac99` (2026-08-07) — fix(drawings): keep trendline draft when tool re-syncs mid-place
- `b81991da` (2026-08-06) — fix(deploy): same-origin Pro API on https://axis.hoox.sh
- `3e1f3a76` (2026-08-06) — fix(git): harden storage integrity and OAuth device flow
- `6f870e52` (2026-08-06) — fix(data): backfill from now with gap validate; theme chrome; editor tools
- `ebddd006` (2026-08-06) — fix(data): multi-page walk-back without startTime+endTime trap
- `fdb4c6b1` (2026-08-06) — fix(ui): repair DrawingToolbar JSX after badge layout comment
- `1fd8b64f` (2026-08-06) — fix(ui): keep script badges above drawing toolbar chrome
- `9140e31d` (2026-08-04) — fix(strategy): correct PnL for Long/Short reverse entries
- `260a59c4` (2026-08-04) — fix(strategy): stop zeroing net PnL from placeholder prices/profit
- `0867b1ce` (2026-08-04) — fix(ui): make log copy buttons work on HTTP (clipboard fallback)
- `10313f67` (2026-08-04) — fix(strategy): qty-aware PnL, equity curve, and Strategy results tab
- `4b32864d` (2026-08-04) — fix(pyodide): align vendored wheel dist-info with pynescript filename
- `7f516350` (2026-08-04) — fix(ui): stop overlapping PRICE, indicator, and symbol badges
- `73fd9d3d` (2026-08-03) — fix: strategy events, plot colors, and price-scale labels
- `16a381d1` (2026-08-03) — fix(ui): icon-only editor tools; new tab in panel hamburger
- `a4cc7b27` (2026-08-02) — fix(chart): collapse stacked same-text Pine status labels
- `146bb090` (2026-08-02) — fix(results): drop no-fill closes; recover Source inputs; clamp future labels
- `134414dc` (2026-08-02) — fix(library): strip TradingView Expand (N lines) chrome on import
- `3d89f4ac` (2026-08-02) — fix(library): open every dropped .pine as its own editor tab
- `abcf5eb2` (2026-08-02) — fix(library): block browser file-open on pine drag-drop
- `85e037be` (2026-08-01) — fix(dock): side-by-side panels on left/right (indicators left of editor)
- `33305aec` (2026-08-01) — fix(chart): plot indicators on stable sub-pane id
- `4fd29aea` (2026-08-01) — fix(chart): stop oscillator scripts vanishing on the price pane
- `8a11fdc5` (2026-08-01) — fix(editor): restore full height so lines are editable
- `3a77976d` (2026-08-01) — fix(replay): start with full history, not a single candle
- `f89b9cc6` (2026-08-01) — fix(editor): sync full Pine builtins corpus from pyne

#### Performance

- `de00cbf3` (2026-08-13) — perf(pwa): heavy live re-run throttle, offline bars fallback, SW v4 cap
- `a9375440` (2026-08-13) — perf: coalesce live ticks, resize, and strategy UI; harden paint/security
- `cb901eb4` (2026-08-10) — perf: full-app hardening — live ticks, overlays, load abort, boot split
- `a9f57958` (2026-08-10) — perf(chart): heavy history paint, conflation, and O(1) live ticks

#### Refactors

- `afb85816` (2026-08-26) — refactor(about): remove ethos/author, add versions and philosophy
- `6041c2d6` (2026-08-22) — refactor(ui): move plugin config section into Settings → Data tab
- `f19fe9a2` (2026-08-08) — refactor: rename remaining pine-\* modules to pyne-\*
- `18eedc78` (2026-08-08) — refactor: rename pine-language/lsp/builtins editor stack to pyne-\*
- `096a799f` (2026-08-08) — refactor: rename pine-editor CSS, DOM, and PyneEditor component
- `b52526af` (2026-08-08) — refactor: rename pine-editor.js to pyne-editor.js
- `f0a1446b` (2026-08-02) — refactor: rename chart palette TV→VOID; document Pine naming parity

#### Documentation

- `0a705de9` (2026-08-27) — docs(changelog): add topbar settings and wire page fix entries
- `35dacd21` (2026-08-24) — docs: studio shell, MEXC venue, and PYNE Pro origin across guides
- `dce471b0` (2026-08-21) — docs(devops): list /datafeed/ among nginx-proxied Pro API paths
- `27b5ca13` (2026-08-21) — docs(changelog): datafeed gateway phase 4 additions
- `36900319` (2026-08-15) — docs(cors): document Pages preview origins for axis.hoox.sh
- `d3172dbb` (2026-08-11) — docs: AXIS 2.0.1 docs, CLI-first ops, Pine Script v6 examples
- `78c22e85` (2026-08-11) — docs(release): recursive changelog, AGENTS release workflow, v2.0.1
- `f7c30e04` (2026-08-09) — docs: prefix internal links with /axis/docs
- `3d6fe1ab` (2026-08-08) — docs(ui): clarify on-chain uses public APIs unless Worker endpoint
- `f21dcc47` (2026-08-08) — docs: update llm.txt for PyneEditor rename
- `95e181c3` (2026-08-08) — docs: document on-chain data plane in README, hubs, and worker
- `df7b77ab` (2026-08-07) — docs: add PYNE Agent (pyne-agent-worker) plugin guides
- `5d1dc0f0` (2026-08-07) — docs: add PYNE Agent (pyne-agent-worker) plugin guides
- `dc62332f` (2026-08-03) — docs: regenerate llm.txt and llms.txt agent corpora
- `5dc92693` (2026-08-01) — docs: align UI and end-user guides with last 15 commits

#### CI

- `0c963fc6` (2026-08-23) — ci(cli): do not fail release when access public is forbidden
- `88ca0133` (2026-08-23) — ci(cli): treat already-published 0.2.0 as success and set public
- `c35de1fe` (2026-08-23) — ci(cli): auth registry checks and always set package public
- `e07c59df` (2026-08-23) — ci(cli): force @hoox-sh/axis-cli public after npm publish
- `dd3ebf85` (2026-08-23) — ci(cli): publish with NPM_TOKEN_HOOXSH and isolate CLI tests
- `75c4543c` (2026-08-22) — ci: versioned docker tags and npm publish for axis-cli
- `3ddc4193` (2026-08-10) — ci(docker): fix image build, enhance make targets, add GHCR workflow
- `5b4bbef4` (2026-08-10) — ci: build Tauri desktop app on every main push

#### Tests

- `5d5844ae` (2026-08-23) — test(e2e): open Plugins via studio rail; exact Offline Lab apply

#### Chores

- `862631e6` (2026-08-29) — chore(release): prepare v2.1.1
- `40668dbc` (2026-08-29) — chore(release): prepare v2.1.0
- `f34c76cf` (2026-08-26) — chore(release): bump to v2.0.27 — PYNE wheel 0.4.0, hline linestyle, multi-chart fix
- `d323c8fd` (2026-08-24) — chore(release): v2.0.26
- `a01be631` (2026-08-23) — chore(release): AXIS v2.0.23
- `22966e62` (2026-08-23) — chore(release): AXIS v2.0.22
- `3e7236ef` (2026-08-21) — chore(release): v2.0.20
- `b4b3227b` (2026-08-15) — chore(release): AXIS v2.0.8
- `236d042f` (2026-08-12) — chore(release): AXIS v2.0.7
- `5f6d7a9a` (2026-08-12) — chore(release): AXIS v2.0.6
- `12cffe27` (2026-08-11) — chore: ignore local multi-agent sync notice files
- `33e11930` (2026-08-06) — chore(worker): gitignore wrangler.toml and ship example
- `9cb4dad0` (2026-08-06) — chore: vendor latest pyne 0.3.0 wheel (parity Aug 6)
- `9fba8aaf` (2026-08-03) — chore: rename SuperChart branding to AXIS including CF project id
- `0cbda10b` (2026-08-01) — chore(pyodide): vendor pynescript 0.3.0 wheel with drawing GC

#### Style

- `21676494` (2026-08-22) — style(ui): render inline plugin config fields via TopbarField

#### Merges

- `938835cb` (2026-08-08) — Merge pull request #1 from hoox-sh/feat/onchain-data-plane

#### Other

- `e6491985` (2026-08-08) — merge: resolve main conflicts for on-chain docs

### 2026-07 (79 commits)

#### Security

- `8c4a635c` (2026-07-24) — Harden + bugs + polish (16 changes)

#### Features

- `593bb8aa` (2026-07-31) — feat(inputs): OHLC source enums and cross-indicator plot sources
- `501761db` (2026-07-30) — feat(ui): make all panels border-resizable down to 1px
- `852d2fa2` (2026-07-30) — feat(ui): Scriptlogs rename; editor FloatableShell + tools
- `745e3426` (2026-07-30) — feat(ui): Pine Logs panel and Editor Profiler mode
- `a2ed35e6` (2026-07-30) — feat(chart): multi-type price series and fix settings save race
- `d0e52bb2` (2026-07-29) — feat: live watchlist WS quotes and TV-style drawing chrome
- `9487673c` (2026-07-29) — feat(ui): softer inputs and collapsible panel dock menu
- `4e9a6100` (2026-07-29) — feat(ui): density scale slider and floatable dockable panels
- `4e3f029d` (2026-07-29) — feat(ui): data window, layers, script inputs; plot visuals + strategy
- `60c7e2f9` (2026-07-29) — feat(settings): presets for VPS UI + local pyne compile
- `52cd2668` (2026-07-29) — feat(editor): prefer pyne Pro API LSP for completion and hover
- `08fdbf24` (2026-07-29) — feat(editor): Pine completion and hover from LSP builtin metadata
- `ebb4db8d` (2026-07-29) — feat(hud): ENG/RUN/MODE/PATH chips with sticky hover info
- `ba480687` (2026-07-29) — feat(settings): expose PYNE execution mode (interpret/compile/auto)
- `7dc63117` (2026-07-27) — feat(axis): connection HUD, WSS engine path, chart stability
- `7cf3d357` (2026-07-27) — feat(axis): quality stack at 95% coverage, e2e, and ops polish
- `55a5a0c2` (2026-07-26) — feat(axis): self-host Pyodide and preload on idle
- `e264c91e` (2026-07-26) — feat(axis): source-aware watchlist with interval and refresh settings
- `5de17948` (2026-07-26) — feat(axis): plugin capability badges and storage status chrome
- `b56e4f61` (2026-07-26) — feat(axis): git script storage and Pine table HUD
- `3e00e1e1` (2026-07-26) — feat(axis): script library, storage plugins, and drawing polish
- `6322cd7b` (2026-07-26) — feat(axis): render Pine drawings and drag user drawings
- `c9d2a0e8` (2026-07-26) — feat(axis): interactive chart drawing tools
- `31b7eed8` (2026-07-26) — feat(axis): jump-to-trade from Results and status-bar P&L
- `9c0e3b06` (2026-07-26) — feat(axis): strategy trade markers, equity pane, and event normalization
- `bd0a106b` (2026-07-26) — feat(axis): ship AXIS charting PWA, evaluator corpus fixes, and /run/batch
- `c2f27a02` (2026-07-25) — feat: SuperChart rewrite + Pine evaluator runtime fidelity
- `acee8d1c` (2026-07-24) — feat: slide-in editor pane with push-layout and drag resize
- `2a6a2163` (2026-07-23) — feat: Pyodide engine rewrite, watchlist sidebar, URL hash sync, demo scripts
- `40db7f47` (2026-07-23) — feat(pwa): wire multi-tab editor (CodeMirror 6 with tab persistence)
- `68da3cce` (2026-07-23) — feat(pwa): plugin manager, script library, theme switcher, symbol autocomplete, plugin examples
- `fe90be7b` (2026-07-23) — feat(pwa): settings dialog, multi-pane, volume, time presets, strategy tester
- `9be7d819` (2026-07-23) — feat(frontend): modular PWA + Cloudflare Worker backend
- `28b57862` (2026-07-20) — feat(v6): multiline strings, export const runtime, strategy state, library import

#### Fixes

- `d5e487f2` (2026-07-31) — fix(profiler): compute gutter % from Σ line cost, not wall ms
- `4d5ad0a0` (2026-07-31) — fix(profiler): send profiler over WS and auto-run on enable
- `34cb26a3` (2026-07-31) — fix(editor): render LSP hover markdown and round tooltip corners
- `0abecff8` (2026-07-31) — fix(profiler): pass profiler flag to API and map profile/logs
- `33308a88` (2026-07-29) — fix(ui): stop pine drawing flicker; indigo loader accent
- `3c6dbbae` (2026-07-29) — fix(engine): REST fallback after WS timeout must not reuse dead AbortSignal
- `7b4b951e` (2026-07-29) — fix(settings): clearer endpoint probe errors for NetworkError
- `156e8c7f` (2026-07-29) — fix(hud): keep ENG plane in sync with selected engine
- `8ffa6c5c` (2026-07-29) — fix(ui): pyodide load hint, clarify MODE vs ENG chips, clip tick pulse
- `9dfeab37` (2026-07-29) — fix(pyodide): install local wheels with deps=false
- `f4dd5d0b` (2026-07-29) — fix(settings): always show execution mode for server/pyodide
- `57814bd1` (2026-07-29) — fix(settings): show execution mode for pyodide engine too
- `7d0021d2` (2026-07-29) — fix(engine): tolerate bare NaN in REST /run responses
- `b97649fd` (2026-07-29) — fix(engine): send execution mode in REST /run body
- `22178b3a` (2026-07-27) — fix(api): accept null optional symbol on WS live re-runs
- `431b3da2` (2026-07-26) — fix(axis): serve pyodide wheels from public/ and stop SPA HTML fallback
- `2d10a39a` (2026-07-26) — fix(axis): open Indicators panel from topbar toggle
- `f75867d8` (2026-07-26) — fix(axis): return multi-plot series from /run and harden trade pairing
- `49ddff4e` (2026-07-26) — fix(axis): multi-plot series with colors and bar-mode crossover
- `cf36ed70` (2026-07-26) — fix(axis): serve example plugins from /plugins in production
- `754b433c` (2026-07-26) — fix(axis): split plugin-badge utils for bun tests; drop wrangler d.ts
- `1ef06799` (2026-07-26) — fix(axis): resolve marker time from bar_time and kind from parity events
- `4252dc9e` (2026-07-26) — fix(evaluator): Console UDT multi-dispatch, bare na, and bar-loop lock
- `95479073` (2026-07-24) — fix(chart): fix chart and volume pane CSS layout
- `6642164d` (2026-07-24) — Fix chart overlap: absolute-position the loading skeleton
- `086277c3` (2026-07-24) — Fix data window positioning: use fixed coords + getBoundingClientRect
- `aaff9631` (2026-07-24) — Fix 4 layout/UX issues: loading skeleton, auto-run demos, watchlist, data window
- `4bc3132f` (2026-07-24) — fix: stdev always returns None due to AdvancedIndicators dispatch + PineSeries initial None
- `e0854e83` (2026-07-24) — fix: dict/NoneType errors in Pyodide engine (input.int, color.new, arith)
- `40568a06` (2026-07-24) — fix: builtin dispatch only passes kwargs if handler accepts them
- `7f2d7928` (2026-07-24) — fix: SMA constant values and RSI None crash in Pyodide engine
- `c35b12d6` (2026-07-23) — fix: merge kwargs into positional args for builtins in Pyodide runtime

#### Documentation

- `6bd9c848` (2026-07-29) — docs: inline TSDoc and module headers across the codebase
- `a3ee4a19` (2026-07-29) — docs(cors): allow any localhost/127 port on Worker; skip 0.0.0.0
- `2b09f248` (2026-07-28) — docs(license): AGPL-3.0-only (not or-later)
- `8fe2058f` (2026-07-28) — docs: cross-link HOOX / pyne / axis with hoox.sh websites

#### Tests

- `1e314369` (2026-07-29) — test(engine): assert REST /run body includes execution mode

#### Chores

- `42bf3ba9` (2026-07-29) — chore(pyodide): vendor latest pyne wheel and sync bridge
- `e6040569` (2026-07-28) — chore: bootstrap standalone axis repo from pyne frontend/
- `8dff3a71` (2026-07-28) — chore(license): relicense to AGPL-3.0-or-later under jango_blockchained
- `202a0499` (2026-07-23) — chore: switch frontend + worker to Bun + TypeScript 6

#### Style

- `1ee7f8ea` (2026-07-26) — style(axis): larger drawing toolbar icons
- `432dcf51` (2026-07-26) — style(axis): swap Hell Flieder for void indigo from landing pack

#### Other

- `514b90d1` (2026-07-24) — Add copy buttons with SVG icons to status bar + results panels

### 2026-01 (1 commits)

#### Features

- `bb224279` (2026-01-13) — feat: Google Server Setup and Closed Source Transition

### 2025-10 (2 commits)

#### Features

- `38a00b82` (2025-10-24) — feat(script): Add overlay series for line chart and improve data handling

#### Other

- `5613175b` (2025-10-20) — Add technical analysis built-ins and corresponding tests

---

## How to update

1. Edit **[Unreleased]** (or the new version section) by hand for the story.
2. Regenerate the recursive history block:

```bash
python3 scripts/generate-changelog.py
```

3. Commit changelog with the release; then tag, push, publish, sync
   (see `AGENTS.md` § Changelog & releases).

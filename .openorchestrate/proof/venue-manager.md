# Venue Manager — modal auto-open once, availability checker, picker filtering

Status: **Ready for Review** (engineering, oo-spec-2). Working tree only — nothing
committed, pushed, tagged, or deployed. HEAD during work: `efcc10da`
(`efcc10da4cbc913aebc21f092f239e0e7b5d053a`). No `.env`, `worker/wrangler.toml`,
secrets, or production IDs touched. `opencode.json` shows as modified but that edit
(sister-repo reference paths) predates this card and was left untouched.

## What changed

New files (AGPL-3.0-only headers, author jango_blockchained):

| path                              | role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/data/venue-state.ts`         | Persisted SSOT: `axis.venueManager.state` = `{disabled, scope}`, first-run flag `axis.firstUse.venueManagerSeen`, pure `applyVenueOutcomes` (available→enable, unavailable→disable, **unknown→no write**), sanitize-on-read (corrupt doc → defaults).                                                                                                                                                                                                                                                                                                                                                               |
| `src/data/venue-checker.ts`       | Pure checker (no Solid): `listCheckTargets` (native / +pinned / +all via gateway list, dedupe + sort), `probeNativeVenue` (calls the registered source plugin's `fetchHistorical` — the exact chart-load path), `probeCcxtVenue` (minimal `/ohlcv` via the datafeed gateway), `enumerateCheckTargets`, `runVenueCheck` (pool = 6 in flight, per-probe 5.5 s timeout, 45 s run budget, gateway `/health` guard, results in target order, `onResult` live callback, hard-deadline race per probe). Console-quiet: debug traces go through `chartDebug`, gated by the existing `axis.debug` / `VITE_AXIS_DEBUG` flags. |
| `src/ui/venue-manager-signals.ts` | Eager Solid bridge (open/close, disabled set, scope) so Topbar / Settings do not pull the checker chunk; the panel stays lazy like `AboutModal`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `src/ui/VenueManagerPanel.tsx`    | The modal (shared `Modal.tsx` shell → focus trap, Escape, `role="dialog"` `aria-modal`): scope selector (`fieldset` + `sr-only` legend, `aria-pressed` segmented), per-venue rows (status dot + word + detail), per-venue **Recheck**, **Enable/Disable** toggles, **Recheck all**, summary `role="status"`, stranded-active-venue warning, auto-run on open, abort-on-close, first-run auto-open on mount.                                                                                                                                                                                                         |
| `tests/venue-checker.test.ts`     | 18 tests (below).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `tests/venue-manager.test.ts`     | 15 tests (below).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

Modified files:

| path                                  | change                                                                                                                                                                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/data/venue-picker.ts`            | Backward-compatible `filter` param on `listVenueOptions` + exported `filterVenueOptions`: disabled native/CCXT rows hidden; `ccxt:` catch-all and other/plugin groups always visible; the active token always kept, relabelled `— unavailable` when disabled. |
| `src/ui/Topbar.tsx`                   | Venue Manager icon button (`axis-btn-venue-manager`) next to the Venue picker; picker memo now passes the filter.                                                                                                                                             |
| `src/ui/mobile/MobileShell.tsx`       | Picker memo passes the same filter (inherits filtering).                                                                                                                                                                                                      |
| `src/ui/settings/SettingsPage.tsx`    | Data tab: "Venue availability" section + `Open Venue Manager` button (`axis-settings-open-venue-manager`).                                                                                                                                                    |
| `src/app.tsx`                         | Lazy-mounted `<PanelBoundary><VenueManagerPanel /></PanelBoundary>`.                                                                                                                                                                                          |
| `src/index.css`                       | `.axis-vm-*` styles (status dots, greyed disabled rows, scope fieldset, summary) with a `prefers-reduced-motion` guard on the checking pulse.                                                                                                                 |
| `tests/loading-boundaries.render.tsx` | Registered `VenueManagerPanel` in `LAZY_PANELS` (that test's own convention for every lazy panel; the panel is correctly boundary-wrapped).                                                                                                                   |
| `CHANGELOG.md`                        | `## [Unreleased]` → `### Added` bullet (what + why).                                                                                                                                                                                                          |
| `GLOSSARY.md`                         | Venue Manager, venue availability check, checker scope, enabled/disabled venue.                                                                                                                                                                               |

## Design decisions

1. **Default scope = `native+pinned`.** That is everything the Venue picker can
   show (6 native CEX + 6 pinned CCXT ≈ 12 probes), so the first-visit auto-check
   settles in seconds. `native+all` (the gateway's full CCXT list, ~100+) is one
   click away and the choice is persisted — the user's "check all possible venues"
   intent is honored without making the first run slow.
2. **Flag timing: consumed at decision time.** `consumeVenueManagerFirstRun()`
   returns true exactly once and marks `axis.firstUse.venueManagerSeen` _when the
   open decision is made_, so a crash after that point cannot loop the modal on
   the next boot. Tested in both directions, plus independence from the
   empty-chart Run-hint flag (`axis.firstUse.runHintDismissed`) — the two
   first-visit affordances coexist.
3. **Stranded source: keep it active, visibly warn, never auto-switch.** If the
   active venue is disabled, the picker keeps its row (so the select value and
   `venueTokenFromState` keep round-tripping) relabelled `— unavailable`, and the
   manager shows a warning banner. Auto-switching would silently change the user's
   data source — riskier than leaving it.
4. **Gateway-down ≠ exchange-down.** One `/health` call both enumerates `native+all`
   and guards the run: if it fails, every CCXT venue is reported `unknown`
   ("gateway unreachable") with zero `/ohlcv` requests, and nothing is disabled.
   The same no-verdict rule covers aborted runs (modal close → `unknown/aborted`)
   and exhausted run budgets (`unknown/budget exceeded`).
5. **Native failure = unavailable; native timeout = unavailable.** Each native
   venue owns its transport (no shared middle tier), so an HTTP error, network
   error, or per-probe timeout is a genuine venue verdict — including
   browser-CORS-blocked Binance, which is honestly unusable _from this browser_.
   CCXT timeouts stay `unknown` (the middle tier cannot vouch for the exchange).
6. **Real transports, not synthetic pings.** Native probes reuse the plugin's
   `fetchHistorical` (Binance worker-first/direct fallback chain included); CCXT
   probes hit the same `/ohlcv` route the `ccxt-rest` plugin uses, with the probe
   symbol `BTCUSDT` / `1h` / small limit.
7. **No request leaks.** Per-probe `linkedAbortBudget` merged with the run budget
   and the modal-close signal; every probe is also raced against its own hard
   deadline (`timeoutMs + 250 ms`, workers/probe pattern) because some runtimes
   ignore fetch-abort — and that fallback classifies **at fire time**: run-level
   abort → `unknown/aborted`; otherwise native → `unavailable/timed out`, CCXT →
   `unknown/timed out`.

## Debug note (third test): product was right, assertion was wrong

The one non-obvious failure during the build: `mexc-rest` probed _available_ where
the draft test expected _unavailable_. Investigation (`fetchMexcJson` in
`src/data/mexc-http.ts`) showed the product behavior is correct: MEXC is
worker-proxy-first with a direct-host fallback; the mock network-fails the worker
hop and serves `api.mexc.com`, so the probe legitimately sees bars. Fixed the
assertion (and added assertions that both hops were actually exercised) — no
product change. Recorded here per the review instruction.

## Commands and exit codes

All run in the axis repo at HEAD `efcc10da` with this change in the working tree.

| command                                                                                                                         | result                                                                           | exit |
| ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---- |
| `bun install` (env was missing node_modules)                                                                                    | 122 packages installed                                                           | 0    |
| `cd worker && bun install`                                                                                                      | 113 packages installed                                                           | 0    |
| `bun test --isolate tests/venue-checker.test.ts`                                                                                | 18 pass · 0 fail (103 expects)                                                   | 0    |
| `bun test --isolate tests/venue-manager.test.ts`                                                                                | 15 pass · 0 fail (60 expects)                                                    | 0    |
| `bun test --isolate tests/venue-checker.test.ts tests/venue-manager.test.ts tests/venue-picker.test.ts tests/first-run.test.ts` | 50 pass · 0 fail (235 expects, 4 files)                                          | 0    |
| `bun check`                                                                                                                     | `✓ No type errors in 654 files`                                                  | 0    |
| `bunx biome check <11 touched files>`                                                                                           | 0 errors; my files clean (see baseline note)                                     | 0    |
| `bun run test` (full gate)                                                                                                      | 5690 pass · 10 skip · 0 fail (477 files) then 11 pass · 0 fail (render, 3 files) | 0    |

Biome baseline note: the only remaining diagnostics on touched files are 4
pre-existing `Topbar.tsx` findings (1 `noNonNullAssertion` warning at line 730,
3 `noExtraBooleanCast` infos) — verified identical at HEAD via `git stash` before
my edit, so they are not mine and were not "fixed" out of scope.

## Baseline comparison

Baseline (HEAD `efcc10da`, before this change, after the documented installs):
**5657 pass · 10 skip · 0 fail across 475 files**, plus 11/0 in the
browser-conditions render tests — i.e. **no pre-existing failures**.

After this change: **5690 pass · 10 skip · 0 fail across 477 files** plus
11 pass · 0 fail render. Delta = exactly my two new suites (+33 tests, +2 files,
18 + 15) and one registration line in `tests/loading-boundaries.render.tsx`.
Zero regressions; nothing papered over.

## Test coverage map (brief → suite)

- scope enumeration native / +pinned / +all (gateway-list mock, dedupe, order) — `venue-checker` (3 tests) + gateway-down degradation of `enumerateCheckTargets`
- probe success/failure/timeout → available/unavailable — `venue-checker` (Binance, OKX, Kraken 401, network error, timeout)
- ccxt available / gateway HTTP error → unavailable / network error + timeout → unknown / direct mode — `venue-checker`
- gateway-down → unknown-not-disabled, zero `/ohlcv` calls, natives still probed — `venue-checker`
- enable/disable writes, unknown never writes, recheck re-enables, corrupt-JSON defaults, scope persistence — `venue-manager`
- picker filtering + round-trip (stored source → disabled venue), catch-all/other always visible, Set/array parity — `venue-manager`
- first-run auto-open once (flag set at decision time, second boot does not open, independent from the Run-hint flag) — `venue-manager`
- pool concurrency cap ≤ 6, abort-everything (modal close), budget exhaustion — `venue-checker`

## Follow-up card proposals (not built — one objective)

- **Mobile Venue Manager entry.** Mobile inherits the filtered picker, and
  Settings → Data is reachable from the phone, but there is no dedicated mobile
  header button like the Topbar's.
- **Per-venue API key management** surfaced in the manager (vault wiring already
  exists in `src/data/credentials.ts`).

Both noted here so the Chief can card them; deliberately not built.

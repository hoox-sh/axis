# Status bar v3 — signal line rebuild (proof)

Card: `status-bar-v3-rebuild-scanline-a-ebda9c54` · Owner oo-spec-2 · 2026-12-14
HEAD `efcc10da` (untouched). All edits unstaged on top of the staged Venue
Manager snapshot (16 paths + generator/CHANGELOG blobs staged by the parallel
seat). No git state operations were run from this seat.

## What changed

The bottom scanline was rebuilt as a **minimal signal line** (one density —
the `telemetry.hud.compact` / `telemetry.hud.diagnostics` modes and their
Settings toggles are gone, store fields removed). Always-on: **Live · Last ·
bars-count · Telemetry chevron** (chevron keeps the `overallHealth` dot).
Attention chips appear only while something needs attention. Everything cut
from the row moved into the telemetry deck (detail home) — the deck gained the
engine **compose strip** in the signal-path card, the provider identity in its
header, and the Data/Studio shortcuts. No jargon (ENG/RUN/MODE/SRC/STR/STO)
survives on the row; surviving chips carry plain-words labels + live values.

## Chip inventory — before → after

**Before (compact, the default):** Live · Last · Compose · [Chain — while
on-chain open/degraded/error/connecting] · [provider identity] · [pair Fix]

- status message (cond) · PnL (cond) · bars · Dataset button · Scripts count ·
  Panes count · Telemetry chevron + health dot.

**Before (raw mode — compact off or diagnostics on):** Live · Last · ENG ·
RUN · MODE (+latency) · [PATH] · [SRC] · [STR] · [STO] · Feed (always while a
subscription exists) · [provider] · [pair Fix] + same right side.

**After (one density):**

| Chip                           | Presence                                                                                                         |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Live                           | always on (word + tone; reconnect lives on its tones)                                                            |
| Last                           | always on (price, tick age in title, click inspector)                                                            |
| bars-count                     | always on (StatusBar right; click-to-edit rolling window untouched)                                              |
| Telemetry chevron + health dot | always on (`overallHealth` untouched)                                                                            |
| status message                 | conditional, unchanged gating                                                                                    |
| strategy PnL figure            | conditional, unchanged (after a strategy run)                                                                    |
| feed                           | conditional — degraded · unverified · failed, or in-flight stuck ≥5s (`feedChipNeedsAttention`, `FEED_STUCK_MS`) |
| Chain (on-chain)               | conditional — plane `error` or `degraded` only                                                                   |
| pair Fix                       | conditional — stream ≠ source's expected stream                                                                  |

A healthy feed, a matched pair and an idle on-chain plane render nothing.

## Where each cut fact landed

| Cut from the row                                                                         | Landed                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compose chip + popover (Engine/Run/Path/Source/Stream/Storage rows, Data/Studio buttons) | Deck signal-path card **compose strip** (`axis-telemetry-compose`): Engine (product; endpoint in the row title) · Runtime (run · topology) · Execution (mode · hop) · Storage (name · state). Data/Studio → deck header buttons. |
| ENG / RUN / MODE / PATH chip values                                                      | Same compose strip (Engine/Runtime/Execution rows). MODE's latency extra was already in the deck Latency card.                                                                                                                   |
| SRC / STR plane facts                                                                    | Already on the signal-path SVG stations (SOURCE/STREAM id · transport · state) — not rebuilt.                                                                                                                                    |
| STO plane fact                                                                           | Compose strip Storage row (`local · open`).                                                                                                                                                                                      |
| Provider identity chip (venue·key)                                                       | Deck header ident: symbol · interval · venue, plus market when ≠ spot and `· key` when authenticated (full `venue market · authMode` in the title).                                                                              |
| Dataset button + dataset count                                                           | Deleted from the row; the deck Data-depth card already carries dataset bars/window/backfill. Data action → deck header **Data** button → Data Source Manager panel (`axis-datasource`).                                          |
| Studio shortcut                                                                          | Deck header **Studio** button → `openStudioPage('wire')`.                                                                                                                                                                        |
| Scripts / Panes counts                                                                   | Deleted outright — same facts live in the Layers panel and the pane strip (see Decisions #3).                                                                                                                                    |
| ENG/RUN/MODE/PATH/SRC/STR/STO inspector help text                                        | Deleted with the chips; the compose strip carries the facts. Surviving inspector help: live · tick · feed · onc.                                                                                                                 |
| Engine identity in bug-report snapshot                                                   | `formatStatusSnapshot` gained an `engine` line (product · run · topology · mode · hop · storage).                                                                                                                                |

`HudChipId` narrowed to `'live' | 'tick' | 'feed' | 'onc'`. `hudChipHelp(id)`
lost its unused `snap` param (surviving copy is static). `composeCaption`
deleted (run-class words are already plain English in the strip).

## Decisions (the brief's forks, resolved)

1. **Feed attention gate** — brief lists "degraded/unverified feed
   warnings". Implemented as: tone `degraded` (incl. `live·unverified`) or
   `err` always shows; in-flight (`connecting`/`loading`/`calculating`)
   shows only once stuck ≥5s (`FEED_STUCK_MS`); a strong-verified live feed,
   `ready`, and fresh in-flight states stay hidden. Rationale: fresh loads
   are transient progress (Live badge + deck header already say
   "connecting"); a feed that never came up is attention.
2. **On-chain chip** — brief lists "on-chain errors". Implemented as
   `error` **or `degraded`` (both need attention; the deck health dot
reflects degraded too). `connecting`(probe) and`open` (healthy) stay
   hidden — the old compact row showed open/degraded quietly; that dies.
3. **Scripts/Panes counts + Dataset button have no new deck home** — the
   deck's Data-depth card already duplicates the dataset count, and
   script/pane counts are visible in the Layers panel and the pane strip.
   Re-adding them to the deck would be a badge looking for a fact. Flagged
   in the report.
4. **Store fields removed, not left dormant** — `telemetry.hud.{compact,
overlay, diagnostics}` had no readers outside this feature (grep across
   src/worker/packages). Removed from the type, DEFAULTS, hydrate, persist
   payload, `resetUiLayout`, and MCP `settings.set`/`settings.get`. Old
   payloads carrying `telemetry.hud` are tolerated: the stale keys are
   ignored on hydrate and stop persisting (pinned by `store.test.ts`).
   `hud.overlay` was never read anywhere — dead on arrival, removed with the
   rest.
5. **`axis-hud-metric--ready` CSS removed** — no component emitted the
   class (kind union is `live | last | plane`); verified by grep before
   removal.
6. **`docs/ui/ui-shell.mdx` screenshot is stale** — `public/images/app/`
   statusbar.png still shows the old row; alt text updated to the new
   contract. Follow-up: refresh the screenshot at next app run.
7. **e2e pane verification** — `applyBuiltinPanes` (charts.ts) previously
   asserted the Scripts/Panes count cells; it now verifies the applied
   panes on the chart itself via `paneTimeTicks` (1 LWC table, paneChrome ≥
   ids+2 — the same floor v1-chart.spec.ts observed as "≥5" for 3 builtins).

## Commands + exit codes (all from repo root)

| Command                                                                                                                                                                  | Result                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun test --isolate tests/hud-inspector.test.ts tests/hud-model.test.ts tests/status-deck.test.ts tests/settings-wiring-contract.test.ts tests/ui-popover-shell.test.ts` | **exit 0** — 105 pass / 0 fail (460 expect)                                                                                                                                                                                                                                            |
| `bun test --isolate tests/store.test.ts`                                                                                                                                 | **exit 0** — 81 pass / 0 fail                                                                                                                                                                                                                                                          |
| `bun test --isolate tests/mcp-dispatch.test.ts`                                                                                                                          | **exit 0** — 37 pass / 0 fail                                                                                                                                                                                                                                                          |
| `bun check`                                                                                                                                                              | **exit 0** — "No type errors in 655 files". (First run exit 1: missed `setHudCompact(false)` in the Settings reset handler + unused `snap` param on `hudChipHelp` after the case prune; both fixed; re-run green.)                                                                     |
| `bunx biome check <24 touched files>`                                                                                                                                    | **exit 0** — "Found 200 warnings." (0 errors; warnings are the repo's pre-existing `noNonNullAssertion` style in test files)                                                                                                                                                           |
| `bunx prettier --check <my files>`                                                                                                                                       | **exit 0** — "All matched files use Prettier code style!" (`CHANGELOG.md` excluded per staged-drift note; `docs/ui/ui-shell.mdx` has **pre-existing** drift — verified: the staged blob `git show :docs/ui/ui-shell.mdx` fails the same check; my edit is section-only, +25/−15 lines) |
| `bun run test` (full)                                                                                                                                                    | **exit 0** — 5703 pass / 0 fail / 10 skip across 477 files [53.4s] + 11 pass / 0 fail (browser-conditions render stage)                                                                                                                                                                |

Per-file (changed suites): hud-inspector 22 · hud-model 39 · status-deck 20 ·
settings-wiring-contract 17 · store 81 · mcp-dispatch 37 — all green.

## Baseline comparison

Per the brief, the **current** full `bun run test` result is the baseline:
the tree carries the staged Venue Manager change set (+ its tests) plus this
card's unstaged edits, and the full suite is green — **5714 pass / 0 fail /
10 skip** (477 files + 3 render files). No suite regressed; the hud/statusbar
suites were rewritten to the new contract and every suite that pre-dated this
card still passes.

## Touched files (this card, unstaged)

Product: `src/ui/hud-model.ts` · `src/ui/hud-snapshot.ts` (new) ·
`src/ui/ConnectionHud.tsx` · `src/ui/StatusBar.tsx` ·
`src/ui/settings/SettingsPage.tsx` · `src/store/types.ts` ·
`src/store/index.ts` · `src/mcp/dispatch.ts` · `src/mcp/snapshot.ts` ·
`src/ui/status/status-metrics.ts` · `src/ui/status/TelemetryDeck.tsx` ·
`src/index.css` · `src/stories/StatusBar.stories.tsx`.
Tests: `tests/{hud-inspector,hud-model,status-deck,settings-wiring-contract,store,mcp-dispatch}.test.ts`
· e2e `{statusbar.spec.ts, charts.ts, v1-chart.spec.ts,
studio-data-source.spec.ts, settings-cancel.spec.ts}`.
Docs/meta: `docs/ui/ui-shell.mdx` · `CHANGELOG.md` ([Unreleased] Changed +
Removed, own bullets only) · `GLOSSARY.md` ("signal line" coined).

No commits, no staging, no push, no tag, no deploy from this seat.

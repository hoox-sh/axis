# Venue Manager e2e ambush guard — proof

Date: 2026-12-15 · Card: `Follow-up (venue v1 e2e regression)` (oo-spec-2) ·
Base: `00df3c6c` (pushed `origin/main`) · Status: local, **not pushed**.

## Defect

CI E2E smoke on `00df3c6c` (run `49405789802`): the `@smoke` suite failed
with uniform 60 s `locator.click` timeouts on every entry, initial run and
`retries: 1` alike, including specs with zero venue surface (colors picker,
footprint layers, watchlist). Quoted from the failure context (identical
artifacts locally):

```
Error: locator.click: Test timeout of 60000ms exceeded.
  <div role="presentation" class="sc-dialog-backdrop " data-testid="axis-vm-backdrop">…</div> intercepts pointer events
```

## Attribution (machine-verified)

- `git log --oneline -S "axis-vm-backdrop" -- e2e/ src/` → **`d1a82477`**
  `feat(venues): venue manager with first-run availability checker…` — the
  venue feature card (`venue-manager-modal-auto-opens-o-73f62e13`, Done).
  Not the status-bar card (`0619dd2f`).
- `maybeAutoOpenVenueManager` (`src/ui/VenueManagerPanel.tsx:110` mount →
  `src/ui/venue-manager-signals.ts:103`) fires "exactly once per profile" —
  and every fresh Playwright browser profile is a first visit, so the modal
  - backdrop ambushed the first pointer event of every test. No e2e spec
    references `axis-vm`, so nothing dismissed it.

## The guard (minimal, 1 line + docs)

`maybeAutoOpenVenueManager` now returns early under the e2e build flag —
the same pattern as the PriceTicker Playwright-only quote injection
(`src/ui/extras/PriceTicker.tsx:427`), which `playwright.config.ts`
webServer already sets (`VITE_E2E: '1'`):

```ts
export function maybeAutoOpenVenueManager(): boolean {
  if (import.meta.env?.VITE_E2E === '1') return false;
  if (consumeVenueManagerFirstRun()) {
    setVmOpen(true);
    return true;
  }
  return false;
}
```

The first-run flag is **not consumed** while suppressed — real users keep
the one-time open, and a later real boot still opens exactly once.

## Commands + exit codes

| Command                                                                                                                                                  | Result                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun test --isolate tests/venue-manager.test.ts tests/venue-checker.test.ts tests/venue-picker.test.ts tests/venue-sign.test.ts tests/first-run.test.ts` | **exit 0** — 64 pass / 0 fail (376 expect); incl. the new "never auto-opens in the e2e build and leaves the first-run flag untouched" test (suppressed → no open, flag intact; e2e flag off → opens once, then never again)        |
| `bunx playwright test --grep @smoke --retries=0` (fresh `vite build` via webServer, `VITE_E2E=1`)                                                        | **exit 0** — **18 passed (26.0s)**, every test 0.6–1.6 s; **no second-layer failures** — the ambush was masking nothing. (Before the guard the same suite burned 60 s per test locally and CI: 38m42s job, all entries timed out.) |
| `bun check`                                                                                                                                              | **exit 0** — "No type errors in 655 files"                                                                                                                                                                                         |
| `bunx biome check src/ui/venue-manager-signals.ts tests/venue-manager.test.ts`                                                                           | **exit 0** — clean, no findings                                                                                                                                                                                                    |
| `bunx prettier --check src/ui/venue-manager-signals.ts tests/venue-manager.test.ts CHANGELOG.md`                                                         | **exit 0** — "All matched files use Prettier code style!"                                                                                                                                                                          |
| `bun run test` (full)                                                                                                                                    | **exit 0** — 5704 pass / 0 fail / 10 skip across 477 files [49.1s] + 11 pass / 0 fail (browser-conditions render stage). Delta vs the last recorded full run: **+1 pass = the new guard test**, nothing else moved                 |
| `bun run okf:check`                                                                                                                                      | bundle current — no concept change (no new files/exports), no `docs(okf)` rider needed                                                                                                                                             |

## CHANGELOG

`[Unreleased]` gained the fix bullet (what + why) directly above the
`### Removed` section.

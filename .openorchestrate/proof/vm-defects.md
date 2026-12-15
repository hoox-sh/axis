# Venue Manager defects (user-reported on live 00df3c6c) — proof

Date: 2026-12-15 · Card: `Follow-up` → **"Venue Manager defects (user-reported on live 00df3c6c)"** (oo-spec-2) ·
Base: `df25c28b` (= origin/main `00df3c6c` + the unpushed e2e-guard commit) · Status: local, **not pushed**.

## Reported defects

1. Topbar Venue picker shows the wrong venue after the Venue Manager runs.
2. Checker outcomes never applied: unavailable exchanges stay enabled in the
   list/picker after a run.

## Repro → root cause → fix

### Defect 1 (wrong venue) — reproduced, fixed

**Browser repro** (`e2e/venue-defects.spec.ts`): park the picker on OKX
(second native, not the first option) → open the manager → mocked probes
(okx/bybit native → HTTP 500, `ccxt:bitget` gateway → 500, binance →
klines) → after the run the DOM select was **`value = "binance-rest"`**
while the logical state stayed `okx-rest`. Red before the fix:

```
Error: expect(received).toBe(expected)  // Object.is equality
Expected: "okx-rest"
Received: "binance-rest"
```

**Root cause**: the manager publishes an outcome per probe; the tracked
`venueOptions` memo recomputes and `listVenueOptions` mints fresh option
objects; `<For>` diffs by reference, so every recompute replaces **all**
`<option>` nodes. A native `<select>` then falls back to its first option —
and the `value` binding never re-fires because the token string is
unchanged (Solid's graph prunes same-value propagation). The user sees a
venue they did not pick. The relabel path (`active — unavailable`) has the
same hole.

**Fix**: re-assert the value after every option-list change. Topbar and
MobileShell both run

```ts
createEffect(
  () => venueOptions(),
  () => {
    queueMicrotask(() => {
      if (venueSelect) venueSelect.value = venueToken();
    });
  },
);
```

The microtask runs after the DOM flush, so the re-assert sees the final
option nodes (immune to effect-ordering). Topbar gets the select element
through a new `controlRef` prop on `TopbarField` (the shared field shell
previously exposed no select ref); MobileShell binds the native `ref`
directly.

### Defect 2 (outcomes never applied) — NOT an apply bug; the same desync, plus a design rule that held

**Evidence the apply path is sound** (browser, same repro):

- manager rows flip: `axis-vm-row-okx-rest` / `-bybit-rest` get
  `is-disabled` after their probes settle;
- `localStorage['axis.venueManager.state']` contains
  `['okx-rest','bybit-rest','ccxt:bitget',…]` (sorted, deduped);
- the dropdown filters: `bybit-rest` and `ccxt:bitget` are **gone** from
  the option list, the active-but-disabled `okx-rest` stays relabeled.
- key spaces line up end-to-end: checker targets are picker tokens
  (`ccxt:<id>`, native source ids) — `git log -S "axis-vm-backdrop"` /
  `ccxtTarget()` / `VenueOutcome.key` all agree; `filterVenueOptions`
  matches the same tokens.

The picker _displayed_ a wrong/stale venue (defect 1), which is what
"outcomes never applied / stayed enabled" looked like to the user.

**Design-vs-bug verdict**: `unknown` (gateway unreachable) writes nothing by
design — gateway-down ≠ exchange-down; the manager shows those rows as
"Unknown". The user reported "unavailable" rows specifically, so this is not
the design path — and the repro proves `unavailable` does write. No logic
change needed; the rule is now pinned by a regression test.

**Unit regression guards** (`tests/venue-picker-reactivity.test.ts`, on the
Solid 2 client graph via `mock-solid-client`, settle after each write):
`unavailable` disappears from a tracked `listVenueOptions` memo (both key
spaces), `available` re-enables, `unknown` writes nothing. 3 pass.

Also discovered on the way: under Bun, `solid-js` resolves to the server
build (inert reactivity); the repo's `mock-solid-client` + two-tick settle
pattern is required for any reactive seam test.

## Commands + exit codes

| Command                                                                                                                                                               | Result                                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `bun test --isolate tests/venue-picker-reactivity.test.ts tests/venue-manager.test.ts tests/venue-checker.test.ts tests/venue-picker.test.ts tests/first-run.test.ts` | **exit 0** — 54 pass / 0 fail                                                                                                                                      |
| `bunx playwright test e2e/venue-defects.spec.ts --retries=0`                                                                                                          | **before fix: exit 1** (select value `binance-rest` ≠ `okx-rest`) · **after fix: exit 0 — 1 passed (8.4s)**                                                        |
| `bun check`                                                                                                                                                           | **exit 0** — "No type errors in 655 files"                                                                                                                         |
| `bunx biome check <5 touched files>`                                                                                                                                  | **exit 0** — 1 warning + 3 infos, all pre-existing (`Topbar.tsx:853` / `:1154` aria-pressed double-negation, untouched lines)                                      |
| `bunx prettier --check <5 touched files>`                                                                                                                             | **exit 0** — "All matched files use Prettier code style!"                                                                                                          |
| `bun run test` (full)                                                                                                                                                 | **exit 0** — 5707 pass / 0 fail / 10 skip across 478 files [58.9s] + 11 pass / 0 fail (render stage). Delta vs baseline: **+3 pass = the new seam tests**, +1 file |
| `bunx playwright test --grep @smoke --retries=0`                                                                                                                      | **exit 0 — 18 passed (46.3s)** — full suite green on the fixed build (retro rule)                                                                                  |

## Smoke (retro rule)

`bunx playwright test --grep @smoke --retries=0` against the fixed build:
**exit 0 — 18 passed (46.3s)**, every test 0.6–12.5s. No regressions.

## Diff summary

- `src/ui/TopbarField.tsx` — new optional `controlRef` prop (callback with
  the inner select), added to the omit list.
- `src/ui/Topbar.tsx` — `venueSelect` ref + re-assert effect after the
  `venueOptions` memo.
- `src/ui/mobile/MobileShell.tsx` — same seam on the native mobile select.
- `tests/venue-picker-reactivity.test.ts` — new (3 seam tests).
- `e2e/venue-defects.spec.ts` — new (red→green browser repro; not `@smoke`).
- `CHANGELOG.md` — two `[Unreleased]` fix bullets.

Mobile note: no mobile e2e harness exists and the mobile header has no
manager trigger, so the mobile select is covered by the identical code seam
(same fix, same memo chain) rather than its own browser test — flagged as a
possible follow-up.

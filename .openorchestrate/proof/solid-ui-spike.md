# Spike: Solid 2 + solid-ui / Kobalte compatibility and kit-only migration plan

- **Seat:** oo-spec-2 (Head of Engineering)
- **Date:** 2026-12-18
- **Card:** Spike: verify Solid 2 + solid-ui/Kobalte compatibility and write kit-only migration plan (no app deps; use Design token map)
- **Mode:** read-only investigation. No dependencies installed, no `package.json` / `bun.lock` / app source changes. Scratch was not needed. `git status` baseline before/after this artifact: only pre-existing ` M opencode.json` (not touched by this spike).

---

## 1. Verdict

**Compatible — with one correction and one caveat.**

1. **solid-ui.com for Solid 2 is compatible with AXIS's stack.** Current Solid UI (solidui-cli `1.0.2`, docs "Built for Solid 2.0") targets exactly what AXIS already runs: `solid-js` / `@solidjs/web` `^2.0.0` (AXIS: `^2.0.4`) and `tailwindcss` `^4.3.0` (AXIS: `^4.3.5` with `@tailwindcss/vite ^4.3.5`).
2. **Correction to the task's premise: solid-ui no longer uses Kobalte or Corvu.** The Solid 1 / `solidui-cli 0.7.x` registry used Kobalte, Corvu, Ark UI, `cmdk-solid`, `solid-sonner`. The Solid 2 / `solidui-cli 1.0.x` registry replaced all of them with **UI SDK** (`@ui-sdk/solid` + `@ui-sdk/core`, Apache-2.0), plus `solid-sonner 1` only for Sonner. Any plan that assumes Kobalte primitives under copied solid-ui components would be building against the previous registry.
3. **Kobalte is still separately Solid 2-ready** (`@kobalte/core 2.1.1` peers `solid-js ^2.0.0`, `@solidjs/web ^2.0.0`), and **Corvu is not** (`@corvu/resizable 0.2.5` peers `solid-js ^1.8`). Kobalte remains a fallback primitive only if we write our own wrappers — it cannot be dropped under current solid-ui component source.
4. **Caveat: the primitive layer is pre-release.** `@ui-sdk/solid` and `@ui-sdk/core` are at `0.1.0-beta.25` (peer `solid-js ^2.0.0`, `@solidjs/web ^2.0.0`, `@ui-sdk/core ^0.1.0-beta.25`). Copy-in component source is ours after copying, but the primitive runtime underneath is beta with expected API churn (the 0.7 → 1.0 migration table already shows `as` → `render`, `onChange` → `onValueChange`, etc.).

**Verdict scope:** the solid-ui approach (shadcn-style copy-in Solid 2 components) is viable for a **kit-only, feature-by-feature** adoption. A big-bang rewrite is not recommended (see non-goals).

---

## 2. Evidence

All facts read on 2026-12-18 from npm registry metadata and public docs/source.

### 2.1 AXIS current stack (from `package.json`)

| Package                                                                     | AXIS range        | Notes                                        |
| --------------------------------------------------------------------------- | ----------------- | -------------------------------------------- |
| `solid-js`                                                                  | `^2.0.4`          | latest published `2.0.5`                     |
| `@solidjs/web`                                                              | `^2.0.4`          |                                              |
| `tailwindcss` / `@tailwindcss/vite`                                         | `^4.3.5`          | CSS-first config (v4)                        |
| `lucide-solid`                                                              | `^1.87.0`         | matches solid-ui's inline Lucide icons (ISC) |
| Vite                                                                        | 8.x               |                                              |
| `cva` / `clsx` / `tailwind-merge` / `@kobalte/*` / `@corvu/*` / `@ui-sdk/*` | **not installed** | spike confirms none present                  |

### 2.2 solid-ui.com (Solid 2 line)

| Fact                          | Value                                                                                                                                                                                                                                | Source                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Docs statement                | "Solid UI is built for Solid 2.0 and requires `solid-js` and `@solidjs/web` at version `^2.0.0` and `tailwindcss` at `^4.3.0`"                                                                                                       | https://www.solid-ui.com/docs/installation                    |
| CLI package                   | `solidui-cli@1.0.2`                                                                                                                                                                                                                  | npm registry `npm view solidui-cli`                           |
| CLI deps                      | `tailwind-merge ^3.7.3`, `zod ^4.6.7`, etc.                                                                                                                                                                                          | npm registry                                                  |
| Repo                          | `stefan-karger/solid-ui` (MIT), default branch `main`, last push 2026-12-17                                                                                                                                                          | GitHub API + raw `package.json`                               |
| Repo dev stack                | `solid-js 2.0.5`, `@solidjs/web 2.0.5`, `vite 8.4.4`, `@solidjs/vite-plugin 3.0.1`, TypeScript `6.0.3`                                                                                                                               | raw `package.json`                                            |
| License                       | MIT — Copyright (c) 2023 Stefan E-K; (c) 2026 Solid UI contributors; (c) 2023 shadcn (portions adapted from shadcn/ui)                                                                                                               | raw `LICENSE`                                                 |
| Theme model                   | Preset tokens in generated `solid-ui.css`; `.dark` ancestor class; Tailwind v4 classes (`bg-popover`, `text-popover-foreground`, `ring-foreground/5`, `rounded-[min(var(--radius-4xl),24px)]`, `data-open:…`, `data-ending-style:…`) | docs + Dialog/Button component source                         |
| `cn` helper                   | `twMerge(clsx(inputs))` — requires `clsx` + `tailwind-merge`                                                                                                                                                                         | raw `apps/docs/src/lib/utils.ts`                              |
| Component source dependencies | Button: `@ui-sdk/solid`, `@ui-sdk/core`, `class-variance-authority`; Dialog: `@ui-sdk/solid`, `@ui-sdk/core`                                                                                                                         | https://www.solid-ui.com/docs/components/button and `/dialog` |

**Naming trap:** the npm package named `solid-ui` (`5.1.0`) is an unrelated Solid/Linked-Data project (`lit`, `rdflib`, `solid-logic`). Do **not** install `solid-ui`; the tooling package is `solidui-cli` and the runtime primitives are `@ui-sdk/*`.

### 2.3 Primitive library versions and Solid 2 peers

| Package                    | Latest version  | License       | peerDependencies                                                        | Solid 2 verdict                        |
| -------------------------- | --------------- | ------------- | ----------------------------------------------------------------------- | -------------------------------------- |
| `@ui-sdk/solid`            | `0.1.0-beta.25` | Apache-2.0    | `solid-js ^2.0.0`, `@solidjs/web ^2.0.0`, `@ui-sdk/core ^0.1.0-beta.25` | **Yes** (beta)                         |
| `@ui-sdk/core`             | `0.1.0-beta.25` | Apache-2.0    | —                                                                       | **Yes** (beta)                         |
| `@kobalte/core`            | `2.1.1`         | (not checked) | `solid-js ^2.0.0`, `@solidjs/web ^2.0.0`                                | **Yes** (not used by current solid-ui) |
| `@corvu/resizable`         | `0.2.5`         | (not checked) | `solid-js ^1.8`                                                         | **No** for Solid 2                     |
| `class-variance-authority` | `0.7.1`         | —             | —                                                                       | framework-agnostic                     |
| `clsx`                     | `2.1.1`         | —             | —                                                                       | framework-agnostic                     |
| `tailwind-merge`           | `3.7.3`         | —             | —                                                                       | framework-agnostic                     |

### 2.4 solidui-cli 0.7 → 1.0 migration table (relevant rows)

From https://www.solid-ui.com/docs/migration/:

| Area            | 0.7 (Solid 1)                                    | 1.0 (Solid 2)                                       |
| --------------- | ------------------------------------------------ | --------------------------------------------------- |
| Primitives      | Kobalte, Corvu, Ark UI, cmdk-solid, solid-sonner | **UI SDK** (+ solid-sonner 1 for Sonner)            |
| Tailwind        | 3 + `tailwind.config.cjs`                        | 4.3+, CSS config                                    |
| Theme           | HSL vars in app stylesheet                       | preset tokens in generated `solid-ui.css`           |
| Config          | `ui.config.json`                                 | `components.json`                                   |
| Slot API        | `as={Button}`                                    | `render={(partProps) => <Button {...partProps} />}` |
| Checkbox        | `indeterminate` boolean                          | `checked="indeterminate"`                           |
| Checkbox/Switch | `onChange`                                       | `onCheckedChange`                                   |
| Popup position  | `placement`/`gutter`                             | content `side`/`align`/`sideOffset`                 |

---

## 3. Risks and unknowns

| #   | Risk / unknown                                                                                                                                                            | Impact                                                                                                 | Mitigation                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | `@ui-sdk/solid` / `@ui-sdk/core` are `0.1.0-beta.25`                                                                                                                      | Primitive API can break between minors; copy-in components pin to whichever beta they were copied from | Pin exact version in `package.json` (no `^` for beta), keep copy-in components as thin adapters, add a smoke test per primitive                                                                                                          |
| R2  | solid-ui ships its own preset token vocabulary (`--background`, `--primary`, `--popover`, `--radius-4xl`, `bg-primary`, etc.) via generated `solid-ui.css`                | Would create a second token system next to AXIS `--color-*` + theme manager SSOT                       | Do **not** import `solid-ui.css`; add the thin `:root` alias layer from `.openorchestrate/proof/solid-ui-token-map.md` (`src/ui/kit/solid-alias.css`, outside `@theme`) and apply the map's sizing/type/radius overrides in kit wrappers |
| R3  | License: solid-ui is MIT, AXIS is AGPL-3.0-only; UI SDK is Apache-2.0                                                                                                     | Copied files without attribution violate MIT; AGPL compatibility requires keeping notices              | MIT attribution header on every copied component file; keep `@ui-sdk/*` as an npm dependency (not vendored), note Apache-2.0 notice if vendored                                                                                          |
| R4  | CLI `init` mutates project files (`components.json`, `solid-ui.css`, `tsconfig.json` `~/*` alias, `vite.config.ts` `resolve.tsconfigPaths`, installs deps)                | Conflicts with AXIS path aliases and token SSOT; would trigger dependency-install gate                 | Do **not** run `solidui-cli init` against the repo. Use `add <component>` output as reference only, copy manually into `src/ui/kit/` with reviewed edits (or run CLI in `/tmp/opencode` scratch)                                         |
| R5  | Tailwind v4 utilities in solid-ui components (`bg-popover`, `dark:`, `data-open:`, `supports-backdrop-filter:`) assume Tailwind scans the kit files and token names exist | Silent unstyled output if tokens not mapped                                                            | Tailwind v4 auto-content scan covers `src/`; verify tokens with a render test + Storybook visual check before promoting any component                                                                                                    |
| R6  | Solid 2 `render` prop / `ComponentProps` from `@solidjs/web` / `merge`/`omit` from `solid-js`                                                                             | Different from Solid 1 patterns in existing code; wrong imports break typecheck                        | Typecheck (`bun check`) + render tests (`--conditions=browser`) on every added component                                                                                                                                                 |
| R7  | Docs say solid-ui needs `@solidjs/vite-plugin`; AXIS uses Vite 8 setup (verify current plugin)                                                                            | Setup mismatch                                                                                         | Unknown only for CLI tooling; copied components are plain TSX and do not depend on the plugin. Verify plugin before any CLI-based workflow                                                                                               |
| R8  | Existing AXIS overlays (`src/ui/Modal.tsx`, `src/ui/Popover.tsx`, `src/ui/ContextMenu.tsx`, `src/ui/Field.tsx`, `StudioTabs.tsx`) own focus trap, Escape, ARIA            | Replacing with UI SDK primitives could regress a11y/focus behavior                                     | Keep existing wrappers as the public surface; swap internals behind the same exports, covered by existing `ui-modal-shell.test.ts`, `ui-popover-shell.test.ts`, `ui-kit.test.ts`                                                         |
| R9  | Storybook + tests exist for kit (`tests/ui-kit.test.ts`, `src/stories/*`) but no dedicated story for every kit primitive                                                  | Regressions not visible                                                                                | Add a story + render test per migrated primitive                                                                                                                                                                                         |
| R10 | Design token map artifact `.openorchestrate/proof/solid-ui-token-map.md` landed in parallel (oo-design) after initial drafting; must be reviewed/agreed before Phase 1    | Token mapping cannot be finalized unilaterally                                                         | Dependency **resolved** — map exists (see §4); review in Phase 0                                                                                                                                                                         |

---

## 4. Design token map (dependency — resolved)

**Reference:** `.openorchestrate/proof/solid-ui-token-map.md` (oo-design, 2026-12-18, 259 lines) landed in parallel and is the authoritative token map. Summary of what it decides and what this plan must follow:

- **Decision: thin `:root` alias layer, not a fork and not class rewriting.** One CSS block (`src/ui/kit/solid-alias.css`, imported from `src/index.css` outside `@theme`) maps solid-ui/shadcn slot names (`--background`, `--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`) to existing VOID `--color-*` tokens via `var()` references only (one `color-mix` for `--destructive`). Upstream solid-ui component class strings stay stock; the alias layer is the seam.
- **Single source of truth unchanged:** theme manager (`src/theme/manager.ts`, `apply.ts`, `resolve.ts`, `presets.ts`) + `--color-*` tokens written inline on `<html>` stay SSOT. Alias slots resolve live across dark/light/custom with no extra branches. Never declare the aliases inside `@theme` (it freezes `var()` to hex).
- **`--radius` is not redeclared:** AXIS `@theme` already pins `--radius` to `--radius-chip` and the Tailwind radius ladder onto 2/4/6. Components use `rounded-sm/md/lg`; no shadcn `calc(--radius ± n)` derivations and no `--radius-4xl` default.
- **Name trap:** shadcn `--accent` is a hover surface (`--color-bg-hover`), NOT AXIS brand `--color-accent`. `--primary` maps to `--color-accent` but AXIS primary buttons are accent-tint fills (`.sc-btn-primary`), not solid accent fills; `--destructive` is a red tint recipe, never solid red fill.
- **Hard constraints carried into component work (§3 of the map):** 10px text floor (`text-xs` = 9.75px at 13px root is off-limits; use `--ui-label` / `--ui-type-*`), `--ui-scale` density, 28px `--ui-control-h` / 22px small buttons (no shadcn `h-8`/`h-9`/`h-10` or `p-4`/`gap-4`), radii 2/4/6, contrast floors `TEXT_CONTRAST_MIN = 4.5`, stable footprints under `aria-busy`.
- **Component-specific overrides (§5 of the map):** Button variants map to `.sc-btn-*` grammar; Panel keeps `bg-elev` vs overlay `bg-panel` split; Badge tone mapping; Checkbox keeps row wiring and 1px-footprint stability; Modal/Dialog keeps focus trap, Escape, `title`→`aria-labelledby`, accent strip, scrim; Popover/Menu use `.sc-popover` shell + `.axis-run-menu-item` hover grammar; Select keeps 28px trigger + floating-label field variant; Tabs uses segmented `.axis-engine-switch` grammar; Tooltip = smaller Popover shell.
- **Do-not-dos (§6 of the map):** no second token vocabulary, no shadcn oklch `--color-*` block, no default shadcn sizing, no hard-coded colors, no aliases in `@theme`, no solid destructive fills, no `--accent`→`--color-accent` mapping, no chart-theme token leakage, no parallel kit.
- **Glossary (map §7):** coin **`shadcn alias layer`** and **`slot`** in `GLOSSARY.md` in the same change that implements the alias layer (hard rule: name things from `GLOSSARY.md`; add a term in the same change that coins it).

---

## 5. Kit-only migration plan

**Scope:** adopt the solid-ui _pattern and selected components_ inside `src/ui/kit/` only. The three existing style layers (`sc-*` compact chrome, `ax-*` studio page scale, `axd-*` design explorations) are **frozen** — no renames, no bulk restyle. Feature migration happens one consumer at a time.

### Phase 0 — Gate & baseline (no code)

- Review the landed `.openorchestrate/proof/solid-ui-token-map.md` (oo-design) against §4 and agree it as the implementation contract (alias layer + constraints).
- Record baseline: `bun run test` (at least `tests/ui-kit.test.ts`, `tests/ui-modal-shell.test.ts`, `tests/ui-popover-shell.test.ts`, `tests/ui-scale.test.ts`) and `bun run build-storybook` / existing stories.
- Confirm dependency additions are approved (this spike added none): `@ui-sdk/solid` (exact beta), `@ui-sdk/core` (exact beta), `class-variance-authority`, `clsx`, `tailwind-merge`. `lucide-solid` already exists; no need for inline SVG copies beyond what components carry.

### Phase 1 — Kit infrastructure (`src/ui/kit/`)

- Add `src/ui/kit/cn.ts` (`twMerge(clsx(inputs))`) — the only class-merge helper.
- Add `src/ui/kit/solid-alias.css` per token map §4 (alias-only `var()` references on `:root`, imported from `src/index.css` outside `@theme`). Coin `shadcn alias layer` and `slot` in `GLOSSARY.md` in this same change.
- Add variant helper convention: keep pure class builders in separate `*-classes.ts` (matching existing `button-classes.ts` and `tests/ui-kit.test.ts`) so variant contracts are testable without a DOM; use `cva` for new components where it reduces branching.
- Add MIT attribution header rule to `src/ui/kit/README.md`:
  - Every file copied or adapted from solid-ui/shadcn starts with the existing AXIS AGPL-3.0-only header **plus**:
    ```ts
    // Adapted from Solid UI (https://github.com/stefan-karger/solid-ui)
    // MIT License — Copyright (c) 2023 Stefan E-K; Copyright (c) 2026 Solid UI contributors;
    // portions adapted from shadcn/ui, Copyright (c) 2023 shadcn.
    ```
  - Record source path/URL + upstream commit or registry version in the header or a `UPSTREAM.md` table in `src/ui/kit/`.
  - Inline Lucide icons keep their ISC notice (already present in solid-ui source comments).
- Add a single `src/ui/kit/solid/` subfolder for copied primitives; re-export approved ones from `src/ui/kit/index.ts`.

### Phase 2 — First vertical slice (prove the pipeline)

- Do not replace canonical `Button`/`buttonClass`, `StudioButton`, `AppButton`, `Badge`, `Kbd`, or `Spinner` — they already match the VOID grammar and are tested.
- Start with **Dialog/Modal internals**: add solid-ui-style `Dialog*` copy under `src/ui/kit/solid/dialog.tsx`, relying on the alias layer for colors and applying the token map §3/§5 sizing/type/radius overrides (no `h-9`, no `text-xs`, no `rounded-[min(var(--radius-4xl),24px)]`), wrapped by the existing `src/ui/Modal.tsx` API so consumers do not change.
- Verify: existing `ui-modal-shell.test.ts` + new `ui-kit-dialog.render.tsx` (focus trap, Escape, `role="dialog"`, `aria-modal`) + Storybook story.
- Only then add `cn` + one `cva`-based component (e.g. `Tabs` wrapper behind `StudioTabs`).

### Phase 3 — Overlay & form primitives (copy-in, headless UI SDK)

Adopt only where AXIS lacks a primitive or existing hand-rolled one is a maintenance burden:

| Capability     | solid-ui component(s)                                       | Primitives              | AXIS landing spot                                                           |
| -------------- | ----------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------- |
| Modal / Dialog | `dialog`, `alert-dialog`, `sheet`                           | `@ui-sdk/solid/dialog`  | behind `src/ui/Modal.tsx`                                                   |
| Popover        | `popover`                                                   | `@ui-sdk/solid/popover` | behind `src/ui/Popover.tsx`                                                 |
| Select         | `select`, `combobox`                                        | `@ui-sdk/solid/select`  | new kit `Select` (replaces native selects in studio only when needed)       |
| Tabs           | `tabs`                                                      | `@ui-sdk/solid/tabs`    | behind `src/ui/studio/StudioTabs.tsx`                                       |
| Menu           | `dropdown-menu`, `context-menu`                             | `@ui-sdk/solid/menu`    | behind `src/ui/ContextMenu.tsx` / `ChartLayoutMenu.tsx` consumers           |
| Tooltip        | `tooltip`                                                   | `@ui-sdk/solid/tooltip` | new kit `Tooltip`                                                           |
| Form controls  | `checkbox`, `switch`, `input`, `textarea`, `field`, `label` | `@ui-sdk/solid/*`       | only if existing `Checkbox`/`StudioField` needs replacement; otherwise keep |

Rules for each adopted component:

- Copy only the component file(s) + `cn`; **do not** copy `solid-ui.css`, presets, or demo/demo pages.
- Rewrite solid-ui token classes to AXIS tokens per the token map; keep `data-*` state attributes the primitive emits.
- Keep AXIS public prop names (`ariaLabel`, `testId`, `loading`, etc.) in kit wrappers; map to UI SDK props internally.
- Pin `@ui-sdk/solid` and `@ui-sdk/core` exact versions in `package.json`.

### Phase 4 — Feature-by-feature consumer migration

- Freeze `sc-*`, `ax-*`, `axd-*`: no new CSS in `studio.css` / `button-designs.css` / `input-designs.css` for migrated components; existing selectors stay until last consumer leaves.
- Migrate one feature surface per PR, starting with remaining raw consumers listed in `.oo/proofs/ui-component-library.md` (e.g. Topbar, DatasetsBrowser, OnChainPanel, ScriptSettingsModal) — only where a migrated kit primitive replaces hand-rolled markup.
- Each PR: typecheck (`bun check`), unit/render tests, Storybook story update, visual check, no change to theme manager or `--color-*` definitions.

### Phase 5 — Cleanup / decision point

- Re-evaluate `@ui-sdk/*` beta status. If it is still beta and has broken a minor, fall back to keeping current copy-in components frozen and evaluate `@kobalte/core 2.1.1` as a replacement primitive layer (requires rewriting adapters, not a re-copy).
- Delete replaced hand-rolled overlay code only after no consumers remain and tests pass.

### Tests & Storybook coverage

- Pure class logic: `tests/ui-kit.test.ts`-style unit tests (no DOM).
- Render/behavior: `--conditions=browser` render tests alongside `tests/theme-panel.render.tsx` pattern — focus trap, Escape, outside click, keyboard nav, ARIA roles, disabled/busy states, `prefers-reduced-motion`.
- Existing shell tests (`ui-modal-shell.test.ts`, `ui-popover-shell.test.ts`) must stay green as the contract for wrapper APIs.
- Storybook: one story per adopted kit primitive in `src/stories/` showing default + states; run `bun run build-storybook` in CI or before merge.

### Explicit non-goals

- **No big-bang rewrite** of the component library or app screens.
- **No second token vocabulary**: no `solid-ui.css`, no `--background`/`--primary` shadcn variables as a competing SSOT; theme manager + `--color-*` tokens stay SSOT.
- **No bulk restyle** of `sc-*` / `ax-*` / `axd-*` layers; they are frozen during migration.
- **No Solid 1 fallback** (`solidui-cli@0.7.x`, Kobalte/Corvu/Ark UI for Solid 1) — AXIS is on Solid 2.
- **No `solid-ui` npm package** (unrelated project).
- **No `solidui-cli init`** mutation of the repo; no dependency install without approval.
- **No new app-level dependency** added by this spike.

---

## 6. Recommended next step

1. Review the landed `.openorchestrate/proof/solid-ui-token-map.md` with oo-design and agree the alias layer + constraints as the Phase 1 contract.
2. Request approval for the five dependencies (`@ui-sdk/solid`, `@ui-sdk/core` exact beta versions, `class-variance-authority`, `clsx`, `tailwind-merge`) — permission gate before any install.
3. Execute **Phase 1 + Phase 2** as one small PR: `cn`, `solid-alias.css` (+ glossary terms), attribution rule/README, copied `dialog` behind existing `Modal` API, one render test + Storybook story, keeping all existing tests green.
4. Only after Phase 2 proves green: proceed to Phase 3 overlays (Popover, Select, Tabs, Menu).

---

## 7. Proof / checks for this spike

- Read-only commands run: `npm view` metadata for `solidui-cli`, `@ui-sdk/solid`, `@ui-sdk/core`, `@kobalte/core`, `@corvu/resizable`, `class-variance-authority`, `clsx`, `tailwind-merge`; `curl` of GitHub API / raw `package.json` / `LICENSE` / `utils.ts`; docs fetches of installation, Vite setup, migration, button, dialog.
- No installs, no `package.json`/`bun.lock`/source edits. Artifact created at `.openorchestrate/proof/solid-ui-spike.md`.
- Design token map reference: `.openorchestrate/proof/solid-ui-token-map.md` (landed in parallel by oo-design; summarized in §4).

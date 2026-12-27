# AXIS UI kit (`src/ui/kit`)

One public entry point for reusable interface primitives:

```ts
import { Button, Checkbox, Field, Input, Panel } from '../kit';
```

The kit is a barrel over the canonical primitives that already live next to
their styling plus the compact primitives that were missing. Existing imports
(`ui/studio`, `ui/Modal`, `ui/Popover`, `ui/Field`, `ui/Spinner`) keep working.

solid-ui copy-in primitives live under `src/ui/kit/solid/` and resolve their
semantic colors through the `shadcn alias layer` (`solid-alias.css`, imported
from `src/index.css` outside `@theme`). `cn` (`cn.ts`) is the only class-merge
helper. The alias layer is not a second token system: the theme manager and
`--color-*` tokens stay the single source of truth.

## Style layers

AXIS has three deliberate style layers, plus two existing CSS scopes that are
not free-form layers. Pick the layer the surface belongs to instead of mixing
classes:

| Layer                     | Prefix   | Scale / scope                                 | Canonical kit exports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------- | -------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compact app chrome        | `sc-*`   | 13px root, 28px control                       | `Button`, `IconButton`, `Checkbox`, `ScInput`, `Panel`, `Badge`, `Kbd`, `ScField`/`ScFieldContext`, `Sparkline`, `Spinner`/`Loader`, `Modal`/`Dialog`, `Popover`, `Tooltip`                                                                                                                                                                                                                                                                                                                                                      |
| Studio page scale         | `ax-*`   | larger overlay scale                          | `StudioField`/`Field`, `StudioInput`/`Input`, `StudioSelect`, `StudioToggle`/`Toggle`, `StudioHint`/`Hint`, `StudioColorInput`/`ColorInput`, `StudioRange`/`Range`, `StudioTextarea`/`Textarea`, `StudioCard`/`Card`, `StudioSection`/`Section`, `StudioStat`/`Stat`, `StudioCode`/`Code`, `StudioList`/`List`, `StudioRow`/`Row`, `StudioEmpty`/`EmptyState`, `StudioChip`/`Chip`, `StudioStatus`/`Status`, `StudioTabs`/`Tabs`, `StudioButton`, `StudioFooter`, `StudioJson`, `AppPage`, `AppPageHeader`, `StudioFieldContext` |
| Design explorations       | `axd-*`  | soft / signal / term                          | `AppButton`, `useMicrofeedback`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Shell chrome (existing)   | `axis-*` | shell / topbar / watchlist / motion selectors | `TopbarField` (`.axis-tb-field*`); legacy shell-chrome, watchlist, research-chrome, motion, and `src/index.css` selectors (`Spinner` uses `.axis-motion-spin`; `Select` uses `.axis-tb-field-label`; `Sparkline` uses `.axis-spark*` at `src/index.css:2137-2174`, with `.ax-plot-spark .axis-spark-line` stroke-width 1.75 at `src/ui/results/results.css:134`)                                                                                                                                                                 |
| Studio input explorations | `axi-*`  | `studio/input-designs.css`                    | stories-only; no kit export                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

Some primitives span more than one prefix (`Button`/`IconButton` use `sc-*` +
`axd-*`, `Panel` and `Badge` use `sc-*` + `ax-*`, `Tooltip`/`HooxLoader` use
token utilities).

This table is a summary, not a full index: `src/ui/kit/index.ts` is the public
entry point (94 value exports in the current tree per
`.oo/proofs/design-seat-init-inventory.ts`; 122 at catalog time — see
`.oo/proofs/design-seat-init-component-inventory.md` §2). Exports not named in
the table:

- **solid-ui copy-in parts** under `src/ui/kit/solid/`: the Dialog, Popover,
  ContextMenu, Tabs, Select, and Tooltip parts re-exported from `index.ts`
  (`DialogRoot`, `PopoverRoot`, `ContextMenuRoot`, `TabsRoot`, `SelectRoot`,
  `TooltipRoot`, and their consumed subparts), plus `cn` (`cn.ts`, the only
  class-merge helper). The inventory's 28 unconsumed solid subparts (inventory
  §7 finding 4) were pruned in `engineering-dead-export-cleanup--64c1851b`.
- **Shared shells**: `TopbarField`, `HooxLoader`, `Modal`/`Dialog`, `Popover`,
  `ScField`, `Spinner`/`Loader`.
- **Studio canonical names and helpers**: `StudioFieldContext`, `AppPageHeader`,
  `buttonClass`, `isStudioPageId`, `isSettingsTabId`, `STUDIO_PAGES`,
  `studioPageMeta`, and the `Studio*` names behind the `Field`/`Input`/`Card`/…
  aliases. `STUDIO_PAGE_BY_ID` and `studioHealthLabel` are no longer barrel
  exports (internal lookup / test-contract helper). `StudioTextarea`/`Textarea`
  remains exported as the studio-layer (`ax-*`) textarea (0 `src/` consumers,
  story-only) — not the compact base; compact textarea is ratified raw grammar
  `<textarea class="sc-input sc-textarea">` (`.sc-textarea` at
  `src/index.css:494`, one call site `src/ui/ScriptSettingsModal.tsx:939-941`;
  spec D2).

`StudioButton` (`.ax-btn`) and `AppButton` (`.axd-btn`, promise-driven
microfeedback) stay exported for their existing surfaces. New general chrome
uses `Button`/`IconButton` (`.sc-btn`).

## Contract rules

- **Tokens only.** Colors, radii (`--radius-chip` 2 / `--radius-input` 4 /
  `--radius-panel` 6), spacing (`--ui-space-4/8/12/16/24/32`), type floors
  (`max(10px, …)`), and motion tokens come from `src/index.css` and
  `src/ui/studio/studio.css`. No hard-coded palette hex. Known legacy
  violations (55 off-scale radii, 11 sub-10px font sizes in `src/index.css`,
  literal hex in `alerts.css`/`button-designs.css` and shadow mixes) are
  tracked in `.oo/proofs/design-seat-init-component-inventory.md` §7 finding 2;
  the rule applies to new and migrated surfaces.
- **Accessibility.** Icon-only actions require `ariaLabel` (`IconButton`).
  `StudioField` (aliased as `Field`) generates a control id and publishes it
  through `StudioFieldContext`; `ScField` also generates an id and publishes
  `ScFieldContext` (exported from the kit), which `ScInput` consumes for
  `id`/`aria-required`/`aria-describedby`/`aria-invalid`. `TopbarField`
  auto-generates an id (`createUniqueId`) and always wires `<label for>`; its
  static variant uses `aria-labelledby`. Dialogs: `Modal`, `AppPage` (modal
  only), `CommandPalette`, `ResultsModal`, `FullscreenAlert`, and the
  `MobileShell` sheets are modal — `role="dialog"`/`aria-modal="true"` plus
  `installFocusTrap` and Escape. `Popover` and the anchored pops (`Watchlist`
  alert pop, `DrawingToolbar` settings pop, `LanguageFeatureBar`) are
  **non-modal** dialogs: `role="dialog"` (or `role="menu"`), no `aria-modal`,
  no focus trap; `Popover` moves focus in on open and returns it to the anchor
  on close, and handles Escape + outside-dismiss. `ErrorShareToast` is
  `role="status"` (not a dialog).
- **Stable footprints.** Loading buttons set `aria-busy`, keep their size, and
  respect `prefers-reduced-motion`.
- **No parallel kit.** Add a primitive here when it is the single canonical
  control for an existing shared CSS recipe (`.sc-*`/`ax-*`/`axd-*`) **or** when
  at least two call sites need the same shape. Count call sites, not files; an
  in-kit consumer (e.g. `ScInput` using `Kbd`) counts. Do not remove an existing
  kit export while its documented raw-recipe replacement still exists in the
  tree. Kept below-threshold exports (spec D5): `Badge` (1 `src/` file consumer;
  replaces 16 `ax-chip--tag` spans), `Tooltip` (1; replaced `data-tip`), `Panel`
  (2 files), `ScField` (11 call sites across 2 files), `Select` (2 files +
  stories/tests), `Kbd` (3 call sites, incl. kit-internal
  `src/ui/kit/Input.tsx`).

## Copied solid-ui components

Every file copied or adapted from Solid UI/shadcn starts with the existing AXIS
AGPL-3.0-only header **plus**:

```ts
// Adapted from Solid UI (https://github.com/stefan-karger/solid-ui)
// MIT License — Copyright (c) 2023 Stefan E-K; Copyright (c) 2026 Solid UI contributors;
// portions adapted from shadcn/ui, Copyright (c) 2023 shadcn.
```

- Record the upstream path/URL and the upstream commit or registry version in
  the file header or the `UPSTREAM.md` table in `src/ui/kit/`.
- Inline Lucide icons keep their ISC notice (already present in solid-ui source
  comments).
- Copy only the component file(s) + `cn`; never copy `solid-ui.css`, presets,
  or demo pages. Apply the token map's sizing/type/radius constraints (no
  shadcn `h-9`/`h-10`, `text-xs`, or `rounded-[min(var(--radius-4xl),24px)]`).
- Re-export approved primitives from `src/ui/kit/index.ts`; keep the public
  overlay wrappers (`Modal`, `Popover`) as the consumer API.

## Migration notes

Prefer `Button`/`IconButton` over raw `class="sc-btn …"` markup, `Checkbox`
over raw `<input type="checkbox">` rows, `Panel` over one-off bordered form
blocks, and `Badge` over read-only `ax-chip--tag` spans. `Field`/`Input`/
`Select`/`Textarea`/`Toggle` are the studio-scale form primitives; compact
`.sc-input` forms can migrate to `<ScInput />` (or `<ScInput size="sm" />` for
dense rows) when their layout is checked. `<Input compact />` is the studio
shell (`ax-*`), not the compact `sc-*` input.

`ScInput` adornment slots (`icon`, `suffix`, `clearable`, `copyable`, `kbd`)
are opt-in: with none set the DOM stays the bare `<input class="sc-input">`;
with any set it renders the `.sc-input-shell` wrapper. `class` follows the
root (input when bare, shell when adorned) while `testId`, `ref`, and event
handlers always stay on the input. `kbd` is render-only — surfaces keep their
own `/` and Escape key handling.

Sparkline consolidation landed (spec D1): canonical `Sparkline` is the kit
export at `src/ui/kit/Sparkline.tsx` (`.axis-spark*`, `src/index.css:2137-2174`);
the old `src/ui/results/Sparkline.tsx` and `src/ui/status/Sparkline.tsx` are
deleted and `.ax-spark*` is gone; `src/ui/results/results.css:134` keeps the
`.ax-plot-spark .axis-spark-line` stroke-width 1.75 override.

Remaining raw markup: the `.sc-btn` migration landed (29 `src/ui` files → one
anchor exception at `src/ui/library/GitForm.tsx:91`; inventory §7 finding 3).
Current stragglers and dead-export status are tracked in
`.oo/proofs/design-seat-init-component-inventory.md` §7 findings 3–4; the
dead-export cleanup pruned 28 solid subparts and dropped `STUDIO_PAGE_BY_ID` /
`studioHealthLabel` from the barrels. Compact `<textarea class="sc-input
sc-textarea">` is ratified raw grammar (spec D2; `.sc-textarea` at
`src/index.css:494`). The migration list in `.oo/proofs/ui-component-library.md`
is superseded by the Phase 4/5 migrations (`.oo/proofs/kit-phase-4.md`,
`.oo/proofs/kit-phase-5.md`, `tests/ui-phase4-migrations.test.ts`,
`tests/ui-phase5-migrations.test.ts`, `tests/ui-phase5-wave2-migrations.test.ts`).

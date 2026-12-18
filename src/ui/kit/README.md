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

AXIS has three deliberate style layers. Pick the layer the surface belongs to
instead of mixing classes:

| Layer               | Prefix  | Scale                   | Canonical kit exports                                                                                                                                                                                                        |
| ------------------- | ------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compact app chrome  | `sc-*`  | 13px root, 28px control | `Button`, `IconButton`, `Checkbox`, `ScInput`, `Panel`, `Badge`, `Kbd`, `ScField`, `Spinner`, `Modal`/`Dialog`, `Popover`                                                                                                    |
| Studio page scale   | `ax-*`  | larger overlay scale    | `Field`/`Input`/`Select`/`Textarea`/`Toggle`/`Hint`/`ColorInput`/`Range`, `Card`/`Section`/`Panel`/`Stat`/`Code`/`List`/`Row`, `Chip`/`Status`/`EmptyState`, `Tabs`, `AppPage`, `StudioButton`, `StudioFooter`, `StudioJson` |
| Design explorations | `axd-*` | soft / signal / term    | `AppButton`, `useMicrofeedback`                                                                                                                                                                                              |

`StudioButton` (`.ax-btn`) and `AppButton` (`.axd-btn`, promise-driven
microfeedback) stay exported for their existing surfaces. New general chrome
uses `Button`/`IconButton` (`.sc-btn`).

## Contract rules

- **Tokens only.** Colors, radii (`--radius-chip` 2 / `--radius-input` 4 /
  `--radius-panel` 6), spacing (`--ui-space-4/8/12/16/24/32`), type floors
  (`max(10px, …)`), and motion tokens come from `src/index.css` and
  `src/ui/studio/studio.css`. No hard-coded palette hex.
- **Accessibility.** Icon-only actions require `ariaLabel` (`IconButton`).
  `Field`/`StudioField` generates a control id and publishes it through
  `StudioFieldContext`, so labels, hints, errors, and `aria-required` wire
  without threading ids. Overlays (`Modal`, `Popover`, `AppPage`) own their
  focus trap, Escape handling, and `role="dialog"`/`aria-modal`.
- **Stable footprints.** Loading buttons set `aria-busy`, keep their size, and
  respect `prefers-reduced-motion`.
- **No parallel kit.** Add a primitive here only when at least two consumers
  need the same shape; keep the implementation in the owning module and
  re-export it from this entry point.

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

Remaining raw consumers are listed in `.oo/proofs/ui-component-library.md`
(mostly Topbar, DatasetsBrowser, OnChainPanel, ScriptSettingsModal, and
chart/dock controls).

# AXIS UI kit (`src/ui/kit`)

One public entry point for reusable interface primitives:

```ts
import { Button, Checkbox, Field, Input, Panel } from '../kit';
```

The kit is a barrel over the canonical primitives that already live next to
their styling plus the compact primitives that were missing. No second CSS
system, no new dependencies, and existing imports (`ui/studio`, `ui/Modal`,
`ui/Popover`, `ui/Field`, `ui/Spinner`) keep working.

## Style layers

AXIS has three deliberate style layers. Pick the layer the surface belongs to
instead of mixing classes:

| Layer               | Prefix  | Scale                   | Canonical kit exports                                                                                                                                                                                                        |
| ------------------- | ------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compact app chrome  | `sc-*`  | 13px root, 28px control | `Button`, `IconButton`, `Checkbox`, `Panel`, `Badge`, `Kbd`, `ScField`, `Spinner`, `Modal`/`Dialog`, `Popover`                                                                                                               |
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

## Migration notes

Prefer `Button`/`IconButton` over raw `class="sc-btn …"` markup, `Checkbox`
over raw `<input type="checkbox">` rows, `Panel` over one-off bordered form
blocks, and `Badge` over read-only `ax-chip--tag` spans. `Field`/`Input`/
`Select`/`Textarea`/`Toggle` are the studio-scale form primitives; compact
`.sc-input` forms can migrate to `<Input compact />` when their layout is
checked.

Remaining raw consumers are listed in `.oo/proofs/ui-component-library.md`
(mostly Topbar, DatasetsBrowser, OnChainPanel, ScriptSettingsModal, and
chart/dock controls).

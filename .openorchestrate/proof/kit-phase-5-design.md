# Kit Phase 5 design — compact `sc-*` Input/Select + compact Checkbox variant

**Card:** Kit Phase 5 design: decide + spec compact sc-* Input/Select and compact Checkbox variant (trailing slot/indeterminate) for skipped Phase 4 surfaces
**Seat:** oo-design · **Date:** 2026-12-18 · **Read-only on app source** (no `src/` files were edited; no commit/push)

Sources read: `.oo/proofs/kit-phase-4.md` (Skipped §), `.oo/proofs/ui-component-library.md`
(remaining targets), `.openorchestrate/proof/solid-ui-token-map.md` (§3/§5/§6),
`src/ui/kit/` (`index.ts`, `README.md`, `Button.tsx`, `Checkbox.tsx`, `Select.tsx`,
`solid/select.tsx`, `UPSTREAM.md`, `solid-alias.css` presence), `src/ui/Field.tsx`,
`src/ui/TopbarField.tsx`, `src/ui/studio/StudioField.tsx` (+ `studio.css` `ax-shell--compact`),
`src/index.css` (`.sc-input`, `.sc-btn`, `.sc-btn-sm`, `.sc-settings-check`,
`.axis-tb-field`, `--ui-*` tokens), and the skipped surfaces themselves
(`DatasetsBrowser`, `DsmComposer`, `OnChainPanel`, `ScriptSettingsModal`, `alerts/Composer`,
`ChartSettingsPanel`, `SavedTab`, `StrategyReport`, `PluginConfigRow`, plus `StatusBar`,
`SystemLogs`, `Watchlist`, `ChartLayoutMenu`, `BarReplayControls`).

---

## 0. State correction first (changes the question)

Since the Phase 4 proof was written, the kit gained a **compact `Select`**
(`src/ui/kit/Select.tsx`, over `@ui-sdk/solid` parts through the shadcn alias
layer, 28px `--ui-control-h` trigger, `default`/`field` variants, `UPSTREAM.md`
attribution recorded; consumer: `library/GitForm.tsx`, plus stories). So decision
(b) is no longer "add a compact Select" — it is **ratify the shipped one and
draw its boundary**. Decisions (a) and (c) are still open gaps:

- Kit `Input` is only the **`StudioInput` alias** (`ax-*` shell). Its `compact`
  prop renders `.ax-shell--compact` — a _smaller studio shell_, still `ax-*`
  layer. It is not, and cannot restyle into, `sc-input` chrome. The kit
  README's promise that compact `.sc-input` forms "can migrate to
  `<Input compact />`" is a **layer mismatch in the docs** (flagged in §7; not
  edited — read-only).
- Kit `Checkbox` is the single `.sc-settings-check` vertical padded row
  (title-over-hint, checkbox left). The skipped surfaces need one-line rows,
  label-left/control-right rows, trailing meta, and indeterminate — none of
  which it renders.

## 1. Decisions

### (a) Compact `sc-*` Input — **YES. Add `ScInput`.**

- **Why:** raw `.sc-input` appears in ~25 files (80+ matches), including every
  input in the Phase 4 skip list. The two existing labels for it are wrong
  scale (`StudioInput`) or a floating-label shell with the wrong semantics for
  stacked forms (`TopbarField` — label-in-border, not a stacked
  `sc-label`+control pair). Dense sub-28px rows today are hand-tuned Tailwind
  soup (`sc-input h-5 w-20 px-1 py-0 text-[10px] font-mono` in StatusBar,
  `px-1 py-0.5 text-[10px]` in SystemLogs, `h-6 min-h-6 text-[11px]` in
  Watchlist) — one `.sc-input-sm` class replaces all of them.
- **Name:** `ScInput` — not `Input`. `Input` is already the exported
  `StudioInput` alias (kit `index.ts` "stable aliases" block, shipped in the
  component-library phase); renaming it would break the documented alias
  contract and `library/CloudForm`/`GitForm`. `ScInput` follows the existing
  compact-primitive precedent (`ScField`) and names its style layer.
- **Unlocks (from the card's list):** DatasetsBrowser (4 fields),
  OnChainPanel (search + fields), ScriptSettingsModal (text/number inputs),
  alerts/Composer (11 inputs), ChartSettingsPanel (dense inputs), Topbar
  (dense stragglers), PluginConfigRow (text fields beside its TopbarField use),
  plus DsmComposer, ChartLayoutMenu, BarReplayControls, StatusBar, SystemLogs,
  Watchlist, SymbolModal, ScriptLibraryPanel (second wave).

### (b) Compact `sc-*` Select — **YES (ratified — already shipped). No new API.**

- **Why:** `src/ui/kit/Select.tsx` already keeps exactly the grammar the token
  map §5 requires: 28px `--ui-control-h` trigger, `bg-elev`/hairline/
  `--radius-input`, chevron `--color-text-dim → --color-accent` on focus,
  floating-label `field` variant (`.axis-tb-field--select` grammar),
  `.sc-popover` content shell, alias-layer colors, attribution in `UPSTREAM.md`.
- **Boundary decision (the actual Phase 5 answer):** a plain
  `<select class="sc-input">` inside `ScField` **remains valid kit-grammar
  markup** for dense forms. The native OS listbox is the right control for
  simple stacked forms (type-ahead, mobile, zero JS, zero popup positioning).
  Kit `Select` is the compact select for **chrome triggers** — floating-label
  fields, icon adornments, per-option disabled states, styled popups. Migrating
  existing native selects to kit `Select` is **not** required to close a Phase 4
  skip and is out of Phase 5 scope (opt-in per surface later, with test ids,
  value semantics, and keyboard behavior preserved).
- **Unlocks:** no additional surface from the card's list _needs_ it. The
  surfaces with native selects (DsmComposer source/timeframe, DatasetsBrowser
  filters, ChartSettingsPanel interval) stay native by this decision. Kit
  `Select` keeps serving GitForm-style forms and future chrome.

### (c) Compact Checkbox variant — **YES. Extend kit `Checkbox` in place.**

- **Why:** the Phase 4 skip list named five distinct row shapes the one
  `.sc-settings-check` row cannot render: one-line rows (DsmComposer
  `.ax-dsm-check`, ScriptSettingsModal bool rows, PluginConfigRow inline),
  label-left/control-right rows (ChartSettingsPanel `justify-between`), rows
  with trailing meta (alerts `.ax-alerts-check-meta`), and indeterminate
  select-all (SavedTab). Three new modifiers on one primitive — `layout`,
  `trailing`, `indeterminate` — cover all of them with one DOM shape and one
  CSS family, instead of five ad-hoc class recipes.
- **Not unlocked — StrategyReport:** its `.ax-toggle` rows are **switch
  semantics** in the studio layer (title + hint, switch-styled); `StudioToggle`
  owns switches. StrategyReport is a `StudioToggle` consumer if it ever
  unifies, not a kit `Checkbox` consumer. Kept out of Phase 5.
- **Unlocks:** alerts/Composer (inline + trailing), ChartSettingsPanel
  (between), SavedTab (indeterminate), ScriptSettingsModal (inline bool rows),
  PluginConfigRow (inline topbar row), DsmComposer (inline), OnChainPanel
  (checkbox row) — 8 of the 9 card-listed surfaces (all but StrategyReport).

## 2. Specs

### 2.1 `ScInput` — compact `sc-*` text control

New file `src/ui/kit/Input.tsx`, re-exported from `src/ui/kit/index.ts`
(placed beside the other compact-primitive exports; **no** `Input` alias
change). **Native `<input>`** — no `@ui-sdk/solid` primitive (none exists for
text input; a custom listbox is the only thing that justified Kobalte for
`Select`). Original AXIS code — AGPL header only, no upstream attribution.

```ts
export type ScInputSize = 'md' | 'sm';

export type ScInputProps = {
  /** Control id (wires ScField/TopbarField label `for`). */
  id?: string;
  /** `value` is string-only; callers parse numbers (existing pattern). */
  value?: string;
  /** Native input type; default 'text' ('number'/'date'/'url' pass through). */
  type?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Red hairline via aria-invalid — tint grammar, never a solid red fill. */
  invalid?: boolean;
  /** `tabular-nums` + mono stack (symbols, URLs, numeric chrome). */
  mono?: boolean;
  /** md = 28px control; sm = 22px dense row. Default 'md'. */
  size?: ScInputSize;
  /** Loading state: cursor wait + busy opacity, footprint unchanged. */
  busy?: boolean;
  name?: string;
  spellcheck?: boolean;
  autocomplete?: string;
  testId?: string;
  /** Accessible name when no visible label wraps the control. */
  ariaLabel?: string;
  class?: string;
  onInput?: JSX.EventHandlerUnion<HTMLInputElement, InputEvent>;
  onChange?: JSX.EventHandlerUnion<HTMLInputElement, Event>;
  onBlur?: JSX.EventHandlerUnion<HTMLInputElement, FocusEvent>;
  onFocus?: JSX.EventHandlerUnion<HTMLInputElement, FocusEvent>;
  onKeyDown?: JSX.EventHandlerUnion<HTMLInputElement, KeyboardEvent>;
};
```

DOM: one `<input>` — `class="sc-input [sc-input-sm] [mono]"`,
`data-testid`, `aria-invalid={invalid}`, `aria-busy={busy}`, rest pass-through.
Width stays caller-owned (`w-20`, `flex-1`, …) — this primitive owns the
control chrome, not the layout. Labels are **not** its job: stacked labels
belong to `ScField`, floating labels to `TopbarField`.

Class contract (CSS deltas in `src/index.css`, beside the existing
`.sc-input` block):

| Class                                  | Recipe                                                                                                                                                                                                                                                                                   |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.sc-input` (existing, one fix)        | unchanged geometry: `bg-elev`, `--border-w-input` hairline, `--radius-input`, `padding: --ui-pad-y --ui-pad-x`, `min-height: --ui-control-h`. **Fix:** font-size `calc(12.5px * var(--ui-scale))` → `max(10px, calc(12.5px * var(--ui-scale)))` so the 10px floor holds below scale 0.8. |
| `.sc-input-sm` (new)                   | mirror `.sc-btn-sm`: `min-height: calc(22px * var(--ui-scale))`, `padding: 0 var(--ui-space-8)`, `font-size: var(--ui-label)` (`max(10px, 11px*scale)`). Replaces every ad-hoc `h-5/h-6 px-1 py-0 text-[10px]` override.                                                                 |
| `.sc-input[aria-invalid='true']` (new) | `border-color: var(--color-red)` — same grammar as `.sc-btn-danger`'s border. No fill change.                                                                                                                                                                                            |
| `.sc-input--mono` (new)                | `font-family: var(--font-mono)` + `font-variant-numeric: tabular-nums`.                                                                                                                                                                                                                  |

Behavior/state rules:

- **Focus** — existing `.sc-input:focus` grammar stays the one definition:
  accent border + `--ui-focus-ring-inset` + in-box outline. No new focus CSS.
- **Stable footprints** — busy/invalid are attribute states only; no size,
  padding, or border-width change on any state. Disabled keeps
  `--ui-disabled-opacity`.
- **Sizes** — `md` (28px `--ui-control-h`) and `sm` (22px, matching
  `.sc-btn-sm`) only. No other heights; the 2-height ladder is the point.

### 2.2 `Select` — ratified, zero API delta

The shipped `src/ui/kit/Select.tsx` API is the spec (verbatim from the file):
`items: {value,label,disabled?}[]`, `value`/`defaultValue`/`defaultOpen`,
`onChange(value)`, `label`, `placeholder`, `variant: 'default' | 'field'`,
`id`, `testId`, `ariaLabel`, `disabled`, `invalid`, `compact` (denser x
padding), `class`, `icon`. DOM/ARIA already correct: trigger button with
`sr-only` `SelectLabel` or visible floating label, `aria-describedby` from
`StudioFieldContext` (hint/error), `aria-required` from the field, red hairline
via `data-invalid`. Tokens already per §3 constraints (verified in
`solid/select.tsx` `selectTriggerClass`).

Phase 5 adds **nothing** to it. The boundary rule from §1(b) is its spec:
native `<select.sc-input>` stays valid in stacked forms; kit `Select` owns
chrome triggers and floating-label fields.

### 2.3 `Checkbox` — layout variants + trailing slot + indeterminate

Extend `src/ui/kit/Checkbox.tsx` in place (same name, same export). Native
`<input type="checkbox">` stays the control — `indeterminate` is a native DOM
property (`el.indeterminate = …` via ref + effect), and native inputs already
expose the mixed state to assistive tech; hand-setting `aria-checked` on a
native checkbox would double-author semantics. Do **not** swap to a Kobalte
checkbox (it would have to re-implement indeterminate + the `.sc-settings-check`
row, for no behavioral gain).

```ts
export type CheckboxLayout = 'stack' | 'inline' | 'between';

export type CheckboxProps = {
  id?: string;
  checked: boolean;
  /** Visual/AT "mixed" state. Orthogonal to checked: checked keeps carrying
   *  the underlying value (SavedTab: checked=all, indeterminate=some). */
  indeterminate?: boolean;
  label: JSX.Element;
  hint?: JSX.Element; // stack layout only (title-over-hint)
  /** Row shape. Default 'stack' (today's .sc-settings-check). */
  layout?: CheckboxLayout;
  /** Trailing meta inside the row (alerts "({perm})", interval value). */
  trailing?: JSX.Element;
  /** Tooltip on the row shell (StrategyReport-style affordance, if ever needed). */
  title?: string;
  disabled?: boolean;
  testId?: string;
  class?: string;
  onChange: (checked: boolean) => void;
};
```

DOM (one shape for all layouts — label wraps input + text spans):

```html
<label class="sc-settings-check sc-settings-check--{layout}" title?>
  <input type="checkbox" id data-testid aria-describedby?="hint" />
  <span class="sc-settings-check-text">
    <span class="sc-settings-check-title">{label}</span>
    <span class="sc-settings-check-hint" ?>{hint}</span>
    <!-- stack only -->
    <span class="sc-settings-check-trailing" ?>{trailing}</span>
  </span>
</label>
```

- `stack` (default) — today's markup byte-for-byte; zero migration risk for
  existing Settings rows.
- `inline` — one-line row: `align-items: center`, `padding: 0.15em 0.25em`,
  text spans inline (`-text` becomes `flex-row baseline gap-0.5em`), trailing
  dim after the title. Replaces `.ax-dsm-check`, `.ax-alerts-check`,
  ScriptSettingsModal bool rows, PluginConfigRow inline rows.
- `between` — label left, control right: `justify-content: space-between`;
  DOM keeps input-first order (focus order unchanged, label text still read
  with the control because the label wraps both). Replaces ChartSettingsPanel's
  `flex justify-between` rows. `hint`/`trailing` render under the title on the
  left.

Class contract (CSS additions to the existing `.sc-settings-check` family in
`src/index.css`):

| Class                                                 | Recipe                                                                                                                                                                             |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.sc-settings-check--inline`                          | row alignment/padding above; hover wash kept (`bg-elev 60%` mix), no negative-margin trick.                                                                                        |
| `.sc-settings-check--between`                         | `flex-row` + `justify-content: space-between`; `--radius-sc` hover shell kept.                                                                                                     |
| `.sc-settings-check-trailing`                         | `font-size: max(10px, 0.78em)`, `color: var(--color-text-dim)`, `margin-left: auto` in `between` (right edge), inline gap in `inline`.                                             |
| `.sc-settings-check input[type='checkbox']` (one fix) | add `accent-color: var(--color-accent)` — one definition replaces every per-callsite `accent-[var(--color-accent)]` and fixes kit rows (which currently ship the UA accent color). |

Behavior:

- **Indeterminate** — `createEffect` on the ref writes
  `el.indeterminate = !!props.indeterminate` (the property cannot be set via
  JSX attribute); AT announcement of "mixed" comes from the native property —
  no `aria-checked` override. Footprint-stable: mixed is a glyph state inside
  the same box, never a border/size swap (token-map §5 checkbox rule).
- **Trailing meta** — presentational; it is inside the `<label>`, so clicking
  it toggles (matches today's `.ax-alerts-check` behavior). If a surface ever
  needs a non-toggling meta, it renders outside the Checkbox.
- **Hint** — `aria-describedby` wiring stays exactly as shipped.

### 2.4 Token compliance (all three, per token-map §3)

- **10px floor** — every scaled type uses the `max(10px, …)` form: the one
  `.sc-input` font fix, `.sc-input-sm` → `--ui-label`, trailing/meta →
  `max(10px, 0.78em)`. Nothing ships `text-xs`.
- **`--ui-scale`** — heights only via `calc(22px|28px * var(--ui-scale))`
  (`--ui-control-h`, `.sc-btn-sm`'s 22px recipe); paddings via
  `--ui-space-4/8`/`--ui-pad-*`; no fixed `h-5`/`py-0.5` in the primitive.
- **Radii** — `--radius-input` (4) on inputs/select trigger, `--radius-sc`
  (chip 2) on the checkbox hover shell and trailing chips; nothing outside the
  pinned 2/4/6 ladder.
- **Contrast floors** — no raw fill+text pairs anywhere: invalid is a
  `--color-red` **hairline** (tint grammar, do-not-do #5); trailing/hint text
  is `--color-text-dim`/`--color-text-faint`, already floored by
  `buildChromeCssVars()`. `accent-color` reads the contrast-floored
  `--color-accent`.
- **Stable footprints** — busy/invalid/checked are attribute/property states;
  zero size, padding, or border-width deltas. Focus = existing inset ring +
  in-box outline; nothing shifts layout.

## 3. Kit-contract fit

- **No parallel kit.** All three land inside `src/ui/kit/` with the
  implementation next to its styling, re-exported from the single entry
  `src/ui/kit/index.ts` (README table gains `ScInput`; `Checkbox`/`Select`
  rows already exist). `ScField` and `TopbarField` stay the label owners —
  `ScInput` owns only the control, so no overlap with either.
- **≥2-consumer rule** — `ScInput`: ~25 files of raw `.sc-input`; Checkbox
  variants: 7 surfaces; Select: ratified with an existing consumer. Rule met
  with margin.
- **Wrap decision per primitive** — `ScInput`/`Checkbox`: **native controls**
  (no upstream code, AGPL header only, no attribution). `Select`: already the
  `@ui-sdk/solid` wrap — the only primitive that needs popup machinery;
  attribution, upstream versions, and the alias-layer seam are recorded in
  `UPSTREAM.md` + file headers; the alias layer stays the only bridge and the
  theme manager stays the single color source (do-not-do #1/#6).
- **Not touched** — `StudioInput`/`StudioSelect`/`StudioToggle` keep the
  studio layer; `ax-toggle`, `ax-dsm-check`, `ax-alerts-check` CSS can be
  retired only after their last consumer migrates (delete in the final
  migration commit, not before).

## 4. Migration order (one surface per commit)

Foundations first, then lowest-risk → highest-density surfaces. Every commit:
targeted suite + `bun check`; test ids, titles, and disabled/checked wiring
must survive verbatim.

| #   | Commit                                                                          | Scope                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `feat(kit): add ScInput (.sc-input-sm, invalid, mono)`                          | kit + CSS + unit tests; no consumer                                                                                                                      |
| 2   | `feat(kit): Checkbox layout variants + trailing + indeterminate`                | kit + CSS + unit tests; no consumer                                                                                                                      |
| 3   | `refactor(ui): DatasetsBrowser dense fields → ScInput`                          | simplest: fields already inside `ScField`; native selects stay                                                                                           |
| 4   | `refactor(ui): alerts Composer → ScInput + Checkbox inline/trailing`            | 11 inputs + 2 checkbox rows                                                                                                                              |
| 5   | `refactor(ui): DsmComposer → ScInput + Checkbox inline`                         | retires `.ax-dsm-check`                                                                                                                                  |
| 6   | `refactor(ui): OnChainPanel → ScInput sm (search) + Checkbox`                   | keep custom Spinner labels as-is                                                                                                                         |
| 7   | `refactor(ui): ScriptSettingsModal bool rows → Checkbox inline; text → ScInput` | custom `.sc-field` chrome, reset dots, modified dots stay untouched                                                                                      |
| 8   | `refactor(ui): ChartSettingsPanel → Checkbox between`                           | interval `<select>` stays native (per §1b)                                                                                                               |
| 9   | `refactor(ui): SavedTab → Checkbox indeterminate select-all + row checks`       | effect writes `el.indeterminate` as today                                                                                                                |
| 10  | `refactor(ui): PluginConfigRow → Checkbox inline`                               | TopbarField rows unchanged                                                                                                                               |
| 11+ | second wave (optional, same per-commit rule)                                    | Topbar dense stragglers, StatusBar, SystemLogs, Watchlist, SymbolModal, ChartLayoutMenu, BarReplayControls, ScriptLibraryPanel → `ScInput` (mostly `sm`) |

StrategyReport is **not** in the list — switch semantics stay on
`.ax-toggle`/`StudioToggle` (§1c).

## 5. Non-goals / do-not-dos

1. **No `Input` alias break.** The compact input ships as `ScInput`;
   `Input`/`Select`(studio)/`Textarea` aliases keep pointing at studio. No
   renaming of shipped aliases in this phase.
2. **No forced native-select migration.** `<select class="sc-input">` in
   `ScField` remains valid kit grammar; kit `Select` is for chrome triggers.
   Swapping a native select for the popup select is a per-surface decision
   with its own proof, never part of a checkbox/input migration commit.
3. **No switch consolidation.** `.ax-toggle`/`StudioToggle` is a different
   control (role semantics), a different layer. StrategyReport stays.
4. **No new tokens, no second vocabulary.** Sizes from
   `--ui-control-h`/`.sc-btn-sm`'s 22px recipe; spacing from `--ui-space-*`;
   colors from `--color-*` only; radii from the pinned 2/4/6 ladder. No
   `--ui-control-h-sm` token (the 22px recipe already lives in `.sc-btn-sm`;
   reference it, don't re-coin it).
5. **No solid red fills** on invalid/danger states — hairline + tint grammar
   only (do-not-do #5).
6. **No Kobalte/@ui-sdk for Input or Checkbox.** Native controls; the only
   `@ui-sdk` dependency remains `Select`'s popup machinery. No new upstream
   attribution needed.
7. **No hand-set `aria-checked` on native checkboxes** (including mixed) —
   the native `indeterminate` property is the AT contract; double-authoring
   ARIA on host-language controls is the bug class, not the fix.
8. **No footprint-changing states.** busy/invalid/checked/mixed never alter
   size, padding, or border width. Focus stays inset-ring + in-box outline.
9. **No label logic in `ScInput`.** Stacked labels belong to `ScField`,
   floating labels to `TopbarField`; the primitive owns the control only.
10. **No `sc-*` restyling of the `ax-*`/`axd-*` layers** during migration; the
    reverse also holds — no `ax-shell--compact` masquerading as `sc-input`.

## 6. Glossary terms to coin (flagged — GLOSSARY.md not edited)

Per the hard rule, these must land in `GLOSSARY.md` **in the same change that
implements them** (commit #1/#2 of §4, engineering's change — reported, not
edited here):

- **ScInput** — the compact `sc-*` text control in the UI kit: a native
  `<input>` on `.sc-input`, sizes md (28px `--ui-control-h`) and sm (22px,
  `.sc-input-sm`); labels live in `ScField` (stacked) or `TopbarField`
  (floating). _Avoid:_ compact Input, small input, kit text field.

`Select`, `Checkbox`, `indeterminate`, `trailing slot` need no new entries:
`UI kit`, `style layer`, and `shadcn alias layer` already cover the frame, and
indeterminate/mixed are platform terms. One correction to flag for the
implementing change: kit `README.md`'s migration note "`compact .sc-input`
forms can migrate to `<Input compact />`" should say `ScInput` — `Input
compact` is the studio shell, wrong layer (read-only here; fix rides commit
#1).

## Done-check (self-verification)

```text
[1] PASS artifact exists at .openorchestrate/proof/kit-phase-5-design.md
[2] PASS verified against source: decisions grounded in shipped code
    (kit Select API quoted from src/ui/kit/Select.tsx; Checkbox gaps read in
    DsmComposer/alerts/ChartSettingsPanel/SavedTab/ScriptSettingsModal/
    PluginConfigRow/StrategyReport; .sc-input/.sc-btn-sm/.sc-settings-check
    recipes quoted from src/index.css lines 436-472, 553-558, 7057-7098;
    token defs src/index.css lines 139-166)
[3] PASS nothing outside design was touched: src/ read only; the only file
    written is this proof artifact (board status moves via the oo tools)
```

# Kit Phase 5 follow-up — ScInput adornments + copyable meta; ScriptLibraryPanel search decision

**Card:** Kit Phase 5 follow-up design: spec ScInput adornments (leading icon/search, suffix, clearable, kbd hint) + alerts copyable meta; decide ScriptLibraryPanel search chrome
**Seat:** oo-design · **Date:** 2026-12-18 · **Read-only on app source** (no `src/` files were edited; no commit/push)

Sources read: `.openorchestrate/proof/kit-phase-5-design.md`,
`.openorchestrate/proof/solid-ui-token-map.md` (§3/§5/§6), `src/ui/kit/Input.tsx`
(shipped `ScInput`), `src/ui/Field.tsx` (`ScField`), `src/ui/TopbarField.tsx`,
`src/ui/alerts/Composer.tsx` + its migration commit `afa51277`,
`src/ui/ScriptSettingsModal.tsx` + commit `af06dff0`,
`src/ui/ScriptLibraryPanel.tsx` + `src/ui/library/library.css` (`.ax-library-search`
family), the old `StudioInput` adornment API (`src/ui/studio/StudioField.tsx`
lines 192–468 + `studio.css` `ax-input-*` recipes), `src/ui/kit/Kbd.tsx`
(`.sc-kbd`), `src/ui/clipboard.ts`, `src/index.css` `.sc-input` block
(lines 436–484), `src/ui/kit/README.md`, `src/ui/kit/index.ts`, plus the
pinning tests (`tests/ui-phase4-migrations.test.ts`, `e2e/script-settings.spec.ts`,
`e2e/library-panel.spec.ts`, `e2e/alerts-panel.spec.ts`).

---

## 0. What the wave-2 migrations dropped (ground truth from git)

| Surface             | Dropped in   | What was lost                                                                                                                                                                                                                                                                                                                                   |
| ------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| alerts Composer     | `afa51277`   | `% move` + `Min \|%\|` fields: `suffix="%"`; Cooldown: `suffix="s"`; Webhook URL + L2 webhook: `copyable`                                                                                                                                                                                                                                       |
| ScriptSettingsModal | `af06dff0`   | Search: `icon={<Icons.search size={12}/>}`, `kbd="/"`, StudioInput default clear affordance; Escape-to-clear survived (rewritten in `onKeyDown`). Strategy fields: suffix units `%` (margin long/short), `×` (leverage), `ticks` (slippage) — including the removed doc comment "Unit lives in the suffix, not the label (Storybook guidance)." |
| ScriptLibraryPanel  | not migrated | `.ax-library-search` chrome kept as-is: leading `Icons.search`, clear button, `.ax-library-kbd` `/` hint                                                                                                                                                                                                                                        |

Every lost item is an **adornment** — a slot inside the control's chrome — which
`ScInput` (`src/ui/kit/Input.tsx`) has no way to express: it renders one bare
`<input class="sc-input">`. This artifact decides the API that brings them back.

## 1. Decisions

### (a) Adornment slots on `ScInput` — YES, opt-in, five props, one shell class family

**Add:** `icon`, `suffix`, `clearable`, `copyable`, `kbd`.
**Decline:** `prefix`, password `reveal`, `showCount`, number steppers,
`valid`/`loading` status icons, global key handling, value-style callbacks.

- **Opt-in wrapper, zero DOM change without adornments.** The shipped `ScInput`
  contract — one `<input class="sc-input …">`, `class` on the input, width
  caller-owned — is pinned by `tests/ui-phase4-migrations.test.ts` (per-file
  `<ScInput` counts and exact class strings like `class="sc-input w-full"`).
  When **none** of the five adornment props is set, `ScInput` renders exactly
  what it renders today, byte-identical. When any is set, it renders the
  adorned shape (§2.1). This is the same relationship `StudioInput`'s shell
  already has to a bare input, translated to the `sc-*` layer.
- **`icon?: JSX.Element`** — leading presentational adornment. Consumers:
  ScriptSettingsModal search, ScriptLibraryPanel search (2 required by the
  kit's ≥2-consumer rule; the rule is met by the migration list alone).
- **`suffix?: JSX.Element | string`** — trailing static unit text. Consumers:
  Composer (`%`, `s`) and ScriptSettingsModal (`%`, `×`, `ticks`). The dropped
  guidance is restored as a rule: **the unit lives in the suffix, never in the
  label.** Not `aria-hidden` — parity with the shipped `ax-input-suffix`
  grammar (a unit inside a wrapped `ScField` label is read with the field name,
  which is correct).
- **`clearable?: boolean`, default `false`** — deliberate divergence from
  `StudioInput` (whose default is `true`). Rationale: bare `ScInput` has no
  affordances today; a default-on clear button would silently change ~25
  consumer surfaces and their pinned markup. The dropped affordances come back
  by **explicit** `clearable` at the surfaces that had them.
- **`copyable?: boolean`** — trailing copy action for the alerts webhook URLs
  (this answers "where does copyable meta live": **inside the input, as a
  trailing action on the live value**, not on the field row — see §3).
- **`kbd?: string`** — a **render-only** hint chip. `ScInput` never installs
  key listeners. The `/`-focus behaviors stay owned by the surfaces
  (ScriptSettingsModal already has its own `/` listener; ScriptLibraryPanel its
  own), and Escape semantics stay owned by the surfaces because Escape is
  context-dependent (ScriptSettingsModal Escape both clears the search _and_
  lets the modal shell dismiss — pinned in `e2e/script-settings.spec.ts`). A
  primitive that grabs Escape would fight the modal. No key handling in the
  kit, full stop.

### (b) Declined slots — why

| Declined                                   | Reason                                                                                                                                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `prefix` (`https://`)                      | Zero compact-layer consumers; `StudioInput` keeps it for studio surfaces.                                                                                                      |
| `reveal` (password)                        | Secrets are a studio-scale concern; no 28px consumer exists.                                                                                                                   |
| `showCount`/`maxLength` counter            | No compact consumer; the counter grammar (`ax-input-count`) stays studio.                                                                                                      |
| Number stepper buttons                     | Never in the dropped set; native `type="number"` spinners suffice at 22/28px. The `bump`/`stepNativeInput` machinery stays in `StudioInput`.                                   |
| `valid` status icon                        | `ScInput` already expresses state as attributes (`aria-invalid`, `aria-busy`); adding glyph states re-imports the studio shell one piece at a time.                            |
| `onEnter`/`onEscape` value-style callbacks | `ScInput`'s handler contract is event-style (`onKeyDown` etc.) — the wave-2 migrations deliberately moved to it. Value-style callbacks are `StudioInput`'s API, not the kit's. |

### (c) ScriptLibraryPanel search — **MIGRATE to `ScInput` + adornments. Retire `.ax-library-search`.**

The custom chrome is exactly the shape the new slots exist for, and it is the
second consumer the ≥2-consumer rule needs. But the stronger reason is that the
custom family is **off-grammar** in four independent ways (all measured in
`library.css` lines 33–97):

| Custom value                                                                              | Kit grammar                                                                            |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `height: 30px` (fixed)                                                                    | 28px `--ui-control-h` (`calc(28px * var(--ui-scale))`)                                 |
| `border-radius: 7px`                                                                      | radii are pinned 2/4/6 — input chrome is `--radius-input` (4)                          |
| `font-size: 11.5px` / `.ax-library-kbd` `10px` (fixed, no scale, floor by luck)           | `max(10px, calc(12.5px * var(--ui-scale)))` type / kit `.sc-kbd` (`max(10px, 0.72em)`) |
| focus: `box-shadow: 0 0 0 2px color-mix(accent 14%)` custom ring + `--ax-lib-edge` border | the one focus definition: accent border + `--ui-focus-ring-inset` + in-box outline     |

Nothing unique would be lost: the sticky-bar background/box-shadow cover lives
on `.ax-library-toolbar`/`.ax-lib-surface`, not on the search control; the `/`
focus, Escape-clear, and testid `axis-library-builtin-search` are all
panel-owned and survive verbatim. The full `.ax-library-search` +
`-input` + `-clear` + `-kbd` family is deleted in the migration commit
(only after the last consumer is gone — same rule as Phase 5 §3).

## 2. Spec

### 2.1 API (extends `src/ui/kit/Input.tsx` in place — same name, same export)

```ts
export type ScInputProps = {
  // …all shipped props unchanged (id, value, type, placeholder, disabled,
  // invalid, mono, size, busy, name, spellcheck, autocomplete, autofocus,
  // inputmode, testId, ariaLabel, class, ref, min/max/step, and the
  // event-style onInput/onChange/onBlur/onFocus/onKeyDown)…

  /** Leading presentational adornment (usually an icon). */
  icon?: JSX.Element;
  /** Trailing static unit text, e.g. `%`, `s`, `×`, `ticks`. */
  suffix?: JSX.Element | string;
  /** Trailing clear button once a value exists. Default false. */
  clearable?: boolean;
  /** Trailing copy-to-clipboard action for the live value. Default false. */
  copyable?: boolean;
  /** Render-only shortcut hint chip, shown while empty and unfocused. */
  kbd?: string;
};
```

DOM — two shapes, **bare mode unchanged**:

```tsx
// bare (today, byte-identical when no adornment props are set):
<input class="sc-input [sc-input-sm] [sc-input--mono] {class}" … />

// adorned (any of the five props set):
<div
  class="sc-input-shell [sc-input-shell--sm] [sc-input-shell--mono] {class}"
  data-invalid={invalid ? 'true' : undefined}
  data-testid unchanged → stays on the <input> (pinned test ids target the input)
>
  <Show when={icon}><span class="sc-input-adorn" aria-hidden="true">{icon}</span></Show>
  <input class="sc-input" …all shipped attrs/handlers… />
  <Show when={suffix}><span class="sc-input-suffix">{suffix}</span></Show>
  <Show when={clearable && value && !disabled}>
    <button type="button" class="sc-input-action sc-input-clear"
      aria-label={clearLabel ?? 'Clear'} title="Clear" onClick={clear}>
      <Icons.x />
    </button>
  </Show>
  <Show when={copyable && value && !disabled}>
    <button type="button" class="sc-input-action sc-input-copy"
      aria-label={copied() ? 'Copied' : 'Copy value'} title={copied() ? 'Copied' : 'Copy'}
      onClick={() => void copy()}>
      {copied() ? <Icons.check /> : <Icons.copy />}
    </button>
  </Show>
  <Show when={kbd && !value && !focused}>
    <kbd class="sc-kbd sc-input-kbd">{kbd}</kbd>
  </Show>
</div>
```

Rules that keep the contract honest:

- **`class` follows the root.** Bare: on the `<input>` (today). Adorned: on the
  shell (`w-full` must size the shell). One sentence of doc on the prop.
- **`data-testid` always on the `<input>`** — every pinned e2e targets the
  control (`axis-script-settings-search`, `axis-library-builtin-search`,
  `axis-alerts-webhook`), never a shell.
- **`busy`/`mono`/`invalid` keep their attribute grammar.** Adorned mode
  mirrors `invalid` as `data-invalid` on the shell (same pattern as kit
  `Select`'s trigger); the inner input keeps `aria-invalid` (AT contract stays
  on the control; `data-invalid` is presentational-only duplication for the
  border — never hand-set ARIA on both).
- **`Icons.x` / `Icons.copy` / `Icons.check` at `size={11}`** — matches the
  existing in-field action icon scale (`Composer` close `size={11}`,
  library clear `size={11}`).

### 2.2 Class contract (CSS additions beside the existing `.sc-input` block in `src/index.css`)

| Class                                                                    | Recipe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.sc-input-shell`                                                        | `display: flex; align-items: center; gap: var(--ui-space-4)`; `background-color: var(--color-bg-elev)`; `border: var(--border-w-input) solid var(--color-border)`; `border-radius: var(--radius-input)`; `padding: 0 var(--ui-pad-x)`; `min-height: var(--ui-control-h)`; `margin: 0.05em 0` (matches `.sc-input`'s rhythm); `box-sizing: border-box`.                                                                                                                                                                                                                                                            |
| `.sc-input-shell--sm`                                                    | `min-height: calc(22px * var(--ui-scale))`; `padding: 0 var(--ui-space-8)` — mirrors `.sc-input-sm`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `.sc-input-shell:focus-within`                                           | the one focus definition, transplanted from `.sc-input:focus`: `border-color: var(--color-accent)`; `box-shadow: var(--ui-focus-ring-inset)`; `outline: 2px solid var(--color-accent)`; `outline-offset: 1px`. Outline never shifts layout.                                                                                                                                                                                                                                                                                                                                                                       |
| `.sc-input-shell .sc-input`                                              | `border: 0; background: none; padding: 0; min-height: 0; margin: 0; flex: 1; min-width: 0;` — the box chrome moves to the shell; type/mono grammar (`.sc-input--mono`, font-size) keeps applying. The shell's `:focus-within` replaces the input's own focus box.                                                                                                                                                                                                                                                                                                                                                 |
| `.sc-input-shell[data-invalid='true']`                                   | `border-color: var(--color-red)` — hairline tint grammar only, never a solid red fill (do-not-do #5).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `.sc-input-adorn`                                                        | `flex-shrink: 0; color: var(--color-text-faint)`; `:focus-within` on the shell → `color: var(--color-accent)` (same dim→accent move as the kit `Select` chevron). `svg { width: 12px; height: 12px }` — matches the dropped `Icons.search size={12}`.                                                                                                                                                                                                                                                                                                                                                             |
| `.sc-input-suffix`                                                       | `flex-shrink: 0; color: var(--color-text-faint); font-size: var(--ui-label); white-space: nowrap` — `--ui-label` is already the floored `max(10px, calc(11px * var(--ui-scale)))`.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `.sc-input-action`                                                       | `appearance: none; flex-shrink: 0; inline-flex; align-items/justify-content: center; width/height: calc(18px * var(--ui-scale)); padding: 0; border: 0; border-radius: var(--radius-chip); background: transparent; color: var(--color-text-faint); cursor: pointer`. Hover: `color: var(--color-text); background: var(--color-bg-hover)`. Active: `transform: translateY(var(--ui-press-y))` — the compact layer's press grammar; **no scale transform** (that is `ax-input-action`'s studio grammar, do not copy it). Focus-visible: in-box outline + inset ring, same composition as `.sc-btn:focus-visible`. |
| `.sc-input-action svg`                                                   | `width: 11px; height: 11px`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `.sc-input-kbd`                                                          | `.sc-kbd` does the work (mono, `max(10px, 0.72em)`, chip radius, `bg-elev`, `border-soft`); the override only adds `flex-shrink: 0`. Rendered via kit `Kbd` semantics; unmounted by `Show` when the field has a value or focus — no opacity CSS, no motion needed.                                                                                                                                                                                                                                                                                                                                                |
| `.sc-input-shell .sc-input[type='search']::-webkit-search-cancel-button` | `display: none` — only when `clearable` provides the replacement; a native cancel plus a kit clear button would double-clear.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

### 2.3 Token compliance (token-map §3, line by line)

- **10px floor** — suffix uses `--ui-label` (floored); kbd uses `.sc-kbd`
  (`max(10px, 0.72em)`); nothing ships a fixed `11.5px`/`10px` like the
  library chrome being retired.
- **`--ui-scale`** — heights only via `var(--ui-control-h)` /
  `calc(22px * var(--ui-scale))`; action size via `calc(18px * var(--ui-scale))`;
  gaps/padding via `--ui-space-4/8`, `--ui-pad-x`. No fixed `30px`/`18px`
  literals (the one literal is the base inside a `calc(… * var(--ui-scale))`,
  which is the established recipe).
- **Radii** — shell `--radius-input` (4); actions/kbd `--radius-chip` (2).
  The retired `7px` search radius is the only radius violation this change
  removes.
- **Contrast floors** — every color is a `--color-*` token already floored by
  `buildChromeCssVars()` (`text`, `text-dim`, `text-faint`, `bg-elev`,
  `bg-hover`, `border`, `border-soft`, `accent`, `red`). No new color-mix
  recipes; no raw fill+text pairs.
- **Stable footprints** — adornment presence is static per render; the shell's
  geometry never depends on `:focus`/hover/disabled/has-value. Slot
  _distribution_ inside a fixed-width shell may change (kbd unmounts when a
  value exists, clear mounts) — the outer box never moves, which is the rule
  ("focus/pressed/clear must not shift layout"). The input is `flex: 1`, so
  text never reflows the shell.

### 2.4 Behavior

- **Clear** — `clear()` writes `''` to the input element, then dispatches
  native bubbling `input` and `change` events on it, then focuses it. The
  surface's existing event-style `onInput`/`onChange` handlers fire naturally
  with the real element (`e.currentTarget.value === ''`), so the controlled
  signal updates exactly as if the user had typed — **no new callback shape,
  no synthesized values**. This is the adaptation of `StudioInput.clear` to
  `ScInput`'s event-style contract. Button: `type="button"`,
  `aria-label` default `"Clear"` (library's `"Clear search"` wording stays
  acceptable per-surface via an `aria-label` on the input, not by per-surface
  component forks).
- **Copy** — copies the live value via the shared helper
  `copyToClipboard` (`src/ui/clipboard.ts`; `StudioField`'s private
  `writeClipboard` is _not_ imported — the shared one is the seam). Check icon
  - `aria-label`/`title` `"Copied"` for 1200ms, then revert
    (`StudioInput`'s proven timing); `onCleanup` clears the timer. Shows only
    with a non-empty value and not disabled.
- **Kbd hint** — `Show`-gated on `!value && !focused`; renders the kit `sc-kbd`
  chip. Purely visual affordance: the actual `/`-to-focus listener stays in
  the owning surface (ScriptSettingsModal's slash listener and
  ScriptLibraryPanel's are already written and tested).
- **Escape** — stays surface-owned, by design (see §1a). The dropped
  ScriptSettingsModal behavior (Escape clears + blurs the search, modal may
  still close) is already restored and pinned; nothing in the kit competes.
- **Copyable meta location (the card's question)** — it lives **in the input's
  trailing action slot, not on the field/label row**: it acts on the live
  (possibly just-typed) value, it is per-control state (empty URL → no button),
  and it must not drag the row wider than the input. Field-level "copy all
  values" (ScriptSettingsModal's header button) is a different, already-shipped
  kit `Button` feature and is untouched.

## 3. Kit-contract fit

- **No parallel kit.** The slots land inside the shipped `ScInput`
  (`src/ui/kit/Input.tsx`) next to its styling, re-exported from the single
  entry. `StudioInput` keeps its full adornment API for the `ax-*` layer — the
  two shells do not merge (different scale, different action grammar: scale
  transforms vs `--ui-press-y`, `2.1rem` actions vs 18px).
- **≥2 consumers** — search icon/kbd/clear: ScriptSettingsModal +
  ScriptLibraryPanel; suffix: Composer + ScriptSettingsModal; copyable:
  Composer (webhook + L2). Rule met per slot, not just per component.
- **Wrap decision** — native `<input>` stays the control (no `@ui-sdk`
  primitive exists for this, and none is needed); original AXIS code, AGPL
  header only, no new upstream attribution.
- **Labels are still not its job** — `ScField` (stacked) and `TopbarField`
  (floating) keep owning labels; adornments never become labels.

## 4. Migration order (one surface per commit)

| #   | Commit                                                                               | Scope                                                                                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `feat(kit): ScInput adornment slots (icon, suffix, clearable, copyable, kbd)`        | kit + `src/index.css` additions + unit tests; **no consumer**. GLOSSARY terms (§6) land in this commit. Bare-mode DOM asserted byte-identical in tests.                                                                                                                                  |
| 2   | `refactor(ui): alerts Composer — restore unit suffixes + copyable webhooks`          | `%` on `% move` and `Min \|%\|`; `s` on Cooldown; `copyable` on Webhook URL + L2 webhook. Update the Composer assertions in `tests/ui-phase4-migrations.test.ts` (class strings move to the shell) in the same commit.                                                                   |
| 3   | `refactor(ui): ScriptSettingsModal — restore search chrome + strategy unit suffixes` | `icon` + `kbd="/"` + `clearable` on the search; `%`/`×`/`ticks` suffixes on Strategy fields (restore the removed "unit lives in the suffix, not the label" comment locally). Escape-to-clear stays in `onKeyDown`. Update that file's phase-4 assertions in the same commit.             |
| 4   | `refactor(ui): ScriptLibraryPanel search → ScInput; retire .ax-library-search`       | `icon` + `kbd="/"` + `clearable` (+ `type="search"` native-cancel hide). Delete `.ax-library-search`, `-input`, `-clear`, `-kbd` from `library.css` in this commit only (last consumer gone). Keep `axis-library-builtin-search` on the input; `/` and Escape handlers stay panel-owned. |

Order rationale: kit first (no consumer risk), then the two restore commits
(smallest diffs, per-file tests updated alongside), then the library migration
(which depends on #1 and deletes CSS). No `src/` change rides any other commit.

## 5. Non-goals / do-not-dos

1. **No DOM change for adornment-free usage.** The bare `<input
class="sc-input">` output and the `class`-on-input contract are frozen;
   pinned source-string tests depend on it.
2. **No key handling in the kit.** No `/` focus, no Escape clear, no
   `onEnter`/`onEscape`. Surfaces own keys; a primitive that grabs Escape
   fights modal shells (pinned behavior: ScriptSettingsModal Escape clears
   _and_ the modal dismisses).
3. **No slot creep.** `prefix`, `reveal`, `showCount`, steppers, status icons
   stay `StudioInput`-only until a compact consumer exists (§1b table).
4. **No new tokens.** Reuse `--ui-control-h`, the 22px recipe, `--ui-space-4/8`,
   `--ui-pad-x`, `--ui-label`, `--radius-input`/`--radius-chip`, `.sc-kbd`.
   No `--ui-action-size` coin — `calc(18px * var(--ui-scale))` inline, like
   the existing recipes.
5. **No studio grammar import.** No `2.1rem` actions, no scale(1.06)/scale(0.9)
   transforms, no `0.9rem` suffix type. Compact layer = `--ui-press-y`,
   floored scaled type.
6. **No solid red fills**; invalid stays a `--color-red` hairline
   (`data-invalid` on the shell).
7. **No double clear.** `type="search"` native webkit cancel hidden only when
   `clearable` renders the replacement.
8. **No per-surface forks.** Library search uses the same `ScInput` props as
   ScriptSettingsModal search; wording differences live in `aria-label`s, not
   component variants.
9. **No ARIA double-authoring.** `aria-invalid` on the input only;
   `data-invalid` on the shell is presentational; `aria-hidden` on the icon
   adornment only (suffix text stays readable, matching `ax-input-suffix`).

## 6. Glossary terms to coin (flagged — GLOSSARY.md not edited)

Per the hard rule, these land in the same change that implements them
(commit #1 of §4 — engineering's change; reported, not edited here):

- **adornment** — a slot rendered inside a text control's chrome rather than
  outside it: leading icon, suffix unit, clear/copy action, kbd hint.
  _Avoid:_ decoration, accessory, widget.
- **`sc-input-shell`** — the wrapper `ScInput` renders when any adornment is
  present; it carries the box chrome (border/focus/radius/height) so the
  inner input can be rest-to-transparent. _Avoid:_ wrapper, container, input
  group (`.sc-input-group` is already a form-layout concept).

`clearable`, `copyable`, `suffix` need no entries — platform/HTML vocabulary;
`slot` and `ScInput` already exist via the token-map and Phase 5 flags.

One correction to flag for commit #1: `ScInput`'s doc comment block should
grow one line stating the class-follows-root rule (`class` on the input when
bare, on the shell when adorned).

## 7. Existing tests/contracts that pin current behavior

| Pin                      | File                                       | What it requires of this change                                                                                                                                                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source-string assertions | `tests/ui-phase4-migrations.test.ts`       | Per-file `<ScInput` counts and exact class strings (`class="sc-input w-full"`, `class="sc-input"`) for Composer, ScriptSettingsModal, OnChainPanel, etc. Commits #2/#3 shift some strings (class moves to the shell when adorned) — each migration commit updates its own assertions in the same commit; un-migrated files' assertions must keep passing untouched. |
| Slash/Escape/search e2e  | `e2e/script-settings.spec.ts`              | `/` focuses `axis-script-settings-search`; Escape clears **and** the modal dismisses; no-match state. Preserved: test id on the input, surface-owned keys.                                                                                                                                                                                                          |
| Library search e2e       | `e2e/library-panel.spec.ts`                | Escape clears the query; `/` focuses the search; testid `axis-library-builtin-search`. All survive commit #4 verbatim.                                                                                                                                                                                                                                              |
| Composer e2e             | `e2e/alerts-panel.spec.ts`                 | Composer test ids (`axis-alerts-name`, `axis-alerts-webhook`, duplicate-name value). Unaffected — test ids stay on inputs.                                                                                                                                                                                                                                          |
| CSS pin (weak)           | `.sc-input` block, `src/index.css` 436–484 | Focus/geometry grammar transplanted to `.sc-input-shell` must keep the same composition (accent border + inset ring + in-box outline); do not invent a second focus definition.                                                                                                                                                                                     |

## Done-check (self-verification)

```text
[1] PASS artifact exists at .openorchestrate/proof/kit-phase-5-adornments-design.md
[2] PASS verified against source: dropped adornments read out of migration
    commits afa51277 (Composer: suffix %/s, copyable ×2) and af06dff0
    (ScriptSettingsModal: icon/kbd/clear, suffix %/×/ticks); old adornment API
    read from src/ui/studio/StudioField.tsx 192–468 + studio.css 1018–1140;
    shipped ScInput read from src/ui/kit/Input.tsx; library chrome measured
    in src/ui/library/library.css 33–97 (30px height, 7px radius, 11.5px/10px
    fixed type — the off-grammar evidence); kit grammar cross-checked against
    src/index.css .sc-input 436–484, .sc-kbd 605–613; pinning tests listed
    in §7 and re-read (tests/ui-phase4-migrations.test.ts, e2e
    script-settings/library-panel/alerts-panel specs)
[3] PASS nothing outside design was touched: src/ read only; the only file
    written is this proof artifact (board status moves via the oo tools)
```

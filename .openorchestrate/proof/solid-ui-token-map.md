# solid-ui / shadcn semantic slots → AXIS VOID token map

**Card:** Design: map solid-ui/shadcn semantic tokens onto AXIS VOID tokens + runtime theme manager
**Seat:** oo-design · **Date:** 2026-12-18 · **Read-only on app source** (no `src/` files were edited)

Sources read: `src/index.css` (@theme VOID tokens, `:root` runtime aliases, `[data-theme='light']`, `.sc-*` chrome), `src/theme/manager.ts`, `src/theme/apply.ts` (`buildChromeCssVars`, `applyThemeToDocument`, contrast floors), `src/theme/resolve.ts`, `src/theme/presets.ts`, `src/ui/kit/*` (Button, Panel, Badge, Checkbox, Kbd, README), `src/ui/studio/studio.css`, `src/ui/Modal.tsx`, `src/ui/Popover.tsx`.

---

## 1. Mapping table

shadcn (and its Solid port, solid-ui/Kobalte) styles primitives from CSS custom
properties with fixed names. AXIS already has the vocabulary those names point
at; nothing new has to be invented.

| shadcn slot                | AXIS token                                                       | Notes                                                                                                                                                                                                                                               |
| -------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--background`             | `var(--color-bg-base)`                                           | App body / void (`#07080c` dark, `#f3f4f8` light).                                                                                                                                                                                                  |
| `--foreground`             | `var(--color-text)`                                              | Body text.                                                                                                                                                                                                                                          |
| `--card`                   | `var(--color-bg-panel)`                                          | Raised card surface (`.sc-dialog`, `.sc-popover` both sit on `bg-panel`). Kit `Panel` uses `bg-elev` — see §5, `Panel`.                                                                                                                             |
| `--card-foreground`        | `var(--color-text)`                                              |                                                                                                                                                                                                                                                     |
| `--popover`                | `var(--color-bg-panel)`                                          | Matches `.sc-popover` grammar: `bg-panel` + 1px `--color-border` + `--radius-panel` + `--ui-shadow-panel`.                                                                                                                                          |
| `--popover-foreground`     | `var(--color-text)`                                              |                                                                                                                                                                                                                                                     |
| `--primary`                | `var(--color-accent)`                                            | Periwinkle brand accent. **Caution:** AXIS primary buttons are accent-tinted fills with accent text (`.sc-btn-primary`), not solid accent fills — see §3/§5.                                                                                        |
| `--primary-foreground`     | `var(--color-text)`                                              | Only reached on solid-accent fills, which AXIS avoids; Button recipe overrides anyway. `--color-accent` already clears 4.5:1 as text on base/panel (enforced in `buildChromeCssVars`).                                                              |
| `--secondary`              | `var(--color-bg-elev)`                                           | Secondary/quiet control fill (`.sc-btn`, `.sc-input`, `.sc-panel` are all `bg-elev`).                                                                                                                                                               |
| `--secondary-foreground`   | `var(--color-text)`                                              |                                                                                                                                                                                                                                                     |
| `--muted`                  | `var(--color-bg-hover)`                                          | Quiet wash surface (hover state color).                                                                                                                                                                                                             |
| `--muted-foreground`       | `var(--color-text-dim)`                                          | Exact match: AXIS already aliases `--color-muted → --color-text-dim` in `@theme`.                                                                                                                                                                   |
| `--accent`                 | `var(--color-bg-hover)`                                          | **Name trap.** shadcn `--accent` is a _subtle hover surface_ (dropdown/menu item hover), NOT a brand color. AXIS brand is `--color-accent`. Mapping shadcn `--accent → --color-accent` would paint menu hovers periwinkle.                          |
| `--accent-foreground`      | `var(--color-text)`                                              | Menu-item hover keeps body text color, matching `.axis-run-menu-item:hover`-style tints.                                                                                                                                                            |
| `--destructive`            | `color-mix(in srgb, var(--color-red) 12%, var(--color-bg-elev))` | AXIS danger grammar is a red _tint fill_, never a solid red fill. Mirrors `.sc-badge--danger` / `.sc-btn-danger:hover` recipes verbatim. `--color-red` is itself theme-managed (`bar.down.color` / `ui.down` → contrast-floored by `foldContrast`). |
| `--destructive-foreground` | `var(--color-red)`                                               | Red-on-tint, like `.sc-btn-danger` text.                                                                                                                                                                                                            |
| `--border`                 | `var(--color-border)`                                            | 1px hairline (`--border-w`).                                                                                                                                                                                                                        |
| `--input`                  | `var(--color-border)`                                            | Input border color; `.sc-input` pairs it with `bg-elev`.                                                                                                                                                                                            |
| `--ring`                   | `var(--color-border-focus)`                                      | `color-mix(in oklch, accent 65%, transparent)`. Real focus rings in AXIS are composed shadows — prefer `--ui-focus-ring` / `--ui-focus-ring-inset` in component CSS (§5).                                                                           |
| `--radius`                 | _(already pinned — do not redeclare)_                            | AXIS `@theme` sets `--radius: var(--radius-chip)` (2px) and pins the whole Tailwind ladder: `xs/sm = chip(2)`, `md = input(4)`, `lg…3xl / surface = panel(6)`. shadcn's `calc(--radius ± …)` derivation is **replaced** by this fixed ladder.       |

Out of scope / already owned elsewhere: shadcn's newer `--chart-1…5` slots map
to `--chart-series-1…6` (same idea, existing names — prefer the AXIS names);
`--sidebar-*` slots have no AXIS counterpart and should not be aliased unless a
sidebar surface is ever designed.

## 2. Decision: alias layer, not direct tokens and not a fork

**Adopt a thin alias layer**: one `:root` CSS block that assigns each shadcn
slot name to an existing VOID `--color-*` / `--radius-*` token. Rationale:

- **Why not rename inside solid-ui?** Vendoring/forking component CSS to read
  `--color-*` directly means every upstream sync re-merges token names forever.
  The alias layer absorbs the naming impedance in one place; upstream component
  code stays stock.
- **Why not just point components at AXIS tokens?** Same maintenance problem,
  moved into TSX. The alias is the seam.

**Rules that keep one source of truth:**

1. The alias layer contains **only `var()` references** (one computed
   `color-mix` for `--destructive`, copied from an existing recipe). Zero new
   hex values, zero new semantics. The theme manager + `--color-*` tokens stay
   the single source of truth for color; `src/index.css` `@theme` +
   `[data-theme='light']` + `applyThemeToDocument()` stay the single source of
   truth for values.
2. **Declared in plain CSS on `:root`, never inside `@theme`.** The codebase
   already documents why: `@theme` resolves `var()` to a literal hex and would
   freeze the light theme (see `--color-up/down` living on `:root` for exactly
   this reason).
3. **Runtime flow passes through untouched.** Preset (`void-dark`, brand
   packs, community, `custom`) → `resolveTokens()` (catalog defaults ← preset ←
   overrides; `custom` resolves against void-dark/void-light) →
   `buildChromeCssVars()` (applies `TEXT_CONTRAST_MIN = 4.5` floors to text,
   dim, faint, accent, up/down) → `applyThemeToDocument()` writes `--color-*`
   **inline on `<html>`** and sets `data-theme`. Because the alias slots are
   `var(--color-*)` references, they resolve live: CSS-level
   `[data-theme='light']` overrides and runtime inline writes both win without
   any alias-layer change. Light/dark/custom therefore need **zero** extra
   branches in the alias layer.
4. **No collisions.** `src/` has no existing use of the bare names
   `--background`, `--card`, `--popover`, `--primary`, `--ring` (verified by
   search), and `--radius` is already the AXIS-pinned chip radius. `:root`
   scope is safe; a wrapper-class scope (`[data-solid-kit]`) is available later
   if a second consumer of these names ever appears.

## 3. Constraints to preserve (hard, non-negotiable)

| Constraint                          | What it means for solid-ui adoption                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **10px text floor**                 | Every scaled type uses `max(10px, calc(px * var(--ui-scale)))`. shadcn's `text-xs` (0.75rem = 9.75px at 13px root) **drops below the floor** — replace with `--ui-label` / `--ui-type-*` tokens or clamp.                                                                                                                                                |
| **`--ui-scale` density**            | Root font-size is already `calc(13px * --ui-scale)`, so rem-based text scales — but that same scaling can push small text under the floor. Control heights, paddings, gaps must use `--ui-control-h`, `--ui-space-4/8/12/16/24/32`, or `calc(px * var(--ui-scale))` — **not** shadcn's fixed `h-9`/`h-10`/`px-4` (36/40px controls are desk-destroying). |
| **Radii 2/4/6**                     | chip 2 · input 4 · panel 6, pills/circles only at `50%`/`999px`. No shadcn default `0.5rem`; no `calc(--radius ± n)` re-derivation — the Tailwind radius ladder is already pinned in `@theme`.                                                                                                                                                           |
| **Contrast floors**                 | `TEXT_CONTRAST_MIN = 4.5` is enforced on text/dim/faint/accent/up/down at token-build time in `buildChromeCssVars()`. Any component CSS that introduces a raw fill + raw text pair (e.g. solid red bg + white fg) bypasses that guarantee — don't. Use tint-on-surface recipes like `--destructive` above.                                               |
| **Compact trading-desk footprints** | 28px controls (`--ui-control-h`), 22px small buttons, 1px hairlines (`--border-w`), stable footprints under `aria-busy`/loading (no size change), press = 1px translate (`--ui-press-y`), focus = inset ring + in-box outline (`--ui-focus-ring`, `-inset`) so nothing shifts layout.                                                                    |

## 4. Proposed alias layer (CSS)

Suggested home when implemented (not created now — this is the design
artifact): `src/ui/kit/solid-alias.css`, imported from `src/index.css` right
after the other `ui/*` style layers, **outside `@theme`**:

```css
/**
 * solid-ui / shadcn semantic slots → AXIS VOID tokens.
 * Alias-only: every value is a var() reference (one recipe color-mix),
 * never a literal. Keep out of @theme — @theme freezes var() to a hex
 * and would break [data-theme='light'] and runtime theme application.
 * Single source of truth stays src/theme (manager/apply/resolve) +
 * the --color-* tokens it writes.
 */
:root {
  /* Surfaces */
  --background: var(--color-bg-base);
  --foreground: var(--color-text);
  --card: var(--color-bg-panel);
  --card-foreground: var(--color-text);
  --popover: var(--color-bg-panel);
  --popover-foreground: var(--color-text);

  /* Roles */
  --primary: var(--color-accent);
  --primary-foreground: var(--color-text);
  --secondary: var(--color-bg-elev);
  --secondary-foreground: var(--color-text);
  --muted: var(--color-bg-hover);
  --muted-foreground: var(--color-text-dim);
  /* shadcn "accent" = hover surface, NOT brand. Brand is --color-accent. */
  --accent: var(--color-bg-hover);
  --accent-foreground: var(--color-text);

  /* Danger — AXIS tint grammar (sc-btn-danger / sc-badge--danger), never a
     solid red fill; --color-red is contrast-floored by buildChromeCssVars. */
  --destructive: color-mix(in srgb, var(--color-red) 12%, var(--color-bg-elev));
  --destructive-foreground: var(--color-red);

  /* Edges + focus */
  --border: var(--color-border);
  --input: var(--color-border);
  --ring: var(--color-border-focus);

  /* --radius is NOT redeclared: @theme already pins --radius to
     --radius-chip and the whole rounded-xs…3xl ladder onto 2/4/6.
     Components use rounded-sm(2) / rounded-md(4) / rounded-lg(6), never
     shadcn's calc(--radius ± n) derivations. */
}
```

## 5. Component notes (kit primitives + overlays)

Existing kit primitives already express the VOID grammar; the notes below are
the overrides any future solid-ui/Kobalte replacement must carry so the swap is
invisible. Where a kit primitive already exists, prefer it (kit README: "no
parallel kit").

**Kit primitives**

- **Button** — `.sc-btn`: `bg-elev` fill, `--color-border` hairline,
  `--radius-input`, `min-height: --ui-control-h`, `max(10px, 11px*scale)` at
  `sm` (22px). Variants map: shadcn `default` → `secondary` surface,
  `primary` → `.sc-btn-primary` (accent-tint fill `color-mix(accent 22%, bg-elev)`
  - accent text + accent border — _do not_ ship shadcn's solid `bg-primary` +
    `text-primary-foreground` look), `ghost` → `.sc-btn-ghost`, `destructive` →
    `.sc-btn-danger`. `sm` → `.sc-btn-sm`. Icon-only → `.sc-btn-icon` +
    `ariaLabel`. States `active`/`loading` keep footprints stable
    (`is-active` tint, `is-loading` opacity, `aria-busy`).
- **Panel** — `.sc-panel`: `bg-elev` + `--color-border` + `--radius-panel` +
  `--ui-space-8` padding. Note the split: kit Panel is the _compact_ elevated
  block; `--card`/`--popover` alias to `bg-panel` because floating overlays
  sit on `bg-panel`. Keep the two-level split (panel floats, elev nests).
- **Badge** — `.sc-badge`: chip radius (2px), 10px type floor
  (`max(10px, 10.5px*scale)`), tones accent/success/warning/danger as
  text-colored tint chips — exactly the `--destructive` alias grammar. shadcn
  `Badge` variant names map 1:1 to tones; keep non-interactive (`span`).
- **Checkbox** — `.sc-settings-check`: native input + generated label wiring
  (`aria-describedby` hint). Kobalte `Checkbox` would need the same row shape,
  `--radius-chip` box, accent `--ui-focus-ring-inset` for on-state, and must
  not swap a 0↔1px border on toggle (footprint-stable rule).
- **Kbd** — `.sc-kbd`: mono, `max(10px, 0.72em)` floor, `--radius-chip`,
  `bg-elev` + `border-soft`. No shadcn equivalent needed; keep as is.

**Overlays**

- **Modal / Dialog** — `.sc-dialog-backdrop` + `.sc-dialog`: `bg-panel` +
  `--radius-panel` + `--ui-shadow-dialog`, header/body/footer on
  `--ui-dialog-*` tokens, `--ui-dialog-font` floors at 12px, accent cap line.
  Modal already owns focus trap, Escape, `role="dialog"`/`aria-modal` — a
  Kobalte `Dialog` swap must keep `title`→`aria-labelledby` wiring and the
  accent strip, and keep the backdrop scrim (`--ui-opacity-scrim`-family mix).
- **Popover / Menu** — `.sc-popover` shell (`bg-panel`, hairline,
  `--radius-panel`, `--ui-shadow-panel`); menu items follow
  `.axis-run-menu-item`: transparent rest, `--radius-input`, hover =
  accent-tint + accent border-mix. Kobalte `DropdownMenu`/`Select` content
  styles against `--popover`/`--accent` aliases land here by construction —
  verify item min-height stays on the space rhythm (`--ui-space-4/8`).
- **Select** — native `select.sc-input` / `.axis-tb-field--select` grammar:
  `bg-elev`, hairline, `--radius-input`, control-height. A Kobalte `Select`
  must keep the 28px trigger, the floating-label field variant, and the
  chevron rendered from `--color-text-dim` → `--color-accent` on focus.
- **Tabs** — two existing grammars: segmented control
  (`.axis-engine-switch`: 28px cells, inner hairlines, active = accent tint +
  inset bottom rule) and module tabs (`.axis-module`). shadcn `Tabs`/Kobalte
  `Tabs` should adopt the segmented grammar, `underline`-free, active never
  changes footprint.
- **Tooltips** (implied by overlays): `bg-panel` float, `--radius-input`,
  `--ui-shadow-panel`, `--ui-label` type — same shell as Popover, smaller.

## 6. Do-not-do list

1. **No second token vocabulary.** Every color resolves to a `--color-*`
   token (or `--chart-*` for the canvas bridge). Never introduce shadcn's
   oklch `--color-*` (shadcn's Tailwind v4 style uses `--color-background`
   etc. in `@theme` — do not adopt that block; the alias layer above is the
   only bridge).
2. **No default shadcn sizing.** `h-10`/`h-9` buttons, `0.5rem` radius,
   `text-xs` body text, `gap-4`/`p-4` rhythm, and `calc(--radius ± n)`
   derivations are all off-limits. Heights/space from `--ui-control-h` /
   `--ui-space-*`; radii from the pinned 2/4/6 ladder.
3. **No hard-coded colors that bypass the theme manager.** No literal hex in
   component CSS (and no oklch literals copied from shadcn presets). The
   manager's contrast floors (`ensureContrast`, `foldContrast`,
   `TEXT_CONTRAST_MIN = 4.5`) only protect what flows through tokens.
4. **No alias layer inside `@theme`** — it would freeze `var()` to a hex and
   break light/custom themes (same reason `--color-up/down` live on `:root`).
5. **No solid destructive fills.** Danger is tint + red text + red-mix border
   (`.sc-btn-danger`, `.sc-badge--danger`), never `bg-red` + white text.
6. **No shadcn `--accent` → `--color-accent` mapping.** Menu hover ≠ brand
   accent. This is the single most likely silent bug in the whole map.
7. **No chart-theme token leakage.** `chart.*`, `scale.*`, `bar.*` catalog
   keys feed the canvas and the chrome _through_ `buildChromeCssVars()` only;
   component CSS never reads them directly.
8. **No parallel kit.** A solid-ui primitive lands only when the kit README's
   rule is met (≥2 consumers need the same shape), as a re-export, not a
   second button.

## 7. Glossary terms to coin (flagged — GLOSSARY.md not edited)

Per the hard rule "name things from GLOSSARY.md; add a term there in the same
change that coins it", these two terms should be added in the same change that
implements the alias layer:

- **shadcn alias layer** — the `:root`-scoped CSS block mapping solid-ui/shadcn
  slot names (`--background`, `--primary`, …) onto VOID `--color-*` tokens;
  alias-only (`var()` references), never values, never in `@theme`.
  _Avoid:_ token bridge, theme adapter, design-token shim.
- **slot** — a named semantic input a UI primitive expects to be styled from
  (`--popover`, `--ring`), as distinct from an AXIS token, which carries a
  value. _Avoid:_ token (when meaning the foreign name), variable.

---

## Done-check (self-verification)

- [x] Artifact exists at `.openorchestrate/proof/solid-ui-token-map.md`
- [x] Covers all 18 required slots (§1) + decision (§2) + constraints (§3) +
      CSS snippet (§4) + component notes (§5) + do-not-dos (§6) +
      glossary flags (§7)
- [x] Nothing outside design touched: `src/` read only; the only file written
      is this proof artifact (plus board status via the oo tools)
- [x] Mappings verified against actual token definitions in
      `src/index.css` and runtime writers in `src/theme/apply.ts`; alias-name
      collisions searched (none)

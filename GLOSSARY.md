# Glossary

How axis names things. Read this before naming a module, route, event,
state, or command — and add a term here in the same change that coins it.

Format: **Term** — one line. _Avoid:_ the near-synonym that causes drift.

## Project terms

- **axis** — AXIS — open charting PWA: CEX OHLCV, drawings, on-chain overlays, and Pine Script™ via PYNE (local API, Cloudflare Worker, or Pyodide). Part of HOOX: hoox.sh/axis
- **Venue Manager** — the availability modal (Topbar venue-picker button, Settings → Data, auto-opens once on first visit). Runs the venue availability checker and holds per-venue enable/disable state. _Avoid:_ exchange manager, venue settings.
- **signal line** — the status bar's one-density bottom row: Live · Last · bars · Telemetry chevron always on; attention chips (feed · on-chain · pair mismatch) appear only while something needs them. Detail lives in the telemetry deck. _Avoid:_ compact chips, diagnostics density, scanline modes.
- **venue availability check** — one checker run that probes every venue in scope through its real load path: native sources via their `fetchHistorical` plugin call, CCXT exchanges via a minimal gateway `/ohlcv`. Results are available / unavailable / unknown; unknown never writes state. _Avoid:_ health check (that is the Workers Manager), ping.
- **checker scope** — the user-selectable venue set for a check: native only · native + pinned CCXT · native + all CCXT (gateway `/health` enumeration). Persisted with the venue state. _Avoid:_ mode, filter.
- **enabled/disabled venue** — persisted per venue key (native source id or `ccxt:<exchange>` token) under `axis.venueManager.state`. Disabled venues are hidden from the Venue picker except the active token; everything else counts as enabled. _Avoid:_ blocked, removed.
- **manual disable** — a venue hidden from the picker by an explicit user Disable click, recorded in `manualDisabled` provenance under `axis.venueManager.state`. It survives later availability probes: even an `available` verdict does not re-enable a manually disabled venue, only a manual Enable does. Auto (checker) disables carry no such protection and revert on the next `available` probe. _Avoid:_ sticky disable, pinned venue, lock.
- **UI kit** — `src/ui/kit` — the single documented public entry point for reusable interface primitives; a barrel over the canonical compact (`sc-*`), studio (`ax-*`), and design-exploration (`axd-*`) implementations plus the compact primitives (`Button`/`IconButton`, `Checkbox`, `ScInput`, `Panel`, `Badge`, `Kbd`), the solid-ui copy-in parts under `kit/solid/` (`Dialog`/`Popover`/`ContextMenu`/`Tabs`/`Select`/`Tooltip` + `cn`), and the shared shells (`TopbarField`, `HooxLoader`, `Modal`/`Dialog`, `Popover`, `ScField`, `Spinner`/`Loader`). _Avoid:_ component library, design system, kit v2.
- **style layer** — the deliberate CSS scopes in AXIS: compact `sc-*` (13px chrome, 28px controls), studio `ax-*` (overlay page scale), design explorations `axd-*` (`AppButton`), shell chrome `axis-*` (`TopbarField` `.axis-tb-field*`, shell-chrome, watchlist, research-chrome, motion, and legacy `src/index.css` selectors), and studio input design explorations `axi-*` (`studio/input-designs.css`, stories-only). Pick the layer the surface belongs to instead of mixing classes. _Avoid:_ theme layer, skin.
- **shadcn alias layer** — the `:root`-scoped CSS block (`src/ui/kit/solid-alias.css`) mapping solid-ui/shadcn slot names (`--background`, `--primary`, …) onto VOID `--color-*` tokens; alias-only (`var()` references), never values, never in `@theme`. _Avoid:_ token bridge, theme adapter, design-token shim.
- **slot** — a named semantic input a UI primitive expects to be styled from (`--popover`, `--ring`), as distinct from an AXIS token, which carries a value. _Avoid:_ token (when meaning the foreign name), variable.
- **ScInput** — the compact `sc-*` text control in the UI kit: a native `<input>` on `.sc-input`, sizes md (28px `--ui-control-h`) and sm (22px, `.sc-input-sm`); labels live in `ScField` (stacked) or `TopbarField` (floating). Opt-in adornment props render the `.sc-input-shell` wrapper. _Avoid:_ compact Input, small input, kit text field.
- **non-modal dialog** — a `role="dialog"` surface without `aria-modal` that leaves background content reachable: no focus trap, Escape/outside-dismiss closes, focus moves in on open and returns to the trigger on close (when focus is inside or on `body`). _Avoid:_ modal popover, focus-trapped popover.
- **ScField** — the compact `sc-*` stacked field in the UI kit: a wrapping `<label>` (implicit control association, no auto `for`) that publishes `ScFieldContext` (`controlId`, `required`, `hintId`, `errorId`, `invalid`) so `ScInput` wires id/`aria-required`/`aria-describedby`/`aria-invalid`; optional `hint`/`error` paragraphs. _Avoid:_ compact field, sc-label wrapper.
- **Sparkline** — the kit's decorative shape-only SVG glyph (`.axis-spark*` family): `values` (nulls/non-finite dropped, connected), `tone`, `fill`, `includeZero`, `height`; always `aria-hidden`; adjacent text carries the numbers. _Avoid:_ mini chart, trend graph.
- **adornment** — a slot rendered inside a text control's chrome rather than outside it: leading icon, suffix unit, clear/copy action, kbd hint. _Avoid:_ decoration, accessory, widget.
- **`sc-input-shell`** — the wrapper `ScInput` renders when any adornment is present; it carries the box chrome (border/focus/radius/height) so the inner input can be rest-to-transparent. _Avoid:_ wrapper, container, input group (`.sc-input-group` is already a form-layout concept).
- **Docs** — the `oo-spec-1` slice: owns docs work and decisions, nothing outside docs. _Avoid:_ docs bot, tech writer.
- **Engineering** — the `oo-spec-2` slice: owns engineering work and decisions, nothing outside engineering. _Avoid:_ dev seat, coder.
- **Identity** — the `oo-identity` slice: owns brand identity, naming, voice, and visual consistency, nothing outside identity. _Avoid:_ branding desk, brand bot.
- **Design** — the `oo-design` slice: owns product and interface design, design systems, and accessibility, nothing outside design. _Avoid:_ UI desk, design bot.

<!-- oo:glossary:begin -->

## Engineering vocabulary

Shared ground for humans and seats, adapted from the codebase-design skill.
Use these terms exactly; do not substitute near-synonyms.

- **Module** — anything with an interface and an implementation. Scale-agnostic: a function, a package, or a tier-spanning slice. _Avoid:_ unit, component, service.
- **Interface** — everything a caller must know: the signature plus invariants, ordering constraints, error modes, required configuration. _Avoid:_ API, signature (both too narrow).
- **Implementation** — what sits behind the interface. _Avoid:_ guts, internals.
- **Depth** — leverage at the interface: how much behaviour a caller exercises per unit of interface learned. A deep module hides a lot behind a small interface.
- **Seam** — where you can alter behaviour without editing in that place; the location where an interface lives. _Avoid:_ boundary (overloaded with bounded context).
- **Adapter** — a concrete thing that satisfies an interface at a seam. _Avoid:_ wrapper, shim.
- **Leverage** — what callers get from depth.
- **Locality** — what maintainers get from depth: change, bugs, and verification concentrate in one place.
- **Deep module** — small interface, large implementation. The default goal.
- **Shallow module** — the interface is nearly as complex as the implementation; complexity leaks to every caller. _Avoid:_ pass-through helpers.

## Maintaining this file

1. Coin the term in code and here in the same change.
2. One line per term; link the doc that owns the detail instead of growing entries.
3. If this file and the code disagree, one of them is wrong — fix it in the same change.
4. Reviewers: flag domain terms that appear without an entry here.

<!-- oo:glossary:end -->

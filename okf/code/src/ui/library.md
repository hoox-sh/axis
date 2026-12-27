---
type: "Code Module"
title: "src/ui/library"
description: "src/ui/library contains CloudForm.tsx, GitForm.tsx, cards.tsx, and 4 more files."
resource: "src/ui/library"
tags: [code, library, ui]
status: stable
generated:
  by: process:axis-okf/1
  at: 2026-12-27T12:14:54Z
sources:
  - id: tree
    resource: "src/ui/library"
    title: "src/ui/library"
    author: process:git
okf_lock: generated
---

# Files

* `CloudForm.tsx` — CloudSettingsForm
* `GitForm.tsx` — GitSettingsForm
* `cards.tsx` — BuiltinScriptCard, LibraryScriptCard
* `commands.ts` — LibraryCommand, noteLibraryCommand, takeLibraryCommand
* `format.ts` — HighlightPart, SCRIPT_KIND_FILTERS, ScriptKindFilter, ScriptSort, countScriptsByKind, filterPersonalScripts, kindChipClass, pinnedFirst, scriptKindOf, scriptMatchesQuery, shortRev, sortPersonalScripts
* `highlight.tsx` — Highlight
* `prefs.ts` — LIBRARY_FAVORITES_KEY, LIBRARY_RECENT_KEY, LIBRARY_RECENT_MAX, clearRecentBuiltinIds, noteRecentBuiltinId, readFavoriteIds, readRecentBuiltinIds, toggleFavoriteId, writeFavoriteIds

# Other files

* `library.css`

# Packages

`@solidjs/web`, `solid-js`

# Depends on

* [src/engines](/code/src/engines.md)
* [src/indicators](/code/src/indicators.md)
* [src/indicators/builtins](/code/src/indicators/builtins.md)
* [src/plugins](/code/src/plugins.md)
* [src/storage](/code/src/storage.md)
* [src/store](/code/src/store.md)
* [src/ui](/code/src/ui.md)
* [src/ui/kit](/code/src/ui/kit.md)
* [src/utils](/code/src/utils.md)

# Used by

* [src/ui](/code/src/ui.md)
* [tests](/code/tests.md)

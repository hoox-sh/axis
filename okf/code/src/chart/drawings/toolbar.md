---
type: "Code Module"
title: "src/chart/drawings/toolbar"
description: "Shared pointer-drag factory for the drawing toolbar handles."
resource: "src/chart/drawings/toolbar"
tags: [chart, code, drawings, toolbar]
status: stable
generated:
  by: process:axis-okf/1
  at: 2026-12-01T23:08:12Z
sources:
  - id: tree
    resource: "src/chart/drawings/toolbar"
    title: "src/chart/drawings/toolbar"
    author: process:git
okf_lock: generated
---

# Files

* `chrome.ts` — DOCK_LEFT_PX, DOCK_TOP_PX, STYLEBAR_GAP_PX, ToolbarDock, autoStylebarPos, clampToHost, finitePx, sanitizeToolbarDock, snapToolbarDock
* `dock-menu.tsx` — DockMenu
* `shortcuts.ts` — COLOR_PRESETS, DRAG_SLOP_PX, GRIP_ICON_PX, GRIP_ICON_STROKE, LINE_STYLES, NUDGE_LARGE_PX, NUDGE_PX, RAIL_BUTTON_PX, TOOL_ICON_PX, TOOL_ICON_STROKE, UTILITY_ICON_PX, UTILITY_ICON_STROKE
* `style-controls.tsx` — ColorSwatch, LineStyleChip, StyleDivider, StyleDividerThin, SwatchRow, ToggleChip, WidthChip
* `tool-button.tsx` — RailBadge, RailSeparator, ToolCaret, ToolRailButton
* `tool-flyout.tsx` — ToolFlyout
* `use-toolbar-drag.ts` — ToolbarDragCallbacks, createToolbarDrag, nudgeDelta

# Other files

* `density.css`

# Packages

`@solidjs/web`, `solid-js`

# Depends on

* [src/chart](/code/src/chart.md)
* [src/chart/drawings](/code/src/chart/drawings.md)
* [src/store](/code/src/store.md)
* [src/ui/shortcuts](/code/src/ui/shortcuts.md)

# Used by

* [src/chart](/code/src/chart.md)
* [src/stories](/code/src/stories.md)
* [tests](/code/tests.md)

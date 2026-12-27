---
type: "Code Module"
title: "tests/helpers"
description: "tests/helpers contains mini-dom.ts, mock-chart-host.ts, mock-fetch.ts, and 7 more files."
resource: "tests/helpers"
tags: [code, helpers, tests]
status: stable
generated:
  by: process:axis-okf/1
  at: 2026-12-27T12:14:54Z
sources:
  - id: tree
    resource: "tests/helpers"
    title: "tests/helpers"
    author: process:git
okf_lock: generated
---

# Files

* `mini-dom.ts` — MiniElement, installMiniDom
* `mock-chart-host.ts` — installChartHostMock
* `mock-fetch.ts` — FetchHandler, jsonResponse, mockFetch
* `mock-lwc.ts` — FakeChart, FakePriceLine, FakeSeries, installLightweightChartsMock, makeFakeChart
* `mock-solid-client.ts`
* `mock-solid.ts`
* `mock-ws.ts` — MockWebSocket
* `offline-source.ts` — TEST_OFFLINE_SOURCE_ID, registerTestOfflineSource, testOfflineSource
* `render-harness.ts` — Mounted, click, fireChange, fireInput, fireKeydown, fireSubmit, flush, installRenderEnv, mount, text
* `ui-sdk-dom.ts` — installUiSdkDom

# Packages

`@solidjs/h/jsx-dev-runtime`, `@solidjs/web`, `bun:test`, `lightweight-charts`, `node:module`, `node:path`, `node:url`

# Depends on

* [src/plugins](/code/src/plugins.md)
* [src/store](/code/src/store.md)

# Used by

* [tests](/code/tests.md)
* [tests/engine](/code/tests/engine.md)
* [tests/integration](/code/tests/integration.md)

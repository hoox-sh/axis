---
type: "Code Module"
title: "src/hp/workers"
description: "src/hp/workers contains host.ts, ingest-core.ts, ingest.worker.ts, and 1 more file."
resource: "src/hp/workers"
tags: [code, hp, workers]
status: stable
generated:
  by: process:axis-okf/1
  at: 2026-12-27T12:14:54Z
sources:
  - id: tree
    resource: "src/hp/workers"
    title: "src/hp/workers"
    author: process:git
okf_lock: generated
---

# Files

* `host.ts` — IngestHostClient, IngestHostOptions, IngestWorkerFactory, IngestWorkerTransport, cloneForWorker, createLiveWsClient, ingestWorkerAvailable, setIngestWorkerAvailableForTests, setIngestWorkerFactory
* `ingest-core.ts` — CursorBar, IngestCursorTable, IngestDecode, TipCoalescer, WireKind, decodeInbound, decodeInboundAsync, mapAxb1, shouldAuthBlock
* `ingest.worker.ts`
* `protocol.ts` — HostToIngest, INGEST_AUTH_WAIT_MS, INGEST_CONNECT_TIMEOUT_MS, INGEST_HEARTBEAT_MS, INGEST_PONG_TIMEOUT_MS, INGEST_TIP_COALESCE_MS, IngestToHost

# Packages

`solid-js`

# Depends on

* [src/chart](/code/src/chart.md)
* [src/data](/code/src/data.md)
* [src/engine](/code/src/engine.md)
* [src/engine/v1](/code/src/engine/v1.md)
* [src/hp/axb1](/code/src/hp/axb1.md)

# Used by

* [src/streams](/code/src/streams.md)
* [tests](/code/tests.md)
* [tests/engine](/code/tests/engine.md)
* [tests/hp](/code/tests/hp.md)
* [tests/integration](/code/tests/integration.md)

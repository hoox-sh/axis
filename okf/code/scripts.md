---
type: "Code Module"
title: "scripts"
description: "scripts contains audit-graph.py, capture-fix.ts, capture-screenshots.ts, and 9 more files."
resource: "scripts"
tags: [code, scripts]
status: stable
generated:
  by: process:axis-okf/1
  at: 2026-12-14T21:57:03Z
sources:
  - id: tree
    resource: "scripts"
    title: "scripts"
    author: process:git
okf_lock: generated
---

# Files

* `audit-graph.py` — main, refs
* `capture-fix.ts`
* `capture-screenshots.ts`
* `check-coverage.mjs`
* `check-versions.mjs` — $
* `generate-axb1-vectors.ts`
* `generate-changelog.py` — classify, escape_subject, extract_preamble, extract_version_section, format_github_release_notes, git, load_commits, main, normalize_version, render_type_groups
* `git-stamp.mjs` — ROOT, readGitStamp, versionJsonBody
* `perf-audit.mjs`
* `record-hp-fixtures.py` — main, run
* `rewrite_wheel_distinfo.py` — Entry, main, rewrite_wheel, want_dist_info
* `sync-versions.mjs` — APP_VERSION, BAKED_APP_VERSION, WORKER_VERSION, appIdentity, appVersion, gitSha, normalizeGitSha, workerGitSha

# Other files

* `fetch-pyodide.sh`
* `install-hooks.sh`
* `sync-pyne-agent-plugin.sh`
* `sync-pyne-builtins.sh`
* `sync-pyne-wheel.sh`
* `verify.sh`

# Packages

`@playwright/test`, `bun`, `node:child_process`, `node:fs`, `node:path`, `node:url`

# Depends on

* [src/hp/axb1](/code/src/hp/axb1.md)
* [tests/bench](/code/tests/bench.md)

# Used by

* [tests](/code/tests.md)

# Nested

* [scripts/e2e](/code/scripts/e2e.md)
* [scripts/okf](/code/scripts/okf.md)

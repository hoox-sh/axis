/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Bun test preload — give Bun's JSX transform a real DOM runtime to import.
 *
 * Bun has no babel step, so JSX falls back to the automatic runtime and imports
 * `@solidjs/web/jsx-dev-runtime`. In Solid 2.x that specifier maps to the DOM
 * build, which is compiler-only and has no `jsxDEV`; the hyperscript package
 * ships a real automatic runtime. Register that alias before any other module
 * loads, because Bun caches the DOM build on first import.
 *
 * The bare `@solidjs/web` specifier resolves through Bun's `node` condition to
 * the server build, whose `render` throws "Client-only API". Alias the client
 * dev build so a test can mount JSX. `solid-js` itself stays on the server
 * build (inert effects) so the rest of the suite does not start subscribing;
 * tests that need a live graph opt in through `mock-solid-client`.
 */

import { mock } from 'bun:test';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const pkgRoot = dirname(require.resolve('@solidjs/web/package.json'));
const webDevPath = join(pkgRoot, 'dist/web.dev.js');

// Register the JSX runtime alias first — importing the DOM build below would
// otherwise cache it and make the mock a no-op.
const h = await import('@solidjs/h/jsx-dev-runtime');
const hExports = h as unknown as Record<string, unknown>;
for (const specifier of ['@solidjs/web/jsx-dev-runtime', '@solidjs/web/jsx-runtime']) {
  mock.module(specifier, () => hExports);
}

const web = await import(pathToFileURL(webDevPath).href);
mock.module('@solidjs/web', () => web);

/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Put `solid-js` on its client build for tests that need live reactivity.
 *
 * The global preload keeps `solid-js` on the server build (inert effects) so
 * most of the suite does not subscribe. Tests that write a signal/store and
 * then read it back need the client graph. Rendering tests are separate: they
 * run with `--conditions=browser` so the DOM and JSX runtimes share the same
 * client core (`tests/theme-panel.render.tsx`).
 *
 * Import this before any module that creates primitives.
 */

import { mock } from 'bun:test';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);

function packageRoot(name: string): string {
  return dirname(require.resolve(`${name}/package.json`));
}

const solidRoot = packageRoot('solid-js');
const client = await import(pathToFileURL(join(solidRoot, 'dist/solid.js')).href);
mock.module('solid-js', () => client);

/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh
 * SPDX-License-Identifier: AGPL-3.0-only
 */
/// <reference types="vite/client" />

/**
 * Global `JSX` namespace for `jsx: "preserve"` builds.
 *
 * With `jsxImportSource: "@solidjs/web"` TypeScript resolves JSX types at
 * usage sites, but a bare `JSX.Element` annotation is not a usage site, so the
 * namespace has to exist in the global scope. Every member mirrors
 * `@solidjs/web`'s JSX exactly — this is a type-only re-export, nothing is
 * emitted.
 */
declare namespace JSX {
  type Element = import('@solidjs/web').JSX.Element;
  type ElementClass = import('@solidjs/web').JSX.ElementClass;
  type ElementAttributesProperty = import('@solidjs/web').JSX.ElementAttributesProperty;
  type ElementChildrenAttribute = import('@solidjs/web').JSX.ElementChildrenAttribute;
  type IntrinsicAttributes = import('@solidjs/web').JSX.IntrinsicAttributes;
  type IntrinsicElements = import('@solidjs/web').JSX.IntrinsicElements;
}

interface ImportMetaEnv {
  readonly VITE_AXIS_DEBUG?: string;
  readonly VITE_DEBUG?: string;
  readonly VITE_MAINTENANCE_MODE?: string;
  readonly VITE_APP_VERSION?: string;
  readonly VITE_GIT_SHA?: string;
  readonly VITE_PYNE_API?: string;
  readonly VITE_ALLOW_REMOTE_PLUGINS?: string;
  readonly VITE_PLUGIN_REMOTE_ALLOW?: string;
  /** Playwright-only tick hook; never set in a product build. */
  readonly VITE_E2E?: string;
}

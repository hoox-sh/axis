// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// This file is part of axis.
//
// axis is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// axis is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with axis.  If not, see <https://www.gnu.org/licenses/>.
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * SideRays — WebGL2 light-fan background.
 *
 * SolidJS port of the React Bits `SideRays` component (JavaScript + CSS
 * variant, https://reactbits.dev/side-rays). The shader + RAF loop are
 * framework-agnostic and unchanged; the React wrapper was adapted:
 * `useRef`/`useState` → definite-assignment bindings + `createSignal`,
 * `useEffect` → `createEffect`/`on`/`onCleanup`, `className` → `class`,
 * and the upstream `.side-rays*` CSS is inlined as Tailwind equivalents
 * (`relative h-full w-full overflow-hidden pointer-events-none` container,
 * absolutely-positioned canvas).
 *
 * Renders an animated fan of light rays from a corner or side of the
 * container. Honors `prefers-reduced-motion` (static frame, no mouse
 * tracking, no sway), pauses when off-screen or the tab is hidden, and
 * degrades to an empty container when WebGL2 is unavailable. The mount
 * reveal uses `--axis-motion-duration-expensive` from `motion.css`. The
 * host that paints this layer is `aria-hidden`, so a pause control does
 * not live here — put one outside that wrapper if the rays stay in view.
 *
 * `class`/`style` are read once at mount — pass them statically (decorative
 * use); everything else stays live via props.
 *
 * @module ui/SideRays
 */

import { createEffect, createSignal, createTrackedEffect, type Component, merge } from 'solid-js';
import type { JSX } from '@solidjs/web';



/** Highest canvas pixel count before the DPR gets clamped down. */
const PIXEL_BUDGET = 2.4e6;
const TAU = Math.PI * 2;

type Origin = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'right' | 'left';

interface OriginFrame {
  flipX: 0 | 1;
  flipY: 0 | 1;
  side: 0 | 1;
}

const ORIGINS: Record<Origin, OriginFrame> = {
  'top-right': { flipX: 0, flipY: 0, side: 0 },
  'top-left': { flipX: 1, flipY: 0, side: 0 },
  'bottom-right': { flipX: 0, flipY: 1, side: 0 },
  'bottom-left': { flipX: 1, flipY: 1, side: 0 },
  right: { flipX: 0, flipY: 0, side: 1 },
  left: { flipX: 1, flipY: 0, side: 1 },
};

/** Shader props for {@link SideRays}: colors, origin, motion, and quality knobs (all optional). */
export interface SideRaysProps {
  /** Color of the first layer of rays, on the upper side of the fan. */
  rayColor1?: string;
  /** Color of the second layer of rays, on the lower side of the fan. */
  rayColor2?: string;
  /** Balance between the two layers, 0 (first color only) → 1 (second only). */
  blend?: number;
  /** Corner or side the light shines in from. */
  origin?: Origin;
  /** How fast the rays shimmer and sway. 0 freezes them. */
  speed?: number;
  /** Brightness of the light. */
  intensity?: number;
  /** How wide the rays fan out. */
  spread?: number;
  /** How many separate rays the light breaks into (higher = finer). */
  density?: number;
  /** Edge crispness, 0 (soft haze) → 1 (defined beams). */
  sharpness?: number;
  /** Rotates the rays, in degrees. */
  tilt?: number;
  /** How quickly the light fades with distance (lower reaches further). */
  falloff?: number;
  /** Brightness of the glow where the light enters. */
  glow?: number;
  /** Color saturation, 0 = grayscale. */
  saturation?: number;
  /** Dust drifting in the light, 0–1 (specks only inside the rays). */
  dust?: number;
  /** Rays lean toward the cursor and the ray under it brightens. */
  followMouse?: boolean;
  /** How strongly the rays follow the cursor, 0–1. */
  mouseInfluence?: number;
  /** The rays grow out from their source on mount. */
  intro?: boolean;
  /** Render as soft tinted light for light backgrounds. */
  lightMode?: boolean;
  /** Overall opacity, 0–1. */
  opacity?: number;
  /** Highest pixel ratio the canvas renders at. */
  maxDevicePixelRatio?: number;
  /** Extra class names for the container (read once, at mount). */
  class?: string;
  /** Inline styles for the container (read once, at mount). */
  style?: JSX.CSSProperties;
}

const VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uBlend;
uniform float uIntensity;
uniform float uSpread;
uniform float uDensity;
uniform float uSharpness;
uniform float uFalloff;
uniform float uGlow;
uniform float uSaturation;
uniform float uDust;
uniform float uOpacity;
uniform float uReveal;
uniform float uLight;
uniform vec3 uFrame;
uniform float uAim;
uniform vec3 uFocus;
uniform float uSway;
out vec4 fragColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}

float shafts(float u, float t, float seed, float aa) {
  float sway = (0.4 * sin(t * 0.31 + seed) + 0.24 * sin(t * 0.17 + seed * 2.3)) * uSway;
  float n = 0.7 * noise(vec2(u + sway + seed, t * 0.3)) + 0.3 * noise(vec2(u * 2.4 + sway * 1.5 + seed * 1.7, t * 0.45 + 3.0));
  float width = mix(0.5, 0.1, uSharpness);
  float s = mix(smoothstep(0.5 - width, 0.5 + width, n), 0.5, aa);
  return mix(0.05, 1.0, s);
}

float motes(vec2 p, float cell, float t, float seed) {
  p += vec2(t * 0.021, -t * 0.013) + seed * 7.31;
  vec2 grid = p / cell;
  vec2 id = floor(grid);
  vec2 f = grid - id;
  float h = hash(id + seed);
  if (h > 0.5) return 0.0;
  vec2 center = 0.25 + 0.5 * vec2(hash(id + 1.7 + seed), hash(id + 3.1 + seed));
  center += 0.1 * vec2(sin(t * 0.7 + h * 31.0), cos(t * 0.6 + h * 23.0));
  float size = mix(0.035, 0.09, hash(id + 5.3 + seed));
  float edge = length(fwidth(grid)) * 0.7;
  float twinkle = 0.55 + 0.45 * sin(t * 1.9 + h * 41.0);
  return (1.0 - smoothstep(size - edge, size + edge, length(f - center))) * twinkle;
}

void main() {
  float aspect = uResolution.x / uResolution.y;
  vec2 q = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  if (uFrame.x > 0.5) q.x = -q.x;
  if (uFrame.y > 0.5) q.y = -q.y;
  vec2 source = uFrame.z > 0.5 ? vec2(aspect * 0.5 + 0.42, 0.3) : vec2(aspect * 0.5 + 0.1, 0.62);
  float heading = (uFrame.z > 0.5 ? 3.42 : -2.48) + uAim + 0.035 * sin(uTime * 0.21) * uSway;
  vec2 v = q - source;
  float r = length(v);
  float angle = mod(atan(v.y, v.x) - heading + 3.14159265, 6.28318531) - 3.14159265;
  float t = uTime;
  float u = angle * uDensity;
  float aa = smoothstep(0.12, 0.45, fwidth(u));
  float offset = uSpread * 0.22;
  float fanA = exp(-pow((angle + offset) / uSpread, 2.0) * 1.4);
  float fanB = exp(-pow((angle - offset) / (uSpread * 1.15), 2.0) * 1.4);
  float focus = 1.0 + uFocus.z * exp(-pow((angle - uFocus.x) / uFocus.y, 2.0));
  float lightA = fanA * shafts(u, t, 0.0, aa) * focus;
  float lightB = fanB * shafts(u * 0.83, t * 0.6, 17.0, aa) * focus;
  float reach = 1.0 / (1.0 + pow(r / 0.4, uFalloff));
  vec3 glowColor = mix(uColorA, uColorB, uBlend);
  vec3 light = (uColorA * lightA * (1.0 - uBlend) + uColorB * lightB * uBlend) * 2.0 * reach;
  light += glowColor * uGlow * exp(-pow(r / 0.4, 2.0));
  if (uDust > 0.0) {
    float sparkle = motes(q, 0.06, t, 0.0) + 0.7 * motes(q, 0.038, t * 0.8, 9.0);
    light += mix(glowColor, vec3(1.0), 0.6) * sparkle * (lightA + lightB) * reach * uDust * 2.5;
  }
  light *= uIntensity * (1.0 - smoothstep(uReveal * 2.6 - 0.45, uReveal * 2.6, r)) * smoothstep(0.0, 0.35, uReveal);
  float gray = dot(light, vec3(0.2126, 0.7152, 0.0722));
  light = max(mix(vec3(gray), light, uSaturation), 0.0);
  float peak = max(light.r, max(light.g, light.b));
  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  if (uLight > 0.5) {
    vec3 ink = pow(light / max(peak, 1e-4), vec3(2.0)) * 0.75;
    float alpha = clamp(pow(1.0 - exp(-peak * 2.6), 2.5) * 0.9 * uOpacity + grain, 0.0, 1.0);
    fragColor = vec4(pow(ink, vec3(1.0 / 2.2)) * alpha, alpha);
    return;
  }
  float mapped = 1.0 - exp(-peak);
  vec3 tone = light * (mapped / max(peak, 1e-4));
  tone = mix(tone, vec3(mapped), smoothstep(0.7, 1.0, mapped) * 0.55);
  vec3 shown = clamp(tone * uOpacity, 0.0, 1.0);
  float alpha = max(shown.r, max(shown.g, shown.b));
  vec3 color = clamp(shown * alpha + grain, 0.0, 1.0);
  fragColor = vec4(min(color, vec3(alpha)), alpha);
}`;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Read a time custom property (`480ms` or `0.48s`) from `:root`. */
const readDurationMs = (name: string, fallback: number): number => {
  if (typeof document === 'undefined') return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!raw) return fallback;
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value) || value <= 0) return fallback;
  return raw.endsWith('ms') ? value : value * 1000;
};

const wrapAngle = (angle: number): number => ((((angle + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

const parseColor = (value: string): [number, number, number] => {
  const text = String(value || '').trim();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (hex) {
    // `hex[1]` is guaranteed by the pattern; the fallback only satisfies the
    // index-signature type and is never reached.
    const digits = hex[1] ?? '';
    const full = digits.length === 3 ? digits.replace(/./g, (digit) => digit + digit) : digits;
    const [r, g, b] = [0, 2, 4].map(
      (index) => Number.parseInt(full.slice(index, index + 2), 16) / 255,
    );
    return [r ?? 1, g ?? 1, b ?? 1];
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(text);
  if (rgb) {
    const channels = [rgb[1] ?? '0', rgb[2] ?? '0', rgb[3] ?? '0'];
    const [r, g, b] = channels.map((channel) => clamp(Number.parseFloat(channel) / 255, 0, 1));
    return [r ?? 0, g ?? 0, b ?? 0];
  }
  return [1, 1, 1];
};

const geometryFor = (
  frame: OriginFrame,
  aspect: number,
): { source: [number, number]; heading: number } => ({
  source: frame.side ? [aspect * 0.5 + 0.42, 0.3] : [aspect * 0.5 + 0.1, 0.62],
  heading: frame.side ? 3.42 : -2.48,
});

const compile = (gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

/** Every uniform the fragment shader actually reads. */
const UNIFORM_NAMES = [
  'uResolution',
  'uTime',
  'uColorA',
  'uColorB',
  'uBlend',
  'uIntensity',
  'uSpread',
  'uDensity',
  'uSharpness',
  'uFalloff',
  'uGlow',
  'uSaturation',
  'uDust',
  'uOpacity',
  'uReveal',
  'uLight',
  'uFrame',
  'uAim',
  'uFocus',
  'uSway',
] as const;

type UniformName = (typeof UNIFORM_NAMES)[number];

/** Resolved uniform locations; a `null` location means "optimised out / unused". */
type UniformMap = Readonly<Record<UniformName, WebGLUniformLocation | null>>;

interface LinkedShader {
  program: WebGLProgram;
  uniforms: UniformMap;
}

const link = (gl: WebGL2RenderingContext): LinkedShader | null => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = vertex && fragment ? gl.createProgram() : null;
  if (!vertex || !fragment || !program) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  // Explicit lookups keep the map fully typed: `gl.getUniformLocation` returns
  // `null` for uniforms the compiler optimised away, which every `uniform*`
  // call treats as a no-op (same as the previous `undefined` entries).
  const loc = (name: UniformName): WebGLUniformLocation | null =>
    gl.getUniformLocation(program, name);
  const uniforms: UniformMap = {
    uResolution: loc('uResolution'),
    uTime: loc('uTime'),
    uColorA: loc('uColorA'),
    uColorB: loc('uColorB'),
    uBlend: loc('uBlend'),
    uIntensity: loc('uIntensity'),
    uSpread: loc('uSpread'),
    uDensity: loc('uDensity'),
    uSharpness: loc('uSharpness'),
    uFalloff: loc('uFalloff'),
    uGlow: loc('uGlow'),
    uSaturation: loc('uSaturation'),
    uDust: loc('uDust'),
    uOpacity: loc('uOpacity'),
    uReveal: loc('uReveal'),
    uLight: loc('uLight'),
    uFrame: loc('uFrame'),
    uAim: loc('uAim'),
    uFocus: loc('uFocus'),
    uSway: loc('uSway'),
  };
  return { program, uniforms };
};

/** Map the public props onto the shader/loop units (upstream scaling kept). */
const computeSettings = (p: Required<SideRaysProps>) => ({
  colorA: parseColor(p.rayColor1),
  colorB: parseColor(p.rayColor2),
  blend: clamp(p.blend, 0, 1),
  frame: ORIGINS[p.origin] ?? ORIGINS['top-right'],
  speed: Math.max(0, p.speed) * 0.4,
  intensity: Math.max(0, p.intensity) * 0.75,
  spread: clamp(p.spread, 0.1, 8) * 0.225,
  density: clamp(p.density, 1, 40),
  sharpness: clamp(p.sharpness, 0, 1),
  tilt: (clamp(p.tilt, -180, 180) * Math.PI) / 180,
  falloff: clamp(p.falloff, 0.2, 6),
  glow: Math.max(0, p.glow) * 1.2,
  saturation: Math.max(0, p.saturation),
  dust: clamp(p.dust, 0, 1),
  followMouse: p.followMouse,
  mouseInfluence: clamp(p.mouseInfluence, 0, 1),
  intro: p.intro,
  light: p.lightMode,
  opacity: clamp(p.opacity, 0, 1),
  maxRatio: clamp(p.maxDevicePixelRatio, 0.5, 3),
});

const DEFAULTS: Required<SideRaysProps> = {
  rayColor1: '#FFC46B',
  rayColor2: '#96c8ff',
  blend: 0.6,
  origin: 'top-right',
  speed: 2.5,
  intensity: 2,
  spread: 2,
  density: 5,
  sharpness: 0.5,
  tilt: 0,
  falloff: 1.6,
  glow: 1,
  saturation: 1,
  dust: 0,
  followMouse: true,
  mouseInfluence: 0.5,
  intro: true,
  lightMode: false,
  opacity: 1,
  maxDevicePixelRatio: 2,
  class: '',
  style: {},
};

/**
 * Animated light-fan background canvas. See module doc (SolidJS port of
 * React Bits' SideRays — props match the upstream table).
 */
export const SideRays: Component<SideRaysProps> = (rawProps): JSX.Element => {
  const props = merge(DEFAULTS, rawProps);
  let containerEl!: HTMLDivElement;
  let canvasEl!: HTMLCanvasElement;
  const [generation, setGeneration] = createSignal(0);
  const settingsRef = { current: computeSettings(props) };
  let wake: (() => void) | null = null;

  // Mirror of the upstream "wake after every render" effect: props changed →
  // recompute settings (tracked here) and restart the RAF loop if it idled.
  createTrackedEffect(() => {
    settingsRef.current = computeSettings(props);
    wake?.();
  });

  createEffect(
    () => generation(),
    () => {
      const container = containerEl;
      const canvas = canvasEl;
      if (!container || !canvas) return;

      const gl = canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
      const shader = gl ? link(gl) : null;
      if (!gl || !shader) return;

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const introSeconds = Math.max(
        0.12,
        readDurationMs('--axis-motion-duration-expensive', 480) / 1000,
      );
      const vao = gl.createVertexArray();
      const size = { width: 1, height: 1 };
      const pointer = { x: 0, y: 0, inside: false };
      const aim = { value: 0, velocity: 0 };
      const focus = { angle: 0, strength: 0 };
      let time = Math.random() * 100;
      let reveal = settingsRef.current.intro && !reduced && generation() === 0 ? 0 : 1;
      let raf = 0;
      let last = 0;
      let visible = true;
      let pageVisible = document.visibilityState !== 'hidden';
      let lost = false;

      const resize = () => {
        const s = settingsRef.current;
        const rect = container.getBoundingClientRect();
        const cssWidth = Math.max(1, rect.width);
        const cssHeight = Math.max(1, rect.height);
        const ratio = Math.min(
          window.devicePixelRatio || 1,
          s.maxRatio,
          Math.sqrt(PIXEL_BUDGET / (cssWidth * cssHeight)),
        );
        const width = Math.max(1, Math.round(cssWidth * ratio));
        const height = Math.max(1, Math.round(cssHeight * ratio));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        size.width = cssWidth;
        size.height = cssHeight;
      };

      const pointerAngle = (s: typeof settingsRef.current) => {
        let x = (pointer.x - size.width / 2) / size.height;
        let y = (size.height / 2 - pointer.y) / size.height;
        if (s.frame.flipX) x = -x;
        if (s.frame.flipY) y = -y;
        const { source, heading } = geometryFor(s.frame, size.width / size.height);
        return wrapAngle(Math.atan2(y - source[1], x - source[0]) - heading - s.tilt);
      };

      const frame = (now: number) => {
        raf = 0;
        if (lost) return;
        const s = settingsRef.current;
        const dt = clamp((now - last) / 1000 || 0, 0, 0.05);
        last = Math.max(last, now);
        time += dt * s.speed * (reduced ? 0.3 : 1);
        if (reveal < 1) reveal = Math.min(1, reveal + dt / introSeconds);

        const tracking = s.followMouse && pointer.inside && !reduced;
        const pointed = tracking ? pointerAngle(s) : 0;
        const target = tracking ? clamp(pointed, -s.spread, s.spread) * s.mouseInfluence : 0;
        const focusTarget = tracking ? s.mouseInfluence : 0;
        const ease = 1 - Math.exp(-dt * 6);
        if (tracking) {
          focus.angle +=
            (clamp(pointed - aim.value, -s.spread * 1.5, s.spread * 1.5) - focus.angle) * ease;
        }
        focus.strength += (focusTarget - focus.strength) * ease;
        const stiffness = 18;
        const damping = 2 * Math.sqrt(stiffness);
        aim.velocity += ((target - aim.value) * stiffness - aim.velocity * damping) * dt;
        aim.value += aim.velocity * dt;

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(shader.program);
        gl.bindVertexArray(vao);
        const u = shader.uniforms;
        gl.uniform2f(u['uResolution'], canvas.width, canvas.height);
        gl.uniform1f(u['uTime'], time);
        gl.uniform3f(u['uColorA'], s.colorA[0], s.colorA[1], s.colorA[2]);
        gl.uniform3f(u['uColorB'], s.colorB[0], s.colorB[1], s.colorB[2]);
        gl.uniform1f(u['uBlend'], s.blend);
        gl.uniform1f(u['uIntensity'], s.intensity);
        gl.uniform1f(u['uSpread'], s.spread);
        gl.uniform1f(u['uDensity'], s.density);
        gl.uniform1f(u['uSharpness'], s.sharpness);
        gl.uniform1f(u['uFalloff'], s.falloff);
        gl.uniform1f(u['uGlow'], s.glow);
        gl.uniform1f(u['uSaturation'], s.saturation);
        gl.uniform1f(u['uDust'], s.dust);
        gl.uniform1f(u['uOpacity'], s.opacity);
        gl.uniform1f(u['uReveal'], 1 - (1 - reveal) ** 3);
        gl.uniform1f(u['uLight'], s.light ? 1 : 0);
        gl.uniform3f(u['uFrame'], s.frame.flipX, s.frame.flipY, s.frame.side);
        gl.uniform1f(u['uAim'], s.tilt + aim.value);
        gl.uniform3f(
          u['uFocus'],
          focus.angle,
          Math.max(0.06, s.spread * 0.25),
          focus.strength * 1.4,
        );
        gl.uniform1f(u['uSway'], reduced ? 0 : 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        const settling =
          Math.abs(target - aim.value) > 1e-4 ||
          Math.abs(aim.velocity) > 1e-4 ||
          Math.abs(focusTarget - focus.strength) > 1e-3;
        const busy = (s.speed > 0 && !reduced) || reveal < 1 || settling;
        if (busy && visible && pageVisible) raf = requestAnimationFrame(frame);
      };

      const wakeFrame = () => {
        if (raf || lost || !visible || !pageVisible) return;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      };
      wake = () => {
        resize();
        wakeFrame();
      };

      const onPointerMove = (event: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        pointer.x = event.clientX - rect.left;
        pointer.y = event.clientY - rect.top;
        pointer.inside =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom;
        wakeFrame();
      };
      const onLeave = () => {
        pointer.inside = false;
        wakeFrame();
      };
      const onPointerUp = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') onLeave();
      };
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerup', onPointerUp, { passive: true });
      window.addEventListener('pointercancel', onPointerUp, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);

      const onLost = (event: Event) => {
        event.preventDefault();
        lost = true;
        cancelAnimationFrame(raf);
        raf = 0;
      };
      const onRestored = () => setGeneration((value) => value + 1);
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);

      const resizeObserver = new ResizeObserver(() => {
        resize();
        wakeFrame();
      });
      resizeObserver.observe(container);

      const intersection = new IntersectionObserver((entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        wakeFrame();
      });
      intersection.observe(container);

      const onVisibility = () => {
        pageVisible = document.visibilityState !== 'hidden';
        wakeFrame();
      };
      document.addEventListener('visibilitychange', onVisibility);

      resize();
      wakeFrame();

      return () => {
        cancelAnimationFrame(raf);
        wake = null;
        resizeObserver.disconnect();
        intersection.disconnect();
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        document.documentElement.removeEventListener('pointerleave', onLeave);
        document.removeEventListener('visibilitychange', onVisibility);
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
        if (!gl.isContextLost()) {
          gl.deleteVertexArray(vao);
          gl.deleteProgram(shader.program);
        }
      };
    },
  );

  return (
    <div
      ref={containerEl}
      class={`axis-motion-fade relative h-full w-full overflow-hidden pointer-events-none ${props.class}`}
      style={props.style}
      data-testid="side-rays"
    >
      <canvas ref={canvasEl} class="absolute inset-0 block h-full w-full" />
    </div>
  );
};

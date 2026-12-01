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
 * Signal-path diagram for the status telemetry deck.
 *
 * One horizontal track, four stations (`SOURCE → STREAM → ENGINE → CHART`) and
 * three hops. The track is the only geometry: every hop is a straight
 * horizontal segment (same y), so no elbow routing is needed; each segment
 * carries a masked label above it with a 6px gap, and the arrow markers are
 * painted before the stations so z-order keeps them behind the nodes.
 *
 * State is the data: a segment and its station share one semantic color
 * (green open, orange connecting/degraded, red error, faint idle). The chart
 * station — the destination the trader actually watches — is the single
 * accent element.
 *
 * The SVG is responsive (`width: 100%`, fixed viewBox) and accessible
 * (`role="img"` + prefixed `<title>` / `<desc>`). It sits on the deck card's
 * `--color-bg-elev`, so label masks use that same fill.
 *
 * @module ui/status/SignalPath
 */

import { type Component, For, Show } from 'solid-js';
import type { SignalHop, SignalNode, SignalState } from './status-metrics';

/** Fixed viewBox — scales to the card width without reflowing labels. */
const W = 360;
const H = 108;
const TRACK_Y = 64;
/** Station centres; 96px apart leaves room for a 14-char hop label. */
const STATION_X = [36, 132, 228, 324] as const;
/** Approximate mono advance at 8.5px, used for label masks. */
const CHAR_W = 5.2;

const STATE_COLOR: Record<SignalState, string> = {
  ok: 'var(--color-accent-2)',
  load: 'var(--color-orange)',
  warn: 'var(--color-orange)',
  err: 'var(--color-red)',
  idle: 'var(--color-text-faint)',
};

const STATES: SignalState[] = ['ok', 'load', 'warn', 'err', 'idle'];

/** Props for {@link SignalPath}. */
export interface SignalPathProps {
  nodes: SignalNode[];
  hops: SignalHop[];
  testId?: string;
}

/** Source → stream → engine → chart, with per-hop state and timing. */
export const SignalPath: Component<SignalPathProps> = (props): JSX.Element => {
  return (
    <svg
      class="axis-signal-path"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-labelledby="axis-signal-path-title axis-signal-path-desc"
      data-testid={props.testId ?? 'axis-signal-path'}
    >
      <title id="axis-signal-path-title">Signal path</title>
      <desc id="axis-signal-path-desc">
        Source, stream, engine and chart stations with the state and timing of each hop.
      </desc>
      <defs>
        <For each={STATES}>
          {(state) => (
            <marker
              id={`axis-signal-arrow-${state}`}
              markerWidth="6"
              markerHeight="6"
              refX="5"
              refY="3"
              orient="auto"
            >
              <polygon points="0 0, 6 3, 0 6" fill={STATE_COLOR[state]} />
            </marker>
          )}
        </For>
      </defs>

      {/* Track first: connectors behind stations. */}
      <line
        x1={STATION_X[0] - 12}
        y1={TRACK_Y}
        x2={STATION_X[3] + 12}
        y2={TRACK_Y}
        stroke="var(--color-border)"
        stroke-width="1"
      />

      <For each={props.hops}>
        {(hop, i) => {
          const x1 = (STATION_X[i()] ?? 0) + 10;
          const x2 = (STATION_X[i() + 1] ?? W) - 12;
          const mid = (x1 + x2) / 2;
          const maskW = Math.max(20, hop.label.length * CHAR_W + 10);
          const idle = hop.state === 'idle';
          return (
            <>
              <line
                x1={x1}
                y1={TRACK_Y}
                x2={x2}
                y2={TRACK_Y}
                stroke={STATE_COLOR[hop.state]}
                stroke-width={idle ? 1 : 1.4}
                stroke-dasharray={idle ? '4 3' : undefined}
                opacity={idle ? 0.7 : 0.9}
                marker-end={`url(#axis-signal-arrow-${hop.state})`}
              />
              {/* Label mask: 6px above the stroke, never on it. */}
              <rect
                x={mid - maskW / 2}
                y={TRACK_Y - 18}
                width={maskW}
                height="12"
                rx="2"
                fill="var(--color-bg-elev)"
              />
              <text
                x={mid}
                y={TRACK_Y - 9}
                text-anchor="middle"
                font-size="8.5"
                letter-spacing="0.04em"
                fill="var(--color-text-dim)"
              >
                {hop.label}
              </text>
            </>
          );
        }}
      </For>

      <For each={props.nodes}>
        {(node, i) => {
          const x = STATION_X[i()] ?? 0;
          const focal = node.id === 'chart';
          return (
            <g data-signal-node={node.id} data-state={node.state}>
              <Show when={focal}>
                <circle
                  cx={x}
                  cy={TRACK_Y}
                  r="11"
                  fill="none"
                  stroke="var(--color-accent)"
                  stroke-opacity="0.35"
                  stroke-width="1"
                />
              </Show>
              <circle
                cx={x}
                cy={TRACK_Y}
                r="8"
                fill="var(--color-bg-elev)"
                stroke={STATE_COLOR[node.state]}
                stroke-width="1.2"
              />
              <circle cx={x} cy={TRACK_Y} r="2.6" fill={STATE_COLOR[node.state]} />
              <text
                x={x}
                y="28"
                text-anchor="middle"
                font-size="8.5"
                letter-spacing="0.1em"
                fill="var(--color-text-faint)"
              >
                {node.label}
              </text>
              <text x={x} y="86" text-anchor="middle" font-size="9.5" fill="var(--color-text-dim)">
                {node.name}
              </text>
              <text x={x} y="98" text-anchor="middle" font-size="8" fill="var(--color-text-faint)">
                {node.detail}
              </text>
            </g>
          );
        }}
      </For>
    </svg>
  );
};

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
 * AXIS Connection HUD — the scanline's **signal line**.
 *
 * Two chips are always on: the Live badge (stream-arm state word + tone)
 * and Last (live price for the current symbol, tick age in the tooltip).
 * Everything else appears only while it needs attention and disappears
 * once healthy:
 *
 * | Chip | Appears when |
 * |------|--------------|
 * | feed | engine feed degraded · unverified · failed, or stuck ≥5s |
 * | Chain | on-chain proxy degraded or in error |
 * | pair Fix | selected stream does not match the source |
 *
 * A healthy feed, a matched pair and an idle on-chain plane render nothing.
 * Compose facts (engine product, runtime, exec mode, hop, storage) and the
 * provider identity live in the telemetry deck (`ui/status/TelemetryDeck`),
 * not in this row. Click or keyboard opens one inspector dialog above the
 * rail — never hover.
 *
 * Derived via {@link deriveHud} (see `ui/hud-snapshot`).
 */

import { type Component, For, Show, createMemo, createSignal } from 'solid-js';
import { store, setActivePlugin } from '../store';
import { Button } from './kit';
import { Popover } from './Popover';
import type { FeedSubscription } from '../store/types';
import { useNow } from './clock';
import type { PlaneTelemetry } from '../store/types';
import { formatTickAge } from './telemetry';
import {
  feedChipMeta,
  feedChipNeedsAttention,
  feedChipView,
  hudChipHelp,
  liveBadgeTone,
  liveBadgeWord,
  liveIndicatorTitle,
  reduceHudInspector,
  type FeedChipView,
  type HudChipId,
  type HudSnapshot,
} from './hud-model';
import { useHudSnapshot } from './hud-snapshot';
import { readLiveArm } from './live-arm';
import { formatPrice, priceView } from '../market/price-object';
import { defaultStreamForSource } from '../streams/catalog';
import { currentSeriesKey } from '../engine/market-identity';
import { FALLBACK_MAJORS } from '../data/symbol-catalog';
import { streamWireState } from '../streams/stream-live';
import { useFps, type FpsSample } from './use-fps';
import { fpsChipView, wireChipView, type WireChipInput } from './hud-model';

// ── Click inspector (never hover) ─────────────────────────────────────

function HudInspectorPanel(props: {
  chip: HudChipId;
  snap: HudSnapshot;
  onClose: () => void;
  /** Chip-specific live rows (status, progress, tier) — the only per-chip facts here. */
  meta?: string[];
}) {
  const help = () => hudChipHelp(props.chip);
  return (
    <>
      <div class="flex items-start justify-between gap-2 mb-1.5">
        <div class="text-[11px] font-medium text-text tracking-tight">{help().title}</div>
        <Button
          variant="ghost"
          class="px-1.5 py-0 text-[10px] text-text-faint"
          ariaLabel="Close"
          onClick={(e) => {
            e.stopPropagation();
            props.onClose();
          }}
        >
          ×
        </Button>
      </div>
      <p class="text-[11px] text-text-dim font-mono whitespace-pre-wrap leading-relaxed">
        {help().body}
      </p>
      <div class="mt-2 pt-1.5 border-t border-border-soft grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] font-mono text-text-faint">
        <For each={props.meta ?? []}>
          {(m) => (
            <span class="col-span-2 truncate" title={m}>
              {m}
            </span>
          )}
        </For>
        <Show when={props.snap.endpoint}>
          <span class="col-span-2 truncate" title={props.snap.endpoint}>
            ep {props.snap.endpoint}
          </span>
        </Show>
        <Show when={props.snap.error}>
          <span class="col-span-2 text-red truncate">{props.snap.error}</span>
        </Show>
      </div>
      <p class="mt-1.5 text-[10px] text-text-faint">Click a chip for details · Esc closes</p>
    </>
  );
}

function useHudInspector() {
  const [openChip, setOpenChip] = createSignal<HudChipId | null>(null);
  const toggle = (id: HudChipId) => {
    setOpenChip((cur) => reduceHudInspector(cur, { type: 'toggle', id }));
  };
  const close = () => {
    setOpenChip((cur) => reduceHudInspector(cur, { type: 'close' }));
  };
  return { openChip, toggle, close };
}

/** CSS-only metric glyph keyed by instrument. */
function HudMetricIcon(props: { kind: 'live' | 'last' | 'plane' }) {
  return <span class={`axis-hud-metric axis-hud-metric--${props.kind}`} aria-hidden="true" />;
}

// ── Chips ─────────────────────────────────────────────────────────────

/**
 * Single shell for every HUD chip: metric icon + label + value. Click/keyboard
 * opens the inspector dialog; hover never does. Visual variants travel
 * through class props (`shellClass`, `labelClass`, `valueClass`, `dotClass`)
 * so TickPulse and the Live control share this instead of re-implementing
 * the wiring. Truncated values get their full text via `title`.
 */
function ChipShell(props: {
  id: HudChipId;
  label: string;
  value: string;
  state?: 'idle' | 'ok' | 'warn' | 'err' | 'load';
  /** Extra classes on the outer capsule (e.g. live-button tones). */
  shellClass?: string;
  /** Extra classes on the label span (e.g. `is-word` for non-acronyms). */
  labelClass?: string;
  /** Extra classes on the value span (e.g. tick direction color). */
  valueClass?: string;
  /** Explicit dot classes; when omitted the dot follows `state`. */
  dotClass?: string;
  /** Full text for truncated values (native tooltip). */
  title?: string;
  inspector: ReturnType<typeof useHudInspector>;
  snap: () => HudSnapshot;
  extra?: string;
  testId?: string;
  /** Chip-specific live rows for the inspector footer. */
  meta?: string[];
  /** CSS metric glyph; defaults to a state dot. */
  metric?: 'live' | 'last' | 'plane';
}) {
  const [anchor, setAnchor] = createSignal<HTMLButtonElement | undefined>();
  const dot = () => {
    if (props.dotClass !== undefined) return props.dotClass;
    switch (props.state) {
      case 'ok':
        return 'is-ok';
      case 'warn':
        return 'is-warn';
      case 'load':
        return 'is-warn axis-live-dot--reconnect';
      case 'err':
        return 'is-err';
      default:
        return '';
    }
  };
  const active = () => props.inspector.openChip() === props.id;

  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        class={`axis-status-capsule relative ${props.shellClass ?? ''} ${
          active() ? 'is-active' : ''
        }`}
        data-testid={props.testId || `axis-hud-${props.id}`}
        data-hud-chip={props.id}
        data-hud-state={props.state || 'idle'}
        title={props.title}
        aria-expanded={active() ? 'true' : 'false'}
        aria-haspopup="dialog"
        onClick={(e) => {
          e.stopPropagation();
          props.inspector.toggle(props.id);
        }}
      >
        <Show
          when={props.metric}
          fallback={<span class={`axis-live-dot ${dot()}`} aria-hidden="true" />}
        >
          {(m) => <HudMetricIcon kind={m()} />}
        </Show>
        <span class={`axis-status-capsule-code ${props.labelClass ?? ''}`}>{props.label}</span>
        <Show when={props.value !== ''}>
          <span
            class={`axis-status-capsule-val ${
              props.state === 'load' ? 'text-orange' : ''
            } ${props.valueClass ?? ''}`}
          >
            {props.value}
          </span>
        </Show>
        <Show when={props.extra}>
          <span class="text-[10px] font-mono text-text-faint tabular-nums flex-shrink-0">
            {props.extra}
          </span>
        </Show>
      </button>
      <Popover
        open={active()}
        anchor={anchor()}
        onClose={() => props.inspector.close()}
        width={328}
        side="top"
        role="dialog"
        label={hudChipHelp(props.id).title}
        testId={active() ? 'axis-hud-info' : undefined}
        class="axis-hud-info w-[min(320px,calc(100vw-24px))] text-left"
      >
        <HudInspectorPanel
          chip={props.id}
          snap={props.snap()}
          meta={props.meta}
          onClose={() => props.inspector.close()}
        />
      </Popover>
    </>
  );
}

function PlaneChip(props: {
  label: string;
  plane: PlaneTelemetry;
  id: HudChipId;
  inspector: ReturnType<typeof useHudInspector>;
  snap: () => HudSnapshot;
}) {
  const t = () => props.plane;
  return (
    <ChipShell
      id={props.id}
      label={props.label}
      value={t().id}
      state={
        t().state === 'error'
          ? 'err'
          : t().state === 'open'
            ? 'ok'
            : t().state === 'connecting' || t().state === 'degraded'
              ? 'load'
              : 'idle'
      }
      metric="plane"
      inspector={props.inspector}
      snap={props.snap}
      testId={`axis-hud-${props.id}`}
    />
  );
}

/**
 * Engine-owned feed status chip (F-18) — attention-only. A healthy feed
 * (live and independently verified) renders nothing; the chip appears for
 * a degraded or unverified feed, a failed one, or one that never came up
 * and has been stuck. The click inspector lists the facts behind it —
 * state, freshness, verification tier, engine hop and series.
 */
function FeedChip(props: {
  inspector: ReturnType<typeof useHudInspector>;
  snap: () => HudSnapshot;
}) {
  const now = useNow();
  const key = () =>
    currentSeriesKey({
      exchange: store.exchange || 'binance',
      symbol: store.symbol || '',
      interval: store.interval || '',
      catalog: FALLBACK_MAJORS,
    });
  /** Null when the subscription is absent or healthy — the row stays quiet. */
  const attention = createMemo<{ view: FeedChipView; feed: FeedSubscription } | null>(() => {
    const f = store.live.feeds[key()];
    if (!f) return null;
    const v = feedChipView({
      status: f.status,
      verified: f.verified,
      have: f.have,
      need: f.need,
      message: f.message,
      updatedAt: f.updatedAt,
      now: now(),
    });
    return feedChipNeedsAttention(v) ? { view: v, feed: f } : null;
  });
  /** Live rows for the info panel: state, freshness, verification tier. */
  const metaOf = (f: FeedSubscription) => {
    const tel = store.telemetry?.engine;
    return feedChipMeta({
      status: f.status,
      verified: f.verified,
      have: f.have,
      need: f.need,
      message: f.message,
      updatedAt: f.updatedAt,
      now: now(),
      engineTransport: tel?.transport,
      engineState: tel?.state,
      engineLatencyMs: tel?.latencyMs,
      engineDetail: tel?.detail,
      seriesKey: f.key || key(),
    });
  };
  return (
    <Show when={attention()}>
      {(a) => (
        <ChipShell
          id="feed"
          label="feed"
          value={a().view.value}
          title={a().view.title}
          state={chipStateFor(a().view.tone)}
          metric="plane"
          meta={metaOf(a().feed)}
          inspector={props.inspector}
          snap={props.snap}
          testId="axis-hud-feed"
        />
      )}
    </Show>
  );
}

/** Map a feed tone onto the chip shell state. */
function chipStateFor(
  tone: 'live' | 'load' | 'degraded' | 'err' | 'idle',
): 'idle' | 'ok' | 'warn' | 'err' | 'load' {
  switch (tone) {
    case 'live':
      return 'ok';
    case 'err':
      return 'err';
    case 'load':
      return 'load';
    case 'degraded':
      return 'warn';
    default:
      return 'idle';
  }
}

/**
 * On-chain plane earns the signal line only when it needs attention
 * (degraded or in error). Connecting probes are transient; an open or
 * idle plane renders nothing.
 */
function showOnchainPlane(plane: PlaneTelemetry | undefined | null): boolean {
  if (!plane) return false;
  return plane.state === 'error' || plane.state === 'degraded';
}

function TickPulse(props: {
  inspector: ReturnType<typeof useHudInspector>;
  snap: () => HudSnapshot;
}) {
  const view = () => priceView();
  const now = useNow();
  const fresh = () => {
    const v = view();
    return v.at > 0 && now() - v.at < 2000;
  };
  const dir = () => view().direction;
  const dirColor = () => {
    const d = dir();
    if (d === 'up') return 'text-accent-2';
    if (d === 'down') return 'text-red';
    return 'text-text-faint';
  };
  const priceText = () => formatPrice(view());
  const ageTitle = () => {
    const v = view();
    const p = priceText();
    if (p === '—') return 'Last — waiting for this symbol';
    return v.at > 0 ? `${p} · ${formatTickAge(v.at, now())}` : `${p} · last close`;
  };
  const arm = () => readLiveArm(now());
  return (
    <ChipShell
      id="tick"
      label="Last"
      labelClass="is-word"
      value={priceText()}
      valueClass={`axis-figure tabular-nums text-right flex-shrink-0 ${dirColor()}`}
      shellClass={`axis-hud-chip--last${fresh() ? ' is-fresh' : ''}${
        dir() === 'up' ? ' is-up' : dir() === 'down' ? ' is-down' : ''
      }`}
      metric="last"
      title={ageTitle()}
      state={liveBadgeTone(arm()) === 'live' ? 'ok' : 'idle'}
      inspector={props.inspector}
      snap={props.snap}
      testId="axis-tick-indicator"
    />
  );
}

function LiveBadge(props: {
  inspector: ReturnType<typeof useHudInspector>;
  snap: () => HudSnapshot;
}) {
  const arm = () => readLiveArm();
  const tone = () => liveBadgeTone(arm());
  const label = () => liveBadgeWord(tone());
  const tip = () => liveIndicatorTitle({ ...arm(), startHint: 'Live stream is off' });
  const cls = () => {
    const t = tone();
    if (t === 'live') return 'is-live';
    if (t === 'reconnect') return 'is-reconnect';
    if (t === 'degraded' || t === 'rest') return 'is-degraded';
    if (t === 'offline') return 'is-offline';
    return 'is-idle';
  };
  return (
    <ChipShell
      id="live"
      label={label()}
      labelClass="is-word axis-live-btn-word"
      value=""
      shellClass={`axis-live-btn ${cls()}`}
      metric="live"
      title={tip()}
      inspector={props.inspector}
      snap={props.snap}
      testId="axis-hud-live"
    />
  );
}

/**
 * Stream/source pair mismatch — the one action chip on the signal line.
 * One click re-points the stream plugin at the source's expected stream.
 */
function PairMismatchFix() {
  const warn = createMemo(() => {
    const src = store.source;
    const expected = defaultStreamForSource(src);
    const actual = store.live.streamId || store.activePlugins?.stream;
    if (!actual || actual === expected) return null;
    if (src === 'csv-upload') return null;
    return {
      text: `Stream ${actual} ≠ ${expected} for ${src}`,
      expected,
    };
  });
  return (
    <Show when={warn()}>
      {(w) => (
        <button
          type="button"
          class="axis-status-capsule text-orange max-w-[160px]"
          title={w().text}
          data-testid="axis-hud-pair-fix"
          onClick={() => setActivePlugin('stream', w().expected)}
        >
          <span class="axis-live-dot is-warn" aria-hidden="true" />
          <span class="axis-status-capsule-code">pair</span>
          <span class="axis-status-capsule-val">Fix</span>
        </button>
      )}
    </Show>
  );
}

/**
 * WIRE chip — engine socket + AXB1 binary encoding health. Shows only once a
 * live wire exists (a wire is built lazily on the first stream tick), so
 * venue-only sessions and pyodide runs keep a quiet row. The value names the
 * wire the data actually flows on; the tooltip carries every counter.
 */
function WireChip(props: {
  inspector: ReturnType<typeof useHudInspector>;
  snap: () => HudSnapshot;
}) {
  const now = useNow();
  /** Wire snapshot polled on the clock — the wire is not a Solid store. */
  const view = createMemo(() => {
    const st = streamWireState();
    if (!st) return null;
    void now();
    const input: WireChipInput = {
      ...st.wire,
      open: st.open,
      reconnectAttempts: st.stats?.reconnectAttempts ?? 0,
      lastFrameAt: st.wire.lastFrameAt,
      now: now(),
    };
    return wireChipView(input);
  });
  return (
    <Show when={view()}>
      {(v) => (
        <ChipShell
          id="wire"
          label="wire"
          labelClass="is-word"
          value={v().value}
          state={v().state}
          title={v().title}
          inspector={props.inspector}
          snap={props.snap}
          testId="axis-hud-wire"
        />
      )}
    </Show>
  );
}

/** FPS chip — measured main-thread frame rate; idle (dim) while hidden. */
function FpsChip(props: {
  inspector: ReturnType<typeof useHudInspector>;
  snap: () => HudSnapshot;
}) {
  const [sample, setSample] = createSignal<FpsSample>({ fps: 0, active: false, ring: [] });
  useFps(setSample);
  const view = createMemo(() => fpsChipView(sample().fps, sample().active));
  return (
    <ChipShell
      id="fps"
      label="FPS"
      value={view().value}
      state={view().state}
      title={view().title}
      valueClass="axis-hud-fps-val"
      inspector={props.inspector}
      snap={props.snap}
      testId="axis-hud-fps"
    />
  );
}

/** Status-bar signal line: always-on Live + Last, attention chips only. */
export const ConnectionHud: Component = (): JSX.Element => {
  const snap = useHudSnapshot();
  const inspector = useHudInspector();
  const tel = () => store.telemetry;

  return (
    <div
      class="axis-connection-hud flex items-center gap-1 flex-nowrap min-w-0 flex-shrink-0 overflow-hidden"
      data-testid="axis-connection-hud"
      role="status"
      aria-label="Connection status"
    >
      <LiveBadge inspector={inspector} snap={snap} />
      <TickPulse inspector={inspector} snap={snap} />
      <WireChip inspector={inspector} snap={snap} />
      <FpsChip inspector={inspector} snap={snap} />

      {/* Attention chips — healthy planes render nothing. */}
      <FeedChip inspector={inspector} snap={snap} />
      <Show when={showOnchainPlane(tel()?.onchain)}>
        <Show when={tel()?.onchain}>
          {(o) => (
            <PlaneChip label="Chain" plane={o()} id="onc" inspector={inspector} snap={snap} />
          )}
        </Show>
      </Show>
      <PairMismatchFix />
    </div>
  );
};

/**
 * Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Price ticker marquee — browser contract.
 *
 * The ticker is seeded from localStorage, the Binance REST routes are stubbed,
 * and WebSocket is replaced with a no-op so no spec touches a venue. Quotes
 * are injected through `window.__AXIS_TICKER_QUOTE__`, which exists only when
 * the Playwright build sets `VITE_E2E=1`.
 *
 * Run: `bunx playwright test e2e/price-ticker.spec.ts`
 */
import { test, expect, type Page } from '@playwright/test';
import { seedAxisStore, stubAppNetwork } from './charts';

const SYMBOLS = Array.from({ length: 20 }, (_, i) => `SYM${String(i).padStart(2, '0')}USDT`);

const TICKER = {
  enabled: true,
  symbols: SYMBOLS,
  speed: 1,
  direction: 'left' as const,
  showChange: true,
  itemSpacing: 1.5,
  bandHeight: 22,
  fontSize: 11,
  opacity: 1,
  draggable: true,
  offsetY: 0,
};

/** A no-op socket so the quote mux and any boot socket never reach a venue. */
async function stubWebSocket(page: Page): Promise<void> {
  await page.addInitScript(() => {
    class FakeWS {
      static CONNECTING = 0;
      static OPEN = 1;
      static CLOSING = 2;
      static CLOSED = 3;
      readyState = 0;
      onopen: ((ev: unknown) => void) | null = null;
      onmessage: ((ev: unknown) => void) | null = null;
      onerror: ((ev: unknown) => void) | null = null;
      onclose: ((ev: unknown) => void) | null = null;
      constructor(public url: string) {
        setTimeout(() => {
          this.readyState = 1;
          this.onopen?.({});
        }, 0);
      }
      send(): void {}
      close(): void {
        this.readyState = 3;
        this.onclose?.({ code: 1000, wasClean: true });
      }
      addEventListener(type: string, fn: (ev: unknown) => void): void {
        if (type === 'open') this.onopen = fn;
        if (type === 'message') this.onmessage = fn;
        if (type === 'error') this.onerror = fn;
        if (type === 'close') this.onclose = fn;
      }
      removeEventListener(): void {}
    }
    (window as unknown as { WebSocket: typeof FakeWS }).WebSocket = FakeWS;
  });
}

async function bootTicker(page: Page, symbols: string[] = SYMBOLS, offsetY = 0): Promise<void> {
  await stubAppNetwork(page);
  await stubWebSocket(page);
  await seedAxisStore(page, {
    autoload: false,
    symbol: 'BTCUSDT',
    extras: { ticker: { ...TICKER, symbols, offsetY } },
  });
  await page.goto('/');
  await expect(page.getByTestId('axis-extra-ticker')).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(
    () =>
      typeof (window as { __AXIS_TICKER_QUOTE__?: unknown }).__AXIS_TICKER_QUOTE__ === 'function',
  );
}

/** Wait until the fits measurement has switched the band to the loop. */
async function waitForLoop(page: Page): Promise<void> {
  await expect(page.getByTestId('axis-extra-ticker-pause')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('axis-extra-ticker-set-clone')).toHaveCount(1);
}

/** Change the marquee speed through the real Extra menu slider. */
async function setTickerSpeed(page: Page, speed: number): Promise<void> {
  await page.getByTestId('axis-extra-menu').getByRole('button', { name: 'Extra' }).click();
  const slider = page.getByTestId('axis-extra-ticker-speed');
  await expect(slider).toBeVisible();
  await slider.evaluate((el, value) => {
    const input = el as HTMLInputElement;
    input.value = String(value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, speed);
}

function readTrack(page: Page) {
  return page.locator('.axis-extra-ticker-track').evaluate((el) => {
    const style = getComputedStyle(el);
    const anim = el.getAnimations()[0];
    return {
      x: new DOMMatrix(style.transform).m41,
      currentTime: typeof anim?.currentTime === 'number' ? anim.currentTime : null,
      duration: style.getPropertyValue('--ticker-duration').trim(),
    };
  });
}

test.describe('price ticker geometry', () => {
  test('track is max-content, two equal sets, one-set half, measured duration', async ({
    page,
  }) => {
    await bootTicker(page);
    await waitForLoop(page);
    await page.mouse.move(10, 700);

    const metrics = await page.evaluate(() => {
      const section = document.querySelector('[data-testid="axis-extra-ticker"]') as HTMLElement;
      const viewport = section.querySelector(
        '[data-testid="axis-extra-ticker-viewport"]',
      ) as HTMLElement;
      const track = section.querySelector('.axis-extra-ticker-track') as HTMLElement;
      const sets = [
        section.querySelector('[data-testid="axis-extra-ticker-set"]') as HTMLElement,
        section.querySelector('[data-testid="axis-extra-ticker-set-clone"]') as HTMLElement,
      ];
      let hasMaxContent = false;
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          for (const rule of Array.from(sheet.cssRules)) {
            if (
              rule.cssText.includes('.axis-extra-ticker-track') &&
              rule.cssText.includes('max-content')
            ) {
              hasMaxContent = true;
            }
          }
        } catch {
          /* cross-origin sheet */
        }
      }
      const style = getComputedStyle(track);
      return {
        trackWidth: track.getBoundingClientRect().width,
        setWidths: sets.map((s) => s.getBoundingClientRect().width),
        viewportWidth: viewport.getBoundingClientRect().width,
        duration: style.getPropertyValue('--ticker-duration').trim(),
        animationName: style.animationName,
        animationPlayState: style.animationPlayState,
        hasMaxContent,
      };
    });

    expect(metrics.hasMaxContent).toBe(true);
    expect(metrics.trackWidth).toBeGreaterThan(metrics.viewportWidth);
    expect(metrics.setWidths).toHaveLength(2);
    expect(Math.abs((metrics.setWidths[0] ?? 0) - (metrics.setWidths[1] ?? 0))).toBeLessThanOrEqual(
      1,
    );
    // `translateX(-50%)` must travel exactly one set, not half a viewport.
    expect(Math.abs(metrics.trackWidth / 2 - (metrics.setWidths[0] ?? 0))).toBeLessThanOrEqual(1);
    expect(Number.parseFloat(metrics.duration)).toBeGreaterThanOrEqual(8);
    expect(metrics.animationName).toContain('axis-ticker-scroll');
    expect(metrics.animationPlayState).toBe('running');
  });

  test('the drag offset is reserved margin-top, never an overlay', async ({ page }) => {
    // Persisted 160 is clamped by hydration to the 40px maximum.
    await bootTicker(page, SYMBOLS, 160);
    const boxes = await page.evaluate(() => {
      const section = document.querySelector('[data-testid="axis-extra-ticker"]') as HTMLElement;
      const chart = document.querySelector('[data-axis-chart-host]') as HTMLElement | null;
      return {
        marginTop: getComputedStyle(section).marginTop,
        bandBottom: section.getBoundingClientRect().bottom,
        chartTop: chart?.getBoundingClientRect().top ?? null,
      };
    });
    expect(boxes.marginTop).toBe('40px');
    expect(boxes.chartTop).not.toBeNull();
    expect(boxes.chartTop ?? 0).toBeGreaterThanOrEqual(boxes.bandBottom - 1);
  });
});

test.describe('price ticker per-tick stability', () => {
  test('one tick causes 0 childList mutations and keeps focus and node identity', async ({
    page,
  }) => {
    await bootTicker(page);
    await waitForLoop(page);

    const item = page.getByTestId(`axis-extra-ticker-item-${SYMBOLS[0]}`).first();
    await item.focus();
    // Item focus enters static mode; the clone and pause must leave the DOM.
    await expect(page.getByTestId('axis-extra-ticker-pause')).toHaveCount(0);
    await expect(page.getByTestId('axis-extra-ticker-set-clone')).toHaveCount(0);

    await item.evaluate((el) => {
      (el as HTMLElement & { __axisProbe?: string }).__axisProbe = 'keep';
    });
    await page.evaluate(() => {
      const track = document.querySelector('.axis-extra-ticker-track') as HTMLElement;
      const counts = { childList: 0, characterData: 0, attributes: 0 };
      (window as unknown as { __axisMut?: typeof counts }).__axisMut = counts;
      const obs = new MutationObserver((records) => {
        for (const record of records) counts[record.type as keyof typeof counts] += 1;
      });
      obs.observe(track, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
      });
      (window as unknown as { __axisObs?: MutationObserver }).__axisObs = obs;
    });

    await page.evaluate((symbol) => {
      (
        window as unknown as { __AXIS_TICKER_QUOTE__?: (q: unknown) => void }
      ).__AXIS_TICKER_QUOTE__?.({
        symbol,
        price: 123.45,
        change: 1.24,
      });
    }, SYMBOLS[0]);

    await expect(item.locator('[data-part="price"]')).toHaveText('123.45');
    await expect(item.locator('[data-part="change"]')).toContainText('+1.2%');

    const result = await page.evaluate(() => {
      (window as unknown as { __axisObs?: MutationObserver }).__axisObs?.disconnect();
      const counts = (window as unknown as { __axisMut: Record<string, number> }).__axisMut;
      const active = document.activeElement as HTMLElement | null;
      return {
        childList: counts['childList'] ?? 0,
        characterData: counts['characterData'] ?? 0,
        activeTestId: active?.getAttribute('data-testid') ?? null,
        probe: (active as (HTMLElement & { __axisProbe?: string }) | null)?.__axisProbe ?? null,
      };
    });

    expect(result.childList).toBe(0);
    expect(result.characterData).toBeLessThanOrEqual(2);
    expect(result.activeTestId).toBe(`axis-extra-ticker-item-${SYMBOLS[0]}`);
    expect(result.probe).toBe('keep');
    await expect(item).toBeFocused();
  });
});

test.describe('price ticker NICE polish', () => {
  test('a speed change keeps the travel phase instead of restarting at 0', async ({ page }) => {
    await bootTicker(page);
    await waitForLoop(page);
    await page.mouse.move(10, 700);
    await page.waitForTimeout(2_000);

    const before = await readTrack(page);
    await setTickerSpeed(page, 2);
    await page.waitForTimeout(60);
    const after = await readTrack(page);

    expect(after.duration).not.toBe(before.duration);
    expect(after.currentTime ?? 0).toBeGreaterThan(0);
    // If the loop restarted, x would snap to ~0; allow normal travel drift.
    expect(Math.abs(after.x - before.x)).toBeLessThan(25);
  });

  test('desktop hover pause never shows the touch paused chip', async ({ page }) => {
    await bootTicker(page);
    await waitForLoop(page);
    await page.getByTestId('axis-extra-ticker').hover();
    await page.waitForTimeout(500);
    await expect(page.getByTestId('axis-extra-ticker-paused-chip')).toHaveCount(0);
  });

  test('items have a 1px hairline, first excluded, and it adds no width', async ({ page }) => {
    await bootTicker(page);
    await waitForLoop(page);
    const metrics = await page.evaluate(() => {
      const set = document.querySelector('[data-testid="axis-extra-ticker-set"]') as HTMLElement;
      const items = Array.from(
        set.querySelectorAll<HTMLElement>('[data-testid^="axis-extra-ticker-item-"]'),
      );
      const first = getComputedStyle(items[0] as HTMLElement, '::after');
      const second = getComputedStyle(items[1] as HTMLElement, '::after');
      const pad = Number.parseFloat(getComputedStyle(set).paddingRight) || 0;
      const sum = items.reduce((n, el) => n + el.getBoundingClientRect().width, 0) + pad;
      return {
        firstContent: first.content,
        secondContent: second.content,
        secondWidth: second.width,
        secondPosition: second.position,
        secondBg: second.backgroundColor,
        setWidth: set.getBoundingClientRect().width,
        sum,
      };
    });
    expect(metrics.firstContent).toBe('none');
    expect(metrics.secondContent).not.toBe('none');
    expect(metrics.secondWidth).toBe('1px');
    expect(metrics.secondPosition).toBe('absolute');
    expect(metrics.secondBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(Math.abs(metrics.setWidth - metrics.sum)).toBeLessThanOrEqual(1);
  });
});

test.describe('price ticker reduced motion', () => {
  test('renders one scrollable set with no clone and no pause', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await bootTicker(page);
    const reduced = await page.evaluate(
      () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    expect(reduced).toBe(true);
    await expect(page.getByTestId('axis-extra-ticker-pause')).toHaveCount(0);
    await expect(page.getByTestId('axis-extra-ticker-set-clone')).toHaveCount(0);
    await expect(page.getByTestId('axis-extra-ticker-set')).toHaveCount(1);

    const metrics = await page.evaluate(() => {
      const section = document.querySelector('[data-testid="axis-extra-ticker"]') as HTMLElement;
      const viewport = section.querySelector(
        '[data-testid="axis-extra-ticker-viewport"]',
      ) as HTMLElement;
      const track = section.querySelector('.axis-extra-ticker-track') as HTMLElement;
      const items = Array.from(
        section.querySelectorAll<HTMLElement>('[data-testid^="axis-extra-ticker-item-"]'),
      );
      return {
        staticClass: section.classList.contains('is-static'),
        overflowX: getComputedStyle(viewport).overflowX,
        animationName: getComputedStyle(track).animationName,
        allReachable: items.every((el) => el.tabIndex === 0),
        itemCount: items.length,
      };
    });

    expect(metrics.staticClass).toBe(true);
    expect(metrics.overflowX).toBe('auto');
    expect(metrics.animationName).toBe('none');
    expect(metrics.itemCount).toBe(SYMBOLS.length);
    expect(metrics.allReachable).toBe(true);
  });
});

test.describe('price ticker selection', () => {
  test('clicking a tick selects the chart symbol like a watchlist row', async ({ page }) => {
    await bootTicker(page, ['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);
    await expect(page.getByTestId('axis-extra-ticker-item-ETHUSDT').first()).toBeVisible({
      timeout: 15_000,
    });

    const eth = page.getByTestId('axis-extra-ticker-item-ETHUSDT').first();
    await eth.click();

    await expect(page.locator('#axis-symbol')).toHaveValue('ETHUSDT');
    await expect(eth).toHaveAttribute('aria-current', 'true');
    await expect(page.getByTestId('axis-extra-ticker-item-BTCUSDT').first()).not.toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(await eth.getAttribute('aria-pressed')).toBeNull();
    await expect(page.locator('.axis-extra-tick.is-pinned')).toHaveCount(0);
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const raw = localStorage.getItem('pynescript.axis.v1');
          return raw ? (JSON.parse(raw) as { symbol?: string }).symbol : null;
        }),
      )
      .toBe('ETHUSDT');
  });
});

test.describe('price ticker coarse pointer', () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: true });

  test('pause is 44x44, the band is 44px, and press-and-hold freezes', async ({ page }) => {
    await bootTicker(page);
    await waitForLoop(page);
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);

    const pause = page.getByTestId('axis-extra-ticker-pause');
    const pauseBox = await pause.boundingBox();
    expect(pauseBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(pauseBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    const bandBox = await page.getByTestId('axis-extra-ticker').boundingBox();
    expect(bandBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    await expect(page.locator('.axis-extra-ticker-handle')).toHaveCount(0);

    // Every item in the first set is a 44px tap target, not just pause/band.
    const itemBoxes = await page
      .getByTestId('axis-extra-ticker-set')
      .locator('[data-testid^="axis-extra-ticker-item-"]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(itemBoxes.length).toBe(SYMBOLS.length);
    expect(Math.min(...itemBoxes)).toBeGreaterThanOrEqual(44);

    await page.getByTestId('axis-extra-ticker').dispatchEvent('pointerdown', {
      pointerType: 'touch',
      bubbles: true,
    });
    await expect(page.getByTestId('axis-extra-ticker')).toHaveClass(/is-touch-frozen/);
    const chip = page.getByTestId('axis-extra-ticker-paused-chip');
    await expect(chip).toBeVisible();
    expect(await chip.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    expect(
      await page
        .locator('.axis-extra-ticker-track')
        .evaluate((el) => getComputedStyle(el).animationPlayState),
    ).toBe('paused');

    await page.getByTestId('axis-extra-ticker').dispatchEvent('pointerup', {
      pointerType: 'touch',
      bubbles: true,
    });
    await expect(page.getByTestId('axis-extra-ticker')).not.toHaveClass(/is-touch-frozen/);
    // The confirmation lingers briefly, then leaves without layout shift.
    await expect(chip).toBeVisible();
    await expect(chip).toHaveCount(0, { timeout: 3_000 });
  });
});

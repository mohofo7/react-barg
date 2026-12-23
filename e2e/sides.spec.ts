import { expect, test, type Page } from '@playwright/test';

const dialog = (page: Page) => page.locator('dialog[data-barg-sheet]');
const panel = (page: Page) => page.locator('[data-barg-panel]');
const scroller = (page: Page) => page.locator('dialog[data-barg-sheet] > div:not([data-barg-backdrop])');

const sides = ['top', 'left', 'right'] as const;
type Side = 'bottom' | (typeof sides)[number];

async function openSheet(page: Page, label: string) {
  await page.getByRole('button', { name: label, exact: true }).click();
  await expect(dialog(page)).toHaveAttribute('open', '');
}

/** How far the panel reaches into the screen from its side, as a fraction of the screen. */
const shown = (page: Page, side: Side) =>
  panel(page).evaluate((el, side) => {
    const r = el.getBoundingClientRect();
    return {
      bottom: (innerHeight - r.top) / innerHeight,
      top: r.bottom / innerHeight,
      left: r.right / innerWidth,
      right: (innerWidth - r.left) / innerWidth,
    }[side];
  }, side);

const expectShown = (page: Page, side: Side, fraction: number) =>
  expect.poll(async () => Math.abs((await shown(page, side)) - fraction)).toBeLessThan(0.01);

/** Scrolls to a distance from the closed position, as a fraction of the screen. */
const drag = (page: Page, side: Side, fraction: number) =>
  scroller(page).evaluate(
    (el, [side, f]) => {
      const sign = side === 'top' || side === 'left' ? -1 : 1;
      if (side === 'left' || side === 'right') el.scrollTo({ left: sign * f * innerWidth });
      else el.scrollTo({ top: sign * f * innerHeight });
    },
    [side, fraction] as const,
  );

const idle = (page: Page) =>
  expect.poll(() => scroller(page).evaluate((el) => el.getAnimations().length)).toBe(0);

test.describe.configure({ mode: 'parallel' });
test.beforeEach(({ page }) => page.goto('/'));

for (const side of sides) {
  test(`${side}: sits against its edge, sized to its content, and closes with Escape`, async ({ page }) => {
    await openSheet(page, `Side ${side}`);
    await idle(page);
    const gap = await panel(page).evaluate((el, side) => {
      const r = el.getBoundingClientRect();
      const full = side === 'top' ? r.width === innerWidth : r.height === innerHeight;
      return { full, gap: side === 'right' ? innerWidth - r.right : r[side] };
    }, side);
    expect(gap.full).toBe(true);
    expect(Math.abs(gap.gap)).toBeLessThan(1);
    await expect(page.locator('[data-barg-backdrop]')).toHaveCSS('opacity', '1');
    // Long content scrolls inside the panel.
    expect(await panel(page).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: `Side ${side}`, exact: true })).toBeFocused();
  });

  test(`${side}: slides in from its edge`, async ({ page }) => {
    await page.getByRole('button', { name: `Side ${side} snap`, exact: true }).click();
    const first = await scroller(page).evaluate((el) => {
      const [animation] = el.getAnimations();
      animation!.pause();
      animation!.currentTime = 0;
      const r = el.querySelector('[data-barg-panel]')!.getBoundingClientRect();
      return { top: r.bottom, left: r.right, right: innerWidth - r.left };
    });
    expect(Math.abs(first[side])).toBeLessThan(1);
  });

  test(`${side}: snaps, reports the snap point, and closes when dragged away`, async ({ page }) => {
    await openSheet(page, `Side ${side} snap`);
    await idle(page);
    await expectShown(page, side, 0.4);
    await drag(page, side, 0.8);
    await expectShown(page, side, 0.9);
    await expect(page.getByTestId('snap')).toHaveText('1');
    await drag(page, side, 0);
    await expect(dialog(page)).toHaveCount(0);
  });

  test(`${side}: the arrow keys on the handle point the way the sheet moves`, async ({ page }) => {
    await openSheet(page, `Side ${side} snap`);
    await idle(page);
    const [grow, shrink] = { top: ['Down', 'Up'], left: ['Right', 'Left'], right: ['Left', 'Right'] }[side];
    const handle = page.getByRole('button', { name: 'Resize sheet' });
    await handle.press(`Arrow${grow}`);
    await expectShown(page, side, 0.9);
    await handle.press(`Arrow${shrink}`);
    await expectShown(page, side, 0.4);
  });

  test(`${side}: clicking outside closes it`, async ({ page }) => {
    await openSheet(page, `Side ${side} snap`);
    await idle(page);
    const { width, height } = page.viewportSize()!;
    await page.mouse.click(side === 'left' ? width - 10 : 10, height - 10);
    await expect(dialog(page)).toHaveCount(0);
  });

  test(`${side}: not dismissible, it stops at its first snap point and slides out on close`, async ({ page }) => {
    await openSheet(page, `Side ${side} fixed`);
    await idle(page);
    await expectShown(page, side, 0.5);
    await page.keyboard.press('Escape');
    await drag(page, side, 0);
    await expectShown(page, side, 0.5);
    await drag(page, side, 0.3);
    await expectShown(page, side, 0.8);
    await panel(page).getByRole('button', { name: 'Close' }).click();
    await expect(dialog(page)).toHaveCount(0);
  });

  test(`${side}: a wheel or trackpad scroll away closes it`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse wheel');
    await openSheet(page, `Side ${side} snap`);
    await idle(page);
    const { width, height } = page.viewportSize()!;
    // Over the uncovered part, so a top sheet's own content does not take the scroll.
    await page.mouse.move(side === 'left' ? width - 10 : 10, height - 10);
    const [x, y] = { top: [0, 200], left: [200, 0], right: [-200, 0] }[side] as [number, number];
    for (let i = 0; i < 6; i++) await page.mouse.wheel(x, y);
    await expect(dialog(page)).toHaveCount(0);
  });
}

for (const side of ['left', 'right'] as const) {
  test(`${side}: stays on its side on a right-to-left page and keeps the text direction`, async ({ page }) => {
    await page.evaluate(() => (document.documentElement.dir = 'rtl'));
    await openSheet(page, `Side ${side} snap`);
    await idle(page);
    await expectShown(page, side, 0.4);
    await expect(panel(page)).toHaveCSS('direction', 'rtl');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
  });
}

test('changing side while open keeps the sheet open and its content state', async ({ page }) => {
  await openSheet(page, 'Switch side');
  await idle(page);
  await page.getByLabel('Note').fill('kept');
  for (const side of ['right', 'top', 'left', 'bottom'] as const) {
    await panel(page).getByRole('button', { name: `To ${side}` }).click();
    // Long enough for a stray scroll event to close it.
    await page.waitForTimeout(300);
    await expect(dialog(page)).toHaveAttribute('data-state', 'open');
    if (side === 'bottom') await expectShown(page, side, 0.4);
    else
      await expect
        .poll(() =>
          panel(page).evaluate((el, side) => {
            const r = el.getBoundingClientRect();
            return Math.abs(side === 'right' ? innerWidth - r.right : r[side]);
          }, side),
        )
        .toBeLessThan(1);
    await expect(page.getByLabel('Note')).toHaveValue('kept');
  }
});

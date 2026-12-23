import { expect, test, type Page } from '@playwright/test';

const scroller = (page: Page) => page.locator('dialog[data-barg-sheet] > div:not([data-barg-backdrop])');
const panel = (page: Page) => page.locator('[data-barg-panel]');
const idle = (page: Page) =>
  expect.poll(() => scroller(page).evaluate((el) => el.getAnimations().length)).toBe(0);

async function open(page: Page, label: string) {
  await page.goto('/');
  await page.getByRole('button', { name: label, exact: true }).click();
  await idle(page);
}

/** Clicks a button and records, for each frame, how far the panel reaches into the screen and any gap at its edge. */
const record = (page: Page, name: string, side: string) =>
  page.getByRole('button', { name, exact: true }).evaluate(async (button: HTMLElement, side) => {
    const el = document.querySelector('[data-barg-panel]')!;
    const shown: number[] = [];
    let gap = 0;
    const read = () => {
      const r = el.getBoundingClientRect();
      shown.push({ bottom: innerHeight - r.top, top: r.bottom, left: r.right, right: innerWidth - r.left }[side]!);
      gap = Math.max(gap, { bottom: innerHeight - r.bottom, top: r.top, left: r.left, right: innerWidth - r.right }[side]!);
    };
    read();
    button.click();
    const end = performance.now() + 700;
    while (performance.now() < end) {
      // The size is observed after animation frame callbacks, so look after the frame is done.
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
      read();
    }
    return { shown, gap };
  }, side);

/** The sheet goes from its first to its last size through sizes in between, never past them or back. */
function expectSmooth({ shown, gap }: { shown: number[]; gap: number }, change: number) {
  const [first, last] = [shown[0]!, shown[shown.length - 1]!];
  expect(Math.abs(last - first - change)).toBeLessThan(2);
  const sign = Math.sign(change);
  for (let i = 1; i < shown.length; i++) expect((shown[i]! - shown[i - 1]!) * sign).toBeGreaterThan(-1);
  const between = shown.filter((s) => (s - first) * sign > 5 && (last - s) * sign > 5);
  expect(new Set(between).size).toBeGreaterThan(3);
  expect(gap).toBeLessThan(1.5);
}

for (const side of ['bottom', 'top', 'left', 'right']) {
  test(`${side}: the sheet grows and shrinks smoothly with its content`, async ({ page }) => {
    await open(page, `Resizes, ${side}`);
    expectSmooth(await record(page, 'More', side), 120);
    expectSmooth(await record(page, 'Less', side), -120);
    await expect(page.getByRole('dialog')).toBeVisible();
  });
}

test('changes during a change end at the right size', async ({ page }) => {
  await open(page, 'Resizes, bottom');
  const before = (await panel(page).boundingBox())!.height;
  for (const name of ['More', 'More', 'Less', 'More', 'Less']) {
    await page.getByRole('button', { name, exact: true }).evaluate((el: HTMLElement) => el.click());
    await page.waitForTimeout(80);
  }
  await expect.poll(async () => Math.round((await panel(page).boundingBox())!.height - before)).toBe(120);
  await idle(page);
  const box = (await panel(page).boundingBox())!;
  expect(Math.abs(box.y + box.height - (await page.evaluate(() => innerHeight)))).toBeLessThan(1.5);
});

test('a size change does not animate with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'Resizes, bottom');
  const { shown } = await record(page, 'More', 'bottom');
  expect(new Set(shown.map(Math.round)).size).toBe(2);
});

test('a height transition from the page is left alone', async ({ page }) => {
  await open(page, 'Resizes, bottom');
  await panel(page).evaluate((el) => {
    el.querySelector<HTMLElement>('[data-testid=filler]')!.style.transition = 'height 300ms linear';
  });
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.waitForTimeout(100);
  expect(await scroller(page).evaluate((el) => el.getAnimations().length)).toBe(0);
});

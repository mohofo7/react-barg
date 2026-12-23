import { expect, test, type Page } from '@playwright/test';

test.skip(({ isMobile }) => !isMobile, 'touch');

/** Real touch input from a point on the edge, moving by a distance in steps. */
async function swipe(page: Page, x: number, y: number, dx: number, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 8; i++)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** Per side: a start on its edge, and the direction into the screen. */
const from = {
  bottom: (w: number, h: number) => [w / 2, h - 5, 0, -1],
  top: (w: number, _: number) => [w / 2, 5, 0, 1],
  left: (_: number, h: number) => [5, h / 2, 1, 0],
  right: (w: number, h: number) => [w - 5, h / 2, -1, 0],
} as const;

for (const side of ['bottom', 'top', 'left', 'right'] as const) {
  test(`${side}: a swipe from the edge opens the sheet, and other moves do not`, async ({ page }) => {
    await page.goto(`/?swipe=${side}`);
    const { width, height } = page.viewportSize()!;
    const [x, y, dx, dy] = from[side](width, height) as [number, number, number, number];
    const sheet = page.getByRole('dialog', { name: 'Swiped' });
    // A tap's jitter, a scroll along the edge, and a swipe that starts away from the edge.
    await swipe(page, x, y, dx * 8, dy * 8);
    await swipe(page, x, y, dy * 100 + dx * 30, dx * 100 + dy * 30);
    await swipe(page, x + dx * 60, y + dy * 60, dx * 100, dy * 100);
    await page.waitForTimeout(100);
    await expect(sheet).toHaveCount(0);
    await swipe(page, x, y, dx * 100, dy * 100);
    await expect(sheet).toBeVisible();
    await expect(page.getByTestId('swipe-reason')).toHaveText('swipe');
    // The same touch must not close or move it again.
    await page.waitForTimeout(500);
    await expect(sheet).toBeVisible();
  });
}

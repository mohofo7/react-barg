import { expect, test, type Page } from '@playwright/test';

const dialog = (page: Page) => page.locator('dialog[data-barg-sheet]');
const panel = (page: Page) => page.locator('[data-barg-panel]');
const scroller = (page: Page) => page.locator('dialog[data-barg-sheet] > div:not([data-barg-backdrop])');

async function openSheet(page: Page, label: string) {
  await page.goto('/');
  await page.getByRole('button', { name: label, exact: true }).click();
  await expect(dialog(page)).toHaveAttribute('open', '');
}

const panelTop = (page: Page) => panel(page).evaluate((el) => el.getBoundingClientRect().top);
const viewportHeight = (page: Page) => page.evaluate(() => innerHeight);

async function settled(page: Page) {
  let last = -1;
  await expect
    .poll(async () => {
      const top = await panelTop(page).catch(() => -2);
      const same = top === last;
      last = top;
      return same;
    }, { intervals: [150] })
    .toBe(true);
}

test('opens to content height and closes with Escape', async ({ page }) => {
  await openSheet(page, 'Content height');
  await settled(page);
  const box = await panel(page).boundingBox();
  expect(Math.abs(box!.y + box!.height - (await viewportHeight(page)))).toBeLessThan(2);
  await expect(page.locator('[data-barg-backdrop]')).toHaveCSS('opacity', '1');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Content height', exact: true })).toBeFocused();
});

test('opens at the first snap point', async ({ page }) => {
  await openSheet(page, 'Snap points');
  await settled(page);
  const vh = await viewportHeight(page);
  expect(Math.abs(await panelTop(page) - vh * 0.6)).toBeLessThan(2);
});

test('scrolling down to the bottom closes the sheet', async ({ page }) => {
  await openSheet(page, 'Snap points');
  await settled(page);
  await scroller(page).evaluate((el) => el.scrollTo({ top: 0 }));
  await expect(dialog(page)).toHaveCount(0);
});

test('a release between snap points rests on one of them', async ({ page }) => {
  await openSheet(page, 'Snap points');
  await settled(page);
  const vh = await viewportHeight(page);
  await scroller(page).evaluate((el, top) => el.scrollTo({ top }), vh * 0.8);
  await settled(page);
  expect(Math.abs(await panelTop(page) - vh * 0.1)).toBeLessThan(2);
});

test('clicking the backdrop closes the sheet', async ({ page }) => {
  await openSheet(page, 'Snap points');
  await settled(page);
  await page.mouse.click(10, 10);
  await expect(dialog(page)).toHaveCount(0);
});

test('a non-dismissible sheet ignores Escape and springs back', async ({ page }) => {
  await openSheet(page, 'Not dismissible');
  await settled(page);
  await page.keyboard.press('Escape');
  await page.mouse.click(10, 10);
  await expect(dialog(page)).toHaveAttribute('open', '');
  await scroller(page).evaluate((el) => el.scrollTo({ top: 0 }));
  await settled(page);
  expect(Math.abs(await panelTop(page) - (await viewportHeight(page)) * 0.5)).toBeLessThan(2);
});

test('a non-modal sheet leaves the page usable', async ({ page }) => {
  await openSheet(page, 'Non-modal');
  await settled(page);
  await expect(page.locator('[data-barg-backdrop]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Content height', exact: true }).click();
  await expect(dialog(page)).toHaveCount(2);
});

test('focus moves into a modal sheet', async ({ page }) => {
  await openSheet(page, 'Snap points');
  expect(await dialog(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
});

test('a wheel scroll down over the panel closes the sheet', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse wheel');
  await openSheet(page, 'Snap points');
  await settled(page);
  const vh = await viewportHeight(page);
  // Real input through scroll chaining: the panel is at its top, so the wheel moves the sheet.
  await page.mouse.move(100, vh * 0.8);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -200);
  await expect(dialog(page)).toHaveCount(0);
});

test('the trigger reports its state and the title names the sheet', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Snap points', exact: true });
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  const sheet = page.getByRole('dialog', { name: 'Snap points' });
  await expect(sheet).toHaveAccessibleDescription('Drag down, press Escape or tap outside to close.');
  await expect(sheet).toHaveAttribute('data-state', 'open');
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(dialog(page)).toHaveCount(0);
});

test('the handle moves between snap points by click and keyboard', async ({ page }) => {
  await openSheet(page, 'Snap points');
  await settled(page);
  const vh = await viewportHeight(page);
  const handle = page.getByRole('button', { name: 'Resize sheet' });
  await handle.click();
  await settled(page);
  expect(Math.abs(await panelTop(page) - vh * 0.1)).toBeLessThan(2);
  await expect(panel(page)).toHaveAttribute('data-snap', '1');
  await expect(page.getByTestId('snap')).toHaveText('1');
  await handle.press('ArrowDown');
  await settled(page);
  expect(Math.abs(await panelTop(page) - vh * 0.6)).toBeLessThan(2);
  await expect(page.getByTestId('snap')).toHaveText('0');
});

test('dragging to another snap point reports it', async ({ page }) => {
  await openSheet(page, 'Snap points');
  await settled(page);
  const vh = await viewportHeight(page);
  await scroller(page).evaluate((el, top) => el.scrollTo({ top }), vh * 0.9);
  await settled(page);
  await expect(page.getByTestId('snap')).toHaveText('1');
});

test('a controlled sheet follows activeSnap', async ({ page }) => {
  await openSheet(page, 'Controlled');
  await settled(page);
  const vh = await viewportHeight(page);
  expect(Math.abs(await panelTop(page) - vh * 0.4)).toBeLessThan(2);
  await page.getByRole('button', { name: 'Expand' }).click();
  await settled(page);
  expect(Math.abs(await panelTop(page) - vh * 0.1)).toBeLessThan(2);
});

test('opening slides the sheet up from below, already at its snap point', async ({ page }) => {
  await openSheet(page, 'Snap points');
  const vh = await viewportHeight(page);
  const state = await scroller(page).evaluate((el) => ({
    scrollTop: el.scrollTop,
    animations: el.getAnimations().length,
  }));
  expect(Math.abs(state.scrollTop - vh * 0.4)).toBeLessThan(2);
  expect(state.animations).toBe(1);
  await settled(page);
  expect(Math.abs(await panelTop(page) - vh * 0.6)).toBeLessThan(2);
});

test('reopening starts at the first snap point, not where it was closed', async ({ page }) => {
  await openSheet(page, 'Snap points');
  await settled(page);
  await page.getByRole('button', { name: 'Resize sheet' }).click();
  await settled(page);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Snap points', exact: true }).click();
  const vh = await viewportHeight(page);
  const top = await scroller(page).evaluate((el) => el.scrollTop);
  expect(Math.abs(top - vh * 0.4)).toBeLessThan(2);
});

test('past the top snap point, scrolling goes on into the content and stays there', async ({ page }) => {
  await openSheet(page, 'Snap points');
  await settled(page);
  await page.getByRole('button', { name: 'Resize sheet' }).click();
  await settled(page);
  const vh = await viewportHeight(page);
  await scroller(page).evaluate((el, top) => el.scrollTo({ top }), vh * 0.9 + 200);
  await settled(page);
  expect(Math.abs(await panelTop(page) - (vh * 0.1 - 200))).toBeLessThan(2);
  await expect(panel(page)).toHaveCSS('overflow-y', 'visible');
  // Far past one screen, snapping is off so nothing can pull the sheet back.
  await scroller(page).evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await settled(page);
  await expect(scroller(page)).toHaveCSS('scroll-snap-type', 'none');
  const atEnd = await scroller(page).evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
  expect(atEnd).toBeLessThan(2);
});

test('a sheet that is not dismissible cannot be dragged below its snap point', async ({ page }) => {
  await openSheet(page, 'Not dismissible');
  await settled(page);
  expect(await scroller(page).evaluate((el) => el.scrollTop)).toBe(0);
  await expect(page.locator('[data-barg-backdrop]')).toHaveCSS('opacity', '1');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(dialog(page)).toHaveCount(0);
});

test('opening focuses the dialog itself, so nothing scrolls a button into view', async ({ page }) => {
  await openSheet(page, 'Snap points');
  await expect(dialog(page)).toBeFocused();
  await page.keyboard.press('Tab');
  expect(await dialog(page).evaluate((el) => el.contains(document.activeElement) && el !== document.activeElement)).toBe(true);
});

test('initialFocus picks the focused element without moving the sheet off its snap point', async ({ page }) => {
  await openSheet(page, 'Initial focus');
  await expect(page.getByRole('textbox', { name: 'Search' })).toBeFocused();
  await settled(page);
  expect(Math.abs(await panelTop(page) - (await viewportHeight(page)) * 0.5)).toBeLessThan(2);
  // Closing and opening again focuses it again.
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Initial focus', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Search' })).toBeFocused();
});

test('wide content does not make the sheet wider than the screen', async ({ page }) => {
  await openSheet(page, 'Snap points');
  const width = await panel(page).evaluate((el) => {
    const wide = document.createElement('pre');
    wide.textContent = 'x'.repeat(400);
    wide.style.overflowX = 'auto';
    el.append(wide);
    return el.getBoundingClientRect().width;
  });
  expect(width).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
});

test('a sheet that is not dismissible stays open when Escape is pressed repeatedly', async ({ page }) => {
  await openSheet(page, 'Side top fixed');
  await settled(page);
  await page.getByRole('button', { name: 'Resize sheet' }).click();
  await settled(page);
  const before = await panel(page).boundingBox();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  await expect(dialog(page)).toBeVisible();
  expect(await panel(page).boundingBox()).toEqual(before);
});

test('a scroll that ends just as the handle is pressed does not undo the press', async ({ page }) => {
  await openSheet(page, 'Snap points');
  await settled(page);
  const handle = page.getByRole('button', { name: 'Resize sheet' });
  await handle.press('ArrowUp');
  await settled(page);
  // The previous scroll's end can arrive after the press but before the next scroll starts.
  // Hold back the next frame, as a busy page would, to land in that gap every time.
  await handle.evaluate(async (el) => {
    const { requestAnimationFrame } = window;
    window.requestAnimationFrame = (run) => window.setTimeout(run, 100, 0);
    window.cancelAnimationFrame = clearTimeout;
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await new Promise((done) => setTimeout(done, 20));
    el.closest('dialog')!.querySelector(':scope > div:not([data-barg-backdrop])')!.dispatchEvent(new Event('scrollend'));
    window.requestAnimationFrame = requestAnimationFrame;
    await new Promise((done) => setTimeout(done, 200));
  });
  await settled(page);
  expect(Math.abs(await panelTop(page) - (await viewportHeight(page)) * 0.6)).toBeLessThan(2);
});

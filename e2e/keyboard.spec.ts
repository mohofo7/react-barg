import { expect, test, type Page } from '@playwright/test';

const scroller = (page: Page) => page.locator('dialog[data-barg-sheet] > div:not([data-barg-backdrop])');
const panel = (page: Page) => page.locator('[data-barg-panel]');
const idle = (page: Page) =>
  expect.poll(() => scroller(page).evaluate((el) => el.getAnimations().length)).toBe(0);

/** Headless Chromium has no on-screen keyboard: report the visual viewport one would leave. */
const keyboard = (page: Page, height: number, offsetTop = 0) =>
  page.evaluate(
    ([height, offsetTop]) => {
      const define = (key: string, value: number) =>
        Object.defineProperty(visualViewport, key, { value, configurable: true });
      define('height', innerHeight - height!);
      define('offsetTop', offsetTop!);
      visualViewport!.dispatchEvent(new Event('resize'));
    },
    [height, offsetTop],
  );

async function openForm(page: Page, label: string) {
  await page.goto('/');
  await page.getByRole('button', { name: label, exact: true }).click();
  await idle(page);
}

/** Polls until the element lies between two heights on screen. */
const expectWithin = (page: Page, name: string, role: 'textbox' | 'button', top: number, bottom: number) =>
  expect
    .poll(async () => {
      const r = (await page.getByRole(role, { name, exact: true }).boundingBox())!;
      return r.y >= top - 1 && r.y + r.height <= bottom + 1;
    })
    .toBe(true);

for (const label of ['Form', 'Form with snap points', 'Form on the right']) {
  test(`${label}: the focused field and the buttons stay above the keyboard`, async ({ page }) => {
    await openForm(page, label);
    const vh = await page.evaluate(() => innerHeight);
    const before = await panel(page).boundingBox();
    const field = page.getByRole('textbox', { name: 'Field 10' });
    await field.evaluate((el) => el.focus({ preventScroll: true }));
    await keyboard(page, vh * 0.5);
    await expectWithin(page, 'Field 10', 'textbox', 0, vh * 0.5);
    await expectWithin(page, 'Save', 'button', 0, vh * 0.5);
    // The buttons must not cover the field.
    const save = await page.getByRole('button', { name: 'Save' }).boundingBox();
    await expectWithin(page, 'Field 10', 'textbox', 0, save!.y);

    await keyboard(page, 0);
    if (label !== 'Form with snap points') await expect.poll(() => panel(page).boundingBox()).toEqual(before);
    // It went up to its top snap point to show the field.
    else await expect(panel(page)).toHaveAttribute('data-snap', '1');
    await expect(page.getByRole('dialog')).toBeVisible();
  });
}

test('the sheet follows a page that the browser has moved up for the keyboard', async ({ page }) => {
  await openForm(page, 'Form');
  const vh = await page.evaluate(() => innerHeight);
  await page.getByRole('textbox', { name: 'Field 1', exact: true }).focus();
  await keyboard(page, vh * 0.5, vh * 0.3);
  await expectWithin(page, 'Save', 'button', vh * 0.3, vh * 0.8);
  await expectWithin(page, 'Field 1', 'textbox', vh * 0.3, vh * 0.8);
});

test('a visible field does not move the sheet off its snap point', async ({ page }) => {
  await openForm(page, 'Form with snap points');
  const vh = await page.evaluate(() => innerHeight);
  await page.getByRole('textbox', { name: 'Field 1', exact: true }).focus();
  await keyboard(page, vh * 0.3);
  await expect.poll(async () => Math.round((await panel(page).boundingBox())!.y / vh * 100)).toBe(42);
  await expect(panel(page)).toHaveAttribute('data-snap', '0');
});

test('small changes of the visual viewport leave the sheet alone', async ({ page }) => {
  await openForm(page, 'Form');
  const before = await panel(page).boundingBox();
  await page.getByRole('textbox', { name: 'Field 1', exact: true }).focus();
  await keyboard(page, 50);
  expect(await panel(page).boundingBox()).toEqual(before);
});

test('moving to a field further down brings it above the keyboard', async ({ page }) => {
  await openForm(page, 'Form with snap points');
  const vh = await page.evaluate(() => innerHeight);
  await page.getByRole('textbox', { name: 'Field 1', exact: true }).focus();
  await keyboard(page, vh * 0.5);
  await page.getByRole('textbox', { name: 'Field 12' }).evaluate((el) => el.focus({ preventScroll: true }));
  await expectWithin(page, 'Field 12', 'textbox', 0, vh * 0.5);
});

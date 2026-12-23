import { expect, test, type Page } from '@playwright/test';

const dialog = (page: Page) => page.locator('dialog[data-barg-sheet]');
const panel = (page: Page) => page.locator('[data-barg-panel]');
const scroller = (page: Page) => page.locator('dialog[data-barg-sheet] > div:not([data-barg-backdrop])');
const idle = (page: Page) =>
  expect.poll(() => scroller(page).evaluate((el) => el.getAnimations().length)).toBe(0);

for (const label of ['Stays open', 'Stays open, content size', 'Stays open, left']) {
  test(`${label}: a sheet dragged away comes back when the app keeps it open`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: label, exact: true }).click();
    await idle(page);
    const before = await panel(page).boundingBox();
    // Twice: the sheet must ask again on a second drag.
    for (const requests of ['1', '2']) {
      await scroller(page).evaluate((el) => el.scrollTo({ top: 0, left: 0 }));
      await expect(page.getByTestId('requests')).toHaveText(requests);
      await expect.poll(() => panel(page).boundingBox()).toEqual(before);
      // Let the way back settle: it must not count as another request.
      await page.waitForTimeout(300);
      await expect(page.getByTestId('requests')).toHaveText(requests);
    }
    await page.getByRole('button', { name: 'Discard' }).click();
    await expect(dialog(page)).toHaveCount(0);
  });
}

test('pressing Escape repeatedly does not hide a sheet the app keeps open', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Stays open', exact: true }).click();
  await idle(page);
  const before = await panel(page).boundingBox();
  for (let i = 1; i <= 3; i++) {
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('requests')).toHaveText(String(i));
  }
  await expect(dialog(page)).toBeVisible();
  expect(await panel(page).boundingBox()).toEqual(before);
});

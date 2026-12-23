import { expect, test, type Page } from '@playwright/test';

const scroller = (page: Page) => page.locator('dialog[data-barg-sheet] > div:not([data-barg-backdrop])').last();
const idle = (page: Page) =>
  expect.poll(() => scroller(page).evaluate((el) => el.getAnimations().length)).toBe(0);

const actions: Record<string, (page: Page) => Promise<unknown>> = {
  drag: (page) => scroller(page).evaluate((el) => el.scrollTo({ top: 0 })),
  escape: (page) => page.keyboard.press('Escape'),
  backdrop: (page) => page.mouse.click(10, 10),
  close: (page) => page.getByRole('button', { name: 'Done' }).click(),
};

for (const [reason, act] of Object.entries(actions)) {
  test(`onOpenChange reports ${reason}`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Reasons', exact: true }).click();
    await expect(page.getByTestId('reasons')).toHaveText('trigger');
    await idle(page);
    await act(page);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByTestId('reasons')).toHaveText(`trigger ${reason}`);
  });
}

test('repeated Escape is reported as Escape when the app keeps the sheet open', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Stays open', exact: true }).click();
  await idle(page);
  for (let i = 1; i <= 3; i++) {
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('requests')).toHaveText(String(i));
    await expect(page.getByTestId('reason')).toHaveText('escape');
  }
});

test('a form that closes the dialog is reported as close', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reasons', exact: true }).click();
  await idle(page);
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('reasons')).toHaveText('trigger close');
});

test('a sheet closed along with its parent reports parent', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reasons', exact: true }).click();
  await idle(page);
  await page.getByRole('button', { name: 'Open inner' }).click();
  await idle(page);
  await page.getByRole('button', { name: 'Close outer' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('inner-reasons')).toHaveText('trigger parent');
});

import { expect, test, type Page } from '@playwright/test';

const scroller = (page: Page) => page.locator('dialog[data-barg-sheet] > div:not([data-barg-backdrop])');
const progress = (page: Page) =>
  page.locator('#page').evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--barg-page-progress') || 0));

const open = async (page: Page, label: string) => {
  await page.goto('/');
  await page.getByRole('button', { name: label, exact: true }).click();
};

for (const label of ['Page effect', 'Page effect, not dismissible']) {
  test(`${label}: the page moves along as the sheet opens and closes`, async ({ page }) => {
    await page.goto('/');
    // Collects the progress of every frame.
    await page.evaluate(() => {
      const seen: number[] = ((window as any).seen = []);
      const el = document.getElementById('page')!;
      const read = () => {
        seen.push(Number(getComputedStyle(el).getPropertyValue('--barg-page-progress') || 0));
        requestAnimationFrame(read);
      };
      read();
    });
    const between = () => page.evaluate(() => (window as any).seen.splice(0).filter((p: number) => p > 0.02 && p < 0.98).length);
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect.poll(() => progress(page)).toBe(1);
    expect(await between()).toBeGreaterThan(2);
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await between()).toBeGreaterThan(2);
    expect(await progress(page)).toBe(0);
    await expect(page.locator('#page')).toHaveAttribute('style', '');
  });
}

test('the page follows a drag', async ({ page }) => {
  await open(page, 'Page effect');
  await expect.poll(() => progress(page)).toBe(1);
  // Snapping would finish the drag at once.
  await scroller(page).evaluate((el) => {
    el.style.scrollSnapType = 'none';
    el.scrollTo({ top: innerHeight * 0.2 });
  });
  await expect.poll(async () => Math.abs((await progress(page)) - 0.5)).toBeLessThan(0.02);
});

test('the page scales around what is on screen, however far it is scrolled', async ({ page }) => {
  await page.goto('/');
  const scrolled = await page.evaluate(() => (scrollTo(0, 1e6), scrollY));
  expect(scrolled).toBeGreaterThan(400);
  await page.getByRole('button', { name: 'Page effect', exact: true }).evaluate((el: HTMLElement) => el.click());
  await expect.poll(() => progress(page)).toBe(1);
  const origin = await page.locator('#page').evaluate((el) => parseFloat(getComputedStyle(el).transformOrigin.split(' ')[1]!));
  expect(Math.abs(origin - (scrolled + (await page.evaluate(() => innerHeight / 2))))).toBeLessThan(40);
});

test('removing an open sheet resets the page', async ({ page }) => {
  await open(page, 'Page effect');
  await expect.poll(() => progress(page)).toBe(1);
  await page.getByRole('button', { name: 'Unmount' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await progress(page)).toBe(0);
});

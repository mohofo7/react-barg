import { expect, test, type Page } from '@playwright/test';

const first = (page: Page) => page.getByRole('dialog', { name: 'First', includeHidden: true });
const second = (page: Page) => page.getByRole('dialog', { name: 'Second', includeHidden: true });

// The scrollers have finished sliding in.
const still = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);

async function openBoth(page: Page, label: string) {
  await page.goto('/');
  await page.getByRole('button', { name: label, exact: true }).click();
  await still(page);
  await page.getByRole('button', { name: 'Open second' }).click();
  await expect(second(page)).toBeVisible();
  await still(page);
}

for (const label of ['Stacked', 'Stacked in a portal', 'Stacked non-modal', 'Stacked modal on non-modal', 'Stacked on a side sheet', 'Stacked side sheets']) {
  test(`${label}: Escape closes one sheet at a time and gives focus back`, async ({ page }) => {
    await openBoth(page, label);
    await page.keyboard.press('Escape');
    await expect(second(page)).toHaveCount(0);
    await expect(first(page)).toHaveAttribute('data-state', 'open');
    await expect(page.getByRole('button', { name: 'Open second' })).toBeFocused();
    // No click in between: Chrome then closes a modal dialog without a `cancel` event.
    await page.keyboard.press('Escape');
    await expect(first(page)).toHaveCount(0);
    const trigger = page.getByRole('button', { name: label, exact: true });
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  test(`${label}: closing the first sheet closes both and gives focus back`, async ({ page }) => {
    await openBoth(page, label);
    // Read the state in the page, before the short closing animation is over.
    const state = await page.getByRole('button', { name: 'Close all' }).evaluate(async (button: HTMLElement) => {
      const dialog = button.closest('dialog')!;
      button.click();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      return dialog.dataset.state;
    });
    expect(state).toBe('closed');
    await expect(page.locator('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: label, exact: true })).toBeFocused();
    // The second sheet does not come back with the first.
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(first(page)).toBeVisible();
    await expect(second(page)).toHaveCount(0);
  });
}

for (const label of ['Stacked', 'Stacked in a portal', 'Stacked modal on non-modal', 'Stacked on a side sheet', 'Stacked side sheets']) {
  test(`${label}: the backdrop closes only the second sheet`, async ({ page }) => {
    await openBoth(page, label);
    await page.mouse.click(10, 10);
    await expect(second(page)).toHaveCount(0);
    await still(page);
    await expect(first(page)).toHaveAttribute('data-state', 'open');
  });
}

test('the first sheet does not block a drag up on the second', async ({ page }) => {
  await openBoth(page, 'Stacked');
  const blocked = await second(page).evaluate((dialog) => {
    const target = dialog.querySelector('h2')!;
    const touch = (type: string, clientY: number) => {
      const touches = [new Touch({ identifier: 1, target, clientY })];
      const event = new TouchEvent(type, { touches, bubbles: true, cancelable: true });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    };
    touch('touchstart', 500);
    return touch('touchmove', 400);
  });
  expect(blocked).toBe(false);
});

test('dragging the second sheet away leaves the side sheet under it open and in place', async ({ page }) => {
  await openBoth(page, 'Stacked on a side sheet');
  const left = () => first(page).locator('[data-barg-panel]').first().evaluate((el) => el.getBoundingClientRect().left);
  const before = await left();
  await second(page).locator(':scope > div:not([data-barg-backdrop])').evaluate((el) => el.scrollTo({ top: 0 }));
  await expect(second(page)).toHaveCount(0);
  await expect(first(page)).toHaveAttribute('data-state', 'open');
  expect(await left()).toBe(before);
});

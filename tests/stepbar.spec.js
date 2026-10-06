const { test, expect } = require('@playwright/test');
const { fresh, step } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fresh(page);
});

const lit = (page) => page.locator('#sbleds rect').evaluateAll(
  (rs) => rs.map((r) => (r.classList.contains('on') ? 1 : 0)).join(''));

async function centre(locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center' }));
}

test('the bar shows the step number on eight LEDs', async ({ page }) => {
  await centre(step(page, 'setup', 3));
  await expect(page.locator('#sbtitle')).toHaveText('Copy the System Builder');
  await expect(page.locator('#sbleds rect')).toHaveCount(8);
  await expect.poll(() => lit(page)).toBe('00000011');

  await centre(step(page, 'lab', 2));
  await expect(page.locator('#sbtitle')).toHaveText('Add the design');
  await expect.poll(() => lit(page)).toBe('00000111');
});

test('all eight light up when every step is done', async ({ page }) => {
  for (const box of await page.locator('.done-toggle input').all()) await box.check();
  await centre(step(page, 'lab', 4));
  await expect.poll(() => lit(page)).toBe('11111111');
  await expect(page.locator('#sbbtn')).toHaveText('All 13 done');
  await expect(page.locator('#sbbtn')).toBeDisabled();
});

test('done steps turn green', async ({ page }) => {
  await step(page, 'setup', 1).locator('.done-toggle input').check();
  const bg = await step(page, 'setup', 1).locator('.led').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe('rgb(21, 128, 61)');
});

test('no seven-segment readout is left', async ({ page }) => {
  await expect(page.locator('#sbhex')).toHaveCount(0);
});

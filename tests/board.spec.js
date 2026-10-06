const { test, expect } = require('@playwright/test');
const { fresh } = require('./helpers');

test.beforeEach(async ({ page }) => fresh(page));

test('board section shows the DE25-Nano photo', async ({ page }) => {
  const img = page.locator('#board figure.board img');
  await expect(img).toHaveAttribute('src', 'img/board.jpg');
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth)).toBe(1363);
  await expect(page.locator('#board figcaption')).toContainText('Figure 2-1');
});

test('board facts cover chip, I/O, power, programming and status LEDs', async ({ page }) => {
  const facts = page.locator('#board .facts');
  await expect(facts.locator('dt')).toHaveText(
    ['FPGA', 'Inputs', 'Outputs', 'Programming', 'Power', 'Status LEDs', 'Config switch']);
  for (const s of ['A5EB013BB23BE4SR1', '4 slide switches', '2 push-buttons', '8 green LEDs',
                   'J2', 'J11', 'LED11', 'LED10', 'SW5']) {
    await expect(facts).toContainText(s);
  }
});

test('folders card speaks Quartus Pro and the LED counter', async ({ page }) => {
  await expect(page.locator('.field .tip').first()).toContainText('25.1.1');
  await expect(page.locator('#pflag')).toContainText('C:\\fpga\\led_counter');
});

const { test, expect } = require('@playwright/test');
const { fresh } = require('./helpers');

test.beforeEach(async ({ page }) => fresh(page));

test('help covers the things that go wrong', async ({ page }) => {
  await expect(page.locator('#help summary')).toHaveText([
    'Windows does not recognise the board',
    'The Programmer cannot see the board',
    'Quartus asks for a licence',
    'Compilation fails',
    'My design disappears when I unplug the board',
    'I do not know where Quartus is installed',
    'The Linux terminal stays blank',
    'I need to re-write the microSD card',
  ]);
});

test('driver path follows the Quartus folder', async ({ page }) => {
  const driver = page.locator('#help .path code').first();
  await expect(driver).toHaveText('C:\\altera_pro\\25.1.1\\quartus\\drivers');
  await page.locator('#qdir').fill('D:\\q\\25.1.1\\quartus\\bin64');
  await expect(driver).toHaveText('D:\\q\\25.1.1\\quartus\\drivers');
});

test('licence and flash answers carry the specifics', async ({ page }) => {
  await expect(page.locator('#help details').nth(2)).toContainText('SW-AGILEX-5E');
  await expect(page.locator('#help details').nth(4)).toContainText('.jic');
  await expect(page.locator('#help details').nth(4)).toContainText('Linux');
  await expect(page.locator('#help details').nth(6)).toContainText('flash_program.bat');
  await expect(page.locator('#help details').nth(7)).toContainText('Rufus');
});

test('a summary opens its answer', async ({ page }) => {
  const d = page.locator('#help details').nth(1);
  await d.locator('summary').click();
  await expect(d).toHaveAttribute('open', '');
  await expect(d.locator('li').first()).toBeVisible();
});

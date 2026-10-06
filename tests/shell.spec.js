const { test, expect } = require('@playwright/test');
const { KEY, fresh } = require('./helpers');

test.beforeEach(async ({ page }) => fresh(page));

test('identifies itself as the DE25-Nano guide', async ({ page }) => {
  await expect(page).toHaveTitle('DE25-Nano Guide');
  await expect(page.locator('h1')).toHaveText('DE25-Nano Guide');
  await expect(page.locator('.lede')).toContainText('Quartus Prime Pro 25.1.1');
  await expect(page.locator('.brand')).toContainText('DE25-Nano');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /DE25-Nano/);
});

test('download button points at the local setup zip', async ({ page }) => {
  await expect(page.locator('a.download')).toHaveAttribute('href', 'downloads/DE25_Nano_Setup.zip');
  await expect(page.locator('.download-note')).toContainText('System Builder');
});

test('loads no analytics', async ({ page }) => {
  const hosts = [];
  page.on('request', (r) => hosts.push(new URL(r.url()).hostname));
  await page.reload();
  await page.waitForLoadState('networkidle');
  expect(hosts.filter((h) => /cloudflareinsights|workers\.dev/.test(h))).toEqual([]);
  await expect(page.locator('#visit-notice')).toHaveCount(0);
});

test('folders card defaults to Quartus Pro and the LED counter', async ({ page }) => {
  await expect(page.locator('#qdir')).toHaveValue('C:\\altera_pro\\25.1.1');
  await expect(page.locator('#pdir')).toHaveValue('C:\\fpga\\led_counter');
  await expect(page.locator('#pname')).toHaveValue('led_counter');
});

test('stores progress under its own key only', async ({ page }) => {
  await page.locator('.steps[data-phase="setup"] .done-toggle input').first().check();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([KEY]);
});

test('footer credits the DE25-Nano manuals', async ({ page }) => {
  await expect(page.locator('footer')).toContainText('DE25-Nano User Manual');
  await expect(page.locator('footer')).not.toContainText('DE10-Lite');
});

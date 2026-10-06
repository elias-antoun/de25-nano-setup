const { test, expect } = require('@playwright/test');
const { fresh, pageErrors } = require('./helpers');

test('no script errors while using the page', async ({ page }) => {
  const errors = pageErrors(page);
  await fresh(page);
  await page.locator('#qdir').fill('C:/x/quartus/bin64');
  await page.locator('#pname').fill('demo');
  for (const box of await page.locator('.done-toggle input').all()) await box.check();
  await page.locator('#resetall').click();
  await page.locator('#cfgreset').click();
  await page.mouse.wheel(0, 4000);
  expect(errors).toEqual([]);
});

test('every in-page link has a target', async ({ page }) => {
  await fresh(page);
  const missing = await page.locator('a[href^="#"]').evaluateAll((as) =>
    as.map((a) => a.getAttribute('href')).filter((h) => !document.querySelector(h)));
  expect(missing).toEqual([]);
});

test('every image loads', async ({ page }) => {
  await fresh(page);
  const broken = await page.evaluate(async () => {
    const imgs = [...document.images];
    imgs.forEach((i) => { i.loading = 'eager'; });
    await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
    return imgs.filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src'));
  });
  expect(broken).toEqual([]);
});

test('no horizontal scroll on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await fresh(page);
  const sizes = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
  await page.locator('#lab').scrollIntoViewIfNeeded();
  await expect(page.locator('#stepbar')).toBeVisible();
  const bar = await page.locator('#stepbar').boundingBox();
  expect(bar.x + bar.width).toBeLessThanOrEqual(375);
});

test('a long project name does not widen the page on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await fresh(page);
  await page.locator('#pname').fill('lab3_traffic_light_controller_fsm_v2');
  const sizes = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
});

test('dark mode applies the dark palette', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await fresh(page);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(10, 17, 32)');
});

test('no DE10-Lite material is left behind', async ({ page }) => {
  await fresh(page);
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/adder|MAX 10|10M50|HEX0|seven-segment|altera_lite|25\.1std|USB-Blaster \[USB-0\]|ControlPanel/i);
  await expect(page.locator('h1')).toHaveCount(1);
});

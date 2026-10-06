const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const ZIP = path.join(__dirname, '..', 'downloads', 'DE25_Nano_Setup.zip');

test('the setup zip is served where the button points', async ({ page, request }) => {
  expect(fs.existsSync(ZIP), 'build it first: scripts/build-zip.sh').toBe(true);
  await page.goto('/');
  const href = await page.locator('a.download').getAttribute('href');
  const res = await request.get('/' + href);
  expect(res.status()).toBe(200);
  expect((await res.body()).subarray(0, 2).toString()).toBe('PK');
});

const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const DOWNLOADS = path.join(__dirname, '..', 'downloads');

// The release asset has to carry exactly the name the button asks for.
test('build-zip.sh builds the file the download button asks for', async ({ page }) => {
  await page.goto('/');
  const href = await page.locator('a.download').getAttribute('href');
  expect(href).toMatch(/^https:\/\/github\.com\/elias-antoun\/de25-nano-setup\/releases\/latest\/download\//);
  const zip = path.join(DOWNLOADS, href.split('/').pop());
  expect(fs.existsSync(zip), 'build it first: scripts/build-zip.sh').toBe(true);
  const body = fs.readFileSync(zip);
  expect(body.subarray(0, 2).toString()).toBe('PK');
  expect(body.includes('Tools/SystemBuilder/DE25_Nano_SystemBuilder.exe')).toBe(true);
});

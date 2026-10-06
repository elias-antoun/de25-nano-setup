const { test, expect } = require('@playwright/test');
const { KEY, fresh, step, pageErrors } = require('./helpers');

test.beforeEach(async ({ page }) => fresh(page));

const quartusRoot = (page) => step(page, 'setup', 1).locator('.path code').first();

test('setup has the four DE25-Nano steps in order', async ({ page }) => {
  await expect(page.locator('.steps[data-phase="setup"] > .step h3')).toHaveText([
    'Install Quartus Prime Pro',
    'Copy the System Builder',
    'Connect the board',
    'Check it works',
  ]);
  await expect(page.locator('.count[data-count="setup"]')).toHaveText('0 / 4 done');
});

test('install step names Agilex 5 support and both drivers', async ({ page }) => {
  const s = step(page, 'setup', 1);
  for (const t of ['Agilex 5 device support', 'Install UART FTDI driver', 'Install USB Blaster III driver']) {
    await expect(s).toContainText(t);
  }
  await expect(s.locator('img')).toHaveAttribute('src', 'img/installer.png');
  await expect(quartusRoot(page)).toHaveText('C:\\altera_pro\\25.1.1');
});

test('install step asks for the disk space the installer really needs', async ({ page }) => {
  // The installer screenshot on this step asks for 53 GB; downloads stay beside the install.
  await expect(step(page, 'setup', 1)).toContainText('about 50 GB free');
});

test('install step names the licence type, without a walkthrough', async ({ page }) => {
  await expect(step(page, 'setup', 1)).toContainText('SW-AGILEX-5E');
  await expect(page.locator('body')).not.toContainText('License Setup Required');
  await expect(page.locator('body')).not.toContainText('Get no-cost licenses');
});

test('copy and connect steps give the DE25-Nano locations', async ({ page }) => {
  await expect(step(page, 'setup', 2).locator('.path code')).toHaveText('C:\\DE25_Nano\\Tools\\SystemBuilder');
  const s4 = step(page, 'setup', 3);
  await expect(s4).toContainText('J11');
  await expect(s4).toContainText('J2');
  expect(await s4.locator('img').evaluateAll((els) => els.map((e) => e.getAttribute('src'))))
    .toEqual(['img/connect.jpg', 'img/msel.jpg']);
  await expect(step(page, 'setup', 4).locator('img')).toHaveAttribute('src', 'img/device-manager.jpg');
});

test('pasted Quartus paths are tidied to the install root', async ({ page }) => {
  await page.locator('#qdir').fill('"C:/altera_pro/25.1.1/quartus/bin64/"');
  await expect(quartusRoot(page)).toHaveText('C:\\altera_pro\\25.1.1');
  await page.locator('#qdir').fill('D:\\tools\\altera_pro\\25.1.1\\quartus');
  await expect(quartusRoot(page)).toHaveText('D:\\tools\\altera_pro\\25.1.1');
});

test('a blank Quartus field falls back to the default', async ({ page }) => {
  await page.locator('#qdir').fill('');
  await expect(quartusRoot(page)).toHaveText('C:\\altera_pro\\25.1.1');
});

test('spaces in the project folder and bad project names are flagged', async ({ page }) => {
  await page.locator('#pdir').fill('C:\\my projects\\led');
  await expect(page.locator('#pflag')).toBeVisible();
  await expect(page.locator('#pdir')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#pname').fill('2fast');
  await expect(page.locator('#nflag')).toBeVisible();
});

test('progress survives a reload', async ({ page }) => {
  await step(page, 'setup', 2).locator('.done-toggle input').check();
  await page.reload();
  await expect(step(page, 'setup', 2).locator('.done-toggle input')).toBeChecked();
  await expect(page.locator('.count[data-count="setup"]')).toHaveText('1 / 4 done');
});

for (const bad of ['{not json', '{"typed":{"q":42},"done":{"setup":"yes"}}', '[]', '7']) {
  test(`broken saved state ${bad} falls back to defaults`, async ({ page }) => {
    const errors = pageErrors(page);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, bad]);
    await page.reload();
    await expect(page.locator('#qdir')).toHaveValue('C:\\altera_pro\\25.1.1');
    await expect(page.locator('.count[data-count="setup"]')).toHaveText('0 / 4 done');
    expect(errors).toEqual([]);
  });
}

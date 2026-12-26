const { test, expect } = require('@playwright/test');
const { fresh, step, hold } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fresh(page);
});

const lit = (page) => page.locator('#sbleds rect').evaluateAll(
  (rs) => rs.map((r) => (r.classList.contains('on') ? 1 : 0)).join(''));

test('the nav and the page have a Linux phase', async ({ page }) => {
  await expect(page.locator('.subnav a')).toHaveText(['Board', 'Setup', 'Lab', 'Linux', 'Signals', 'Help']);
  await expect(page.locator('#linux h2')).toHaveText('Linux on the Arm cores');
  await expect(page.locator('#linux .badge')).toHaveText('Once per board');
  await expect(page.locator('#linux .sub')).not.toContainText('do not need');
});

test('linux has the four steps in order and joins the tally', async ({ page }) => {
  await expect(page.locator('.steps[data-phase="linux"] > .step h3')).toHaveText(
    ['Insert the microSD card', 'Find the Linux COM port', 'Open a serial terminal', 'Log in to Ubuntu']);
  await expect(page.locator('.count[data-count="linux"]')).toHaveText('0 / 4 done');
  await expect(page.locator('#tally')).toHaveText('0 / 12');
});

test('steps give the socket, the port, the settings and the login', async ({ page }) => {
  await expect(step(page, 'linux', 1)).toContainText('J8');
  await expect(step(page, 'linux', 2)).toContainText('USB Serial Port');
  await expect(step(page, 'linux', 3)).toContainText('115200');
  const s4 = step(page, 'linux', 4);
  await expect(s4.locator('code.inline', { hasText: /^terasic$/ })).toHaveCount(1);
  await expect(s4.locator('code.inline', { hasText: /^123$/ })).toHaveCount(1);
  await expect(s4).toContainText('Ubuntu 22.04');
  expect(await page.locator('#linux img').evaluateAll((els) => els.map((e) => e.getAttribute('src'))))
    .toEqual(['img/sd-card.jpg', 'img/serial-ports.jpg', 'img/putty.png', 'img/linux-login.jpg']);
});

test('linux progress survives a reload, and reset all clears it', async ({ page }) => {
  await step(page, 'linux', 3).locator('.done-toggle input').check();
  await page.reload();
  await expect(step(page, 'linux', 3).locator('.done-toggle input')).toBeChecked();
  await expect(page.locator('#tally')).toHaveText('1 / 12');
  await hold(page, page.locator('#resetall'), 1350);
  await expect(step(page, 'linux', 3).locator('.done-toggle input')).not.toBeChecked();
  await expect(page.locator('#tally')).toHaveText('0 / 12');
});

test('clearing the Linux steps leaves the other phases alone', async ({ page }) => {
  await step(page, 'setup', 1).locator('.done-toggle input').check();
  await step(page, 'linux', 1).locator('.done-toggle input').check();
  await page.locator('[data-reset="linux"]').click();
  await expect(step(page, 'linux', 1).locator('.done-toggle input')).not.toBeChecked();
  await expect(step(page, 'setup', 1).locator('.done-toggle input')).toBeChecked();
});

test('the step bar counts on into the Linux phase', async ({ page }) => {
  await step(page, 'linux', 1).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect(page.locator('#sbtitle')).toHaveText('Insert the microSD card');
  await expect(page.locator('#sbsub')).toHaveText('Linux · step 1 of 4');
  await expect.poll(() => lit(page)).toBe('00001001');
});

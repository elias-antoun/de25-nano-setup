const { test, expect } = require('@playwright/test');
const { KEY, fresh, step, pageErrors, hold } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fresh(page);
});

const box = (page, phase, n) => step(page, phase, n).locator('.done-toggle input');

test('every interaction starts, with motion on and off', async ({ page }) => {
  const errors = pageErrors(page);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/ui-ready/);
    await page.mouse.move(400, 300);
    await page.mouse.wheel(0, 3000);
  }
  expect(errors).toEqual([]);
});

test('without ui.js and ui.css the guide still works', async ({ page }) => {
  await page.route(/\/ui\.(js|css)$/, (r) => r.abort());
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass(/ui-ready/);
  await box(page, 'setup', 1).check();
  await expect(page.locator('#tally')).toHaveText('1 / 12');
  await page.locator('.codeblock .copy').click();
  await expect(page.locator('.codeblock .copy')).toHaveText('Copied');
  await page.locator('#resetall').click();
  await expect(box(page, 'setup', 1)).not.toBeChecked();
});

test('a copy button goes back to "Copy" even after quick repeat clicks', async ({ page }) => {
  const btn = page.locator('.codeblock .copy');
  await btn.click();
  await btn.click();
  await expect(btn).toHaveText('Copied');
  await expect(btn).toHaveText('Copy', { timeout: 3000 });
});

test('the theme toggle switches, survives a reload, and forgets itself when it matches the system', async ({ page }) => {
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.locator('#theme-toggle').click();
  expect(await bg()).toBe('rgb(10, 17, 32)');
  await page.reload();
  expect(await bg()).toBe('rgb(10, 17, 32)');
  await page.locator('#theme-toggle').click();
  expect(await bg()).toBe('rgb(250, 251, 253)');
  expect(await page.evaluate(() => localStorage.getItem('de25nano-theme'))).toBeNull();
});

test('search finds a pin, a problem and a loose spelling, and takes you there', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await page.keyboard.type('DJ27');
  await expect(page.locator('.palette [aria-selected="true"]')).toContainText('LED[6] PIN_DJ27');
  await page.locator('.palette input').fill('sysbld');
  await expect(page.locator('.palette [role="option"]').first()).toContainText('System Builder');
  await page.locator('.palette input').fill('terminal stays');
  await page.keyboard.press('Enter');
  await expect(page.locator('.palette')).toBeHidden();
  await expect(page.locator('#help-linux')).toHaveAttribute('open', '');
  await expect(page.locator('#help-linux summary')).toBeInViewport();
});

test('search says so when nothing matches, and shows what was typed as plain text', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await page.keyboard.type('<img src=x>');
  await expect(page.locator('.palette .none')).toContainText('<img src=x>');
  await expect(page.locator('.palette img')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.locator('.palette')).toBeVisible();
});

test('single-key shortcuts work, but never while typing in a field', async ({ page }) => {
  await page.keyboard.press('n');
  await expect(page.locator('#sbtitle')).toHaveText('Install Quartus Prime Pro');
  await page.keyboard.press('m');
  await expect(box(page, 'setup', 1)).toBeChecked();
  await page.keyboard.press('n');
  await expect(page.locator('#sbtitle')).toHaveText('Copy the System Builder');
  await page.locator('#pname').fill('');
  await page.locator('#pname').pressSequentially('tmnp?');
  await expect(page.locator('#pname')).toHaveValue('tmnp?');
  await expect(page.locator('#tally')).toHaveText('1 / 12');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('clearing a phase can be undone, by button or Ctrl+Z', async ({ page }) => {
  for (const undo of [() => page.locator('.toast button').click(), () => page.keyboard.press('Control+z')]) {
    await box(page, 'setup', 1).check();
    await box(page, 'setup', 3).check();
    await page.locator('[data-reset="setup"]').click();
    await expect(page.locator('#tally')).toHaveText('0 / 12');
    await expect(page.locator('.toast')).toContainText('Setup steps cleared');
    await undo();
    await expect(box(page, 'setup', 1)).toBeChecked();
    await expect(box(page, 'setup', 2)).not.toBeChecked();
    await expect(box(page, 'setup', 3)).toBeChecked();
  }
  expect(JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY)).done.setup).toEqual([true, false, true, false]);
});

test('putting the folders back to the defaults can be undone', async ({ page }) => {
  await page.locator('#pname').fill('blinky');
  await page.locator('#cfgreset').click();
  await expect(page.locator('#pname')).toHaveValue('led_counter');
  await page.locator('.toast button').click();
  await expect(page.locator('#pname')).toHaveValue('blinky');
  await expect(step(page, 'lab', 3).locator('.path code').nth(1)).toHaveText('C:\\fpga\\led_counter\\output_files\\blinky.sof');
});

test('resetting everything takes a hold: a click or a short press does nothing', async ({ page }) => {
  await box(page, 'lab', 1).check();
  await page.locator('#resetall').click();
  await hold(page, page.locator('#resetall'), 400);
  await expect(page.locator('#tally')).toHaveText('1 / 12');
  await hold(page, page.locator('#resetall'), 1350);
  await expect(page.locator('#tally')).toHaveText('0 / 12');
  await page.locator('.toast button').click();
  await expect(box(page, 'lab', 1)).toBeChecked();
});

test('the folders card says when it has saved, and says so when it cannot', async ({ page }) => {
  await page.locator('#pdir').fill('C:\\fpga\\one');
  await expect(page.locator('.autosave')).toHaveText('Saved in this browser');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; });
  await page.locator('#pdir').fill('C:\\fpga\\two');
  await expect(page.locator('.autosave')).toHaveText(/Not saved/);
});

test('the simulated board counts, speeds up with KEY0 and goes dark with KEY1', async ({ page }) => {
  const sim = page.locator('.sim');
  await sim.scrollIntoViewIfNeeded();
  const lit = () => sim.locator('.sim-leds i').evaluateAll((n) => parseInt(n.map((x) => +x.classList.contains('on')).join(''), 2));
  expect(await lit()).toBe(0);
  await expect(sim.getByRole('button', { name: /KEY1/ })).toBeDisabled();
  await sim.getByRole('switch').click();
  await expect.poll(lit).toBeGreaterThan(4);
  // 50 MHz over 2^22 is 11.9 counts a second; 2^20 is four times that.
  const rate = async () => { const a = await lit(), t = Date.now(); await page.waitForTimeout(700); return (((await lit()) - a + 256) % 256) / ((Date.now() - t) / 1000); };
  const slow = await rate();
  await sim.getByRole('button', { name: /KEY0/ }).hover();
  await page.mouse.down();
  const fast = await rate();
  await page.mouse.up();
  expect(slow).toBeGreaterThan(9); expect(slow).toBeLessThan(15);
  expect(fast / slow).toBeGreaterThan(3); expect(fast / slow).toBeLessThan(5);
  await sim.getByRole('button', { name: /KEY1/ }).hover();
  await page.mouse.down();
  await expect.poll(lit).toBe(0);
  await page.mouse.up();
});

test('board dots explain a part, and a part named in a step points back to the photo', async ({ page }) => {
  await page.getByRole('button', { name: 'Configuration switch, SW5' }).click();
  await expect(page.locator('.spot-card')).toContainText('Leave it as it is');
  await page.keyboard.press('Escape');
  await expect(page.locator('.spot-card')).not.toHaveClass(/on/);
  await step(page, 'setup', 3).locator('.part', { hasText: 'J2' }).first().click();
  await expect(page.locator('.spot-card')).toContainText('USB-Blaster III, J2');
  await expect(page.locator('.board img')).toBeInViewport();
});

test('board dots stay on their parts at phone width with a card open', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  const where = () => page.locator('.spot').evaluateAll((n) => n.map((x) => { const r = x.getBoundingClientRect(), i = document.querySelector('.board img').getBoundingClientRect(); return [Math.round(r.top - i.top), Math.round(r.left - i.left)]; }));
  const before = await where();
  await page.locator('.spot').first().click();
  await expect(page.locator('.spot-card')).toBeVisible();
  expect(await where()).toEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('on a phone no nav link shows past the step counter', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  const gap = await page.evaluate(() => document.querySelector('.subnav-inner').getBoundingClientRect().right - document.querySelector('.tally.has-odo').getBoundingClientRect().right);
  expect(Math.round(gap)).toBe(0);
});

test('a screenshot opens enlarged, closes with Escape, and leaves Ctrl+click to the browser', async ({ page }) => {
  const link = step(page, 'setup', 1).locator('figure.shot a');
  await link.click();
  await expect(page.locator('.lightbox img')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.lightbox')).toBeHidden();
  await page.evaluate(() => document.addEventListener('click', (e) => { window.taken = e.defaultPrevented; e.preventDefault(); }));
  await link.click({ modifiers: ['Control'] });
  expect(await page.evaluate(() => window.taken)).toBe(false);
  await expect(page.locator('.lightbox')).toBeHidden();
});

test('the System Builder comparison starts on the original and moves by keyboard', async ({ page }) => {
  const grip = page.getByRole('slider');
  await expect(grip).toHaveAttribute('aria-valuenow', '93');
  await grip.press('Home');
  await expect(grip).toHaveAttribute('aria-valuenow', '0');
  await grip.press('ArrowRight');
  await expect(grip).toHaveAttribute('aria-valuenow', '5');
  await expect(page.locator('#lab figcaption').first()).toContainText('edited copy');
});

test('the pin filter shows one kind at a time', async ({ page }) => {
  const rows = page.locator('#signals table.bits').first().locator('tbody tr:visible');
  await expect(rows).toHaveCount(14);
  await page.getByRole('button', { name: 'Buttons', exact: true }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('KEY[0]');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(rows).toHaveCount(14);
});

test('the checklist in the step bar lists all twelve steps and jumps to one', async ({ page }) => {
  await box(page, 'setup', 1).check();
  await step(page, 'setup', 2).evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.locator('.sb-list').click();
  await expect(page.locator('.checklist a')).toHaveCount(12);
  await expect(page.locator('.checklist a.done')).toHaveCount(1);
  await expect(page.locator('.checklist')).toContainText('11 steps to go');
  await page.locator('.checklist a', { hasText: 'Program the board' }).click();
  await expect(page.locator('.checklist')).toBeHidden();
  await expect(step(page, 'lab', 4).locator('h3')).toBeInViewport();
});

test('ticking the disk meter is not ticking the step', async ({ page }) => {
  await page.locator('.meter input').check();
  await expect(page.locator('#tally')).toHaveText('0 / 12');
  await box(page, 'setup', 1).check();
  await page.reload();
  await expect(box(page, 'setup', 1)).toBeChecked();
  await expect(page.locator('.meter input')).not.toBeChecked();
});

test('the disk meter adds up to the figure in the text, and drops when downloads are deleted', async ({ page }) => {
  const total = page.locator('.meter-head b');
  await expect(total).toHaveText('48.0 GB');
  await page.locator('.meter input').check();
  await expect(total).toHaveText('32.3 GB');
});

test('confetti only when the last step is ticked, and never with reduced motion', async ({ page }) => {
  const boxes = await page.locator('.done-toggle input').all();
  for (const b of boxes) await b.check();
  await expect(page.locator('canvas.confetti')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await boxes[11].uncheck();
  await expect(page.locator('canvas.confetti')).toHaveCount(0);
  await boxes[11].check();
  await expect(page.locator('canvas.confetti')).toHaveCount(1);
});

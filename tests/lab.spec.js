const { test, expect } = require('@playwright/test');
const { fresh, step } = require('./helpers');

const CODE = [
  '// 32-bit counter on the 50 MHz clock. Hold KEY1 to clear it.',
  "reg [31:0] count = 32'd0;",
  '',
  'always @(posedge CLOCK0_50)',
  "    if (!KEY[1]) count <= 32'd0;  // the buttons are active low",
  "    else         count <= count + 32'd1;",
  '',
  '// Hold KEY0 to show faster bits. The LEDs are active low, so invert.',
  'assign LED = KEY[0] ? ~count[29:22] : ~count[27:20];',
].join('\n');

const PROG = ['img/prog-1-window.png', 'img/prog-2-hardware-setup.jpg', 'img/prog-3-auto-detect.jpg',
  'img/prog-4-detected.jpg', 'img/prog-5-select-sof.jpg', 'img/prog-6-start.jpg', 'img/prog-7-done.jpg'];

test.beforeEach(async ({ page }) => fresh(page));

test('lab has the four steps in order', async ({ page }) => {
  await expect(page.locator('.steps[data-phase="lab"] > .step h3')).toHaveText(
    ['Create the project in System Builder', 'Add the design', 'Compile', 'Program the board']);
});

test('System Builder step shows the tool, the ticks and the folder', async ({ page }) => {
  const s = step(page, 'lab', 1);
  await expect(s.locator('.path code').first()).toHaveText(
    'C:\\DE25_Nano\\Tools\\SystemBuilder\\DE25_Nano_SystemBuilder.exe');
  await expect(s.locator('img')).toHaveAttribute('src', 'img/system-builder.png');
  await expect(s.locator('.path code').nth(1)).toHaveText('C:\\fpga\\led_counter');
  await expect(s).toContainText('untick these five');
});

test('design step carries the counter code exactly', async ({ page }) => {
  expect(await page.locator('#counter-code').textContent()).toBe(CODE);
  await expect(step(page, 'lab', 2).locator('.path code')).toHaveText('C:\\fpga\\led_counter\\led_counter.v');
});

test.describe('with clipboard access', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
  test('copy button copies the code', async ({ page }) => {
    const btn = page.locator('.codeblock .copy');
    await btn.click();
    await expect(btn).toHaveText('Copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(CODE);
  });
});

test('copy still works without the Clipboard API', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  });
  await page.reload();
  const btn = page.locator('.codeblock .copy');
  await btn.click();
  await expect(btn).toHaveText('Copied');
});

test('compile step points at the .qpf and the .sof', async ({ page }) => {
  const paths = step(page, 'lab', 3).locator('.path code');
  await expect(paths).toHaveText(['C:\\fpga\\led_counter\\led_counter.qpf',
    'C:\\fpga\\led_counter\\output_files\\led_counter.sof']);
});

test('program step walks through the seven Programmer screenshots', async ({ page, request }) => {
  const imgs = step(page, 'lab', 4).locator('ol.walk img');
  await expect(imgs).toHaveCount(7);
  expect(await imgs.evaluateAll((els) => els.map((e) => e.getAttribute('src')))).toEqual(PROG);
  for (const src of PROG) expect((await request.get('/' + src)).status()).toBe(200);
  await expect(step(page, 'lab', 4)).toContainText('DE25-Nano [USB-1]');
  await expect(step(page, 'lab', 4)).toContainText('QSPI128Mb');
});

test('renaming the project after ticking keeps progress and updates paths', async ({ page }) => {
  await step(page, 'lab', 1).locator('.done-toggle input').check();
  await page.locator('#pname').fill('blinky');
  await expect(step(page, 'lab', 3).locator('.path code').nth(1)).toHaveText(
    'C:\\fpga\\led_counter\\output_files\\blinky.sof');
  await expect(step(page, 'lab', 1).locator('.done-toggle input')).toBeChecked();
  await expect(page.locator('.count[data-count="lab"]')).toHaveText('1 / 4 done');
});

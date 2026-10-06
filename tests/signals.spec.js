const { test, expect } = require('@playwright/test');
const { fresh } = require('./helpers');

test.beforeEach(async ({ page }) => fresh(page));

const rowsOf = (table) => table.locator('tbody tr').evaluateAll(
  (trs) => trs.map((tr) => [...tr.cells].map((td) => td.textContent.trim())));

test('callout states the polarity of every input and output', async ({ page }) => {
  await expect(page.locator('#signals .callout dt')).toHaveText([
    'The LEDs are active LOW',
    'The push-buttons are active LOW',
    'Switches read UP as 1',
    'Do not edit the I/O standards',
  ]);
});

test('pin table matches the user manual', async ({ page }) => {
  expect(await rowsOf(page.locator('#signals table.bits').nth(0))).toEqual([
    ['LED[0]', 'PIN_DF35', '1.1-V'], ['LED[1]', 'PIN_DJ32', '1.1-V'],
    ['LED[2]', 'PIN_DN22', '1.1-V'], ['LED[3]', 'PIN_DP23', '1.1-V'],
    ['LED[4]', 'PIN_DN25', '1.1-V'], ['LED[5]', 'PIN_DP25', '1.1-V'],
    ['LED[6]', 'PIN_DJ27', '1.1-V'], ['LED[7]', 'PIN_DP30', '1.1-V'],
    ['KEY[0]', 'PIN_C8', '3.3-V LVCMOS'], ['KEY[1]', 'PIN_C11', '3.3-V LVCMOS'],
    ['SW[0]', 'PIN_DK24', '1.1-V'], ['SW[1]', 'PIN_DD24', '1.1-V'],
    ['SW[2]', 'PIN_DD27', '1.1-V'], ['SW[3]', 'PIN_DF27', '1.1-V'],
  ]);
});

test('clock table matches the user manual', async ({ page }) => {
  expect(await rowsOf(page.locator('#signals table.bits').nth(1))).toEqual([
    ['CLOCK0_50', 'PIN_DJ35', '50 MHz, 1.1-V'],
    ['CLOCK1_50', 'PIN_V16', '50 MHz, 3.3-V LVCMOS'],
    ['CLOCK2_50', 'PIN_BF23', '50 MHz, 3.3-V LVCMOS'],
  ]);
});

test('port block follows the project name', async ({ page }) => {
  const block = page.locator('#signals pre.code');
  await expect(block).toContainText('module led_counter (');
  await expect(block).toContainText('output [7:0] LED');
  await expect(block).toContainText('input [1:0] KEY'); // Playwright collapses runs of spaces
  await page.locator('#pname').fill('blinky');
  await expect(block).toContainText('module blinky (');
});

test('nothing seven-segment is left', async ({ page }) => {
  await expect(page.locator('.segmap')).toHaveCount(0);
  await expect(page.locator('#signals')).not.toContainText('HEX0');
});

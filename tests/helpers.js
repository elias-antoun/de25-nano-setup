const KEY = 'de25nano-guide-v1';

// Open the guide with no saved progress or settings.
async function fresh(page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

// The nth (1-based) step of a phase: 'setup' or 'lab'.
function step(page, phase, n) {
  return page.locator(`.steps[data-phase="${phase}"] > .step:nth-child(${n})`);
}

// Collects uncaught page errors; assert on the array at the end of a test.
function pageErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

// Press and hold, for the controls that ask for it.
async function hold(page, locator, ms) {
  await locator.scrollIntoViewIfNeeded();
  await locator.hover();
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

module.exports = { KEY, fresh, step, pageErrors, hold };

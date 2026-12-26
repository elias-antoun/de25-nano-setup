const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { KEY, fresh } = require('./helpers');

const SITE = 'https://elias-antoun.github.io/de25-nano-setup/';
const ENDPOINT = 'https://de25-nano-visits.eyantoun.workers.dev/visit';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Serve the working copy as if it were the public site, and catch what the logger sends.
async function publicSite(page) {
  const visits = [];
  await page.route('https://elias-antoun.github.io/**', (route) => {
    const name = new URL(route.request().url()).pathname.replace('/de25-nano-setup/', '') || 'index.html';
    const type = { 'index.html': 'text/html', 'visit-log.js': 'text/javascript' }[name];
    const file = path.join(__dirname, '..', name);
    return type && fs.existsSync(file) ? route.fulfill({ contentType: type, body: fs.readFileSync(file, 'utf8') }) : route.abort();
  });
  await page.route('https://static.cloudflareinsights.com/**', (route) => route.abort());
  await page.route('https://*.workers.dev/**', (route) => {
    const r = route.request();
    if (r.method() === 'POST') visits.push({ url: r.url(), body: r.postDataJSON() });
    return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': 'https://elias-antoun.github.io' } });
  });
  return visits;
}

test('the public site logs one visit to this guide\'s own Worker', async ({ page }) => {
  const visits = await publicSite(page);
  await page.goto(SITE + '?src=Moodle');
  await expect.poll(() => visits.length).toBe(1);
  expect(visits[0].url).toBe(ENDPOINT);
  expect(visits[0].body).toMatchObject({ path: '/de25-nano-setup/', steps_done: 0, src: 'moodle' });
  expect(visits[0].body.visitor_id).toMatch(UUID);
});

test('ticked steps are counted across all three phases', async ({ page }) => {
  const visits = await publicSite(page);
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({
    done: { setup: [true, true, false, false], lab: [true, false, false, false], linux: [false, false, false, true] },
  })), KEY);
  await page.goto(SITE);
  await expect.poll(() => visits.length).toBe(1);
  expect(visits[0].body.steps_done).toBe(4);
});

test('?notrack turns logging off for the browser, and ?track turns it back on', async ({ page }) => {
  const visits = await publicSite(page);
  await page.goto(SITE + '?notrack');
  await expect(page).toHaveURL(SITE);
  await page.reload();
  await page.waitForLoadState('networkidle');
  expect(visits).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('de25-visitor'))).toBeNull();
  await page.goto(SITE + '?track');
  await expect.poll(() => visits.length).toBe(1);
});

test('nothing is logged or stored on localhost', async ({ page }) => {
  const sent = [];
  page.on('request', (r) => { if (/workers\.dev/.test(r.url())) sent.push(r.url()); });
  await fresh(page);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('script[src="visit-log.js"]')).toHaveCount(1);
  expect(sent).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('de25-')))).toEqual([]);
});

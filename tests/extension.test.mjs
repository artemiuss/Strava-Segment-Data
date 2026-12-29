import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const extension = process.env.EXTENSION_PATH || resolve(import.meta.dirname, '..');
const origin = 'https://www.strava.com';
const record = { created_by_id: 42, created_at: '2023-09-14T15:37:00Z' };
const profile = '<h1 class="athlete-name">Alex Rivera</h1>';
const widget = '#strava-segment-data-widget';
const historyPath = '/athlete/segments/123/history';
let context;

before(async () => {
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
    locale: 'en-US',
    timezoneId: 'America/New_York',
    viewport: { width: 680, height: 460 },
    deviceScaleFactor: 2,
    serviceWorkers: 'block'
  });
  context.setDefaultTimeout(5000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await context.route('**/*', route => route.abort());
});

after(() => context?.close());

async function scenario(t, {
  path = '/segments/123', segment = record, athlete = profile, respond
} = {}) {
  const page = await context.newPage();
  const requests = [];
  const errors = [];
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && url.pathname.startsWith('/segments/')) {
      return route.fulfill({ contentType: 'text/html', body: `<!doctype html>
        <style>body { background: #f3f6fa } button { display: none !important }</style>
        <main>Segment fixture</main>` });
    }
    requests.push(url.origin === origin ? url.pathname : url.href);
    const override = await respond?.(url, route, requests.length);
    if (override) return;
    if (url.origin !== origin) return route.abort();
    if (url.pathname === historyPath) return route.fulfill({ json: { segment } });
    if (url.pathname === '/athletes/42') {
      return route.fulfill({ contentType: 'text/html', body: athlete });
    }
    return route.abort();
  });
  await page.goto(origin + path);
  const button = name => page.getByRole('button', { name, exact: true });
  const open = () => button('Segment info').click();
  const ready = () => button('Copy details').waitFor();
  return { page, requests, open, ready, button };
}

// Optional, reproducible README assets. Capture the installed extension itself.
async function screenshot(page, file) {
  const dir = process.env.SCREENSHOT_DIR;
  if (!dir) return;
  const box = await page.locator(widget).boundingBox();
  const clip = { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 };
  await page.screenshot({ path: resolve(dir, file + '.png'), clip, animations: 'disabled' });
}

test('loads on demand, displays local time, copies clean links and reuses the result', async t => {
  const { page, requests, open, ready, button } = await scenario(t, { path: '/segments/123/?filter=all#tab' });
  await button('Segment info').waitFor();
  assert.deepEqual(requests, []);
  await screenshot(page, 'button');
  await open();
  await ready();
  await page.mouse.move(0, 0);
  await screenshot(page, 'card');
  assert.deepEqual(requests, [historyPath, '/athletes/42']);
  const link = page.getByRole('link', { name: /Alex Rivera/ });
  assert.equal(await link.getAttribute('href'), origin + '/athletes/42');
  assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
  assert.equal(await link.getAttribute('target'), '_blank');
  assert.equal(await page.locator('#date').textContent(), 'September 14, 2023');
  assert.match(await page.locator('#time').textContent(), /11:37\sAM/);
  await button('Copy details').click();
  await button('Copied!').waitFor();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(text.replace(/\s/g, ' '), [
    origin + '/segments/123',
    'Created by: Alex Rivera (' + origin + '/athletes/42)',
    'Created on: September 14, 2023 11:37 AM (America/New_York)'
  ].join(' '));
  await page.keyboard.press('Escape');
  await button('Segment info').waitFor();
  await page.keyboard.press('Enter');
  await ready();
  assert.equal(requests.length, 2);
});

test('ignores non-segment routes and resets on history changes', async t => {
  const { page, requests, open } = await scenario(t, { path: '/segments/explore' });
  const go = path => page.evaluate(value => history.pushState({}, '', value), path);
  for (const path of ['/segments/0', '/segments/123/edit', '/segments/123abc']) {
    await go(path);
    assert.equal(await page.locator(widget).count(), 0);
  }
  await go('/segments/123');
  await open();
  await page.getByText('Loading creator…').waitFor();
  await go('/segments/456');
  await page.getByRole('button', { name: 'Segment info' }).waitFor();
  await page.waitForTimeout(1100);
  assert.deepEqual(requests, [historyPath]);
  assert.equal(await page.locator(widget).count(), 1);
  await go('/dashboard');
  assert.equal(await page.locator(widget).count(), 0);
});

test('never requests an invalid athlete ID and fits a narrow viewport', async t => {
  const { page, requests, open, ready } = await scenario(t, {
    segment: { ...record, created_by_id: '../other' }
  });
  await page.setViewportSize({ width: 320, height: 480 });
  await open();
  await ready();
  assert.deepEqual(requests, [historyPath]);
  assert.equal(await page.getByRole('link').count(), 0);
  assert.equal(await page.locator('#name').textContent(), 'Unavailable');
  assert.equal(await page.locator('#panel').evaluate(el => el.scrollWidth <= el.clientWidth), true);
});

test('a private profile keeps the creation date and numeric link', async t => {
  const { page, open, ready } = await scenario(t, {
    async respond(url, route) {
      if (url.pathname !== '/athletes/42') return;
      await route.fulfill({ status: 403 });
      return true;
    }
  });
  await open();
  await ready();
  await page.getByText('September 14, 2023').waitFor();
  await page.getByRole('link', { name: /Athlete #42/ }).waitFor();
});

test('renders names as text and ignores foreign images and malformed dates', async t => {
  const { page, requests, open, ready } = await scenario(t, {
    segment: { ...record, created_at: 'bad' },
    athlete: `<meta property="og:image" content="https://example.org/pictures/athletes/large.jpg">
      <h1 class="athlete-name">&lt;img src=x&gt; Lee</h1>
      <div class="page container"><img src="https://example.org/large.jpg"></div>`
  });
  await open();
  await ready();
  assert.equal(await page.locator('#date').textContent(), 'Unavailable');
  assert.equal(await page.locator('#name').textContent(), '<img src=x> Lee');
  assert.equal(await page.locator(widget + ' img').count(), 0);
  assert.deepEqual(requests, [historyPath, '/athletes/42']);
});

test('uses athlete pictures from the expected CDN and falls back to initials on failure', async t => {
  const image = 'https://dgalywyr863hv.cloudfront.net/pictures/athletes/42/large.jpg';
  const { page, requests, open, ready } = await scenario(t, {
    athlete: profile + '<div class="page container"><img src="' + image + '"></div>'
  });
  await open();
  await ready();
  await page.locator('#avatar').getByText('AR').waitFor();
  assert.deepEqual(requests, [historyPath, '/athletes/42', image]);
});

for (const [reason, response, expected] of [
  ['expired session', { status: 401 }, /Sign in/],
  ['login page', { contentType: 'text/html', body: '<form></form>' }, /signed in/],
  ['rate limit', { status: 429 }, /Too many requests/],
  ['malformed response', { contentType: 'application/json', body: '{' }, /Could not read/],
  ['empty history', { json: { segment: {} } }, /no creator/],
  ['network failure', null, /connection/]
]) {
  test(reason + ' shows a helpful message and allows a retry', async t => {
    const { page, open, ready, button, requests } = await scenario(t, {
      segment: { created_at: record.created_at },
      async respond(url, route, count) {
        if (count !== 1) return;
        if (response) await route.fulfill(response);
        else await route.abort();
        return true;
      }
    });
    await open();
    await button('Try again').waitFor();
    assert.match(await page.getByRole('status').textContent(), expected);
    await button('Try again').click();
    await ready();
    await button('Refresh').click();
    await ready();
    assert.deepEqual(requests, [historyPath, historyPath, historyPath]);
  });
}

test('a login redirect is not followed and no data goes to another origin', async t => {
  const { page, open, button, requests } = await scenario(t, {
    async respond(url, route) {
      await route.fulfill({ status: 302, headers: { Location: 'https://example.org/login' } });
      return true;
    }
  });
  await open();
  await button('Try again').waitFor();
  assert.match(await page.getByRole('status').textContent(), /Sign in/);
  assert.deepEqual(requests, [historyPath]);
});

test('a missing profile name still leaves a usable link and copy action', async t => {
  const { page, open, ready, button } = await scenario(t, { athlete: '<h1>Sign in</h1>' });
  await open();
  await ready();
  assert.equal(await page.getByRole('link').getAttribute('href'), origin + '/athletes/42');
  assert.equal(await page.locator('#name').textContent(), 'Athlete #42');
  await button('Collapse').click();
  await open();
  await ready();
});

test('a rate-limited refresh keeps the previous details until the next success', async t => {
  const { page, open, ready, button } = await scenario(t, {
    async respond(url, route, count) {
      if (count !== 3) return;
      await route.fulfill({ status: 429 });
      return true;
    }
  });
  await open();
  await ready();
  await button('Refresh').click();
  await page.getByText(/Too many requests/).waitFor();
  assert.equal(await page.locator('#details').isVisible(), true);
  assert.equal(await page.locator('#date').textContent(), 'September 14, 2023');
  assert.match(await page.getByRole('status').textContent(), /previous/i);
  await button('Copy details').click();
  await button('Copied!').waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Alex Rivera/);
  await button('Refresh').click();
  await ready();
  assert.equal(await page.locator('#message').textContent(), '');
});

test('revoked access hides previous details and the copy button', async t => {
  const { page, open, ready, button } = await scenario(t, {
    segment: { created_at: record.created_at },
    async respond(url, route, count) {
      if (count !== 2) return;
      await route.fulfill({ status: 403 });
      return true;
    }
  });
  await open();
  await ready();
  await button('Refresh').click();
  await button('Try again').waitFor();
  assert.equal(await page.locator('#details').isVisible(), false);
  assert.equal(await button('Copy details').count(), 0);
});

test('an impossible calendar date is not silently shifted into another month', async t => {
  const { page, open, ready } = await scenario(t, {
    segment: { ...record, created_at: '2024-02-31T15:10:00Z' }
  });
  await open();
  await ready();
  assert.equal(await page.locator('#date').textContent(), 'Unavailable');
  assert.equal(await page.locator('#name').textContent(), 'Alex Rivera');
});

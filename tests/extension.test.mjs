import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const extension = process.env.EXTENSION_PATH || resolve(import.meta.dirname, '..');
const origin = 'https://www.strava.com';
const record = { created_by_id: 42, created_at: '2023-09-14T15:37:00Z' };
const profile = '<h1 class="athlete-name">Alex Rivera</h1>';
const image = 'https://dgalywyr863hv.cloudfront.net/pictures/athletes/42/7/2/large.jpg';
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const widget = '#strava-segment-data-widget';
const historyPath = '/athlete/segments/123/history';
const contexts = new Map();

function launch(lang = 'en-US') {
  if (!contexts.has(lang)) {
    contexts.set(lang, chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: true,
      args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension, '--lang=' + lang],
      // Chromium on Linux may take the interface language from LANGUAGE instead of --lang.
      env: { ...process.env, LANGUAGE: lang.replace('-', '_') },
      locale: lang,
      timezoneId: lang === 'en-US' ? 'America/New_York' : 'Europe/Moscow',
      viewport: { width: 680, height: 460 },
      deviceScaleFactor: 2,
      serviceWorkers: 'block'
    }).then(async context => {
      context.setDefaultTimeout(5000);
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
      await context.route('**/*', route => route.abort());
      return context;
    }));
  }
  return contexts.get(lang);
}

before(() => launch());
after(async () => {
  for (const context of contexts.values()) await (await context).close();
});

// Profile pages as Strava currently serves them with Next.js. Names are fictional.
function nextProfile({ id = '42', person = id, next = id, avatar = image.replace('large', 'medium') } = {}) {
  const ld = person && JSON.stringify({ '@context': 'https://schema.org', '@type': 'Person', name: 'Alex Rivera',
    url: origin + '/athletes/' + person, image: avatar });
  const data = next && JSON.stringify({ props: { pageProps: { isLoggedIn: true, athlete: {
    id: next, firstName: 'Sam', lastName: 'Lee', profileImageUrl: avatar, hasDefaultProfileImage: false } } } });
  return `<!doctype html><html><head><meta property="og:title" content="Alex Rivera | Strava Athlete Profile">
    ${ld ? `<script type="application/ld+json">${ld}</script>` : ''}</head>
    <body><h1>Log in to see Alex Rivera</h1>
    ${data ? `<script id="__NEXT_DATA__" type="application/json">${data}</script>` : ''}</body></html>`;
}

async function scenario(t, {
  path = '/segments/123', segment = record, athlete = profile, respond, headers = {}, lang
} = {}) {
  const page = await (await launch(lang)).newPage();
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
      return route.fulfill({ contentType: 'text/html', headers, body: `<!doctype html>
        <style>body { background: #f3f6fa } button { display: none !important }</style>
        <main>Segment fixture</main>` });
    }
    requests.push(url.origin === origin ? url.pathname : url.href);
    const override = await respond?.(url, route, requests.length);
    if (override) return;
    if (url.href === image || url.href === image.replace('large', 'medium')) {
      return route.fulfill({ contentType: 'image/png', body: pixel });
    }
    if (url.origin !== origin) return route.abort();
    if (url.pathname === historyPath) return route.fulfill({ json: { segment } });
    if (url.pathname === '/athletes/42') {
      return route.fulfill({ contentType: 'text/html', body: athlete });
    }
    return route.abort();
  });
  await page.goto(origin + path);
  const button = name => page.getByRole('button', { name, exact: true });
  const open = () => button(lang === 'ru' ? 'О сегменте' : 'Segment info').click();
  // The copy button stays visible during a refresh, so wait for the load to finish too.
  const ready = async () => {
    await page.locator('#details[aria-busy="false"]').waitFor();
    await button(lang === 'ru' ? 'Скопировать сведения' : 'Copy details').waitFor();
  };
  const message = () => page.locator('#message').textContent();
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  return { page, requests, open, ready, button, message, clipboard };
}

test('loads on demand, displays local time, copies clean links and reuses the result', async t => {
  const { page, requests, open, ready, button, clipboard } = await scenario(t, { path: '/segments/123/?filter=all#tab' });
  await button('Segment info').waitFor();
  assert.deepEqual(requests, []);
  assert.equal(await page.locator(widget).getAttribute('lang'), 'en');
  await open();
  await ready();
  assert.deepEqual(requests, [historyPath, '/athletes/42']);
  const link = page.getByRole('link', { name: /Alex Rivera/ });
  assert.equal(await link.getAttribute('href'), origin + '/athletes/42');
  assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
  assert.equal(await link.getAttribute('target'), '_blank');
  assert.match(await link.textContent(), /opens in a new tab/);
  assert.equal(await page.locator('#date').textContent(), 'September 14, 2023');
  assert.equal(await page.locator('#date').getAttribute('lang'), 'en-US');
  assert.match(await page.locator('#time').textContent(), /^11:37\sAM EDT$/);
  assert.match(await page.locator('#ago').textContent(), / · \d+ years ago$/);
  assert.equal(await page.locator('#when').getAttribute('datetime'), '2023-09-14T15:37:00.000Z');
  assert.equal(await page.locator('#when').getAttribute('title'), '2023-09-14 15:37 UTC');
  await page.locator('#live').getByText('Segment info loaded. Created by: Alex Rivera. Created on: September 14, 2023.').waitFor({ state: 'attached' });
  await button('Copy details').click();
  await button('Copied').waitFor();
  await page.locator('#live').getByText('Details copied to the clipboard.').waitFor({ state: 'attached' });
  assert.equal(await clipboard(), [
    origin + '/segments/123',
    'Created by: Alex Rivera (' + origin + '/athletes/42)',
    'Created on: September 14, 2023 11:37 AM (America/New_York), 2023-09-14 15:37 UTC'
  ].join('\n'));
  await button('Copy details').waitFor({ timeout: 4000 });
  await page.keyboard.press('Escape');
  await button('Segment info').waitFor();
  await page.keyboard.press('Enter');
  await ready();
  assert.equal(requests.length, 2);
});

test('works with the keyboard alone', async t => {
  const { page, open, button, clipboard } = await scenario(t);
  const focused = () => page.evaluate(selector => document.querySelector(selector).shadowRoot.activeElement?.id, widget);
  await button('Segment info').waitFor();
  await page.keyboard.press('Tab');
  assert.equal(await focused(), 'open');
  await page.keyboard.press('Enter');
  assert.equal(await focused(), 'close');
  await button('Copy details').waitFor();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await focused(), 'refresh');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  assert.equal(await focused(), 'creator');
  await page.keyboard.press('Tab');
  assert.equal(await focused(), 'action');
  await page.keyboard.press('Enter');
  await button('Copied').waitFor();
  assert.match(await clipboard(), /Alex Rivera/);
  await page.keyboard.press('Escape');
  assert.equal(await focused(), 'open');
  assert.equal(await button('Segment info').getAttribute('aria-expanded'), 'false');
  void open;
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

test('long and right-to-left names wrap inside the card', async t => {
  for (const name of ['Alexandria'.repeat(12), 'אלכס ריברה Rivera']) {
    const { page, open, ready } = await scenario(t, { athlete: `<h1 class="athlete-name">${name}</h1>` });
    await page.setViewportSize({ width: 320, height: 560 });
    await open();
    await ready();
    assert.equal(await page.locator('#name').textContent(), name);
    assert.equal(await page.locator('#panel').evaluate(el => el.scrollWidth <= el.clientWidth), true);
  }
});

test('a private profile keeps the creation date and numeric link', async t => {
  const { page, open, ready, message } = await scenario(t, {
    async respond(url, route) {
      if (url.pathname !== '/athletes/42') return;
      await route.fulfill({ status: 403 });
      return true;
    }
  });
  await open();
  await ready();
  assert.equal(await page.locator('#date').textContent(), 'September 14, 2023');
  await page.getByRole('link', { name: /Athlete #42/ }).waitFor();
  assert.equal(await message(), '');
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
  assert.equal(await page.locator('#time').textContent(), '');
  assert.equal(await page.locator('#when').getAttribute('datetime'), null);
  assert.equal(await page.locator('#name').textContent(), '<img src=x> Lee');
  assert.equal(await page.locator(widget + ' img').count(), 0);
  assert.deepEqual(requests, [historyPath, '/athletes/42']);
});

test('uses athlete pictures from the expected CDN and falls back to initials on failure', async t => {
  const { page, requests, open, ready } = await scenario(t, {
    athlete: profile + '<div class="page container"><img src="' + image + '"></div>',
    async respond(url, route) {
      if (url.href !== image) return;
      await route.abort();
      return true;
    }
  });
  await open();
  await ready();
  await page.locator('#avatar').getByText('AR').waitFor();
  await page.locator('#avatar img').waitFor({ state: 'detached' });
  assert.deepEqual(requests, [historyPath, '/athletes/42', image]);
});

test('shows a placeholder icon when the creator has no name', async t => {
  const { page, open, ready } = await scenario(t, { athlete: '<h1>Sign in</h1>' });
  await open();
  await ready();
  assert.equal(await page.locator('#initials').textContent(), '');
  assert.equal(await page.locator('#avatar .person').isVisible(), true);
});

for (const [kind, athlete, expected] of [
  ['schema.org data', nextProfile({ next: null }), 'Alex Rivera'],
  ['Next.js page data', nextProfile({ person: null }), 'Sam Lee'],
  ['data about another athlete', nextProfile({ person: '99', next: '99' }), 'Athlete #42']
]) {
  test('reads the current profile page layout from ' + kind, async t => {
    const { page, requests, open, ready } = await scenario(t, { athlete });
    await open();
    await ready();
    assert.equal(await page.locator('#name').textContent(), expected);
    const avatar = image.replace('large', 'medium');
    assert.deepEqual(requests.includes(avatar), expected !== 'Athlete #42');
    if (expected !== 'Athlete #42') await page.locator('#avatar img').waitFor();
  });
}

test('follows the redirect for pro athletes without leaving the origin', async t => {
  const { page, requests, open, ready } = await scenario(t, {
    async respond(url, route) {
      if (url.pathname === '/athletes/42') {
        await route.fulfill({ status: 308, headers: { Location: '/pros/42' } });
        return true;
      }
      if (url.pathname === '/pros/42') {
        await route.fulfill({ contentType: 'text/html', body: nextProfile({ person: null, next: null })
          .replace('Log in', 'Follow') + '<h1 class="athlete-name">Alex Rivera</h1>' });
        return true;
      }
    }
  });
  await open();
  await ready();
  assert.equal(await page.locator('#name').textContent(), 'Alex Rivera');
  assert.deepEqual(requests, [historyPath, '/athletes/42', '/pros/42']);
});

test('accepts Rails-style creation times', async t => {
  const { page, open, ready } = await scenario(t, { segment: { ...record, created_at: '2023-09-14 15:37:00 UTC' } });
  await open();
  await ready();
  assert.equal(await page.locator('#when').getAttribute('datetime'), '2023-09-14T15:37:00.000Z');
});

for (const [reason, response, expected] of [
  ['expired session', { status: 401 }, /^Sign in to Strava/],
  ['login page', { contentType: 'text/html', body: '<form></form>' }, /signed in/],
  ['rate limit', { status: 429, headers: { 'Retry-After': '1' } }, /^Too many requests to Strava\.( Try again in 0:01\.)?$/],
  ['server error', { status: 503 }, /could not load this segment/],
  ['malformed response', { contentType: 'application/json', body: '{' }, /Could not read/],
  ['empty history', { json: { segment: {} } }, /no creator/],
  ['network failure', null, /connection/]
]) {
  test(reason + ' shows a helpful message and allows a retry', async t => {
    const { page, open, ready, button, requests, message } = await scenario(t, {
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
    assert.match(await message(), expected);
    assert.equal(await page.locator('#notice').getAttribute('class'), 'notice row error');
    assert.equal(await page.locator('#details').isVisible(), false);
    await button('Try again').click();
    await ready();
    await button('Refresh').click();
    await ready();
    assert.deepEqual(requests, [historyPath, historyPath, historyPath]);
  });
}

test('a rate limit pauses retries for a minute, even on another segment', async t => {
  const { page, open, button, requests, message } = await scenario(t, {
    async respond(url, route) {
      await route.fulfill({ status: 429 });
      return true;
    }
  });
  await open();
  await button('Try again').waitFor();
  assert.match(await message(), /^Too many requests to Strava\. Try again in (1:00|0:59)\.$/);
  assert.equal(await button('Try again').getAttribute('aria-disabled'), 'true');
  // A real click on the paused button must not send anything.
  await button('Try again').click({ force: true });
  await page.locator('#message').getByText(/Try again in 0:5\d\./).waitFor();
  assert.deepEqual(requests, [historyPath]);
  await page.evaluate(() => history.pushState({}, '', '/segments/456'));
  await open();
  await page.locator('#message').getByText(/^Too many requests/).waitFor();
  assert.deepEqual(requests, [historyPath]);
});

test('a rate-limited refresh keeps the previous details until the next success', async t => {
  const { page, open, ready, button, message, clipboard } = await scenario(t, {
    async respond(url, route, count) {
      if (count !== 3) return;
      await route.fulfill({ status: 429, headers: { 'Retry-After': '2' } });
      return true;
    }
  });
  await open();
  await ready();
  await button('Refresh').click();
  await page.getByText(/Too many requests/).waitFor();
  assert.equal(await page.locator('#details').isVisible(), true);
  assert.equal(await page.locator('#date').textContent(), 'September 14, 2023');
  assert.match(await message(), /Showing the previous details\./);
  assert.equal(await page.locator('#notice').getAttribute('class'), 'notice row warning');
  assert.equal(await button('Refresh').getAttribute('aria-disabled'), 'true');
  await button('Copy details').click();
  await button('Copied').waitFor();
  assert.match(await clipboard(), /Alex Rivera/);
  await button('Refresh').click();
  await page.getByText('Loading segment…').waitFor();
  await ready();
  assert.equal(await message(), '');
  assert.equal(await page.locator('#notice').isVisible(), false);
});

for (const [reason, response] of [
  ['a rate limit', { status: 429, headers: { 'Retry-After': '1' } }],
  ['a network failure', null]
]) {
  test('a refresh keeps the known creator when the profile hits ' + reason, async t => {
    const { page, requests, open, ready, button, message, clipboard } = await scenario(t, {
      athlete: profile + '<div class="page container"><img src="' + image + '"></div>',
      async respond(url, route, count) {
        if (url.pathname !== '/athletes/42' || count < 4) return;
        if (response) await route.fulfill(response);
        else await route.abort();
        return true;
      }
    });
    await open();
    await ready();
    await button('Refresh').click();
    await page.locator('#message').getByText(/^Couldn't refresh the creator's name\. Showing the previous one\./).waitFor();
    assert.equal(await page.locator('#name').textContent(), 'Alex Rivera');
    await page.locator('#avatar img').waitFor();
    assert.equal(await page.locator('#notice').getAttribute('class'), 'notice row warning');
    await button('Copy details').click();
    await button('Copied').waitFor();
    assert.match(await clipboard(), /^Created by: Alex Rivera \(/m);
    assert.deepEqual(requests.filter(path => !path.startsWith('https:')),
      [historyPath, '/athletes/42', historyPath, '/athletes/42']);
  });
}

test('a profile that fails on the first load explains the missing name', async t => {
  const { page, open, ready, message } = await scenario(t, {
    async respond(url, route) {
      if (url.pathname !== '/athletes/42') return;
      await route.fulfill({ status: 500 });
      return true;
    }
  });
  await open();
  await ready();
  assert.equal(await page.locator('#name').textContent(), 'Athlete #42');
  assert.equal(await message(), "Couldn't load the creator's name. Try Refresh later.");
});

test('a login redirect is not followed and no data goes to another origin', async t => {
  const { open, button, requests, message } = await scenario(t, {
    async respond(url, route) {
      await route.fulfill({ status: 302, headers: { Location: 'https://example.org/login' } });
      return true;
    }
  });
  await open();
  await button('Try again').waitFor();
  assert.match(await message(), /Sign in/);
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
  assert.equal(await button('Refresh').count(), 0);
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

test('works under a strict page CSP with Trusted Types', async t => {
  const { page, open, ready, button, clipboard } = await scenario(t, {
    athlete: nextProfile(),
    headers: {
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'self'; " +
        "require-trusted-types-for 'script'; trusted-types 'none'"
    }
  });
  const background = selector => page.locator(selector).evaluate(el => getComputedStyle(el).backgroundColor);
  assert.equal(await background('#open'), 'rgb(14, 27, 45)');
  await open();
  await ready();
  assert.equal(await background('#panel'), 'rgb(255, 255, 255)');
  assert.equal(await page.locator('#name').textContent(), 'Alex Rivera');
  await page.locator('#avatar img').evaluate(img => img.complete || new Promise(done => { img.onload = done; }));
  assert.equal(await page.locator('#avatar img').evaluate(img => img.naturalWidth), 1);
  await button('Copy details').click();
  await button('Copied').waitFor();
  assert.match(await clipboard(), /Alex Rivera/);
});

test('copies through a fallback when the page blocks the Clipboard API', async t => {
  const { page, open, ready, button, clipboard } = await scenario(t, {
    headers: { 'Permissions-Policy': 'clipboard-write=()' }
  });
  await open();
  await ready();
  await page.evaluate(() => navigator.clipboard.writeText('old').catch(() => {}));
  await button('Copy details').click();
  await button('Copied').waitFor();
  assert.match(await clipboard(), /^https:\/\/www\.strava\.com\/segments\/123\n/);
  const focused = await page.evaluate(selector => document.querySelector(selector).shadowRoot.activeElement?.id, widget);
  assert.equal(focused, 'action');
});

test('follows dark mode, forced colors and print settings', async t => {
  const { page, open, ready } = await scenario(t);
  const style = (selector, property) => page.locator(selector).evaluate((el, name) => getComputedStyle(el)[name], property);
  await open();
  await ready();
  await page.emulateMedia({ colorScheme: 'dark' });
  assert.equal(await style('#panel', 'backgroundColor'), 'rgb(23, 33, 48)');
  assert.equal(await style('#name', 'color'), 'rgb(232, 238, 246)');
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'active' });
  assert.equal(await style('#action', 'borderTopStyle'), 'solid');
  await page.emulateMedia({ forcedColors: 'none', media: 'print' });
  assert.equal(await page.locator(widget).isVisible(), false);
});

test('speaks Russian when the browser does', async t => {
  const { page, open, ready, button, clipboard } = await scenario(t, { lang: 'ru' });
  await open();
  await ready();
  assert.equal(await page.locator(widget).getAttribute('lang'), 'ru');
  assert.equal(await page.locator('#date').textContent(), '14 сентября 2023 г.');
  assert.match(await page.locator('#time').textContent(), /^18:37 /);
  await page.getByRole('link', { name: /Alex Rivera.*откроется в новой вкладке/ }).waitFor();
  await button('Скопировать сведения').click();
  await button('Скопировано').waitFor();
  assert.equal(await clipboard(), [
    origin + '/segments/123',
    'Автор: Alex Rivera (' + origin + '/athletes/42)',
    'Создан: 14 сентября 2023 г. 18:37 (Europe/Moscow), 2023-09-14 15:37 UTC'
  ].join('\n'));
});

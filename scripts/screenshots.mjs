// Renders the README and Chrome Web Store images from the unpacked extension with fictional data.
// Usage: node scripts/screenshots.mjs [--states DIR]
// --states also renders every card state into DIR for a visual review.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const extension = process.env.EXTENSION_PATH || root;
const docs = resolve(root, 'docs');
const store = resolve(docs, 'store');
const statesFlag = process.argv.indexOf('--states');
const statesDir = statesFlag > 0 ? resolve(process.argv[statesFlag + 1]) : null;
const origin = 'https://www.strava.com';
const historyPath = '/athlete/segments/123/history';
const mockPage = await readFile(resolve(import.meta.dirname, 'fixtures/segment-page.html'), 'utf8');
const plainPage = '<!doctype html><style>body { background: #f3f6fa }</style><main></main>';
const record = { segment: { created_by_id: 42, created_at: '2023-09-14T15:37:00Z' } };
const profile = '<h1 class="athlete-name">Alex Rivera</h1>';
const contexts = new Map();

// Pages of a persistent context share its scale, so keep one context per language and scale.
function launch(lang, scale = 2) {
  const key = lang + '@' + scale;
  if (!contexts.has(key)) {
    contexts.set(key, chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: true,
      args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension, '--lang=' + lang],
      env: { ...process.env, LANGUAGE: lang.replace('-', '_') },
      locale: lang,
      timezoneId: lang === 'ru' ? 'Europe/Moscow' : 'America/New_York',
      deviceScaleFactor: scale,
      serviceWorkers: 'block'
    }).then(async context => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
      await context.route('**/*', route => route.abort());
      return context;
    }));
  }
  return contexts.get(key);
}

// Opens the fixture segment page. `respond` may answer or delay any Strava request.
async function scene({
  lang = 'en-US', page: body = plainPage, width = 680, height = 460, scale = 2, scheme = 'light',
  forced = 'none', athlete = profile, segment = record, respond, expand = true
} = {}) {
  const page = await (await launch(lang, scale)).newPage();
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme: scheme, forcedColors: forced, reducedMotion: 'reduce' });
  let count = 0;
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && url.pathname === '/segments/123') {
      return route.fulfill({ contentType: 'text/html', body });
    }
    count += 1;
    if (await respond?.(url, route, count)) return;
    if (url.pathname === historyPath) return route.fulfill({ json: segment });
    if (url.pathname === '/athletes/42') return route.fulfill({ contentType: 'text/html', body: athlete });
    return route.abort();
  });
  await page.goto(origin + '/segments/123');
  const widget = page.locator('#strava-segment-data-widget');
  await page.locator('#open').waitFor();
  if (expand) await page.locator('#open').click();
  return { page, widget };
}

const ready = page => page.locator('#details[aria-busy="false"]').waitFor();

// A crop with a margin around the widget, as used in the README.
async function crop(page, file) {
  await page.mouse.move(0, 0);
  const box = await page.locator('#strava-segment-data-widget').boundingBox();
  const clip = { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 };
  await page.screenshot({ path: file, clip, animations: 'disabled' });
  await page.close();
}

async function full(page, file) {
  await page.mouse.move(0, 0);
  await page.screenshot({ path: file, animations: 'disabled' });
  await page.close();
}

await mkdir(store, { recursive: true });

// README images.
{
  const { page } = await scene({ expand: false });
  await crop(page, resolve(docs, 'button.png'));
}
for (const [scheme, file] of [['light', 'card.png'], ['dark', 'card-dark.png']]) {
  const { page } = await scene({ scheme });
  await ready(page);
  await crop(page, resolve(docs, file));
}

// Chrome Web Store screenshots: 640x400 CSS pixels at 2x give exactly 1280x800.
const shot = { page: mockPage, width: 640, height: 400, scale: 2 };
{
  const { page } = await scene(shot);
  await ready(page);
  await full(page, resolve(store, 'screenshot-1-card.png'));
}
{
  const { page } = await scene({ ...shot, scheme: 'dark' });
  await ready(page);
  await full(page, resolve(store, 'screenshot-2-dark.png'));
}
{
  const { page } = await scene(shot);
  await ready(page);
  await page.locator('#action').click();
  await page.locator('#action.done').waitFor();
  await full(page, resolve(store, 'screenshot-3-copied.png'));
}
{
  const { page } = await scene({ ...shot, lang: 'ru' });
  await ready(page);
  await full(page, resolve(store, 'screenshot-4-russian.png'));
}
{
  const { page } = await scene({ ...shot, expand: false });
  await full(page, resolve(store, 'screenshot-5-button.png'));
}

// Small promo tile, 440x280. No text, per the store's guidance.
{
  const page = await (await launch('en-US', 1)).newPage();
  await page.setViewportSize({ width: 440, height: 280 });
  await page.setContent(`<!doctype html><body style="margin:0">
    <svg width="440" height="280" viewBox="0 0 440 280" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#132742"/><stop offset="1" stop-color="#0a1422"/></linearGradient></defs>
      <rect width="440" height="280" fill="url(#g)"/>
      <g fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="2">
        <path d="M-20 250C80 220 140 260 240 225S380 170 460 190"/>
        <path d="M-20 205C90 175 150 215 250 180S370 120 460 140"/>
        <path d="M-20 160C100 130 160 170 260 135S360 70 460 90"/>
        <path d="M-20 115C110 85 170 125 270 90S350 20 460 40"/>
      </g>
      <path d="M98 196 178 98 228 146 342 62" fill="none" stroke="#ff8147" stroke-width="26"
        stroke-linejoin="round" stroke-linecap="round"/>
      <g fill="#fff"><circle cx="98" cy="196" r="24"/><circle cx="342" cy="62" r="24"/></g>
    </svg></body>`);
  await page.screenshot({ path: resolve(store, 'promo-small.png') });
  await page.close();
}

// The store icon: 96x96 artwork with 16 px of transparent padding.
{
  const page = await (await launch('en-US', 1)).newPage();
  await page.setViewportSize({ width: 128, height: 128 });
  const svg = await readFile(resolve(docs, 'icon.svg'), 'utf8');
  await page.setContent(`<!doctype html><body style="margin:0;background:transparent">
    <img style="display:block;margin:16px" width="96" height="96"
      src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`);
  await page.locator('img').evaluate(img => img.decode());
  const icon = await page.screenshot({ omitBackground: true });
  // The packaged icon and the store upload are the same image.
  await writeFile(resolve(store, 'icon-128.png'), icon);
  await writeFile(resolve(root, 'icons/128.png'), icon);
  await page.close();
}

if (statesDir) {
  await mkdir(statesDir, { recursive: true });
  const hold = predicate => async (url, route) => {
    if (!predicate(url)) return false;
    await new Promise(() => {});
  };
  const fail = (predicate, response) => async (url, route, count) => {
    if (!predicate(url, count)) return false;
    await route.fulfill(response);
    return true;
  };
  const list = [
    ['loading-segment', { respond: hold(url => url.pathname === historyPath) }, page => page.getByText('Loading segment…').waitFor()],
    ['loading-creator', { respond: hold(url => url.pathname === '/athletes/42') }, page => page.getByText('Loading creator…').waitFor()],
    ['error-signin', { respond: fail(url => url.pathname === historyPath, { status: 401 }) }, page => page.locator('.notice.error').waitFor()],
    ['error-rate', { respond: fail(url => url.pathname === historyPath, { status: 429, headers: { 'Retry-After': '95' } }) }, page => page.locator('.notice.error').waitFor()],
    ['warning-profile', { respond: fail(url => url.pathname === '/athletes/42', { status: 500 }) }, ready],
    ['long-name', { athlete: '<h1 class="athlete-name">Maximiliana Alexandrovna Konstantinopolskaya-Vandenberghe</h1>' }, ready],
    ['rtl-name', { athlete: '<h1 class="athlete-name">אלכס ריברה</h1>' }, ready],
    ['no-creator', { segment: { segment: { created_at: '2023-09-14T15:37:00Z' } } }, ready],
    ['narrow-320', { width: 320, height: 480 }, ready],
    ['forced-colors', { forced: 'active' }, ready],
    ['forced-colors-dark', { forced: 'active', scheme: 'dark' }, ready],
    ['dark-error', { scheme: 'dark', respond: fail(url => url.pathname === historyPath, { status: 429 }) }, page => page.locator('.notice.error').waitFor()],
    ['russian', { lang: 'ru' }, ready]
  ];
  for (const [name, options, wait] of list) {
    const { page } = await scene(options);
    await wait(page);
    await crop(page, resolve(statesDir, name + '.png'));
  }
  {
    // A refresh that hits the rate limit keeps the previous result.
    const { page } = await scene({ respond: fail((url, count) => count === 3, { status: 429, headers: { 'Retry-After': '75' } }) });
    await ready(page);
    await page.locator('#refresh').click();
    await page.locator('.notice.warning').waitFor();
    await crop(page, resolve(statesDir, 'warning-refresh-rate.png'));
  }
  {
    const { page } = await scene({});
    await ready(page);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.screenshot({ path: resolve(statesDir, 'focus-creator.png'), animations: 'disabled' });
    await page.close();
  }
  {
    const { page } = await scene({ expand: false });
    await page.keyboard.press('Tab');
    await crop(page, resolve(statesDir, 'focus-button.png'));
  }
}

for (const context of contexts.values()) await (await context).close();

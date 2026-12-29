import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { test } from 'node:test';

// Checks the unpacked extension. CI points EXTENSION_PATH at the extracted release ZIP.
const repository = resolve(import.meta.dirname, '..');
const extension = process.env.EXTENSION_PATH || repository;
const read = file => readFileSync(join(extension, file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const locales = readdirSync(join(extension, '_locales')).sort();
const messages = Object.fromEntries(locales.map(locale => [locale, JSON.parse(read(`_locales/${locale}/messages.json`))]));
const tokens = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();

test('asks for nothing beyond showing a card on Strava segment pages', () => {
  assert.equal(manifest.manifest_version, 3);
  for (const key of ['permissions', 'optional_permissions', 'host_permissions', 'optional_host_permissions',
    'background', 'web_accessible_resources', 'externally_connectable', 'content_security_policy']) {
    assert.equal(manifest[key], undefined, key);
  }
  assert.deepEqual(manifest.content_scripts, [{
    matches: ['https://www.strava.com/segments/*'],
    js: ['data.js', 'content.js']
  }]);
});

test('matches the package version and meets store limits', () => {
  const pkg = JSON.parse(readFileSync(join(repository, 'package.json'), 'utf8'));
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.equal(manifest.version, pkg.version);
  assert.ok(locales.includes(manifest.default_locale));
  for (const [locale, strings] of Object.entries(messages)) {
    assert.ok(strings.extName.message.length <= 75, locale + ' name');
    assert.ok(strings.extDescription.message.length <= 132, locale + ' description');
  }
});

test('every locale translates every string the card uses, with the same placeholders', () => {
  const source = read('content.js');
  const used = [...source.match(/const keys = \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map(match => match[1]);
  const english = messages[manifest.default_locale];
  for (const key of used) assert.ok(english[key], 'missing ' + key);
  for (const [locale, strings] of Object.entries(messages)) {
    assert.deepEqual(Object.keys(strings).sort(), Object.keys(english).sort(), locale);
    for (const [key, { message }] of Object.entries(strings)) {
      assert.deepEqual(tokens(message), tokens(english[key].message), `${locale}.${key}`);
      // "$" starts a chrome.i18n substitution. The card uses {name} placeholders instead.
      assert.ok(!message.includes('$'), `${locale}.${key}`);
    }
  }
});

test('ships square icons of the declared sizes', () => {
  for (const [size, file] of Object.entries(manifest.icons)) {
    const png = readFileSync(join(extension, file));
    assert.equal(png.toString('latin1', 1, 4), 'PNG', file);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [Number(size), Number(size)], file);
  }
});

test('the release contains exactly the runtime files', { skip: !process.env.EXTENSION_PATH }, () => {
  const files = [];
  const walk = dir => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else files.push(relative(extension, path));
    }
  };
  walk(extension);
  assert.deepEqual(files.sort(), [
    ...locales.map(locale => `_locales/${locale}/messages.json`),
    'content.js', 'data.js',
    ...Object.values(manifest.icons),
    'manifest.json'
  ].sort());
});

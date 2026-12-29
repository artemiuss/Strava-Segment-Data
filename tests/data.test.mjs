import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';

// Load the shipped file, as the browser does, without a DOM.
const extension = process.env.EXTENSION_PATH || resolve(import.meta.dirname, '..');
const source = readFileSync(resolve(extension, 'data.js'), 'utf8');
const data = vm.runInNewContext(source + '\nsegmentData', {
  console, URL, AbortSignal, location: new URL('https://www.strava.com/segments/123')
});
const now = Date.UTC(2026, 11, 29, 12);
const parse = value => data.timestamp(value, now)?.toISOString() ?? null;

test('reads every common timestamp format as the same instant', () => {
  const instant = '2023-09-14T15:37:00.000Z';
  for (const value of [
    '2023-09-14T15:37:00Z',
    '2023-09-14T15:37:00.000Z',
    '2023-09-14T15:37:00.000412Z',
    '2023-09-14T15:37Z',
    '2023-09-14t15:37:00z',
    '2023-09-14T18:37:00+03:00',
    '2023-09-14T08:37:00-0700',
    '2023-09-14T21:07:00+05:30',
    '2023-09-14T10:37:00-05',
    '2023-09-14 15:37:00 UTC',
    '2023-09-14 15:37:00 GMT',
    '2023-09-14 08:37:00 -0700',
    '2023-09-14T15:37:00',
    '  2023-09-14T15:37:00Z ',
    1694705820,
    1694705820000
  ]) {
    assert.equal(parse(value), instant, JSON.stringify(value));
  }
  assert.equal(parse('2023-09-14T15:37:00.5Z'), '2023-09-14T15:37:00.500Z');
  assert.equal(parse('2024-02-29T00:00:00Z'), '2024-02-29T00:00:00.000Z');
});

test('rejects impossible, implausible and malformed timestamps', () => {
  for (const value of [
    '2024-02-31T15:10:00Z', '2023-02-29T00:00:00Z', '2023-13-01T00:00:00Z', '2023-09-00T00:00:00Z',
    '2023-09-14T24:00:00Z', '2023-09-14T15:60:00Z', '2023-09-14T15:37:61Z', '2023-09-14T15:37:00+24:00',
    '2023-09-14T15:37:00+05:60', '2023-09-14', '2023-09-14T15', '14/09/2023 15:37', 'September 14, 2023',
    '2023-09-14T15:37:00Z trailing', '1999-12-31T23:59:59Z', '2027-01-01T00:00:00Z', '',
    'bad', 0, -1, NaN, Infinity, null, undefined, {}, [], true
  ]) {
    assert.equal(parse(value), null, JSON.stringify(value) ?? String(value));
  }
  // A small clock difference between Strava and the computer is fine.
  assert.equal(parse('2026-12-29T18:00:00Z'), '2026-12-29T18:00:00.000Z');
});

test('waits as long as Retry-After asks, within sensible bounds', () => {
  assert.equal(data.retryAfter(null, now), 60);
  assert.equal(data.retryAfter('', now), 60);
  assert.equal(data.retryAfter('soon', now), 60);
  assert.equal(data.retryAfter('120', now), 120);
  assert.equal(data.retryAfter(' 5 ', now), 5);
  assert.equal(data.retryAfter('0', now), 1);
  assert.equal(data.retryAfter('86400', now), 900);
  assert.equal(data.retryAfter(new Date(now + 30500).toUTCString(), now), 30);
  assert.equal(data.retryAfter(new Date(now - 5000).toUTCString(), now), 1);
});

test('only numeric segment pages count', () => {
  const id = path => vm.runInNewContext(source + '\nsegmentData', {
    console, URL, AbortSignal, location: new URL('https://www.strava.com' + path)
  }).currentId();
  assert.equal(id('/segments/123'), '123');
  assert.equal(id('/segments/123/'), '123');
  for (const path of ['/segments/0', '/segments/0123', '/segments/123/edit', '/segments/explore', '/segments/12a']) {
    assert.equal(id(path), null, path);
  }
});

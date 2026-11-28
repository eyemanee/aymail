import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountColorIndex, escapeHtml, formatListDate, formatSize, initials, stratumOf } from '../src/lib/format.js';

test('escapeHtml escapes the five HTML characters', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  assert.equal(escapeHtml(null), '');
});

test('stratumOf groups dates into temporal strata', () => {
  const now = new Date(2026, 10, 28, 15, 0);
  assert.equal(stratumOf(new Date(2026, 10, 28, 8, 0), now), 'today');
  assert.equal(stratumOf(new Date(2026, 10, 27, 23, 0), now), 'yesterday');
  assert.equal(stratumOf(new Date(2026, 10, 23, 9, 0), now), 'week');
  assert.equal(stratumOf(new Date(2026, 10, 5), now), 'month');
  assert.equal(stratumOf(new Date(2025, 0, 1), now), 'older');
  assert.equal(stratumOf('not a date', now), 'older');
});

test('formatListDate returns a non-empty label and handles invalid dates', () => {
  const now = new Date(2026, 10, 28, 15, 0);
  assert.ok(formatListDate(new Date(2026, 10, 28, 9, 5), 'fr', now).length > 0);
  assert.equal(formatListDate('nope', 'fr', now), '');
});

test('formatSize uses localized units', () => {
  assert.equal(formatSize(512, 'fr'), '512 o');
  assert.equal(formatSize(1536, 'en'), '1.5 KB');
  assert.equal(formatSize(1536, 'fr'), '1,5 Ko');
  assert.equal(formatSize(5 * 1024 * 1024, 'fr'), '5,0 Mo');
});

test('initials', () => {
  assert.equal(initials('Aymane Elbouanani'), 'AE');
  assert.equal(initials('bob@example.com'), 'B');
  assert.equal(initials('"Élodie"'), 'É');
  assert.equal(initials(''), '?');
});

test('accountColorIndex is stable and in range', () => {
  const a = accountColorIndex('abc');
  assert.equal(a, accountColorIndex('abc'));
  for (const id of ['x', 'y', 'compte-1', '']) {
    const i = accountColorIndex(id);
    assert.ok(i >= 0 && i < 5);
  }
});

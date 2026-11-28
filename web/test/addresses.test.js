import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayName, formatAddress, isEmail, parseAddressList } from '../src/lib/addresses.js';

test('isEmail', () => {
  assert.ok(isEmail('a.b+tag@example.co.uk'));
  assert.ok(!isEmail('nope'));
  assert.ok(!isEmail('a@b'));
  assert.ok(!isEmail('a b@example.com'));
});

test('parseAddressList respects quotes, angle brackets and both separators', () => {
  const r = parseAddressList('"Doe, John" <john@ex.com>, jane@ex.com; Bob <bob@ex.com>, nope');
  assert.deepEqual(r.valid, [
    { name: 'Doe, John', address: 'john@ex.com' },
    { name: '', address: 'jane@ex.com' },
    { name: 'Bob', address: 'bob@ex.com' },
  ]);
  assert.deepEqual(r.invalid, ['nope']);
  assert.deepEqual(parseAddressList('  '), { valid: [], invalid: [] });
});

test('formatAddress quotes names with special characters', () => {
  assert.equal(formatAddress({ name: 'Doe, John', address: 'j@ex.com' }), '"Doe, John" <j@ex.com>');
  assert.equal(formatAddress({ name: 'Bob', address: 'b@ex.com' }), 'Bob <b@ex.com>');
  assert.equal(formatAddress({ name: '', address: 'b@ex.com' }), 'b@ex.com');
  assert.equal(displayName({ name: '', address: 'b@ex.com' }), 'b@ex.com');
});

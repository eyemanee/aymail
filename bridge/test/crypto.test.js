import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decrypt, deriveKey, encrypt, safeEqual } from '../src/crypto.js';

const SECRET = 'x'.repeat(40);

test('deriveKey rejects short secrets', () => {
  assert.throws(() => deriveKey('short'));
  assert.throws(() => deriveKey(undefined));
});

test('encrypt/decrypt round-trip', () => {
  const key = deriveKey(SECRET);
  const payload = encrypt(key, 'mot de passe é ✓');
  assert.notEqual(payload, 'mot de passe é ✓');
  assert.equal(decrypt(key, payload), 'mot de passe é ✓');
});

test('decrypt fails with the wrong key', () => {
  const payload = encrypt(deriveKey(SECRET), 'secret');
  assert.throws(() => decrypt(deriveKey('y'.repeat(40)), payload));
});

test('decrypt detects tampering', () => {
  const key = deriveKey(SECRET);
  const buf = Buffer.from(encrypt(key, 'secret'), 'base64');
  buf[buf.length - 1] ^= 0xff;
  assert.throws(() => decrypt(key, buf.toString('base64')));
});

test('safeEqual', () => {
  assert.equal(safeEqual('abc', 'abc'), true);
  assert.equal(safeEqual('abc', 'abd'), false);
  assert.equal(safeEqual('abc', 'abcd'), false);
});

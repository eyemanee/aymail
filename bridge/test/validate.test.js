import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUids, validateAccountInput, validateAccountPatch, validateOutgoing } from '../src/validate.js';
import { detectProvider } from '../src/providers.js';

const base = {
  email: 'me@example.com',
  password: 'pw',
  imap: { host: 'imap.example.com', port: 993, secure: true },
  smtp: { host: 'smtp.example.com', port: 587, secure: false },
};

test('validateAccountInput accepts a valid account and fills defaults', () => {
  const v = validateAccountInput(base);
  assert.equal(v.username, 'me@example.com');
  assert.equal(v.name, 'me@example.com');
  assert.equal(v.appendSent, true);
  assert.equal(v.smtp.secure, false);
});

test('validateAccountInput rejects bad input', () => {
  assert.throws(() => validateAccountInput({ ...base, email: 'nope' }));
  assert.throws(() => validateAccountInput({ ...base, password: '' }));
  assert.throws(() => validateAccountInput({ ...base, imap: { host: 'x', port: 70000 } }));
  assert.throws(() => validateAccountInput({ ...base, smtp: { host: 'bad host;rm', port: 25 } }));
});

test('validateAccountPatch ignores empty password', () => {
  const p = validateAccountPatch({ password: '', name: 'Pro' });
  assert.equal(p.password, undefined);
  assert.equal(p.name, 'Pro');
});

test('parseUids', () => {
  assert.deepEqual(parseUids(['3', 4]), [3, 4]);
  assert.throws(() => parseUids([]));
  assert.throws(() => parseUids(['1:*']));
  assert.throws(() => parseUids([-1]));
});

test('validateOutgoing', () => {
  assert.throws(() => validateOutgoing({ subject: 'x' }));
  assert.throws(() => validateOutgoing({ to: ['not-an-email'] }));
  const ok = validateOutgoing({ bcc: ['x@y.fr'], subject: 'Salut' });
  assert.deepEqual(ok.to, []);
  assert.deepEqual(ok.bcc, ['x@y.fr']);
  assert.deepEqual(validateOutgoing({}, { requireRecipients: false }).to, []);
});

test('detectProvider', () => {
  assert.equal(detectProvider('a@gmail.com').id, 'gmail');
  assert.equal(detectProvider('a@ik.me').id, 'infomaniak');
  assert.equal(detectProvider('a@unknown.tld'), null);
  assert.equal(detectProvider('garbage'), null);
});

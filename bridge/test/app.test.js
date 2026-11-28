import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { deriveKey } from '../src/crypto.js';
import { AccountStore } from '../src/store.js';

const TOKEN = 't'.repeat(48);
const ORIGIN = 'https://eyemanee.github.io';
let server;
let baseUrl;
let dir;
const calls = [];

// Test double for the IMAP/SMTP layer: lets us test HTTP behaviour without a mail server.
const mail = {
  async testConnection(acc) {
    calls.push(['test', acc.email]);
    if (acc.password === 'wrong') {
      const e = new Error('auth');
      e.authenticationFailed = true;
      throw e;
    }
    return true;
  },
  async listFolders() {
    return [{ path: 'INBOX', name: 'INBOX' }];
  },
};

const silent = { info() {}, error() {} };
const auth = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };
const account = {
  email: 'me@example.com',
  password: 'right',
  imap: { host: 'imap.example.com', port: 993, secure: true },
  smtp: { host: 'smtp.example.com', port: 465, secure: true },
};

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'aymail-app-'));
  const store = new AccountStore(dir, deriveKey('m'.repeat(40)));
  await store.load();
  const app = createApp({ token: TOKEN, store, allowedOrigins: [ORIGIN], mail, log: silent });
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
});

test('createApp refuses a weak token', () => {
  assert.throws(() => createApp({ token: 'short', store: {} }));
});

test('health is public', async () => {
  const r = await fetch(`${baseUrl}/health`);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).ok, true);
});

test('api requires the token', async () => {
  assert.equal((await fetch(`${baseUrl}/api/accounts`)).status, 401);
  const r = await fetch(`${baseUrl}/api/accounts`, { headers: auth });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), []);
});

test('CORS only for allowed origins', async () => {
  const ok = await fetch(`${baseUrl}/api/accounts`, { method: 'OPTIONS', headers: { Origin: ORIGIN } });
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('access-control-allow-origin'), ORIGIN);
  const ko = await fetch(`${baseUrl}/api/accounts`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
  assert.equal(ko.headers.get('access-control-allow-origin'), null);
});

test('account lifecycle without leaking the password', async () => {
  const bad = await fetch(`${baseUrl}/api/accounts`, { method: 'POST', headers: auth, body: JSON.stringify({ ...account, password: 'wrong' }) });
  assert.equal(bad.status, 422);
  assert.equal((await bad.json()).error, 'MAIL_AUTH_FAILED');

  const created = await fetch(`${baseUrl}/api/accounts`, { method: 'POST', headers: auth, body: JSON.stringify(account) });
  assert.equal(created.status, 201);
  const acc = await created.json();
  assert.equal(acc.password, undefined);
  assert.equal(acc.isDefault, true);

  const dup = await fetch(`${baseUrl}/api/accounts`, { method: 'POST', headers: auth, body: JSON.stringify(account) });
  assert.equal(dup.status, 409);

  const listed = await (await fetch(`${baseUrl}/api/accounts`, { headers: auth })).text();
  assert.ok(!listed.includes('right'));

  const patched = await fetch(`${baseUrl}/api/accounts/${acc.id}`, { method: 'PATCH', headers: auth, body: JSON.stringify({ name: 'Travail' }) });
  assert.equal((await patched.json()).name, 'Travail');

  const folders = await fetch(`${baseUrl}/api/accounts/${acc.id}/folders`, { headers: auth });
  assert.equal((await folders.json())[0].path, 'INBOX');

  const del = await fetch(`${baseUrl}/api/accounts/${acc.id}`, { method: 'DELETE', headers: auth });
  assert.equal(del.status, 204);
  assert.equal((await fetch(`${baseUrl}/api/accounts/${acc.id}/folders`, { headers: auth })).status, 404);
});

test('validation errors return 400', async () => {
  const r = await fetch(`${baseUrl}/api/accounts`, { method: 'POST', headers: auth, body: JSON.stringify({ email: 'x' }) });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).error, 'VALIDATION_ERROR');
});

test('lockout after repeated bad tokens', async () => {
  for (let i = 0; i < 10; i += 1) {
    await fetch(`${baseUrl}/api/accounts`, { headers: { Authorization: 'Bearer nope' } });
  }
  const r = await fetch(`${baseUrl}/api/accounts`, { headers: auth });
  assert.equal(r.status, 429);
});

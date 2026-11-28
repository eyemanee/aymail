import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deriveKey } from '../src/crypto.js';
import { AccountStore } from '../src/store.js';

const key = deriveKey('k'.repeat(40));
const sample = (email) => ({
  email,
  username: email,
  password: 'SuperSecret!123',
  imap: { host: 'imap.example.com', port: 993, secure: true },
  smtp: { host: 'smtp.example.com', port: 465, secure: true },
});

test('store encrypts on disk, hides passwords, handles defaults', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'aymail-'));
  try {
    const store = new AccountStore(dir, key);
    await store.load();
    const a = await store.add(sample('a@example.com'));
    const b = await store.add(sample('b@example.com'));

    assert.equal(a.password, undefined);
    assert.equal(a.hasPassword, true);
    assert.equal(a.isDefault, true);
    assert.equal(b.isDefault, false);

    const raw = await readFile(join(dir, 'accounts.enc'), 'utf8');
    assert.ok(!raw.includes('SuperSecret'));
    assert.ok(!raw.includes('a@example.com'));

    await store.setDefault(b.id);
    assert.equal(store.get(b.id).isDefault, true);
    assert.equal(store.get(a.id).isDefault, false);

    await store.update(a.id, { name: 'Perso', password: undefined });
    assert.equal(store.get(a.id).name, 'Perso');
    assert.equal(store.get(a.id).password, 'SuperSecret!123');

    const reloaded = new AccountStore(dir, key);
    await reloaded.load();
    assert.equal(reloaded.list().length, 2);
    assert.ok(reloaded.findByEmail('A@example.com'));

    await reloaded.remove(b.id);
    assert.equal(reloaded.get(a.id).isDefault, true);

    const wrong = new AccountStore(dir, deriveKey('z'.repeat(40)));
    await assert.rejects(() => wrong.load(), /decrypt/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

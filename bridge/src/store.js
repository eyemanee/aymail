import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { decrypt, encrypt } from './crypto.js';

/** Strip secrets before anything leaves the bridge. */
export function publicView(acc) {
  const { password, ...rest } = acc;
  return { ...rest, imap: { ...acc.imap }, smtp: { ...acc.smtp }, hasPassword: Boolean(password) };
}

/** Accounts are persisted as a single AES-256-GCM encrypted file. */
export class AccountStore {
  constructor(dir, key) {
    this.dir = dir;
    this.key = key;
    this.file = join(dir, 'accounts.enc');
    this.accounts = [];
  }

  async load() {
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    let raw;
    try {
      raw = await readFile(this.file, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') {
        this.accounts = [];
        return;
      }
      throw err;
    }
    try {
      this.accounts = JSON.parse(decrypt(this.key, raw));
    } catch {
      throw new Error('Unable to decrypt account store (wrong AYMAIL_MASTER_KEY?)');
    }
  }

  async save() {
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, encrypt(this.key, JSON.stringify(this.accounts)), { mode: 0o600 });
    await rename(tmp, this.file);
  }

  list() {
    return this.accounts.map(publicView);
  }

  get(id) {
    return this.accounts.find((a) => a.id === id) || null;
  }

  findByEmail(email) {
    const e = String(email).toLowerCase();
    return this.accounts.find((a) => a.email.toLowerCase() === e) || null;
  }

  async add(data) {
    const acc = {
      ...data,
      id: randomUUID(),
      isDefault: this.accounts.length === 0,
      createdAt: new Date().toISOString(),
    };
    this.accounts.push(acc);
    await this.save();
    return publicView(acc);
  }

  async update(id, patch) {
    const acc = this.get(id);
    if (!acc) return null;
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined) acc[k] = v;
    }
    acc.updatedAt = new Date().toISOString();
    await this.save();
    return publicView(acc);
  }

  async remove(id) {
    const i = this.accounts.findIndex((a) => a.id === id);
    if (i < 0) return false;
    const [removed] = this.accounts.splice(i, 1);
    if (removed.isDefault && this.accounts[0]) this.accounts[0].isDefault = true;
    await this.save();
    return true;
  }

  async setDefault(id) {
    if (!this.get(id)) return null;
    for (const a of this.accounts) a.isDefault = a.id === id;
    await this.save();
    return publicView(this.get(id));
  }
}

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';

const SALT = 'aymail-bridge-v1';

/** Derive a 256-bit key from the master secret. */
export function deriveKey(secret) {
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new Error('AYMAIL_MASTER_KEY must be set and contain at least 32 characters');
  }
  return scryptSync(secret, SALT, 32);
}

/** AES-256-GCM. Output: base64(iv[12] | tag[16] | ciphertext). */
export function encrypt(key, plaintext) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

export function decrypt(key, payload) {
  const buf = Buffer.from(payload, 'base64');
  if (buf.length < 28) throw new Error('Invalid encrypted payload');
  const decipher = createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8');
}

/** Constant-time string comparison (hash first so lengths always match). */
export function safeEqual(a, b) {
  const ha = createHash('sha256').update(String(a)).digest();
  const hb = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

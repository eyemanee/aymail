import { createApp, VERSION } from './app.js';
import { deriveKey } from './crypto.js';
import { AccountStore } from './store.js';

function fail(message) {
  console.error(`AyMail Bridge: ${message}`);
  process.exit(1);
}

const token = process.env.AYMAIL_BRIDGE_TOKEN;
if (!token || token.length < 32) fail('AYMAIL_BRIDGE_TOKEN must be set (at least 32 characters).');

let key;
try {
  key = deriveKey(process.env.AYMAIL_MASTER_KEY);
} catch (err) {
  fail(err.message);
}

const store = new AccountStore(process.env.DATA_DIR || './data', key);
try {
  await store.load();
} catch (err) {
  fail(err.message);
}

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8787);

if (!['127.0.0.1', '::1', 'localhost'].includes(host)) {
  console.warn('AyMail Bridge: listening on a non-loopback address. Expose it ONLY behind HTTPS (see deploy/).');
}

const app = createApp({ token, store, allowedOrigins });
const server = app.listen(port, host, (err) => {
  if (err) fail(err.message);
  console.log(`AyMail Bridge ${VERSION} listening on http://${host}:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}

import express from 'express';
import { safeEqual } from './crypto.js';
import { PROVIDERS, detectProvider } from './providers.js';
import * as defaultMail from './mail.js';
import {
  badRequest,
  parseUids,
  requireString,
  validateAccountInput,
  validateAccountPatch,
  validateOutgoing,
} from './validate.js';

export const VERSION = '0.2.0';

const TLS_ERRORS = new Set([
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'CERT_HAS_EXPIRED',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
]);
const NETWORK_ERRORS = new Set(['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET', 'EHOSTUNREACH', 'ESOCKET', 'ECONNECTION']);

function mapError(err) {
  if (err.status) return { status: err.status, code: err.code || 'ERROR', message: err.message };
  if (err.type === 'entity.too.large') return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request too large' };
  if (err.type === 'entity.parse.failed') return { status: 400, code: 'INVALID_JSON', message: 'Invalid JSON' };
  if (err.authenticationFailed || err.code === 'EAUTH') {
    return { status: 422, code: 'MAIL_AUTH_FAILED', message: 'The mail server rejected the credentials' };
  }
  if (TLS_ERRORS.has(err.code)) return { status: 502, code: 'TLS_CERTIFICATE_ERROR', message: 'Invalid TLS certificate on the mail server' };
  if (NETWORK_ERRORS.has(err.code)) return { status: 502, code: 'MAIL_SERVER_UNREACHABLE', message: 'Unable to reach the mail server' };
  if (err.mailboxMissing || err.serverResponseCode === 'NONEXISTENT') {
    return { status: 404, code: 'FOLDER_NOT_FOUND', message: 'Folder not found' };
  }
  return { status: 500, code: 'INTERNAL_ERROR', message: 'Unexpected error' };
}

export function createApp({ token, store, allowedOrigins = [], mail = defaultMail, log = console }) {
  if (typeof token !== 'string' || token.length < 32) throw new Error('Bridge token must contain at least 32 characters');

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback, uniquelocal');

  // Minimal access log: never bodies, headers, or query strings.
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => log.info?.(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - start}ms`));
    next();
  });

  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
    });
    const origin = req.get('origin');
    if (origin && allowedOrigins.includes(origin)) {
      res.set({
        'Access-Control-Allow-Origin': origin,
        Vary: 'Origin',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'Access-Control-Expose-Headers': 'Content-Disposition, X-Original-Content-Type',
        'Access-Control-Max-Age': '600',
      });
      // Private Network Access: lets an allowed public origin (e.g. GitHub Pages)
      // reach a Bridge listening on 127.0.0.1 / the local network in Chromium browsers.
      if (req.get('access-control-request-private-network') === 'true') {
        res.set('Access-Control-Allow-Private-Network', 'true');
      }
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/health', (req, res) => res.json({ ok: true, name: 'aymail-bridge', version: VERSION }));

  // Bearer auth with per-IP lockout.
  const failures = new Map();
  const WINDOW = 15 * 60_000;
  app.use('/api', (req, res, next) => {
    const now = Date.now();
    const f = failures.get(req.ip);
    if (f && f.count >= 10 && now - f.first < WINDOW) {
      return res.status(429).json({ error: 'TOO_MANY_ATTEMPTS', message: 'Too many failed attempts' });
    }
    const header = req.get('authorization') || '';
    const given = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!given || !safeEqual(given, token)) {
      const cur = f && now - f.first < WINDOW ? f : { count: 0, first: now };
      cur.count += 1;
      failures.set(req.ip, cur);
      return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid or missing token' });
    }
    failures.delete(req.ip);
    next();
  });

  app.use('/api', express.json({ limit: '35mb' }));

  const account = (req) => {
    const acc = store.get(req.params.id);
    if (!acc) {
      const e = new Error('Account not found');
      e.status = 404;
      e.code = 'ACCOUNT_NOT_FOUND';
      throw e;
    }
    return acc;
  };
  const folderOf = (v) => requireString(v ?? 'INBOX', 'folder', 1000);

  // ---- providers ----
  app.get('/api/providers', (req, res) => res.json(PROVIDERS));
  app.get('/api/providers/detect', (req, res) => res.json(detectProvider(req.query.email)));

  // ---- accounts ----
  app.get('/api/accounts', (req, res) => res.json(store.list()));

  app.post('/api/accounts', async (req, res) => {
    const data = validateAccountInput(req.body);
    if (store.findByEmail(data.email)) {
      return res.status(409).json({ error: 'ACCOUNT_EXISTS', message: 'This address is already connected' });
    }
    await mail.testConnection(data);
    res.status(201).json(await store.add(data));
  });

  app.patch('/api/accounts/:id', async (req, res) => {
    const acc = account(req);
    const patch = validateAccountPatch(req.body);
    const needsTest = patch.password || patch.username || patch.imap || patch.smtp;
    if (needsTest) {
      const merged = { ...acc };
      for (const [k, v] of Object.entries(patch)) if (v !== undefined) merged[k] = v;
      await mail.testConnection(merged);
    }
    res.json(await store.update(acc.id, patch));
  });

  app.delete('/api/accounts/:id', async (req, res) => {
    account(req);
    await store.remove(req.params.id);
    res.status(204).end();
  });

  app.post('/api/accounts/:id/default', async (req, res) => {
    account(req);
    res.json(await store.setDefault(req.params.id));
  });

  app.post('/api/accounts/:id/test', async (req, res) => {
    await mail.testConnection(account(req));
    res.json({ ok: true });
  });

  // ---- folders ----
  app.get('/api/accounts/:id/folders', async (req, res) => {
    res.json(await mail.listFolders(account(req)));
  });

  app.post('/api/accounts/:id/folders', async (req, res) => {
    const path = requireString(req.body?.path, 'path', 1000);
    res.status(201).json(await mail.createFolder(account(req), path));
  });

  app.patch('/api/accounts/:id/folders', async (req, res) => {
    const from = requireString(req.body?.from, 'from', 1000);
    const to = requireString(req.body?.to, 'to', 1000);
    res.json(await mail.renameFolder(account(req), from, to));
  });

  app.delete('/api/accounts/:id/folders', async (req, res) => {
    const path = requireString(req.query.path, 'path', 1000);
    if (path.toUpperCase() === 'INBOX') throw badRequest('INBOX cannot be deleted');
    res.json(await mail.deleteFolder(account(req), path));
  });

  // ---- messages ----
  app.get('/api/accounts/:id/messages', async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(200, Math.max(1, parseInt(req.query.pageSize, 10) || 50));
    res.json(await mail.listMessages(account(req), { folder: folderOf(req.query.folder), page, pageSize }));
  });

  app.get('/api/accounts/:id/search', async (req, res) => {
    const query = requireString(req.query.q, 'q', 500);
    res.json(await mail.searchMessages(account(req), { folder: folderOf(req.query.folder), query }));
  });

  app.get('/api/accounts/:id/messages/:uid', async (req, res) => {
    const [uid] = parseUids(req.params.uid);
    res.json(await mail.getMessage(account(req), folderOf(req.query.folder), uid));
  });

  app.get('/api/accounts/:id/messages/:uid/attachments/:index', async (req, res) => {
    const [uid] = parseUids(req.params.uid);
    const index = Number(req.params.index);
    if (!Number.isInteger(index) || index < 0) throw badRequest('index is invalid');
    const a = await mail.getAttachment(account(req), folderOf(req.query.folder), uid, index);
    res.attachment(a.filename);
    res.set('Content-Type', 'application/octet-stream');
    res.set('X-Original-Content-Type', String(a.contentType || '').replace(/[^\w.+\-/]/g, ''));
    res.send(a.content);
  });

  app.post('/api/accounts/:id/messages/flags', async (req, res) => {
    const allowed = new Set(['\\Seen', '\\Flagged', '\\Answered', '\\Draft']);
    const add = (req.body?.add || []).filter((f) => allowed.has(f) || /^\$?[A-Za-z0-9_-]{1,64}$/.test(f));
    const remove = (req.body?.remove || []).filter((f) => allowed.has(f) || /^\$?[A-Za-z0-9_-]{1,64}$/.test(f));
    if (!add.length && !remove.length) throw badRequest('No valid flags');
    res.json(await mail.setFlags(account(req), folderOf(req.body?.folder), parseUids(req.body?.uids), { add, remove }));
  });

  app.post('/api/accounts/:id/messages/move', async (req, res) => {
    const destination = requireString(req.body?.destination, 'destination', 1000);
    res.json(await mail.moveMessages(account(req), folderOf(req.body?.folder), parseUids(req.body?.uids), destination));
  });

  app.post('/api/accounts/:id/messages/delete', async (req, res) => {
    res.json(await mail.deleteMessages(account(req), folderOf(req.body?.folder), parseUids(req.body?.uids)));
  });

  app.post('/api/accounts/:id/send', async (req, res) => {
    const msg = validateOutgoing(req.body);
    res.json(await mail.sendMessage(account(req), msg));
  });

  app.post('/api/accounts/:id/drafts', async (req, res) => {
    const msg = validateOutgoing(req.body, { requireRecipients: false });
    const replaceUid = req.body?.replaceUid ? parseUids(req.body.replaceUid)[0] : null;
    res.status(201).json(await mail.saveDraft(account(req), msg, replaceUid));
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'NOT_FOUND', message: 'Unknown endpoint' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const { status, code, message } = mapError(err);
    if (status >= 500) log.error?.(`[${code}] ${err.name}${err.code ? ` (${err.code})` : ''}`);
    res.status(status).json({ error: code, message });
  });

  return app;
}

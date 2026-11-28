const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const HOST = /^[a-zA-Z0-9.:\-\[\]]+$/;

export function badRequest(message) {
  const e = new Error(message);
  e.status = 400;
  e.code = 'VALIDATION_ERROR';
  return e;
}

export function isEmail(v) {
  return typeof v === 'string' && v.length <= 320 && EMAIL.test(v.trim());
}

function optString(v, label, max) {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== 'string') throw badRequest(`${label} must be a string`);
  if (v.length > max) throw badRequest(`${label} is too long`);
  return v;
}

function server(s, label) {
  if (!s || typeof s !== 'object') throw badRequest(`${label} is required`);
  const host = String(s.host || '').trim();
  if (!host || host.length > 253 || !HOST.test(host)) throw badRequest(`${label}.host is invalid`);
  const port = Number(s.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw badRequest(`${label}.port is invalid`);
  return { host, port, secure: Boolean(s.secure), allowSelfSigned: Boolean(s.allowSelfSigned) };
}

export function validateAccountInput(b) {
  if (!b || typeof b !== 'object') throw badRequest('Body is required');
  const email = String(b.email || '').trim();
  if (!isEmail(email)) throw badRequest('email is invalid');
  if (typeof b.password !== 'string' || !b.password) throw badRequest('password is required');
  return {
    email,
    name: optString(b.name, 'name', 100) || email,
    displayName: optString(b.displayName, 'displayName', 200) || '',
    username: (optString(b.username, 'username', 320) || email).trim(),
    password: b.password,
    imap: server(b.imap, 'imap'),
    smtp: server(b.smtp, 'smtp'),
    signature: optString(b.signature, 'signature', 10000) || '',
    appendSent: b.appendSent !== false,
    provider: optString(b.provider, 'provider', 50) || 'custom',
  };
}

export function validateAccountPatch(b) {
  if (!b || typeof b !== 'object') throw badRequest('Body is required');
  const out = {
    name: optString(b.name, 'name', 100),
    displayName: optString(b.displayName, 'displayName', 200),
    username: optString(b.username, 'username', 320)?.trim(),
    signature: optString(b.signature, 'signature', 10000),
  };
  if (typeof b.password === 'string' && b.password) out.password = b.password;
  if (b.imap !== undefined) out.imap = server(b.imap, 'imap');
  if (b.smtp !== undefined) out.smtp = server(b.smtp, 'smtp');
  if (b.appendSent !== undefined) out.appendSent = Boolean(b.appendSent);
  return out;
}

export function requireString(v, label, max = 1000) {
  if (typeof v !== 'string' || !v || v.length > max) throw badRequest(`${label} is invalid`);
  return v;
}

export function parseUids(v) {
  const arr = Array.isArray(v) ? v : [v];
  const uids = arr.map(Number);
  if (!uids.length || uids.length > 1000 || !uids.every((n) => Number.isInteger(n) && n > 0)) {
    throw badRequest('uids are invalid');
  }
  return uids;
}

function emailList(v, label) {
  if (v === undefined || v === null) return [];
  const arr = Array.isArray(v) ? v : [v];
  if (arr.length > 500) throw badRequest(`${label}: too many recipients`);
  for (const a of arr) if (!isEmail(a)) throw badRequest(`${label}: invalid address`);
  return arr.map((a) => a.trim());
}

export function validateOutgoing(b, { requireRecipients = true } = {}) {
  if (!b || typeof b !== 'object') throw badRequest('Body is required');
  const to = emailList(b.to, 'to');
  const cc = emailList(b.cc, 'cc');
  const bcc = emailList(b.bcc, 'bcc');
  if (requireRecipients && to.length + cc.length + bcc.length === 0) throw badRequest('At least one recipient is required');
  const attachments = (Array.isArray(b.attachments) ? b.attachments : []).map((a, i) => {
    if (!a || typeof a.filename !== 'string' || typeof a.content !== 'string') {
      throw badRequest(`attachments[${i}] is invalid`);
    }
    return { filename: a.filename.slice(0, 255), contentType: typeof a.contentType === 'string' ? a.contentType : undefined, content: a.content };
  });
  return {
    to,
    cc,
    bcc,
    subject: optString(b.subject, 'subject', 1000) || '',
    text: optString(b.text, 'text', 10_000_000),
    html: optString(b.html, 'html', 10_000_000),
    inReplyTo: optString(b.inReplyTo, 'inReplyTo', 1000),
    references: optString(b.references, 'references', 20000),
    attachments,
  };
}

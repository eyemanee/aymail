// HTTP client for the AyMail Bridge (see docs/API.md).

export class BridgeError extends Error {
  constructor(code, message, status = 0) {
    super(message || code);
    this.name = 'BridgeError';
    this.code = code;
    this.status = status;
  }
}

/** Extracts a safe filename from a Content-Disposition header. */
export function filenameFrom(disposition, fallback = 'piece-jointe') {
  const v = String(disposition || '');
  let name = '';
  const star = /filename\*\s*=\s*[^']*'[^']*'([^;]+)/i.exec(v);
  if (star) {
    try {
      name = decodeURIComponent(star[1].trim().replace(/^"|"$/g, ''));
    } catch {
      name = '';
    }
  }
  if (!name) {
    const plain = /filename\s*=\s*(?:"((?:\\.|[^"])*)"|([^;]+))/i.exec(v);
    if (plain) name = (plain[1] ?? plain[2] ?? '').trim();
  }
  // eslint-disable-next-line no-control-regex
  return (name || fallback).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 200);
}

const enc = encodeURIComponent;

export class Bridge {
  constructor(url, token) {
    this.url = String(url).replace(/\/+$/, '');
    this.token = token;
  }

  async request(method, path, { body, query, timeout = 45_000, auth = true, raw = false } = {}) {
    const qs = query ? `?${new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== '')).toString()}` : '';
    const headers = {};
    if (auth) headers.Authorization = `Bearer ${this.token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    let res;
    try {
      res = await fetch(`${this.url}${path}${qs}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: ctrl.signal,
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
      });
    } catch (e) {
      if (e?.name === 'AbortError') throw new BridgeError('TIMEOUT', 'Request timed out');
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      throw new BridgeError(offline ? 'OFFLINE' : 'BRIDGE_UNREACHABLE', 'Bridge unreachable');
    } finally {
      clearTimeout(timer);
    }
    if (raw && res.ok) return res;
    if (res.status === 204) return null;
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!res.ok) throw new BridgeError(data?.error || `HTTP_${res.status}`, data?.message || res.statusText, res.status);
    return data;
  }

  health() { return this.request('GET', '/health', { auth: false, timeout: 8_000 }); }
  providers() { return this.request('GET', '/api/providers'); }
  detect(email) { return this.request('GET', '/api/providers/detect', { query: { email } }); }

  accounts() { return this.request('GET', '/api/accounts'); }
  addAccount(data) { return this.request('POST', '/api/accounts', { body: data, timeout: 90_000 }); }
  updateAccount(id, patch) { return this.request('PATCH', `/api/accounts/${enc(id)}`, { body: patch, timeout: 90_000 }); }
  deleteAccount(id) { return this.request('DELETE', `/api/accounts/${enc(id)}`); }
  setDefault(id) { return this.request('POST', `/api/accounts/${enc(id)}/default`); }
  testAccount(id) { return this.request('POST', `/api/accounts/${enc(id)}/test`, { timeout: 90_000 }); }

  folders(id) { return this.request('GET', `/api/accounts/${enc(id)}/folders`); }
  createFolder(id, path) { return this.request('POST', `/api/accounts/${enc(id)}/folders`, { body: { path } }); }
  renameFolder(id, from, to) { return this.request('PATCH', `/api/accounts/${enc(id)}/folders`, { body: { from, to } }); }
  deleteFolder(id, path) { return this.request('DELETE', `/api/accounts/${enc(id)}/folders`, { query: { path } }); }

  messages(id, folder, page = 1, pageSize = 50) {
    return this.request('GET', `/api/accounts/${enc(id)}/messages`, { query: { folder, page, pageSize }, timeout: 90_000 });
  }
  search(id, folder, q) { return this.request('GET', `/api/accounts/${enc(id)}/search`, { query: { folder, q }, timeout: 90_000 }); }
  message(id, folder, uid) { return this.request('GET', `/api/accounts/${enc(id)}/messages/${enc(uid)}`, { query: { folder }, timeout: 90_000 }); }

  async attachment(id, folder, uid, index) {
    const res = await this.request('GET', `/api/accounts/${enc(id)}/messages/${enc(uid)}/attachments/${enc(index)}`, { query: { folder }, raw: true, timeout: 120_000 });
    const contentType = res.headers.get('X-Original-Content-Type') || 'application/octet-stream';
    const blob = await res.blob();
    return { blob: new Blob([blob], { type: contentType }), filename: filenameFrom(res.headers.get('Content-Disposition')), contentType };
  }

  flags(id, folder, uids, add = [], remove = []) {
    return this.request('POST', `/api/accounts/${enc(id)}/messages/flags`, { body: { folder, uids, add, remove } });
  }
  move(id, folder, uids, destination) {
    return this.request('POST', `/api/accounts/${enc(id)}/messages/move`, { body: { folder, uids, destination } });
  }
  remove(id, folder, uids) { return this.request('POST', `/api/accounts/${enc(id)}/messages/delete`, { body: { folder, uids } }); }
  send(id, msg) { return this.request('POST', `/api/accounts/${enc(id)}/send`, { body: msg, timeout: 180_000 }); }
  draft(id, msg) { return this.request('POST', `/api/accounts/${enc(id)}/drafts`, { body: msg, timeout: 120_000 }); }
}

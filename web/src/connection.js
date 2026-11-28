// Bridge connection (URL + token). The token stays in this browser only.
import { Bridge } from './api.js';

const KEY = 'aymail.bridge';
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);
let current = null;

/** Validates a Bridge URL: HTTPS, or plain HTTP only on the loopback interface. */
export function normalizeBridgeUrl(input) {
  let u;
  try {
    u = new URL(String(input || '').trim());
  } catch {
    const e = new Error('Invalid URL');
    e.code = 'INVALID_URL';
    throw e;
  }
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && LOOPBACK.has(u.hostname))) {
    const e = new Error('Insecure URL');
    e.code = 'INSECURE_URL';
    throw e;
  }
  if (u.username || u.password) {
    const e = new Error('Credentials in URL');
    e.code = 'INVALID_URL';
    throw e;
  }
  return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
}

export function loadConnection() {
  try {
    const raw = sessionStorage.getItem(KEY) || localStorage.getItem(KEY);
    const c = raw ? JSON.parse(raw) : null;
    return c?.url && c?.token ? { ...c, remember: Boolean(localStorage.getItem(KEY)) } : null;
  } catch {
    return null;
  }
}

export function saveConnection({ url, token, remember }) {
  clearConnection();
  (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify({ url, token }));
  current = new Bridge(url, token);
}

export function clearConnection() {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
  current = null;
}

export function getBridge() {
  if (!current) {
    const c = loadConnection();
    if (c) current = new Bridge(c.url, c.token);
  }
  return current;
}

export function isConnected() {
  return Boolean(getBridge());
}

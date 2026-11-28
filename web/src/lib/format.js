// Pure formatting helpers (no DOM) — unit-tested with node:test.

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export const STRATA = ['today', 'yesterday', 'week', 'month', 'older'];

/** Temporal stratum of a date: today | yesterday | week | month | older. */
export function stratumOf(date, now = new Date()) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return 'older';
  const today = startOfDay(now);
  if (d >= today) return 'today';
  const limit = (days) => {
    const x = new Date(today);
    x.setDate(x.getDate() - days);
    return x;
  };
  if (d >= limit(1)) return 'yesterday';
  if (d >= limit(6)) return 'week';
  if (d >= limit(30)) return 'month';
  return 'older';
}

export function formatListDate(date, locale = 'fr', now = new Date()) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const s = stratumOf(d, now);
  if (s === 'today') return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(d);
  if (s === 'yesterday' || s === 'week') return new Intl.DateTimeFormat(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
  if (d.getFullYear() === now.getFullYear()) return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(d);
  return new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
}

export function formatFullDate(date, locale = 'fr') {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'short' }).format(d);
}

export function formatSize(bytes, locale = 'fr') {
  const fr = String(locale).startsWith('fr');
  const units = fr ? ['o', 'Ko', 'Mo', 'Go'] : ['B', 'KB', 'MB', 'GB'];
  let n = Math.max(0, Number(bytes) || 0);
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  const v = i === 0 ? String(Math.round(n)) : n.toFixed(n < 10 ? 1 : 0);
  return `${fr ? v.replace('.', ',') : v} ${units[i]}`;
}

/** Monogram used in the list: initials of a name, or first letter of an address. */
export function initials(value) {
  const s = String(value ?? '').trim().replace(/^"|"$/g, '');
  if (!s) return '?';
  if (s.includes('@') && !/\s/.test(s)) return Array.from(s)[0].toUpperCase();
  const words = s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (!words.length) return Array.from(s)[0].toUpperCase();
  const first = Array.from(words[0].replace(/^[^\p{L}\p{N}]+/u, ''))[0] || '';
  const last = words.length > 1 ? Array.from(words[words.length - 1].replace(/^[^\p{L}\p{N}]+/u, ''))[0] || '' : '';
  return (first + last).toUpperCase() || '?';
}

/** Stable colour index (0..n-1) for an account vein. */
export function accountColorIndex(id, n = 5) {
  let h = 0;
  for (const ch of String(id ?? '')) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h % n;
}

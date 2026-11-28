// Thread filtering, sorting and search-query parsing (no DOM).
import { normalizeSubject } from './threads.js';

export function threadMatches(thread, { filter = 'all', label = null } = {}) {
  if (filter === 'unread' && !thread.unread) return false;
  if (filter === 'flagged' && !thread.flagged) return false;
  if (filter === 'attachments' && !thread.hasAttachments) return false;
  if (label && !(thread.labels || []).includes(label)) return false;
  return true;
}

const time = (t) => new Date(t.date).getTime() || 0;

export const SORTS = ['date-desc', 'date-asc', 'sender', 'subject', 'unread-first'];

export function sortThreads(threads, mode = 'date-desc') {
  const list = [...threads];
  const byDate = (a, b) => time(b) - time(a);
  switch (mode) {
    case 'date-asc': return list.sort((a, b) => time(a) - time(b));
    case 'sender': return list.sort((a, b) => String(a.participants[0] || '').localeCompare(String(b.participants[0] || ''), undefined, { sensitivity: 'base' }) || byDate(a, b));
    case 'subject': return list.sort((a, b) => normalizeSubject(a.subject).localeCompare(normalizeSubject(b.subject)) || byDate(a, b));
    case 'unread-first': return list.sort((a, b) => (b.unread > 0) - (a.unread > 0) || byDate(a, b));
    default: return list.sort(byDate);
  }
}

export function tokenizeQuery(q) {
  return String(q ?? '').match(/[a-z]+:"[^"]*"|"[^"]*"|\S+/gi) || [];
}

/**
 * Supported operators: from: to: subject: has:attachment is:unread|read|flagged after:YYYY-MM-DD before:YYYY-MM-DD
 * Everything else is free text (sent to the Bridge, which searches subject/from/to/body).
 */
export function parseSearchQuery(q) {
  const out = { terms: [], from: [], to: [], subject: [], hasAttachment: false, unread: false, read: false, flagged: false, after: null, before: null };
  const unquote = (s) => s.replace(/^"|"$/g, '');
  for (const tok of tokenizeQuery(q)) {
    const m = /^([a-z]+):(.+)$/i.exec(tok);
    if (m) {
      const key = m[1].toLowerCase();
      const val = unquote(m[2]).trim();
      const low = val.toLowerCase();
      if (['from', 'de'].includes(key)) { out.from.push(low); continue; }
      if (['to', 'a'].includes(key)) { out.to.push(low); continue; }
      if (['subject', 'objet'].includes(key)) { out.subject.push(low); continue; }
      if (key === 'has' && /^(attachments?|pj)$/.test(low)) { out.hasAttachment = true; continue; }
      if (key === 'is' && ['unread', 'nonlu'].includes(low)) { out.unread = true; continue; }
      if (key === 'is' && ['read', 'lu'].includes(low)) { out.read = true; continue; }
      if (key === 'is' && ['flagged', 'starred', 'suivi'].includes(low)) { out.flagged = true; continue; }
      if (['after', 'before', 'apres', 'avant'].includes(key) && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
        out[key === 'apres' ? 'after' : key === 'avant' ? 'before' : key] = val;
        continue;
      }
    }
    const term = unquote(tok).trim().toLowerCase();
    if (term) out.terms.push(term);
  }
  out.text = out.terms.join(' ');
  out.serverQuery = out.text || out.from[0] || out.to[0] || out.subject[0] || '';
  out.empty = !out.serverQuery && !out.hasAttachment && !out.unread && !out.read && !out.flagged && !out.after && !out.before;
  return out;
}

const dayStart = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};
const hay = (list) => (list || []).map((a) => `${a.name || ''} ${a.address || ''}`).join(' ').toLowerCase();

/** Local refinement of results. serverMatched=true when the Bridge already matched the free text. */
export function messageMatchesQuery(m, pq, { serverMatched = false } = {}) {
  if (pq.from.some((f) => !hay(m.from).includes(f))) return false;
  if (pq.to.some((f) => !hay([...(m.to || []), ...(m.cc || [])]).includes(f))) return false;
  if (pq.subject.some((s) => !String(m.subject || '').toLowerCase().includes(s))) return false;
  if (pq.hasAttachment && !m.hasAttachments) return false;
  if (pq.unread && m.seen) return false;
  if (pq.read && !m.seen) return false;
  if (pq.flagged && !m.flagged) return false;
  const t = new Date(m.date).getTime();
  if (pq.after && !(t >= dayStart(pq.after))) return false;
  if (pq.before && !(t < dayStart(pq.before))) return false;
  if (pq.terms.length && !serverMatched) {
    const all = `${m.subject || ''} ${hay(m.from)} ${hay(m.to)} ${m.preview || ''}`.toLowerCase();
    if (!pq.terms.every((term) => all.includes(term))) return false;
  }
  return true;
}

// Conversation grouping (no DOM). Messages must carry: key, accountId, subject, date,
// messageId, inReplyTo, seen, flagged, hasAttachments, from[], labels[].
import { displayName } from './addresses.js';

const PREFIX = /^\s*((re|fw|fwd|tr|aw|wg|sv|antw|ref|réf|rif|vs)\s*(\[\d+\])?\s*:\s*)+/i;
const SUBJECT_WINDOW = 60 * 86_400_000;

export function hasReplyPrefix(subject) {
  return PREFIX.test(String(subject ?? ''));
}

export function normalizeSubject(subject) {
  return String(subject ?? '').replace(PREFIX, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

const time = (m) => new Date(m.date).getTime() || 0;

export function buildThreads(messages) {
  const parent = new Map();
  const find = (k) => {
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r);
    let c = k;
    while (parent.get(c) !== r) {
      const n = parent.get(c);
      parent.set(c, r);
      c = n;
    }
    return r;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  const sorted = [...messages].sort((a, b) => time(a) - time(b));
  for (const m of sorted) parent.set(m.key, m.key);

  const byMessageId = new Map();
  for (const m of sorted) {
    if (!m.messageId) continue;
    const k = `${m.accountId}|${m.messageId}`;
    if (byMessageId.has(k)) union(m.key, byMessageId.get(k));
    else byMessageId.set(k, m.key);
  }
  for (const m of sorted) {
    const k = m.inReplyTo && byMessageId.get(`${m.accountId}|${m.inReplyTo}`);
    if (k) union(m.key, k);
  }
  // Fallback: replies whose parent is not loaded join the latest thread with the same subject.
  const bySubject = new Map();
  for (const m of sorted) {
    const ns = normalizeSubject(m.subject);
    if (!ns) continue;
    const k = `${m.accountId}|${ns}`;
    const prev = bySubject.get(k);
    if (prev && hasReplyPrefix(m.subject) && time(m) - prev.t < SUBJECT_WINDOW) union(m.key, prev.key);
    bySubject.set(k, { key: m.key, t: time(m) });
  }

  const groups = new Map();
  const seenIds = new Set();
  for (const m of sorted) {
    const dup = m.messageId && `${m.accountId}|${m.messageId}`;
    if (dup && seenIds.has(dup)) continue;
    if (dup) seenIds.add(dup);
    const root = find(m.key);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(m);
  }

  const threads = [];
  for (const list of groups.values()) {
    const first = list[0];
    const latest = list[list.length - 1];
    const participants = [];
    const seenP = new Set();
    for (const m of list) {
      const a = m.from?.[0];
      const id = (a?.address || a?.name || '').toLowerCase();
      if (!a || seenP.has(id)) continue;
      seenP.add(id);
      participants.push(displayName(a));
    }
    threads.push({
      id: first.key,
      accountId: first.accountId,
      messages: list,
      latest,
      date: latest.date,
      subject: first.subject || latest.subject || '',
      unread: list.filter((m) => !m.seen).length,
      flagged: list.some((m) => m.flagged),
      hasAttachments: list.some((m) => m.hasAttachments),
      participants,
      labels: [...new Set(list.flatMap((m) => m.labels || []))],
    });
  }
  return threads.sort((a, b) => time(b) - time(a));
}

/** Finds a thread by id, or by any message key it contains (ids can shift when older pages load). */
export function findThread(threads, id) {
  return threads.find((t) => t.id === id) || threads.find((t) => t.messages.some((m) => m.key === id)) || null;
}

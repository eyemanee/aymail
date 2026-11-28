// Reply / forward helpers (no DOM).
import { formatAddress, formatAddressList } from './addresses.js';
import { formatFullDate } from './format.js';

const L = {
  fr: {
    wrote: (d, n) => `Le ${d}, ${n} a écrit :`,
    fwd: '---------- Message transféré ----------',
    from: 'De', date: 'Date', subject: 'Objet', to: 'À', cc: 'Cc',
  },
  en: {
    wrote: (d, n) => `On ${d}, ${n} wrote:`,
    fwd: '---------- Forwarded message ----------',
    from: 'From', date: 'Date', subject: 'Subject', to: 'To', cc: 'Cc',
  },
};
const lang = (locale) => (String(locale).startsWith('fr') ? L.fr : L.en);

export function replySubject(subject) {
  const s = String(subject ?? '').trim();
  return /^re\s*(\[\d+\])?\s*:/i.test(s) ? s : `Re: ${s}`;
}

export function forwardSubject(subject) {
  const s = String(subject ?? '').trim();
  return /^(fwd?|tr)\s*:/i.test(s) ? s : `Fwd: ${s}`;
}

export function quoteText(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\n+$/, '')
    .split('\n')
    .map((line) => (line.startsWith('>') ? `>${line}` : `> ${line}`))
    .join('\n');
}

export function quoteHeader(msg, locale = 'fr') {
  const from = msg.from?.[0];
  return lang(locale).wrote(formatFullDate(msg.date, locale), from ? formatAddress(from) : '?');
}

export function forwardBlock(msg, locale = 'fr') {
  const t = lang(locale);
  const lines = [
    t.fwd,
    `${t.from}: ${formatAddressList(msg.from)}`,
    `${t.date}: ${formatFullDate(msg.date, locale)}`,
    `${t.subject}: ${msg.subject || ''}`,
    `${t.to}: ${formatAddressList(msg.to)}`,
  ];
  if (msg.cc?.length) lines.push(`${t.cc}: ${formatAddressList(msg.cc)}`);
  return `\n\n${lines.join('\n')}\n\n${String(msg.text ?? '').replace(/\r\n/g, '\n')}`;
}

/**
 * Prepares a reply / reply-all / forward.
 * @param {'reply'|'replyAll'|'forward'} mode
 * @param {object} msg full message (from the Bridge)
 * @param {{self?: string[], locale?: string}} options self = the user's own addresses
 */
export function buildReply(mode, msg, { self = [], locale = 'fr' } = {}) {
  if (mode === 'forward') {
    return { to: [], cc: [], subject: forwardSubject(msg.subject), body: forwardBlock(msg, locale), inReplyTo: null, references: null };
  }
  const selfSet = new Set(self.map((a) => String(a).toLowerCase()));
  const keyOf = (a) => String(a?.address || '').toLowerCase();
  const isSelf = (a) => selfSet.has(keyOf(a));
  const uniq = (list, exclude = new Set()) => {
    const seen = new Set(exclude);
    const out = [];
    for (const a of list || []) {
      const k = keyOf(a);
      if (!k || seen.has(k) || isSelf(a)) continue;
      seen.add(k);
      out.push({ name: a.name || '', address: a.address });
    }
    return out;
  };
  const fromSelf = (msg.from || []).some(isSelf);
  const primary = fromSelf ? msg.to : (msg.replyTo?.length ? msg.replyTo : msg.from);
  let to = uniq(primary);
  if (!to.length) to = (msg.from || []).slice(0, 1).map((a) => ({ name: a.name || '', address: a.address }));
  let cc = [];
  if (mode === 'replyAll') {
    cc = uniq([...(fromSelf ? [] : msg.to || []), ...(msg.cc || [])], new Set(to.map(keyOf)));
  }
  const references = [...new Set([...(msg.references || []), msg.messageId].filter(Boolean))].join(' ');
  return {
    to,
    cc,
    subject: replySubject(msg.subject),
    body: `\n\n${quoteHeader(msg, locale)}\n${quoteText(msg.text)}`,
    inReplyTo: msg.messageId || null,
    references: references || null,
  };
}

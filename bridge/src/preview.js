// Best-effort plain-text previews for message lists.
// Pure functions (no I/O) so they can be unit-tested without a mail server.

export const MAX_PREVIEW_PART_SIZE = 120 * 1024;

/**
 * Finds the body part to use for a preview in an ImapFlow bodyStructure.
 * Prefers text/plain, then text/html. Skips attachments, embedded messages and large parts.
 * @returns {{part:string,type:string,encoding:string,charset:string}|null}
 */
export function findTextPart(root) {
  if (!root) return null;
  let plain = null;
  let html = null;
  const walk = (node) => {
    if (!node || node.disposition === 'attachment') return;
    const type = String(node.type || '').toLowerCase();
    if (type === 'message/rfc822') return;
    if (Array.isArray(node.childNodes) && node.childNodes.length) {
      for (const child of node.childNodes) walk(child);
      return;
    }
    if (node.size && node.size > MAX_PREVIEW_PART_SIZE) return;
    const info = {
      part: node.part || '1',
      type,
      encoding: String(node.encoding || '7bit').toLowerCase(),
      charset: String(node.parameters?.charset || 'utf-8').toLowerCase(),
    };
    if (type === 'text/plain' && !plain) plain = info;
    else if (type === 'text/html' && !html) html = info;
  };
  walk(root);
  return plain || html;
}

/** Decodes a quoted-printable "binary" (latin1) string into bytes. */
export function decodeQuotedPrintable(input) {
  const s = String(input || '').replace(/=\r?\n/g, '');
  const bytes = [];
  for (let i = 0; i < s.length; i += 1) {
    const hex = s.slice(i + 1, i + 3);
    if (s[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(parseInt(hex, 16));
      i += 2;
    } else {
      bytes.push(s.charCodeAt(i) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

function decodeCharset(bytes, charset) {
  try {
    return new TextDecoder(charset || 'utf-8').decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

/** Decodes a raw body part (Content-Transfer-Encoding + charset) into a string. */
export function decodeBody(raw, encoding = '7bit', charset = 'utf-8') {
  const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw || ''), 'latin1');
  let bytes = buf;
  if (encoding === 'base64') {
    const clean = buf.toString('latin1').replace(/[^A-Za-z0-9+/]/g, '');
    bytes = Buffer.from(clean.slice(0, clean.length - (clean.length % 4)), 'base64');
  } else if (encoding === 'quoted-printable') {
    bytes = decodeQuotedPrintable(buf.toString('latin1'));
  }
  return decodeCharset(bytes, charset).replace(/\uFFFD+$/, '');
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', hellip: '…', rsquo: '’', laquo: '«', raquo: '»' };

/** Very small HTML → text conversion, only used for previews (never rendered as HTML). */
export function htmlToText(html) {
  return String(html || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|head|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<blockquote\b[\s\S]*?<\/blockquote\s*>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6]|table)\s*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') {
        const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        try { return String.fromCodePoint(code); } catch { return ' '; }
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    });
}

/** Builds a one-line preview: removes quoted lines, reply headers and signatures. */
export function makePreview(text, max = 180) {
  const kept = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    if (/^-- ?$/.test(line)) break;
    const t = line.trim();
    if (t.startsWith('>')) continue;
    if (/^(on|le)\s.{3,200}(wrote|écrit)\s?:$/i.test(t)) break;
    if (t) kept.push(t);
  }
  const s = kept.join(' ').replace(/[\s\u200B-\u200D\u034F\u00AD]+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

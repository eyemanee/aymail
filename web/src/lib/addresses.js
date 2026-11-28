// Address parsing/formatting (no DOM).

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;

export function isEmail(value) {
  const s = String(value ?? '').trim();
  return s.length <= 254 && EMAIL.test(s);
}

/** Splits on , or ; outside of quotes and angle brackets. */
function tokenize(input) {
  const out = [];
  let cur = '';
  let quoted = false;
  let angle = false;
  for (const ch of String(input ?? '')) {
    if (ch === '"' && !angle) quoted = !quoted;
    else if (ch === '<' && !quoted) angle = true;
    else if (ch === '>' && !quoted) angle = false;
    if ((ch === ',' || ch === ';') && !quoted && !angle) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

/** Parses "Name <a@b.c>, x@y.z" into { valid: [{name,address}], invalid: [raw] }. */
export function parseAddressList(input) {
  const valid = [];
  const invalid = [];
  for (const token of tokenize(input)) {
    const m = /^(.*)<([^<>]+)>\s*$/.exec(token);
    const address = (m ? m[2] : token).trim();
    const name = m ? m[1].trim().replace(/^"|"$/g, '').replace(/\\"/g, '"').trim() : '';
    if (isEmail(address)) valid.push({ name, address });
    else invalid.push(token);
  }
  return { valid, invalid };
}

export function formatAddress(a) {
  if (!a) return '';
  if (!a.name) return a.address || '';
  const name = /[,;"<>@()]/.test(a.name) ? `"${a.name.replace(/"/g, '\\"')}"` : a.name;
  return `${name} <${a.address}>`;
}

export function formatAddressList(list) {
  return (list || []).map(formatAddress).join(', ');
}

export function displayName(a) {
  if (!a) return '';
  return a.name || a.address || '';
}

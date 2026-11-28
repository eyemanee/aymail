// Safe rendering of untrusted e-mail content.
// HTML: DOMPurify (strict) + remote content blocked + sandboxed iframe without scripts + inner CSP.
import DOMPurify from 'dompurify';
import { h } from './ui/dom.js';

const FORBID_TAGS = ['script', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'form', 'input', 'button', 'textarea',
  'select', 'option', 'link', 'meta', 'base', 'svg', 'math', 'template', 'noscript', 'audio', 'video', 'source', 'track', 'portal', 'dialog'];
const FORBID_ATTR = ['srcset', 'ping', 'formaction', 'action', 'xlink:href', 'autofocus'];
const URL_IN_CSS = /url\s*\(\s*(['"]?)(.*?)\1\s*\)/gi;

function cleanCss(css, allowRemote) {
  return String(css)
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\(/gi, '(')
    .replace(URL_IN_CSS, (m, q, url) => (/^data:image\//i.test(url) || (allowRemote && /^https:/i.test(url)) ? m : 'none'));
}

/** @returns {{html:string, blocked:number}} */
export function sanitizeEmailHtml(html, { allowRemote = false, cidMap = new Map() } = {}) {
  let blocked = 0;
  const purify = DOMPurify(window);
  purify.addHook('uponSanitizeElement', (node, data) => {
    if (data.tagName === 'style' && node.textContent) node.textContent = cleanCss(node.textContent, allowRemote);
  });
  purify.addHook('afterSanitizeAttributes', (node) => {
    if (node.hasAttribute('style')) {
      const before = node.getAttribute('style');
      const after = cleanCss(before, allowRemote);
      if (after !== before) {
        node.setAttribute('style', after);
        if (!allowRemote && /url\s*\(\s*['"]?https?:/i.test(before)) blocked += 1;
      }
    }
    for (const attr of ['src', 'background', 'poster']) {
      if (!node.hasAttribute(attr)) continue;
      const v = node.getAttribute(attr).trim();
      if (/^cid:/i.test(v)) {
        const url = cidMap.get(v.slice(4).replace(/^<|>$/g, ''));
        if (url) node.setAttribute(attr, url);
        else node.removeAttribute(attr);
      } else if (/^data:image\//i.test(v)) {
        // inline images are fine
      } else if (/^(https?:)?\/\//i.test(v)) {
        if (allowRemote && /^https:/i.test(v)) continue;
        node.removeAttribute(attr);
        node.setAttribute('data-aymail-blocked', '');
        blocked += 1;
      } else {
        node.removeAttribute(attr);
      }
    }
    if (node.tagName === 'A' || node.tagName === 'AREA') {
      const href = (node.getAttribute('href') || '').trim();
      if (href && !/^(https?:|mailto:)/i.test(href)) node.removeAttribute('href');
      node.removeAttribute('target');
    }
  });
  const clean = purify.sanitize(String(html || ''), {
    FORCE_BODY: true,
    WHOLE_DOCUMENT: false,
    FORBID_TAGS,
    FORBID_ATTR,
    ADD_TAGS: ['style'],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|cid|blob):|data:image\/|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
  });
  return { html: clean, blocked };
}

const FRAME_CSS = `html,body{margin:0;padding:0;background:#FFFDF8;color:#1B1A17}
body{font:calc(15px * var(--s,1))/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;padding:2px;overflow-wrap:anywhere}
img{max-width:100%;height:auto}table{max-width:100%!important}pre{white-space:pre-wrap}
a{color:#2E6E65}blockquote{margin:0 0 0 .6em;padding-left:.8em;border-left:3px solid #DCD3C3;color:#4A463E}
[data-aymail-blocked]{display:inline-block;min-width:14px;min-height:14px;outline:1px dashed #C9BFAE;background:repeating-linear-gradient(135deg,#F0EADF 0 4px,transparent 4px 8px)}`;

/**
 * Renders sanitized HTML inside a sandboxed iframe (no allow-scripts).
 * onLink(href) receives every click on a link so the app can confirm external navigation.
 */
export function renderEmailFrame(html, { allowRemote = false, cidMap, onLink, title = '', scale = 1 } = {}) {
  const { html: clean, blocked } = sanitizeEmailHtml(html, { allowRemote, cidMap });
  const csp = `default-src 'none'; img-src data: blob:${allowRemote ? ' https:' : ''}; style-src 'unsafe-inline'; font-src data:`;
  const frame = h('iframe', {
    class: 'msg-frame',
    title,
    sandbox: 'allow-same-origin allow-popups allow-popups-to-escape-sandbox',
    referrerpolicy: 'no-referrer',
  });
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="referrer" content="no-referrer"><style>:root{--s:${Number(scale) || 1}}${FRAME_CSS}</style></head><body>${clean}</body></html>`;
  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (!doc) return;
    const fit = () => {
      frame.style.height = `${Math.max(60, doc.documentElement.scrollHeight)}px`;
    };
    fit();
    doc.querySelectorAll('img').forEach((img) => img.addEventListener('load', fit));
    setTimeout(fit, 250);
    let width = frame.clientWidth;
    new ResizeObserver(() => {
      if (frame.clientWidth !== width) {
        width = frame.clientWidth;
        fit();
      }
    }).observe(frame);
    doc.addEventListener('click', (e) => {
      const a = e.target.closest?.('a[href], area[href]');
      if (!a) return;
      e.preventDefault();
      onLink?.(a.getAttribute('href'));
    });
  });
  return { frame, blocked };
}

const LINK = /\b(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])|\b(mailto:[^\s<>"']+)/gi;

function linkify(line, onLink) {
  const out = [];
  let last = 0;
  for (const m of line.matchAll(LINK)) {
    if (m.index > last) out.push(line.slice(last, m.index));
    const href = m[0];
    out.push(h('a', { href, rel: 'noopener noreferrer', onClick: (e) => { e.preventDefault(); onLink?.(href); } }, href));
    last = m.index + href.length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

/** Plain-text body: links detected, quoted blocks folded. */
export function renderPlainText(text, { onLink, quoteLabel = '…' } = {}) {
  const box = h('div', { class: 'msg-text' });
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  let quote = null;
  for (const line of lines) {
    if (/^\s*>/.test(line)) {
      if (!quote) {
        quote = h('blockquote', { class: 'msg-quote', hidden: true });
        const toggle = h('button', { class: 'quote-toggle', type: 'button', 'aria-expanded': 'false' }, quoteLabel);
        const q = quote;
        toggle.addEventListener('click', () => {
          q.hidden = !q.hidden;
          toggle.setAttribute('aria-expanded', String(!q.hidden));
        });
        box.append(toggle, quote);
      }
      quote.append(...linkify(line.replace(/^\s*>\s?/, ''), onLink), '\n');
    } else {
      quote = null;
      box.append(...linkify(line, onLink), '\n');
    }
  }
  return box;
}

// Tiny DOM helpers: element factory, toasts, accessible modals.
import { t } from '../i18n.js';
import { icon } from './icons.js';

const PROPS = new Set(['value', 'checked', 'selected', 'disabled', 'indeterminate', 'hidden', 'open', 'multiple', 'required', 'readOnly']);

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : v;
    else if (k === 'style' && typeof v === 'object') for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of [children].flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}

export function iconButton(name, label, onClick, extra = {}) {
  return h('button', { type: 'button', class: ['icon-btn', extra.class], 'aria-label': label, title: label, onClick, ...extra, }, icon(name));
}

// ---------- toasts ----------
export function toast(message, { action, actionLabel, kind = 'info', timeout = 5000 } = {}) {
  let host = document.getElementById('toasts');
  if (!host) {
    host = h('div', { id: 'toasts', class: 'toasts', role: 'status', 'aria-live': 'polite' });
    document.body.append(host);
  }
  const el = h('div', { class: ['toast', `toast-${kind}`] }, h('span', { class: 'toast-text' }, message));
  const close = () => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 200);
  };
  if (action) el.append(h('button', { type: 'button', class: 'btn btn-quiet', onClick: () => { action(); close(); } }, actionLabel));
  el.append(iconButton('close', t('close'), close));
  host.append(el);
  if (timeout) setTimeout(close, timeout);
  return close;
}

// ---------- modals ----------
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function trapFocus(e, root) {
  const items = [...root.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null || x === document.activeElement);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

let modalSeq = 0;
export function openModal({ title, body, actions = [], onClose, wide = false }) {
  const previous = document.activeElement;
  const titleId = `modal-title-${(modalSeq += 1)}`;
  let closed = false;
  const dialog = h('div', { class: ['modal', 'plate', wide && 'modal-wide'], role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
    h('h2', { id: titleId, class: 'modal-title' }, title),
    h('div', { class: 'modal-body' }, body));
  const overlay = h('div', { class: 'overlay' }, dialog);
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close(null);
    } else if (e.key === 'Tab') trapFocus(e, dialog);
  };
  function close(value) {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    overlay.remove();
    previous?.focus?.();
    onClose?.(value);
  }
  if (actions.length) {
    dialog.append(h('div', { class: 'modal-actions' }, actions.map((a) => h('button', {
      type: 'button',
      class: ['btn', a.kind ? `btn-${a.kind}` : 'btn-quiet'],
      onClick: () => (a.onClick ? a.onClick(close) : close(a.value)),
    }, a.label))));
  }
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay) close(null);
  });
  document.addEventListener('keydown', onKey, true);
  document.body.append(overlay);
  (dialog.querySelector('[autofocus]') || dialog.querySelector('input, select, textarea') || dialog.querySelector('.btn-primary, .btn-danger') || dialog.querySelector('button'))?.focus();
  return { close, dialog };
}

export function confirmDialog(title, text, { confirm = t('confirm'), danger = false } = {}) {
  return new Promise((resolve) => {
    openModal({
      title,
      body: h('p', null, text),
      actions: [{ label: t('cancel'), value: false }, { label: confirm, kind: danger ? 'danger' : 'primary', value: true }],
      onClose: (v) => resolve(v === true),
    });
  });
}

export function promptDialog(title, { label, value = '', placeholder = '', pattern, hint } = {}) {
  return new Promise((resolve) => {
    const input = h('input', { class: 'input', type: 'text', value, placeholder, pattern, required: true, autocomplete: 'off', spellcheck: 'false' });
    const form = h('form', { class: 'field', onSubmit: (e) => { e.preventDefault(); ok(); } },
      h('label', { class: 'label' }, label, input),
      hint && h('p', { class: 'hint' }, hint));
    let modal;
    function ok() {
      if (input.reportValidity()) modal.close(input.value.trim());
    }
    modal = openModal({
      title,
      body: form,
      actions: [{ label: t('cancel'), value: null }, { label: t('ok'), kind: 'primary', onClick: ok }],
      onClose: (v) => resolve(typeof v === 'string' && v ? v : null),
    });
  });
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

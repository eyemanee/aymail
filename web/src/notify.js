// In-app notification centre (localStorage, max 100) + optional system notifications.
import { emit } from './state.js';
import { settings } from './settings.js';
import { t } from './i18n.js';
import { displayName } from './lib/addresses.js';

const KEY = 'aymail.notifications';

export function listNotifications() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

function save(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // ignore
  }
  emit();
}

export function pushNotification(n) {
  const id = globalThis.crypto?.randomUUID?.() || String(Date.now() + Math.random());
  save([{ id, at: Date.now(), read: false, kind: 'info', ...n }, ...listNotifications()]);
}

export const unreadNotifications = () => listNotifications().filter((n) => !n.read).length;
export const markNotificationsRead = () => save(listNotifications().map((n) => ({ ...n, read: true })));
export const clearNotifications = () => save([]);

export async function requestPermission() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export function notifyNewMail(acc, msgs) {
  const one = msgs.length === 1;
  const title = one ? displayName(msgs[0].from?.[0]) || acc.email : t('notif.newMany', { n: msgs.length });
  const body = settings.notifyPreview
    ? (one ? msgs[0].subject : msgs.slice(0, 3).map((m) => m.subject).join(' · '))
    : t('notif.hidden');
  const route = `#/mail/${encodeURIComponent(acc.id)}/INBOX`;
  pushNotification({ kind: 'mail', title, body: `${acc.email} — ${body}`, route });
  if (settings.notifications && 'Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try {
      const n = new Notification(title, { body, tag: `aymail-${acc.id}`, icon: './favicon.svg' });
      n.onclick = () => {
        window.focus();
        location.hash = route;
        n.close();
      };
    } catch {
      // Some browsers only allow notifications from a service worker.
    }
  }
}

// Hash router: #/mail/:account/:folder[/t/:thread]?f=&label= | #/search?q= | #/settings | ...

const enc = encodeURIComponent;

export function parseRoute(hash = location.hash) {
  const raw = String(hash || '').replace(/^#/, '') || '/';
  const [pathPart, qs = ''] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean).map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });
  const query = Object.fromEntries(new URLSearchParams(qs));
  const name = parts[0] || 'mail';
  if (name === 'mail') {
    return { name, account: parts[1] || 'all', folder: parts[2] || 'inbox', thread: parts[3] === 't' ? parts[4] || null : null, query };
  }
  if (name === 'search') return { name, account: query.acc || 'all', folder: '__search__', thread: query.t || null, query };
  if (name === 'accounts' && parts[1] === 'new') return { name: 'wizard', query };
  return { name, query, parts };
}

export function mailPath(account, folder, thread = null, query = {}) {
  let p = `#/mail/${enc(account)}/${enc(folder)}`;
  if (thread) p += `/t/${enc(thread)}`;
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== '')).toString();
  return qs ? `${p}?${qs}` : p;
}

export function searchPath(query) {
  return `#/search?${new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== '')).toString()}`;
}

/** Path of a thread within the current route (mail or search). */
export function threadPath(route, threadId) {
  if (route.name === 'search') return searchPath({ ...route.query, t: threadId });
  return mailPath(route.account, route.folder, threadId, route.query);
}

export function closeThreadPath(route) {
  if (route.name === 'search') return searchPath({ ...route.query, t: null });
  return mailPath(route.account, route.folder, null, route.query);
}

export function go(hash, { replace = false } = {}) {
  if (location.hash === hash) return;
  if (replace) {
    history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = hash;
  }
}

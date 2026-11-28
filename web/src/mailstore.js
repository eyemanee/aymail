// Mail data layer: folders, paginated lists, sync, optimistic actions, search.
import { state, emit, bump } from './state.js';
import { getBridge } from './connection.js';
import * as cache from './cache.js';
import { settings } from './settings.js';
import { notifyNewMail } from './notify.js';
import { messageMatchesQuery, parseSearchQuery } from './lib/filters.js';

const SPECIAL = { inbox: '\\Inbox', drafts: '\\Drafts', sent: '\\Sent', archive: '\\Archive', junk: '\\Junk', trash: '\\Trash' };
const NAMES = {
  drafts: ['drafts', 'draft', 'brouillons'],
  sent: ['sent', 'sent items', 'sent messages', 'sent mail', 'envoyés', 'messages envoyés', 'éléments envoyés'],
  archive: ['archive', 'archives'],
  junk: ['junk', 'spam', 'junk e-mail', 'junk email', 'bulk mail', 'courrier indésirable', 'indésirables', 'pourriels'],
  trash: ['trash', 'bin', 'deleted items', 'deleted messages', 'corbeille', 'éléments supprimés'],
};
export const ROLES = ['inbox', 'drafts', 'sent', 'archive', 'junk', 'trash'];
const HIDDEN_KEYWORDS = /^(junk|nonjunk|notjunk|forwarded|mdnsent|phishing|submitpending|submitted|old)$/i;
const MARKS = 'aymail.uidmarks';

export const listKey = (accId, folder) => `${accId}|${folder}`;
export const accountById = (id) => state.accounts.find((a) => a.id === id) || null;

export function roleOf(f) {
  if (!f) return null;
  if (String(f.path).toUpperCase() === 'INBOX') return 'inbox';
  for (const [role, use] of Object.entries(SPECIAL)) if (f.specialUse === use) return role;
  const name = String(f.name || '').toLowerCase();
  for (const [role, names] of Object.entries(NAMES)) if (names.includes(name)) return role;
  return null;
}

export function folderFor(accId, role) {
  if (role === 'inbox') return 'INBOX';
  const list = state.folders[accId] || [];
  const special = list.find((f) => f.specialUse === SPECIAL[role]);
  if (special) return special.path;
  const named = list.find((f) => roleOf(f) === role);
  if (named) return named.path;
  if (role === 'archive') return list.find((f) => f.specialUse === '\\All')?.path || null; // Gmail "All Mail"
  return null;
}

export function folderInfo(accId, path) {
  return (state.folders[accId] || []).find((f) => f.path === path) || null;
}

export const labelsOf = (flags) => (flags || []).filter((f) => !f.startsWith('\\') && !f.startsWith('$') && !HIDDEN_KEYWORDS.test(f));

function refresh(m) {
  m.seen = m.flags.includes('\\Seen');
  m.flagged = m.flags.includes('\\Flagged');
  m.answered = m.flags.includes('\\Answered');
  m.draft = m.flags.includes('\\Draft');
  m.labels = labelsOf(m.flags);
}

export function decorate(accId, folder, m) {
  const d = { ...m, flags: [...(m.flags || [])], accountId: accId, folder, key: `${accId}|${folder}|${m.uid}` };
  refresh(d);
  return d;
}

// ---------- errors / status ----------
export function noteError(e) {
  if (e?.code === 'UNAUTHORIZED' || e?.code === 'TOO_MANY_ATTEMPTS') state.bridge = 'auth';
  else if (e?.code === 'BRIDGE_UNREACHABLE' || e?.code === 'TIMEOUT') state.bridge = 'down';
  else if (e?.code === 'OFFLINE') state.online = false;
  emit();
}

function noteOk() {
  if (state.bridge !== 'ok') {
    state.bridge = 'ok';
    emit();
  }
}

// ---------- accounts & folders ----------
export async function loadAccounts() {
  if (!state.accounts.length) {
    const cached = await cache.get('accounts');
    if (cached?.length && !state.accounts.length) {
      state.accounts = cached;
      for (const a of cached) {
        const f = await cache.get(`folders|${a.id}`);
        if (f && !state.folders[a.id]) state.folders[a.id] = f;
      }
      bump();
    }
  }
  try {
    const accs = await getBridge().accounts();
    state.accounts = [...accs].sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
    state.accountsLoaded = true;
    noteOk();
    cache.set('accounts', state.accounts);
    bump();
    return state.accounts;
  } catch (e) {
    noteError(e);
    throw e;
  }
}

export async function loadFolders(accId) {
  try {
    const folders = await getBridge().folders(accId);
    state.folders[accId] = folders;
    cache.set(`folders|${accId}`, folders);
    noteOk();
    bump();
    return folders;
  } catch (e) {
    noteError(e);
    throw e;
  }
}

export function unreadFor(accId, path) {
  return folderInfo(accId, path)?.unseen || 0;
}

export function unreadAll(role = 'inbox') {
  return state.accounts.reduce((n, a) => {
    const p = folderFor(a.id, role);
    return n + (p ? unreadFor(a.id, p) : 0);
  }, 0);
}

// ---------- lists ----------
const inflight = new Map();

export function getList(accId, folder) {
  const k = listKey(accId, folder);
  if (!state.lists[k]) {
    state.lists[k] = { messages: [], total: 0, pages: 0, loading: false, error: null, at: 0, cached: false };
    cache.get(`list|${k}`).then((c) => {
      const l = state.lists[k];
      if (c?.messages && l && !l.at && !l.messages.length) {
        l.messages = c.messages.map((m) => decorate(accId, folder, m));
        l.total = c.total || l.messages.length;
        l.pages = 1;
        l.cached = true;
        bump();
      }
    });
  }
  return state.lists[k];
}

export function sourcesFor(route) {
  if (route.account === 'all') {
    return state.accounts.map((a) => ({ accId: a.id, folder: folderFor(a.id, route.folder) })).filter((s) => s.folder);
  }
  return accountById(route.account) ? [{ accId: route.account, folder: route.folder }] : [];
}

export const messagesOf = (sources) => sources.flatMap((s) => getList(s.accId, s.folder).messages);

function mergeFirstPage(old, fresh) {
  if (!fresh.length) return [];
  const minUid = Math.min(...fresh.map((m) => m.uid));
  return [...fresh, ...old.filter((m) => m.uid < minUid)];
}

export function loadList(accId, folder, { more = false } = {}) {
  const k = listKey(accId, folder);
  const l = getList(accId, folder);
  const page = more ? l.pages + 1 : 1;
  const ik = `${k}|${page}`;
  if (inflight.has(ik)) return inflight.get(ik);
  l.loading = true;
  l.error = null;
  emit();
  const job = (async () => {
    try {
      const r = await getBridge().messages(accId, folder, page, settings.pageSize);
      const fresh = r.messages.map((m) => decorate(accId, folder, m));
      if (page === 1) {
        l.messages = mergeFirstPage(l.cached ? [] : l.messages, fresh);
        l.pages = Math.max(1, l.cached ? 1 : l.pages);
      } else {
        const known = new Set(l.messages.map((m) => m.uid));
        l.messages = [...l.messages, ...fresh.filter((m) => !known.has(m.uid))];
        l.pages = page;
      }
      l.total = r.total;
      l.at = Date.now();
      l.cached = false;
      cache.set(`list|${k}`, { messages: l.messages.slice(0, 200), total: l.total });
      noteOk();
    } catch (e) {
      l.error = e;
      noteError(e);
    } finally {
      l.loading = false;
      inflight.delete(ik);
      bump();
    }
  })();
  inflight.set(ik, job);
  return job;
}

export function ensureList(accId, folder, maxAge = 30_000) {
  const l = getList(accId, folder);
  if (l.loading || (l.at && Date.now() - l.at < maxAge && !l.error)) return Promise.resolve();
  return loadList(accId, folder);
}

// ---------- sync & new mail ----------
function readMarks() {
  try {
    return JSON.parse(localStorage.getItem(MARKS)) || {};
  } catch {
    return {};
  }
}

function checkNewMail(acc) {
  const l = state.lists[listKey(acc.id, 'INBOX')];
  if (!l || l.error || !l.messages.length) return;
  const marks = readMarks();
  const prev = marks[acc.id];
  const max = Math.max(...l.messages.map((m) => m.uid));
  if (prev != null && max > prev) {
    const fresh = l.messages.filter((m) => m.uid > prev && !m.seen);
    if (fresh.length) notifyNewMail(acc, fresh);
  }
  marks[acc.id] = max;
  localStorage.setItem(MARKS, JSON.stringify(marks));
}

export async function syncAll(extraSources = []) {
  if (state.syncing || !getBridge()) return;
  state.syncing = true;
  emit();
  try {
    await loadAccounts().catch(() => {});
    await Promise.allSettled(state.accounts.map((a) => loadFolders(a.id)));
    const keys = new Set();
    const jobs = [];
    for (const a of state.accounts) {
      keys.add(listKey(a.id, 'INBOX'));
      jobs.push(loadList(a.id, 'INBOX').then(() => checkNewMail(a)));
    }
    for (const s of extraSources) if (!keys.has(listKey(s.accId, s.folder))) jobs.push(loadList(s.accId, s.folder));
    await Promise.allSettled(jobs);
    state.lastSync = Date.now();
  } finally {
    state.syncing = false;
    bump();
  }
}

let timer = null;
export function startAutoSync(getSources) {
  clearInterval(timer);
  const minutes = Number(settings.syncInterval) || 0;
  if (minutes > 0) timer = setInterval(() => syncAll(getSources()), minutes * 60_000);
}

// ---------- actions (optimistic) ----------
function groups(msgs) {
  const map = new Map();
  for (const m of msgs) {
    const k = listKey(m.accountId, m.folder);
    if (!map.has(k)) map.set(k, { accId: m.accountId, folder: m.folder, uids: [], msgs: [] });
    map.get(k).uids.push(m.uid);
    map.get(k).msgs.push(m);
  }
  return [...map.values()];
}

function adjustUnseen(m, delta) {
  const f = folderInfo(m.accountId, m.folder);
  if (f && f.unseen != null) f.unseen = Math.max(0, f.unseen + delta);
}

/** Same message may exist as several objects (list + search results): update them all. */
function twins(m) {
  const out = [];
  for (const l of Object.values(state.lists)) for (const x of l.messages) if (x.key === m.key) out.push(x);
  for (const x of state.search?.messages || []) if (x.key === m.key) out.push(x);
  return out.length ? out : [m];
}

export async function setFlag(msgs, flag, on) {
  const targets = msgs.filter((m) => m.flags.includes(flag) !== on);
  if (!targets.length) return;
  const snapshot = [];
  for (const m of targets) {
    if (flag === '\\Seen') adjustUnseen(m, on ? -1 : 1);
    for (const x of twins(m)) {
      snapshot.push([x, [...x.flags]]);
      x.flags = on ? [...new Set([...x.flags, flag])] : x.flags.filter((f) => f !== flag);
      refresh(x);
    }
  }
  bump();
  try {
    for (const g of groups(targets)) await getBridge().flags(g.accId, g.folder, g.uids, on ? [flag] : [], on ? [] : [flag]);
  } catch (e) {
    for (const [x, flags] of snapshot) {
      x.flags = flags;
      refresh(x);
    }
    for (const m of targets) if (flag === '\\Seen') adjustUnseen(m, on ? 1 : -1);
    noteError(e);
    bump();
    throw e;
  }
}

function removeLocally(msgs) {
  const keys = new Set(msgs.map((m) => m.key));
  for (const l of Object.values(state.lists)) {
    const before = l.messages.length;
    l.messages = l.messages.filter((m) => !keys.has(m.key));
    l.total = Math.max(0, l.total - (before - l.messages.length));
  }
  if (state.search) state.search.messages = state.search.messages.filter((m) => !keys.has(m.key));
  for (const m of msgs) if (!m.seen) adjustUnseen(m, -1);
  bump();
}

let folderTimer = null;
function refreshFoldersSoon(accIds) {
  clearTimeout(folderTimer);
  folderTimer = setTimeout(() => accIds.forEach((id) => loadFolders(id).catch(() => {})), 1500);
}

function staleList(accId, folder) {
  const l = state.lists[listKey(accId, folder)];
  if (l) l.at = 0;
}

async function moveWith(msgs, resolveDest) {
  const gs = groups(msgs);
  const dests = [];
  for (const g of gs) {
    const dest = await resolveDest(g.accId);
    if (!dest) {
      const e = new Error('No destination');
      e.code = 'NO_DESTINATION_FOLDER';
      throw e;
    }
    dests.push(dest);
  }
  removeLocally(msgs);
  let failure = null;
  await Promise.all(gs.map(async (g, i) => {
    if (dests[i] === g.folder) return;
    try {
      await getBridge().move(g.accId, g.folder, g.uids, dests[i]);
      staleList(g.accId, dests[i]);
    } catch (e) {
      failure = e;
      loadList(g.accId, g.folder);
    }
  }));
  refreshFoldersSoon([...new Set(gs.map((g) => g.accId))]);
  if (failure) {
    noteError(failure);
    throw failure;
  }
}

async function ensureArchive(accId) {
  const existing = folderFor(accId, 'archive');
  if (existing) return existing;
  await getBridge().createFolder(accId, 'Archive');
  await loadFolders(accId);
  return folderFor(accId, 'archive') || 'Archive';
}

export const moveTo = (msgs, path) => moveWith(msgs, async () => path);
export const archive = (msgs) => moveWith(msgs, ensureArchive);
export const markSpam = (msgs) => moveWith(msgs, async (accId) => folderFor(accId, 'junk'));

export async function deleteMessages(msgs) {
  const gs = groups(msgs);
  removeLocally(msgs);
  let failure = null;
  await Promise.all(gs.map(async (g) => {
    try {
      const r = await getBridge().remove(g.accId, g.folder, g.uids);
      if (r?.trash) staleList(g.accId, r.trash);
    } catch (e) {
      failure = e;
      loadList(g.accId, g.folder);
    }
  }));
  refreshFoldersSoon([...new Set(gs.map((g) => g.accId))]);
  if (failure) {
    noteError(failure);
    throw failure;
  }
}

export const setLabel = (msgs, label, on) => setFlag(msgs, label, on);

export function allLabels() {
  const set = new Set();
  for (const l of Object.values(state.lists)) for (const m of l.messages) for (const x of m.labels) set.add(x);
  return [...set].sort((a, b) => a.localeCompare(b));
}

// ---------- full messages ----------
const full = new Map();
export async function getFull(m) {
  if (full.has(m.key)) return full.get(m.key);
  const r = await getBridge().message(m.accountId, m.folder, m.uid);
  full.set(m.key, r);
  if (full.size > 60) full.delete(full.keys().next().value);
  return r;
}

export const fetchAttachment = (m, index) => getBridge().attachment(m.accountId, m.folder, m.uid, index);

// ---------- search ----------
async function pool(items, size, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(size, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}

export async function runSearch(q, { account = 'all', scope = 'inbox' } = {}) {
  const pq = parseSearchQuery(q);
  const token = Symbol('search');
  state.search = { q, account, scope, pq, token, loading: true, errors: [], messages: [] };
  bump();
  const accs = account === 'all' ? state.accounts : state.accounts.filter((a) => a.id === account);
  const targets = [];
  for (const a of accs) {
    if (!state.folders[a.id]) await loadFolders(a.id).catch(() => {});
    let paths;
    if (scope === 'inbox') paths = ['INBOX'];
    else if (scope === 'main') paths = ['inbox', 'sent', 'archive', 'drafts'].map((r) => folderFor(a.id, r)).filter(Boolean);
    else paths = (state.folders[a.id] || []).filter((f) => f.selectable !== false && !['junk', 'trash'].includes(roleOf(f))).map((f) => f.path).slice(0, 20);
    for (const p of new Set(paths)) targets.push({ accId: a.id, folder: p });
  }
  const results = [];
  const errors = [];
  if (pq.serverQuery) {
    await pool(targets, 3, async (tg) => {
      try {
        const r = await getBridge().search(tg.accId, tg.folder, pq.serverQuery);
        for (const m of r.messages) results.push(decorate(tg.accId, tg.folder, m));
      } catch (e) {
        errors.push(e);
      }
    });
  } else {
    for (const tg of targets) results.push(...getList(tg.accId, tg.folder).messages);
  }
  if (state.search?.token !== token) return;
  state.search.messages = results.filter((m) => messageMatchesQuery(m, pq, { serverMatched: Boolean(pq.text) }));
  state.search.errors = errors;
  state.search.loading = false;
  if (errors.length) noteError(errors[0]);
  bump();
}

export function resetMailState() {
  state.accounts = [];
  state.accountsLoaded = false;
  state.folders = {};
  state.lists = {};
  state.search = null;
  state.selection.clear();
  full.clear();
  inflight.clear();
  localStorage.removeItem(MARKS);
  bump();
}

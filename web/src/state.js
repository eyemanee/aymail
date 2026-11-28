// Shared in-memory state + batched change notifications (one render per animation frame).

export const state = {
  rev: 0,
  accounts: [],
  accountsLoaded: false,
  folders: {},
  lists: {},
  search: null,
  selection: new Set(),
  bridge: 'unknown', // unknown | ok | down | auth
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  syncing: false,
  lastSync: 0,
};

const listeners = new Set();
let queued = false;

export function emit() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    for (const fn of listeners) fn();
  });
}

/** Signals a data change (lists, folders, flags). */
export function bump() {
  state.rev += 1;
  emit();
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// User preferences (localStorage). No secrets here.

const KEY = 'aymail.settings';

export const DEFAULTS = {
  theme: 'system', // system | light | dark
  accent: '', // '' = magma
  textScale: 1,
  motion: 'system', // system | reduce | full
  language: typeof navigator !== 'undefined' && !String(navigator.language || 'fr').startsWith('fr') ? 'en' : 'fr',
  notifications: false,
  notifyPreview: true,
  syncInterval: 2, // minutes, 0 = manual
  pageSize: 50,
  remoteImages: 'block', // block | allow
  trustedSenders: [],
  confirmLinks: true,
  markReadOnOpen: true,
  sort: 'date-desc',
  accountColors: {},
  recentSearches: [],
};

export const ACCENTS = ['', '#C99A2E', '#3E8E6A', '#5B6C8F', '#8A5FA8'];

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export const settings = { ...DEFAULTS, ...load() };

export function saveSettings(patch) {
  Object.assign(settings, patch);
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage full or disabled: settings stay in memory.
  }
  applySettings();
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function isDark() {
  return settings.theme === 'dark' || (settings.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
}

export function reducedMotion() {
  return settings.motion === 'reduce' || (settings.motion === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export function applySettings() {
  const root = document.documentElement;
  const dark = isDark();
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.motion = reducedMotion() ? 'reduce' : 'full';
  root.style.setProperty('--text-scale', String(settings.textScale || 1));
  root.lang = settings.language;
  if (settings.accent && ACCENTS.includes(settings.accent)) {
    root.style.setProperty('--magma', settings.accent);
    root.style.setProperty('--magma-ink', luminance(settings.accent) > 0.4 ? '#1B1A17' : '#FFFFFF');
  } else {
    root.style.removeProperty('--magma');
    root.style.removeProperty('--magma-ink');
  }
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute('content', dark ? '#14130F' : '#F3EFE7');
    meta.removeAttribute('media');
  }
}

export function watchSystemSettings(onChange) {
  for (const q of ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)']) {
    matchMedia(q).addEventListener('change', () => {
      applySettings();
      onChange?.();
    });
  }
}

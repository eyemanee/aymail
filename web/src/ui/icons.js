// Original AyMail icon set (24px grid, 1.75 stroke, angular "strata" style).

const P = {
  mail: 'M3 5h18v14H3z M3 5l9 8 9-8',
  inbox: 'M4 13l2.5-8h11L20 13v6H4z M4 13h4.5l1 2.5h5l1-2.5H20',
  drafts: 'M4 20h4L19 9l-4-4L4 16z M13 7l4 4',
  sent: 'M4 12l16-8-6 16-2.5-6.5z M11.5 13.5L20 4',
  archive: 'M3 5h18v4H3z M5 9v10h14V9 M10 13h4',
  junk: 'M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6z M12 8v5 M12 16.5v.5',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6',
  folder: 'M3 6h7l2 2h9v11H3z',
  move: 'M3 6h7l2 2h9v11H3z M9 13.5h7 M13.5 11l2.5 2.5-2.5 2.5',
  star: 'M12 3.5l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.8l6-.7z',
  compose: 'M12 5H5v14h14v-7 M17.5 3.5l3 3L13 14h-3v-3z',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z M15.5 15.5L20 20',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z M10 20.5h4',
  settings: 'M4 6h10 M18 6h2 M16 4v4 M4 12h3 M11 12h9 M9 10v4 M4 18h12 M16 16v4',
  accounts: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6',
  info: 'M12 3l9 9-9 9-9-9z M12 11v5 M12 8v.5',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7 M20 4v7h-7',
  close: 'M6 6l12 12 M18 6L6 18',
  back: 'M10 6l-6 6 6 6 M4 12h16',
  reply: 'M9 7l-5 5 5 5 M4 12h10a6 6 0 0 1 6 6v1',
  replyAll: 'M8 7l-5 5 5 5 M13 7l-5 5 5 5 M8 12h7a6 6 0 0 1 6 6v1',
  forward: 'M15 7l5 5-5 5 M20 12H10a6 6 0 0 0-6 6v1',
  attach: 'M16.5 7.5l-7.8 7.8a2 2 0 0 0 2.8 2.8l8.2-8.2a4 4 0 0 0-5.7-5.7L5.6 12.6a6 6 0 0 0 8.5 8.5L20 15.2',
  label: 'M3 4h9l9 9-8 8-9-9z M7.5 8.5h.01',
  more: 'M5 12h1 M11.5 12h1 M18 12h1',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  unread: 'M3 6h12 M3 6v13h18v-8 M3 6l9 7 3.5-2.7 M19.5 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  read: 'M3 10l9-6 9 6v10H3z M3 10l9 6 9-6',
  plus: 'M12 5v14 M5 12h14',
  download: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  menu: 'M4 7h16 M4 12h10 M4 17h16',
  minimize: 'M5 18h14',
  expand: 'M4 10V4h6 M20 14v6h-6 M4 4l6 6 M20 20l-6-6',
  external: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
  logout: 'M15 4h5v16h-5 M10 8l-4 4 4 4 M6 12h11',
  strata: 'M4 8l16-3 M4 13l16-3 M4 18l16-3',
  filter: 'M4 5h16l-6 8v5l-4 2v-7z',
  sort: 'M7 4v16 M4 17l3 3 3-3 M17 20V4 M14 7l3-3 3 3',
  key: 'M8 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M11.5 11H21 M18 11v3 M15 11v2',
  warn: 'M12 3l10 18H2z M12 10v5 M12 18v.5',
};

export function svg(name) {
  const d = P[name] || P.info;
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
}

/** Returns a <span class="ico"> containing a trusted, static SVG. */
export function icon(name, extraClass = '') {
  const span = document.createElement('span');
  span.className = `ico ico-${name} ${extraClass}`.trim();
  span.innerHTML = svg(name);
  return span;
}

// AyMail mark: three oblique strata forming an "A", the top stratum in magma.

export function logoSvg(size = 40, { withBackground = false } = {}) {
  return `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="AyMail">${
    withBackground ? '<path d="M0 0H52L64 12V64H0Z" fill="var(--rail-bg)"/>' : ''
  }<path d="M34 8L41.6 22H26.4Z" fill="var(--magma)"/><path d="M23.2 26H42.7L49.2 38H16.7Z" fill="currentColor"/><path d="M13.6 42H50.4L58 56H44L38 47H26L20 56H6Z" fill="var(--minerai)"/></svg>`;
}

export function logo(size = 40, options) {
  const span = document.createElement('span');
  span.className = 'logo-wrap';
  span.innerHTML = logoSvg(size, options);
  return span;
}

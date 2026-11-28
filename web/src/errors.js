import { has, t } from './i18n.js';

/** Human-readable message for a Bridge/app error. Never shows raw server output. */
export function errorMessage(e) {
  const code = e?.code || 'generic';
  if (has(`err.${code}`)) return t(`err.${code}`);
  if (e?.status === 400) return t('err.VALIDATION_ERROR');
  return t('err.generic');
}

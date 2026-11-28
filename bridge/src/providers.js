/**
 * Known provider presets. `notes` documents each provider's security limits
 * and is shown to the user in the setup wizard.
 */
export const PROVIDERS = {
  infomaniak: {
    label: 'Infomaniak',
    domains: ['ik.me', 'ikmail.com', 'etik.com'],
    imap: { host: 'mail.infomaniak.com', port: 993, secure: true },
    smtp: { host: 'mail.infomaniak.com', port: 465, secure: true },
    auth: 'password',
    notes: 'Mot de passe du compte mail. Avec la double authentification, créez un mot de passe d\'application.',
  },
  gmail: {
    label: 'Gmail',
    domains: ['gmail.com', 'googlemail.com'],
    imap: { host: 'imap.gmail.com', port: 993, secure: true },
    smtp: { host: 'smtp.gmail.com', port: 465, secure: true },
    auth: 'app-password',
    notes: 'Exige la validation en deux étapes et un mot de passe d\'application. Gmail enregistre lui-même les messages envoyés.',
  },
  outlook: {
    label: 'Outlook / Microsoft 365',
    domains: ['outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'outlook.fr', 'hotmail.fr', 'live.fr'],
    imap: { host: 'outlook.office365.com', port: 993, secure: true },
    smtp: { host: 'smtp.office365.com', port: 587, secure: false },
    auth: 'oauth2',
    notes: 'Microsoft a désactivé l\'authentification par mot de passe : OAuth2 est obligatoire. Non pris en charge dans cette version.',
  },
  yahoo: {
    label: 'Yahoo Mail',
    domains: ['yahoo.com', 'yahoo.fr', 'ymail.com'],
    imap: { host: 'imap.mail.yahoo.com', port: 993, secure: true },
    smtp: { host: 'smtp.mail.yahoo.com', port: 465, secure: true },
    auth: 'app-password',
    notes: 'Exige un mot de passe d\'application généré dans la sécurité du compte Yahoo.',
  },
  icloud: {
    label: 'iCloud Mail',
    domains: ['icloud.com', 'me.com', 'mac.com'],
    imap: { host: 'imap.mail.me.com', port: 993, secure: true },
    smtp: { host: 'smtp.mail.me.com', port: 587, secure: false },
    auth: 'app-password',
    notes: 'Exige un mot de passe pour app (appleid.apple.com). L\'identifiant est généralement l\'adresse sans le domaine.',
  },
  proton: {
    label: 'Proton Mail (via Proton Mail Bridge)',
    domains: ['proton.me', 'protonmail.com', 'pm.me'],
    imap: { host: '127.0.0.1', port: 1143, secure: false, allowSelfSigned: true },
    smtp: { host: '127.0.0.1', port: 1025, secure: false, allowSelfSigned: true },
    auth: 'bridge-password',
    notes: 'Nécessite Proton Mail Bridge (offre payante) lancé sur la même machine qu\'AyMail Bridge. Utilisez le mot de passe fourni par Proton Mail Bridge. Indisponible sur Android.',
  },
};

export function detectProvider(email) {
  const domain = String(email || '').split('@')[1]?.toLowerCase().trim();
  if (!domain) return null;
  for (const [id, p] of Object.entries(PROVIDERS)) {
    if (p.domains.includes(domain)) return { id, ...p };
  }
  return null;
}

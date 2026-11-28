# Architecture

## Principes

1. **Client uniquement** : aucune boîte, aucun SMTP hébergé, aucun compte AyMail.
2. **Pas de serveur central** : chaque utilisateur exécute son propre moteur mail.
3. **Un moteur, trois enveloppes** : la même interface Web est réutilisée sur Web, Windows et Android.

## Composants

| Composant | Technologie | Rôle |
|---|---|---|
| `bridge/` | Node.js 22, Express 5, ImapFlow, Nodemailer, Mailparser | Moteur IMAP/SMTP + API HTTP + stockage chiffré des comptes |
| `web/` (phase 2) | TypeScript, Vite, composants Web natifs | Interface « Strates » |
| `desktop/` (phase 3) | Electron + electron-builder (NSIS) | Lance le Bridge en interne sur `127.0.0.1`, jeton aléatoire, clé maîtresse protégée par `safeStorage` (DPAPI Windows) |
| `android/` (phase 4) | Capacitor + plugin Kotlin (Jakarta Mail / Angus Mail) | Node.js n'existe pas sur Android : moteur natif, secrets dans Android Keystore |

## Pourquoi un Bridge pour le Web ?

Les navigateurs n'autorisent que HTTP(S) et WebSocket : impossible d'ouvrir une socket TCP vers un serveur IMAP (993) ou SMTP (465/587). Toute version Web d'un client mail passe donc par un intermédiaire. AyMail laisse cet intermédiaire **entre les mains de l'utilisateur**.

## Flux de sécurité

- Navigateur → Bridge : HTTPS (Caddy) + `Authorization: Bearer <jeton>`.
- Bridge → fournisseur : TLS 1.2+ avec vérification du certificat.
- Au repos : `data/accounts.enc`, AES-256-GCM, clé = scrypt(`AYMAIL_MASTER_KEY`).
- Le mot de passe n'est jamais renvoyé par l'API.

## Limitations documentées

| Limitation | Plateformes |
|---|---|
| Outlook/Microsoft 365 : OAuth2 obligatoire, non encore implémenté | Toutes |
| Proton Mail : nécessite Proton Mail Bridge (payant, desktop) | Windows, Bridge auto-hébergé sur desktop. **Indisponible sur Android** |
| Version Web : nécessite un Bridge joignable | Web |
| Notifications push temps réel en arrière-plan | Android : relevé périodique (WorkManager), pas de push IMAP permanent |

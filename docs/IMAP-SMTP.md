# Configuration IMAP / SMTP

AyMail détecte automatiquement les fournisseurs connus à partir de l'adresse. Sinon, utilisez la configuration manuelle.

| Fournisseur | IMAP | SMTP | Authentification |
|---|---|---|---|
| Infomaniak | `mail.infomaniak.com:993` SSL/TLS | `mail.infomaniak.com:465` SSL/TLS | Mot de passe (ou mot de passe d'application si 2FA) |
| Gmail | `imap.gmail.com:993` SSL/TLS | `smtp.gmail.com:465` SSL/TLS | **Mot de passe d'application** (2FA requise) |
| Outlook / M365 | `outlook.office365.com:993` SSL/TLS | `smtp.office365.com:587` STARTTLS | **OAuth2 uniquement — non pris en charge pour l'instant** |
| Yahoo | `imap.mail.yahoo.com:993` SSL/TLS | `smtp.mail.yahoo.com:465` SSL/TLS | **Mot de passe d'application** |
| iCloud | `imap.mail.me.com:993` SSL/TLS | `smtp.mail.me.com:587` STARTTLS | **Mot de passe pour app** |
| Proton (Bridge) | `127.0.0.1:1143` STARTTLS | `127.0.0.1:1025` STARTTLS | Mot de passe fourni par Proton Mail Bridge ; certificat auto-signé |

## Chiffrement

- **SSL/TLS** (`secure: true`) : chiffré dès la connexion (ports 993, 465).
- **STARTTLS** (`secure: false`) : AyMail **exige** la mise à niveau TLS ; une connexion en clair est refusée.
- `allowSelfSigned` : n'activez cette option que pour un serveur local de confiance (Proton Mail Bridge).

## Erreurs courantes

| Code | Cause probable |
|---|---|
| `MAIL_AUTH_FAILED` | Mauvais mot de passe, mot de passe d'application requis, IMAP désactivé chez le fournisseur |
| `MAIL_SERVER_UNREACHABLE` | Hôte/port incorrect, pare-feu, hébergeur bloquant les ports sortants |
| `TLS_CERTIFICATE_ERROR` | Certificat invalide ou auto-signé |

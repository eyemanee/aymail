# Politique de sécurité

## Signaler une vulnérabilité

Utilisez **GitHub → Security → Report a vulnerability** (signalement privé) sur https://github.com/eyemanee/aymail.
Ne divulguez pas publiquement la faille avant qu'un correctif soit publié.

## Mesures en place (Bridge)

- Authentification par jeton Bearer (≥ 32 caractères), comparaison à temps constant.
- Blocage temporaire après 10 échecs d'authentification (15 min) par adresse IP.
- Comptes chiffrés AES-256-GCM ; clé dérivée par scrypt depuis `AYMAIL_MASTER_KEY`.
- Mot de passe jamais renvoyé par l'API.
- TLS 1.2 minimum vers IMAP/SMTP ; vérification des certificats activée par défaut.
  Exception explicite et par compte : `allowSelfSigned` (nécessaire pour Proton Mail Bridge local).
- CORS limité aux origines listées dans `ALLOWED_ORIGINS`.
- En-têtes : `nosniff`, `no-store`, `DENY` frame, `no-referrer`.
- Pièces jointes servies en `application/octet-stream` + `Content-Disposition: attachment`.
- Le HTML des e-mails est renvoyé brut : **le client doit l'assainir** (DOMPurify + iframe sandbox, images distantes bloquées). C'est implémenté dans l'interface (phase 2).

## Limites connues

- Le Bridge parle HTTP : exposé hors de `localhost`, il **doit** être placé derrière HTTPS (voir `deploy/`).
- Gmail, Yahoo et iCloud exigent un mot de passe d'application. Outlook/Microsoft 365 exige OAuth2 (prévu, non encore implémenté).

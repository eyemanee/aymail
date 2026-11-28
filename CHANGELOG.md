# Historique des versions

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versionnage [SemVer](https://semver.org/lang/fr/).

## [Non publié]

### Ajouté
- AyMail Bridge 0.1.0 : API HTTP authentifiée par jeton pour IMAP/SMTP.
- Gestion des comptes : ajout (avec test de connexion), modification, suppression, compte par défaut.
- Stockage des comptes chiffré AES-256-GCM (clé dérivée par scrypt).
- Préréglages : Infomaniak, Gmail, Outlook, Yahoo, iCloud, Proton Mail Bridge.
- Dossiers : liste (avec compteurs), création, renommage, suppression.
- Messages : liste paginée, lecture, recherche, drapeaux (lu, favori), déplacement, suppression/corbeille, pièces jointes.
- Envoi : À/CC/CCI, pièces jointes, réponses (In-Reply-To/References), copie dans « Envoyés ».
- Brouillons enregistrés sur le serveur IMAP.
- Image Docker multi-architecture et déploiement HTTPS (Caddy).
- Workflow GitHub Actions : tests + publication de l'image sur GHCR.

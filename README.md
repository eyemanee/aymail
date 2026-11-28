# AyMail

**Client e-mail open source, gratuit et multiplateforme (Web, Windows, Android).**

AyMail connecte vos adresses existantes (Infomaniak, Gmail, Outlook, Yahoo, iCloud, tout fournisseur IMAP/SMTP, Proton Mail via Proton Mail Bridge) dans une seule application.

AyMail est **uniquement un client** : il n'héberge aucune boîte, ne fournit aucune adresse, n'a pas de serveur central et ne demande aucun compte AyMail.

> **Created by Aymane Elbouanani**  
> Developer & Designer : Aymane Elbouanani  
> Portfolio : https://aymane.one  
> GitHub : https://github.com/eyemanee

---

## État du projet

| Composant | État |
|---|---|
| AyMail Bridge (moteur IMAP/SMTP, API, chiffrement des comptes) | ✅ Phase 1 — disponible |
| Image Docker du Bridge (amd64 + arm64) | ✅ Publiée sur GHCR à chaque release |
| Déploiement 24h/24 auto-hébergé (Docker + HTTPS Caddy) | ✅ `deploy/` |
| Interface Web (direction artistique « Strates ») | 🚧 Phase 2 |
| Windows (Electron, installateur EXE) | 🚧 Phase 3 |
| Android (Capacitor + module natif Kotlin, APK) | 🚧 Phase 4 |

Aucune fonctionnalité non livrée n'est présentée comme disponible.

## Architecture

```
┌──────────────┐  HTTPS + jeton   ┌──────────────────┐  IMAPS / SMTPS  ┌──────────────┐
│ Interface Web │ ───────────────▶ │  AyMail Bridge   │ ──────────────▶ │ Votre        │
│ (navigateur)  │                  │ (votre machine / │                 │ fournisseur  │
└──────────────┘                  │  votre serveur)  │                 └──────────────┘
                                  └──────────────────┘
```

Un navigateur ne peut pas ouvrir de connexion IMAP/SMTP. La version Web passe donc par **AyMail Bridge**, que **chaque utilisateur héberge lui-même** (sur son ordinateur ou son propre serveur). Les mots de passe sont chiffrés (AES-256-GCM) sur la machine qui exécute le Bridge et ne transitent jamais par un service tiers.

Détails : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Démarrage rapide — Bridge en local

Prérequis : Node.js 20 ou plus.

```bash
cd bridge
npm install
export AYMAIL_BRIDGE_TOKEN="$(openssl rand -hex 32)"
export AYMAIL_MASTER_KEY="$(openssl rand -hex 32)"
npm start
# → AyMail Bridge écoute sur http://127.0.0.1:8787
```

Conservez `AYMAIL_MASTER_KEY` : sans elle, les comptes enregistrés ne peuvent plus être déchiffrés.

## Serveur 24h/24 gratuit

Voir [docs/HOSTING.md](docs/HOSTING.md) : déploiement Docker + HTTPS automatique sur votre propre VM (par exemple une offre « toujours gratuite »).

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Direction artistique « Strates »](docs/DESIGN.md)
- [Configuration IMAP/SMTP par fournisseur](docs/IMAP-SMTP.md)
- [API du Bridge](docs/API.md)
- [Hébergement 24h/24](docs/HOSTING.md)
- [Compilation](docs/BUILD.md)
- [Contribution](CONTRIBUTING.md)
- [Confidentialité](PRIVACY.md)
- [Sécurité](SECURITY.md)
- [Historique des versions](CHANGELOG.md)

## Licence

[MIT](LICENSE) — © 2026 Aymane Elbouanani

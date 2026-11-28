# API d'AyMail Bridge

Toutes les routes `/api/*` exigent `Authorization: Bearer <AYMAIL_BRIDGE_TOKEN>`. Réponses JSON. Erreurs : `{ "error": "CODE", "message": "..." }`.

| Méthode | Route | Description |
|---|---|---|
| GET | `/health` | État (public) |
| GET | `/api/providers` | Préréglages fournisseurs |
| GET | `/api/providers/detect?email=` | Détection par domaine |
| GET | `/api/accounts` | Comptes (sans mot de passe) |
| POST | `/api/accounts` | Ajout (connexion testée avant enregistrement) |
| PATCH | `/api/accounts/:id` | Modification (retest si identifiants/serveurs changent) |
| DELETE | `/api/accounts/:id` | Suppression |
| POST | `/api/accounts/:id/default` | Compte par défaut |
| POST | `/api/accounts/:id/test` | Test de connexion |
| GET | `/api/accounts/:id/folders` | Dossiers + compteurs |
| POST / PATCH / DELETE | `/api/accounts/:id/folders` | Créer `{path}` / renommer `{from,to}` / supprimer `?path=` |
| GET | `/api/accounts/:id/messages?folder=&page=&pageSize=` | Liste paginée (plus récents d'abord) |
| GET | `/api/accounts/:id/search?folder=&q=` | Recherche (objet, expéditeur, destinataire, corps) |
| GET | `/api/accounts/:id/messages/:uid?folder=` | Message complet (HTML brut à assainir côté client) |
| GET | `/api/accounts/:id/messages/:uid/attachments/:index?folder=` | Téléchargement de pièce jointe |
| POST | `/api/accounts/:id/messages/flags` | `{folder, uids, add, remove}` (ex. `\\Seen`, `\\Flagged`) |
| POST | `/api/accounts/:id/messages/move` | `{folder, uids, destination}` (archive, spam, dossier) |
| POST | `/api/accounts/:id/messages/delete` | `{folder, uids}` → Corbeille, ou suppression définitive depuis la Corbeille |
| POST | `/api/accounts/:id/send` | `{to, cc, bcc, subject, text, html, inReplyTo, references, attachments:[{filename, contentType, content(base64)}]}` |
| POST | `/api/accounts/:id/drafts` | Même corps + `replaceUid` optionnel |

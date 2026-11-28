# Politique de confidentialité

AyMail est un logiciel que vous exécutez vous-même. **Le projet AyMail n'exploite aucun serveur et ne reçoit aucune de vos données.**

## Données traitées

| Donnée | Où elle reste | Pourquoi |
|---|---|---|
| Adresse, identifiant, mot de passe des comptes | Sur la machine qui exécute AyMail Bridge, chiffrés (AES-256-GCM) | Se connecter à votre fournisseur |
| Contenu des e-mails | Chez votre fournisseur ; transite par votre Bridge | Afficher et envoyer vos messages |
| Préférences | Sur votre appareil | Personnalisation |

## Ce qu'AyMail ne fait pas

- Aucune publicité, aucun traçage, aucune télémétrie, aucune statistique d'usage.
- Aucun envoi d'identifiants vers un service externe.
- Aucun chargement automatique des images distantes dans les e-mails (protection contre les pixels espions).

## Journaux

Le Bridge ne journalise que la méthode HTTP, le chemin, le code de réponse et la durée. Jamais les identifiants, mots de passe, jetons ni contenus de messages.

## Hébergement par l'utilisateur

Si vous déployez le Bridge sur un serveur loué, l'hébergeur de ce serveur a techniquement accès à la machine. Choisissez-le en conséquence et protégez `AYMAIL_MASTER_KEY`.

## Contact

Aymane Elbouanani — https://aymane.one

# Guide de contribution

Merci de votre intérêt pour AyMail.

## Principes

1. **Aucune fonctionnalité factice.** Un bouton visible doit fonctionner. Une limitation doit être documentée.
2. **Confidentialité d'abord.** Aucun traçage, aucune télémétrie, aucun identifiant dans les logs.
3. **Identité visuelle « Strates ».** Respectez [docs/DESIGN.md](docs/DESIGN.md) ; ne reproduisez pas l'interface d'un autre client.

## Démarrer

```bash
git clone https://github.com/eyemanee/aymail.git
cd aymail/bridge
npm install
npm test
```

## Processus

1. Ouvrez une issue pour discuter des changements importants.
2. Créez une branche : `feat/...`, `fix/...`, `docs/...`.
3. Messages de commit au format [Conventional Commits](https://www.conventionalcommits.org/fr/).
4. Ajoutez ou mettez à jour les tests. `npm test` doit passer.
5. Mettez à jour `CHANGELOG.md` dans la section « Non publié ».
6. Ouvrez une Pull Request.

## Signaler une faille

Ne publiez pas de faille dans une issue publique : voir [SECURITY.md](SECURITY.md).

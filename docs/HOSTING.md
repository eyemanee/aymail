# Héberger AyMail Bridge 24h/24

## Pourquoi auto-hébergé ?

Un Bridge partagé entre utilisateurs recevrait tous leurs mots de passe et pourrait lire tous leurs e-mails. AyMail n'en propose donc **pas**. Chacun déploie le sien ; seul son propriétaire y a accès.

## Choisir l'hébergement gratuit

| Option | 24h/24 | Remarques |
|---|---|---|
| VM « toujours gratuite » (ex. Oracle Cloud Free Tier, Ampere arm64) | Oui | Vraie VM, ports libres. L'image Docker est publiée en arm64 et amd64. |
| Raspberry Pi / vieux PC chez soi | Oui | Nécessite un nom de domaine (ou DNS dynamique) et la redirection des ports 80/443. |
| PaaS gratuits (Render, Koyeb, etc.) | Souvent non | Mise en veille, quotas d'heures, stockage éphémère (perte du fichier de comptes), ports sortants parfois bloqués. |

⚠️ Les conditions des offres gratuites changent : vérifiez-les avant de choisir.

## Déploiement (Docker)

Sur le serveur (Docker et Docker Compose installés, domaine pointant vers l'IP) :

```bash
git clone https://github.com/eyemanee/aymail.git
cd aymail/deploy
cp .env.example .env
sed -i "s/^AYMAIL_BRIDGE_TOKEN=.*/AYMAIL_BRIDGE_TOKEN=$(openssl rand -hex 32)/" .env
sed -i "s/^AYMAIL_MASTER_KEY=.*/AYMAIL_MASTER_KEY=$(openssl rand -hex 32)/" .env
nano .env   # renseignez AYMAIL_DOMAIN
docker compose up -d
curl https://VOTRE-DOMAINE/health
```

Ouvrez les ports **80** et **443** dans le pare-feu de la VM **et** dans les règles réseau du fournisseur cloud.

L'image est téléchargée depuis `ghcr.io/eyemanee/aymail-bridge`. Si elle n'est pas encore publiée, utilisez `docker compose up -d --build`.

## Sauvegarde

Sauvegardez le volume `bridge-data` **et** `AYMAIL_MASTER_KEY` (séparément). L'un sans l'autre est inutile.

## Mise à jour

```bash
docker compose pull && docker compose up -d
```

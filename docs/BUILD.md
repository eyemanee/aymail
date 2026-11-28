# Compilation

## Bridge

```bash
cd bridge
npm install
npm test
npm start
```

Image Docker locale : `docker build -t aymail-bridge bridge/`

## CI (GitHub Actions)

| Workflow | Déclencheurs | Résultat |
|---|---|---|
| `bridge.yml` | push/PR sur `bridge/**`, release publiée, manuel | Tests ; image `ghcr.io/eyemanee/aymail-bridge` (release/manuel) |
| `web.yml` (phase 2) | release, manuel | Build Web + GitHub Pages + archive ZIP dans la release |
| `windows.yml` (phase 3) | release, manuel | Installateur EXE (NSIS) dans la release |
| `android.yml` (phase 4) | release, manuel | APK signé dans la release |

Les workflows Web, Windows et Android seront ajoutés avec leur code source : aucun build n'est déclaré tant qu'il n'existe pas.

# Direction artistique — « Strates »

AyMail ne ressemble à aucun autre client. Son langage visuel s'inspire des **strates géologiques** : le courrier est une matière qui se dépose en couches dans le temps.

## Principes

1. **Couches, pas colonnes.** Les vues sont des plaques superposées, légèrement décalées en diagonale, au lieu des trois colonnes classiques.
2. **Le temps est une épaisseur.** Les conversations sont regroupées en strates temporelles (« Ce matin », « Hier », « Cette semaine ») séparées par des lignes de sédiment colorées.
3. **Asymétrie maîtrisée.** Navigation sur un rail vertical étroit à gauche ; zone de lecture décalée, jamais centrée.
4. **Chaque compte a sa veine.** Couleur propre par compte, visible comme un filon sur le bord des messages.

## Palette

| Rôle | Clair | Sombre |
|---|---|---|
| Fond (roche) | `#F3EFE7` | `#14130F` |
| Plaque | `#FFFDF8` | `#1F1D18` |
| Encre | `#1B1A17` | `#ECE6DA` |
| Accent « magma » | `#E4572E` | `#FF6B3D` |
| Accent « minerai » | `#2E6E65` | `#4FB3A5` |
| Veines de compte | ocre `#C99A2E`, schiste `#5B6C8F`, jade `#3E8E6A`, améthyste `#8A5FA8`, argile `#B5654A` |

## Typographie

- Titres : **Fraunces** (serif expressive, axes variables), grands contrastes de taille.
- Interface et lecture : **Inter** (lisibilité).
- Métadonnées (heures, tailles) : **JetBrains Mono**.
Toutes sous licence SIL OFL, intégrées localement (aucun appel à un CDN).

## Formes et mouvement

- Coins coupés à 45° (pas d'arrondis génériques) sur les plaques principales.
- Ouverture d'un message : la plaque glisse et se dépose au-dessus de la liste (220 ms, `cubic-bezier(.2,.8,.2,1)`).
- Archivage : la strate se « tasse » vers le bas. Suppression : fondu vers le magma.
- `prefers-reduced-motion` respecté : animations remplacées par des fondus.

## Logo

Trois strates obliques empilées formant un « A » abstrait, la strate supérieure en magma.

## Accessibilité

Contraste AA minimum, navigation clavier complète, tailles de texte réglables, cibles tactiles ≥ 44 px.

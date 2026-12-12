# Thèmes de l'interface

Trois thèmes : **papyrus** (par défaut), **sombre** et **clair**. Le joueur
choisit dans le menu de son compte (sa photo, en haut à droite), ou dans la
roue crantée s'il n'est pas connecté. Seul un choix explicite est gardé dans le
navigateur (`localStorage`, clé `quizarena-theme`) : sans choix, le joueur
suit le thème par défaut (`DEFAULT_THEME` dans `frontend/src/lib/themes.ts`).

## Comment ça marche

1. `ThemeContext` pose le nom du thème en classe sur `<html>` :
   `<html class="papyrus">`.
2. `frontend/src/index.css` donne, pour chaque classe, la valeur des
   **jetons** de couleur (`--bg`, `--panel`, `--good`…).
3. Les composants n'utilisent que les noms des jetons (`bg-panel`,
   `text-muted`…) : changer de thème ne fait que changer les valeurs.

Aucun composant n'a besoin de savoir quel thème est actif pour se colorer.

## Les jetons

| Classe Tailwind                | Rôle                                                   |
| ------------------------------ | ------------------------------------------------------ |
| `bg-bg`                        | fond de page uni                                       |
| `bg-page`                      | fond des pages principales (dégradé, ou parchemin)     |
| `bg-surface`                   | cartes, champs, menus (design system)                  |
| `bg-panel`                     | bloc principal d'un écran de jeu                       |
| `bg-inset`                     | encart dans un bloc (réglages, réponses)               |
| `bg-raised`                    | ligne mise en avant (« moi » dans un classement)       |
| `text-fg`                      | texte principal ; `text-fg/80` pour un texte secondaire |
| `text-muted`                   | texte discret (aides, libellés)                        |
| `border-border`                | bordures et séparateurs                                |
| `text-error`                   | messages d'erreur                                      |
| `bg-primary`, `bg-primary-hover` | boutons principaux (texte blanc)                    |
| `text-good`                    | juste, prêt, en ligne                                  |
| `text-bad`                     | faux, parti                                            |
| `text-warn`                    | hôte, pouvoir disponible, déconnecté                   |
| `text-info`                    | gel du chrono                                          |
| `bg-chrome`, `border-chrome-line` | en-tête et pied de page                             |
| `text-nav`, `text-nav-active`  | liens du menu                                          |
| `text-brand-1`, `text-brand-2` | les deux mots du logo                                  |

Chaque valeur est notée avec son contraste dans `index.css`. Le texte doit
rester à **4.5:1** minimum sur son fond (WCAG AA).

## Colorer un composant

Dans cet ordre de préférence :

1. **Un jeton** : `className="bg-panel text-fg"`. Il marche dans les trois
   thèmes, sans rien d'autre.
2. **Une variante**, pour une couleur propre à un élément (les cartes de
   l'accueil, par exemple) : la classe du thème clair, puis `dark:` et
   `papyrus:`.
   ```tsx
   <Card className="bg-teal-300 dark:bg-pink-500 papyrus:bg-surface">
   ```
3. **`useTheme()`**, seulement quand la couleur doit passer par JavaScript
   (les props de recharts, par exemple : `ScoreChart`, `CategoryChart`).

À éviter :

- calculer une classe avec le thème (`theme === 'dark' ? 'bg-…' : 'bg-…'`) :
  la variante fait la même chose en CSS ;
- construire un nom de classe par morceaux (`` `text-${color}-400` ``) :
  Tailwind ne génère que les classes écrites en entier dans le code ;
- un bouton coloré sans `text-white` : son texte prendrait la couleur du
  thème (brune en papyrus).

## Les écrans qui restent sombres : `stay-dark`

Le salon, la partie, les pages légales, la 404 et la carte du quiz solo ont
été dessinés en sombre. En thème clair, ils le restent : leur élément racine
porte la classe `stay-dark`, qui reprend les jetons du thème sombre. En
papyrus, `stay-dark` ne fait rien : ils prennent le parchemin.

```tsx
<main className="stay-dark min-h-screen bg-bg text-fg">
```

L'élément `stay-dark` doit poser lui-même `text-fg` (et son fond) : sinon il
hérite la couleur de texte calculée plus haut, celle du thème clair.

Dans une zone `stay-dark` en thème clair, les variantes `dark:` ne
s'appliquent pas (pas de classe `.dark` au-dessus). Utilisez des jetons.

## Ajouter un thème

1. `frontend/src/lib/themes.ts` : ajouter le nom dans `THEMES` et son libellé
   dans `THEME_LABELS`.
2. `frontend/src/index.css` : un bloc `.nom { … }` avec une valeur pour
   chaque jeton (partir du bloc `.papyrus`), et si besoin une variante
   `@custom-variant nom (&:where(.nom, .nom *));`.
3. Vérifier les contrastes, puis faire le tour des écrans (accueil, lobby,
   salon, partie, podium, profil, classement, connexion, pages légales).

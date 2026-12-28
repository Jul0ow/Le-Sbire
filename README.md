# Le Sbire

Application Android et web (Expo SDK 58) qui sert de télécommande Spotify à un maître du jeu de jeu de rôle sur table. On prépare des ambiances, on trie ses playlists, on compose des tableaux de tuiles, puis en séance on déclenche la musique d'un tap, avec fondu, sur l'appareil Spotify de son choix. Les données sont stockées dans Supabase.

## Prérequis

- Node.js et npm
- Un compte Spotify Premium
- Une application Spotify Developer (mode « Personal »)
- Un projet Supabase
- Un compte Expo (EAS)

## Installation

1. `npm install`, puis copier `.env.example` vers `.env` et renseigner `EXPO_PUBLIC_SPOTIFY_CLIENT_ID`, `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_KEY`.
2. Dans le dashboard Spotify, déclarer les redirect URIs : `lesbire://callback`, `http://127.0.0.1:8081/callback` et `https://<ton-domaine-eas>/callback`. Ne jamais utiliser `localhost`. En développement, ouvrir l'app web sur http://127.0.0.1:8081.
3. Supabase : `supabase link --project-ref <ref>` puis `supabase db push` (migrations de `supabase/migrations/` ; ou les coller dans l'ordre dans SQL Editor). L'écran de connexion n'a qu'un formulaire email + mot de passe (pas d'inscription) : créer son utilisateur dans le dashboard Supabase (Authentication → Users), puis **désactiver les inscriptions** (Authentication → Providers → Email → décocher « Allow new users to sign up ») : la clé anon est publique dans le bundle web, sans cela n'importe qui pourrait créer un compte via l'API.
4. Spike : suivre `docs/spike-results.md` (écran `lab`, accessible en développement uniquement ; build de développement avec `eas build -p android --profile development`).
5. Lancer : `npx expo start`, puis `w` pour le web (ouvrir http://127.0.0.1:8081).
6. APK Android : `npm i -g eas-cli`, `eas login`, `eas build -p android --profile preview`, puis installer l'APK.
7. Déploiement web : `npx expo export -p web && eas deploy --prod`.

## Préparer et jouer

Sur PC, l'app s'ouvre sur « Préparer » (Bibliothèque, Explorer, Trier, À revoir, Tableaux), pensé pour une fenêtre d'au moins 1100 × 720. Sur Android, elle s'ouvre directement sur l'écran de jeu, avec le tableau actif. En développement, `/lab` contient un essai de l'écoute pendant le tri.

## Écran Grimoire

C'est l'écran de jeu (`/play`). La gravure de chaque ambiance se choisit en la créant ou en la renommant, dans Bibliothèque ; sans choix, l'app en propose une d'après le lieu.

Il tourne aussi sur données d'exemple, sans compte : bouton « Voir la démo Grimoire » de l'écran de connexion, ou `/grimoire?n=5` à `?n=8` sur le web. Tous les états sont sur `/grimoire/etats`.

Un changement d'ambiance dure 2,5 s. Spotify règle le volume si l'appareil l'accepte ; si la musique joue sur le téléphone qui fait tourner l'app, c'est le volume d'Android ; sinon, coupure franche.

Ses valeurs viennent de `design/tokens.json`, copie du design system. Après une mise à jour de ce fichier : `npm run theme`.

L'essai du fondu à distance est décrit dans `docs/essai-fondu.md`.

## Tests

- `npx jest` : suites unitaires et d'interface.
- `npm run typecheck` : vérification TypeScript.
- Suite de contrat sur un vrai Supabase local (`jest.supabase.config.js`) :
  ```
  nix shell nixpkgs#supabase-cli -c supabase start   # ou `npx supabase start`
  RUN_SUPABASE_TESTS=1 SUPABASE_TEST_URL=... SUPABASE_TEST_KEY=... npx jest -c jest.supabase.config.js
  ```
  L'URL et la clé publique sont affichées par `supabase status`.

La recette sur appareils réels est dans `docs/recette-v1.md`.

## Utilisation

**Préparer** (surtout sur PC) : Explorer ses playlists, Trier les morceaux dans des ambiances, consulter la Bibliothèque, composer des Tableaux de tuiles, et traiter la liste « À revoir ».

**Jouer** : toucher une tuile pour lancer son ambiance, appuyer longtemps pour régler son volume relatif. L'app reprend l'appareil Spotify qui joue ; l'enceinte en haut à droite permet d'en changer. Le bouton ⏭ passe au morceau suivant et apprend à l'app : le morceau zappé arrive dans « À revoir ».

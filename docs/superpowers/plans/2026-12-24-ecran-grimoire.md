# Écran de jeu Grimoire : plan

**Goal:** L'écran de jeu Grimoire complet, sur données d'exemple, visible sur `/grimoire`.
**Architecture:** `src/grimoire/` contient le thème généré, les composants et un réducteur pur (`game.ts`). La PR n° 1 reste intacte.
**Tech Stack:** Expo SDK 58, Reanimated 4, react-native-svg, expo-image, jest-expo.
**Spec:** `docs/superpowers/specs/2026-12-24-ecran-grimoire-design.md`

## Global Constraints
- Aucune couleur ni taille de police écrite à la main si un jeton existe ; jamais de `fontWeight`.
- Fondu 2 500 ms linéaire ; appui long 450 ms ; feuille 220 ms ; zone tactile ≥ 48 dp.
- `minSdkVersion` 29. Tutoiement, pas de point d'exclamation, vrai signe moins « − ».

## Review Focus
1. Tuiles touchées en rafale : la dernière gagne (`game.test.ts`).
2. Appui long : n'envoie jamais aussi l'appui simple (`AmbianceTile.test.tsx`).
3. Petit écran (360 × 640) à 8 tuiles : lettrine et égaliseur ne se chevauchent pas (capture).
4. Appareil perdu pendant un fondu : rien ne brille, le fondu s'arrête (`game.test.ts`).
5. « Réduire les animations » : contour plein, égaliseur figé (`AmbianceTile.test.tsx`).

## Tâches
- [x] **1. Thème** : `design/tokens.json`, `scripts/generate-theme.js` → `src/grimoire/theme.generated.ts` (`color`, `space`, `size`, `radius`, `shadow`, `type`). Test : le fichier généré est à jour.
- [x] **2. Lettrine et AmbianceTile** : `paths.ts`, `Lettrine.tsx`, `Equalizer.tsx`, `VolumeBadge.tsx`, `AmbianceTile.tsx`, galerie `app/grimoire/etats.tsx`.
- [x] **3. Logique** : `game.ts` (`gameReducer`, `tileState`, `rowState`), `useGame.ts` (minuterie du fondu).
- [x] **4. TileGrid et écran** : `layout.ts` (`tileLayout`), `TileGrid.tsx`, barre, en-tête, feuilles, bibliothèque, `GameScreen.tsx`, route `app/grimoire/index.tsx`.
- [x] **5. Essai du fondu** : `src/lab/fadeTrial.ts` et l'écran `lab` : 5, 10 et 16 paliers, dix fondus de suite, délais, refus, volume relu, par appareil.
- [ ] **6. Vérification** : tests, types, lint, captures face aux maquettes, APK.

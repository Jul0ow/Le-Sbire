# Écran de jeu Grimoire : conception

Date : 2026-12-24 · Statut : validé par le MJ

## Intention
Donner à l'écran de jeu l'habillage du design system **Grimoire**
(https://claude.ai/artifact/QVCr323VB7v6ZRbXkMZ5Ae, maquettes :
https://claude.ai/artifact/LmZFWDKq2okzy3bzxhLZ4v, page « Grimoire »).
Première étape : données d'exemple, sans Spotify. En cas d'écart, le design system prime sur
les maquettes et sur le plan du 19 décembre (Task 14).

## Décisions du MJ
- Android 10 (API 29) minimum, nouvelle architecture, Expo.
- Base de code : la branche `feat/module-musique-v1` (PR n° 1).
- Une ambiance lancée depuis la bibliothèque n'allume aucune tuile, même si elle est au tableau.
- Logo Spotify : fichier officiel, jamais redessiné.
- Fondu : 2,5 s **en tout** (≈ 1,25 s de descente, changement de morceau, ≈ 1,25 s de montée).
- L'enceinte est tantôt en Spotify Connect, tantôt en Bluetooth derrière le téléphone. Le choix
  « fondu ou coupure franche » se fait donc par appareil actif.

## Approches
1. **Retenue** : partir de la PR n° 1, écrire Grimoire dans `src/grimoire/` et une route de démo
   `/grimoire`. L'écran `/play` et le moteur restent intacts jusqu'au branchement.
2. Repartir de zéro : obligerait à réécrire Spotify, Supabase et la préparation.
3. Restyler `/play` sur place : mêle l'habillage et le moteur, impossible à montrer sans compte.

## Choix du constructeur
- Toucher la tuile sortante pendant un fondu annule le fondu.
- Mettre en pause pendant un fondu le termine aussitôt, en pause.
- Une ambiance en cours lancée depuis la bibliothèque s'allume si on touche ensuite sa tuile,
  sans relancer la musique.
- Sans appareil, toucher une tuile ne lance rien ; la ligne d'erreur dit quoi faire.
- Logo : icône blanche (fond coloré), 21 dp, faute de place pour le logo complet. La mention ouvre Spotify.

## Hors périmètre
Brancher Grimoire sur le moteur et les vraies ambiances ; ramener le moteur, aujourd'hui à
2,5 s + 2,5 s, à 2,5 s en tout ; les noms longs (« Bois de Sombrecœur » ne tient pas sur une tuile).

# Recette v1 — Le Sbire

- Date : ____ / ____ / ________
- Appareils (téléphone, PC, enceinte Spotify) : ______________________
- Version testée (build APK / déploiement web) : ______________________

## Avant de commencer

- L'APK `preview` est installé sur le téléphone du MJ.
- Le web de production est déployé (`npx expo export -p web && eas deploy --prod`).
- Spotify est ouvert et connecté sur l'appareil qui joue le son (l'enceinte).
- Connexion Le Sbire et Spotify effectuées sur le PC et sur le téléphone.

## Points de recette

| # | Scénario | Résultat (OK/KO) | Notes |
|---|----------|------------------|-------|
| 1 | Créer 3 ambiances sur le PC, trier une playlist existante, vérifier que les données apparaissent sur le téléphone | | |
| 2 | Composer un tableau de 6 tuiles et l'activer | | |
| 3 | En jeu, chaque tuile démarre en fondu en environ 2 s, sans écran d'erreur | | |
| 4 | Taper 3 tuiles en rafale : seule la dernière joue | | |
| 5 | Zapper un morceau (⏭) : il apparaît dans « À revoir » sur le PC | | |
| 6 | Couper le Wi-Fi 10 s puis taper une tuile : une ligne d'erreur s'affiche, puis « Réessayer » fonctionne | | |
| 7 | Changer le volume sur l'enceinte, puis taper une tuile : le nouveau niveau est respecté | | |

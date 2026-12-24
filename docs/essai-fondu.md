# Essai : fondu de 2,5 s à distance

But : savoir si l'enceinte suit un vrai fondu, dans tes deux façons de t'en servir.

## Préparer (une fois)
1. Sur https://developer.spotify.com/dashboard, crée une app et ajoute l'adresse de retour `http://127.0.0.1:8081/callback`.
2. Copie `.env.example` en `.env` et renseigne `EXPO_PUBLIC_SPOTIFY_CLIENT_ID`. Supabase n'est pas nécessaire ici.
3. `npm install`, puis `npx expo start --web`, et ouvre **http://127.0.0.1:8081/lab** (jamais `localhost`).

## Essayer
Le PC ne sert que de télécommande. Commence à un volume modéré, entre 30 et 60.
1. Connecte-toi, lance un morceau dans Spotify, puis « Actualiser les appareils ».
2. Colle deux morceaux différents, séparés par une virgule (`spotify:track:…`).
3. Choisis l'appareil :
   - **Spotify Connect** : l'enceinte elle-même dans la liste ;
   - **Bluetooth** : le téléphone relié à l'enceinte, car Spotify ne voit que lui.
4. Lance 5, 10, puis 16 paliers, et écoute. Garde le meilleur et lance-le « × 10 ».

## Noter

| | Connect | Bluetooth |
| --- | --- | --- |
| Résumé affiché (à copier) | | |
| Marches audibles à 5 / 10 / 16 paliers | | |
| Silence au changement de morceau | | |

**Réussi** si 10 fondus sur 10 durent moins de 3 s, sans marches audibles ni blocage de Spotify.
Sinon, l'app fera une coupure franche sur cet appareil, et gardera l'animation.

## Résultats

- **Téléphone (HD1910)** : Spotify annonce `supports_volume = false`. Le volume n'est pas réglable par l'API, donc pas de fondu à distance quand le téléphone joue, Bluetooth compris.
- **PC** : le fondu marche bien (à l'oreille).
- **Téléphone, par le volume d'Android** (haut-parleur, 8 crans sur 30) : 16 paliers, transitions douces, sans blanc. 10 fondus sur 11 en moins de 3 s ; un seul a pris 9,4 s alors que le volume répondait en 38 ms au pire. L'attente entre deux paliers s'est donc arrêtée, sans doute parce que l'app n'était plus au premier plan (à confirmer).
- **Nombre de paliers retenu** : 16.
- **Enceinte en Bluetooth** : à faire (bip à chaque cran ? retard ?).
- **Enceinte en Spotify Connect** : à faire.

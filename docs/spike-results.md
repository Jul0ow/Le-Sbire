# Résultats des spikes

## Endpoints

Source : `https://developer.spotify.com/reference/web-api/open-api-schema-personal.yaml` (récupérée directement le 2026-12-19). Tous les endpoints utilisés aux Tasks 3 et 10 y figurent, aucun écart.

| Endpoint | Méthode | Présent |
| --- | --- | --- |
| `/me/player/devices` | GET | oui |
| `/me/player` | GET | oui |
| `/me/player/play` | PUT | oui |
| `/me/player/pause` | PUT | oui |
| `/me/player/next` | POST | oui |
| `/me/player/volume` | PUT | oui |
| `/me/player/seek` | PUT | oui |
| `/search` | GET | oui (`limit` max 10, `offset` max 1000) |
| `/me/playlists` | GET | oui |
| `/playlists/{playlist_id}/items` | GET | oui |
| `/albums/{id}/tracks` | GET | oui |

## Spike sur appareils réels : guide pas à pas (MJ)

Ce spike valide l'auth et la lecture sur ton matériel avant d'aller plus loin. L'écran `lab` (dev seulement) sert de banc d'essai.

### 1. Préparer l'app Spotify

1. Sur https://developer.spotify.com/dashboard, crée une app (tier **Personal**, compte Premium).
2. Dans les réglages de l'app, ajoute ces **Redirect URIs** :
   - `lesbire://callback`
   - `http://127.0.0.1:8081/callback` (jamais `localhost`)
   - plus tard, l'URL EAS Hosting suivie de `/callback` (après un premier déploiement : `npx expo export -p web && eas deploy`).
3. Copie `.env.example` en `.env` et renseigne `EXPO_PUBLIC_SPOTIFY_CLIENT_ID` (le Client ID de l'app).

### 2. Tester sur le web

```
npx expo start --web
```

Ouvre **http://127.0.0.1:8081/lab** (pas `localhost`, sinon l'URI de retour ne correspond pas).

### 3. Tester sur Android (dev build)

```
npm i -g eas-cli
eas login
eas build -p android --profile development
```

Installe l'APK, lance `npx expo start --dev-client`, ouvre le dev build et va sur `/lab`.

### 4. Checklist

Le champ « Jouer » accepte une ou plusieurs URIs séparées par des virgules (point 3 : colle 3 morceaux).

| # | Point à vérifier | OK/KO | Notes |
| --- | --- | --- | --- |
| 1 | Connexion en natif avec `lesbire://callback` | | |
| 2 | Connexion sur le web via `127.0.0.1:8081` | | |
| 3 | Liste de 3 URIs sur l'enceinte du MJ : les 3 morceaux s'enchaînent seuls, sans silence notable | | |
| 4 | Fondu par volume audible et fluide (10 paliers sur 2,5 s) sur chaque appareil (enceinte, PC, téléphone) ; noter ceux où `supports_volume=false` | | |
| 5 | La lecture démarre app en arrière-plan ou écran éteint, l'app pilotant le téléphone lui-même | | |
| 6 | Appareil disparu (Spotify fermé sur l'appareil choisi, puis tap sur une tuile) : noter le statut et le corps exacts de la réponse (attendu : 404 « Device not found », sans `reason`) et vérifier que l'app affiche « Aucun appareil Spotify actif » + « Choisir un appareil » | | |
| 7 | Fin d'une liste `uris` (ambiance de 2 morceaux, laisser finir) : Spotify s'arrête-t-il ou l'autoplay enchaîne-t-il des morceaux « similaires » ? Vérifier que l'app relance la même ambiance (enchaînement dans les 20 dernières secondes du dernier morceau) | | |
| 8 | `PUT /me/player/repeat?state=context` après un `play` avec `uris` : la liste boucle-t-elle ? (piste de repli si l'enchaînement par l'app pose problème) | | |

### 5. Décision

- Point 1 KO : implémenter le repli, une page web `app/callback.tsx` servie en HTTPS qui redirige vers `lesbire://callback?code=…&state=…`, et l'URI HTTPS devient la `redirectUri` native.
- Point 3 KO : s'arrêter et en parler avant le Task 9, l'enchaînement repose dessus.
- Point 4 KO sur tous les appareils : garder le fader (il retombera en coupure franche) et le signaler.

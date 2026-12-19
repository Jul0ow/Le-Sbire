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

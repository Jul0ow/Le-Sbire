# Le Sbire — Module Musique v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une app Expo (Android + web) qui permet au MJ de ranger des morceaux Spotify dans des ambiances en préparation, puis de lancer une ambiance en un geste en jeu, avec fondus et enchaînement automatique.

**Architecture:** L'app est une télécommande Spotify Connect, sans lecture audio propre en v1. La logique métier pure (ordre des morceaux, volume, fondu) vit dans `src/domain` et `src/audio`, testée sans réseau. L'accès Spotify passe par `src/spotify` (PKCE + client HTTP typé). Les données (ambiances, tableaux) sont dans Supabase derrière une interface `LibraryRepo`, ce qui donne les mêmes données sur PC (web) et téléphone (Android). Les écrans utilisent Expo Router : `app/prep/*` pour la préparation, `app/play*` pour le jeu.

**Tech Stack:** Expo SDK (dernière stable) + Expo Router + TypeScript strict, expo-auth-session (PKCE), expo-secure-store, expo-keep-awake, @supabase/supabase-js, @tanstack/react-query, zustand, jest-expo + @testing-library/react-native, EAS Build (APK Android) et EAS Hosting (web).

**Spec:** `docs/superpowers/specs/2026-12-19-module-musique-design.md`

## Global Constraints

- **Plateformes :** Android (APK hors store, profil EAS `preview`, `buildType: apk`) et web. iOS hors périmètre.
- **Spotify, tier Personal :** propriétaire Premium ; 5 utilisateurs max ; quotas partagés au niveau du compte développeur. Utiliser **uniquement** les endpoints présents dans `https://developer.spotify.com/reference/web-api/open-api-schema-personal.yaml`, à relire au Task 2.
- **Spotify, auth :** Authorization Code + PKCE, sans client secret dans l'app. Scopes exactement : `user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative`.
- **Spotify, redirect URIs :** HTTPS ou loopback avec port (`http://127.0.0.1:8081/callback` en dev web). Jamais `localhost`. Natif : `lesbire://callback`. Si Spotify refuse le schéma natif, appliquer le repli du Task 4.
- **Playlists :** `GET /playlists/{id}/items` et champ `items` (anciennement `tracks`). Les playlists éditoriales Spotify renvoient 404.
- **Recherche :** `limit` ≤ 10 ; pagination par `offset`.
- **Erreurs Spotify :** 429 avec `reason: QUOTA_EXCEEDED`, arrêt sans retry automatique ; autre 429, attente de `Retry-After` puis 3 tentatives max ; 403, message selon la cause (allowlist, Premium, scope, contrôle du volume).
- **Conditions Spotify :** ne stocker que l'URI et le minimum d'affichage (titre, artiste, durée). Afficher l'attribution Spotify (logo) dans les écrans qui listent du contenu Spotify.
- **Fondu :** 2 500 ms par défaut, 10 paliers. Décalage de volume par ambiance compris entre −30 et +30. Volume effectif = `clamp(master + offset, 0, 100)`.
- **Tableau de séance :** 5 à 8 tuiles ; un seul tableau actif.
- **Langue de l'UI :** français. Thème sombre uniquement.
- **Secrets :** `.env` avec `EXPO_PUBLIC_SPOTIFY_CLIENT_ID`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY` (clé publique/anon). `.env` est dans `.gitignore`, avec un `.env.example` commité.

**Écart assumé par rapport au spec, §6 :** l'identité Supabase est un compte email + mot de passe (connexion une fois par appareil), pas l'identité Spotify. Lier Supabase à Spotify obligerait à rafraîchir le jeton Spotify côté serveur avec le secret, ce qui est trop lourd pour un usage solo.

## Review Focus

1. **Aucun appareil Spotify actif, ou appareil disparu en pleine séance.** L'écran de jeu affiche une ligne « Aucun appareil Spotify actif » et un bouton « Réessayer », sans crash ni écran d'erreur. Test : Task 9, `engine.test.ts › no active device`.
2. **Appareil qui refuse le contrôle du volume** (403 sur `/me/player/volume`). Le premier refus bascule en coupure franche pour toute la séance, sans boucle d'erreurs. Test : Task 6, `fader.test.ts › volume refused` ; Task 9, `engine.test.ts › hard cut when volume unsupported`.
3. **Tuiles tapées en rafale, ou pendant un fondu.** C'est la dernière tuile tapée qui l'emporte, et le fondu en cours est annulé. Test : Task 9, `engine.test.ts › last tap wins`.
4. **Jeton expiré ou réseau coupé en séance.** Rafraîchissement silencieux puis une nouvelle tentative ; si l'erreur persiste, une ligne discrète. Test : Task 3, `client.test.ts › refreshes on 401 once`.
5. **Ambiance sans morceau gardé.** Elle est signalée en préparation (badge « vide ») et sa tuile est grisée et inerte en jeu. Test : Task 12, `board.test.tsx › flags empty ambiance` ; Task 14, `play.test.tsx › empty tile is inert`.

---

## Structure des fichiers

```
app/                         # Expo Router
  _layout.tsx                # providers + garde d'auth (Supabase puis Spotify)
  login.tsx                  # connexion Supabase + Spotify
  callback.tsx               # page de retour OAuth (web + repli natif)
  index.tsx                  # accueil : « Préparer » / « Jouer »
  lab.tsx                    # écran de spike (dev seulement)
  prep/_layout.tsx
  prep/library.tsx           # liste des ambiances groupées par lieu
  prep/ambiance/[id].tsx     # détail d'une ambiance
  prep/explore.tsx           # recherche + mes playlists
  prep/triage.tsx            # file de tri
  prep/review.tsx            # « À revoir »
  prep/boards.tsx            # liste des tableaux
  prep/board/[id].tsx        # composition d'un tableau
  play/_layout.tsx
  play/index.tsx             # écran de jeu
  play/library.tsx           # bibliothèque de secours (modale)
src/
  spotify/auth.ts            # PKCE, stockage + rafraîchissement du jeton
  spotify/tokenStore.ts      # secure-store (natif) / localStorage (web)
  spotify/client.ts          # fetch typé, gestion 401/403/429
  spotify/player.ts          # appareils, lecture, volume
  spotify/catalog.ts         # recherche, playlists, albums
  domain/types.ts
  domain/order.ts            # ordre pondéré des morceaux
  domain/volume.ts
  audio/fader.ts
  audio/engine.ts            # moteur de séance (zustand)
  data/repo.ts               # interface LibraryRepo
  data/supabaseRepo.ts
  data/memoryRepo.ts         # implémentation en mémoire (tests)
  data/queries.ts            # hooks react-query
  ui/                        # Tile, ScreenShell, SpotifyAttribution, ErrorLine
supabase/migrations/0001_init.sql
```

---

### Task 1 : Socle du projet

**Files:**
- Create: projet Expo à la racine (`npx create-expo-app@latest . --template default`), `app.json` (scheme `lesbire`, `userInterfaceStyle: dark`), `eas.json`, `.env.example`, `jest.config.js`, `src/ui/ScreenShell.tsx`
- Test: `src/__tests__/smoke.test.tsx`

**Interfaces:**
- Produces: `ScreenShell({ title?: string, children })`, le conteneur sombre commun à tous les écrans.

- [ ] **Step 1 :** Créer le projet, supprimer les exemples du template, et activer TypeScript `strict`.
- [ ] **Step 2 :** Installer jest-expo et @testing-library/react-native, puis écrire `smoke.test.tsx`, qui rend `ScreenShell` avec le titre « Le Sbire » et vérifie que le texte est présent.
- [ ] **Step 3 :** Lancer `npx jest`. Attendu : 1 test passe.
- [ ] **Step 4 :** Dans `eas.json`, ajouter le profil `preview` : `{ "android": { "buildType": "apk" }, "distribution": "internal" }`.
- [ ] **Step 5 :** Lancer `npx expo export --platform web` et vérifier qu'il se termine sans erreur.
- [ ] **Step 6 :** Commit `chore: socle Expo (Android + web), tests`.

### Task 2 : Authentification Spotify (PKCE)

**Files:**
- Create: `src/spotify/tokenStore.ts`, `src/spotify/auth.ts`, `app/callback.tsx`
- Test: `src/spotify/__tests__/auth.test.ts`

**Interfaces:**
- Produces:
  - `type SpotifyTokens = { accessToken: string; refreshToken: string; expiresAt: number }`
  - `tokenStore.get(): Promise<SpotifyTokens | null>`, `tokenStore.set(t)`, `tokenStore.clear()`
  - `prefs.get(key: string): Promise<string | null>`, `prefs.set(key: string, value: string)` (même fichier, même stockage) pour les préférences locales
  - `useSpotifyLogin(): { login(): Promise<void>; ready: boolean }`, un hook basé sur `useAuthRequest` avec `usePKCE: true`
  - `getValidAccessToken(): Promise<string>` : rafraîchit si `expiresAt - now < 60_000` ; lève `SpotifyAuthError` si le refresh échoue (après `tokenStore.clear()`)
  - `redirectUri()` : `lesbire://callback` en natif, `${origin}/callback` sur le web

- [ ] **Step 1 :** Relire la spec OpenAPI Personal et vérifier que chaque endpoint listé aux Tasks 3 et 10 y figure. Noter tout écart dans `docs/spike-results.md`.
- [ ] **Step 2 :** Écrire les tests de `getValidAccessToken`, avec `fetch` mocké et une horloge contrôlée :
  - `returns stored token when not expiring` : aucun appel réseau ;
  - `refreshes when expiring within 60s` : POST `https://accounts.spotify.com/api/token` avec `grant_type=refresh_token`, `client_id`, puis stockage des nouveaux jetons. Si la réponse n'a pas de `refresh_token`, on garde l'ancien ;
  - `clears store and throws SpotifyAuthError when refresh fails`.
- [ ] **Step 3 :** Lancer les tests. Attendu : ils échouent (module absent).
- [ ] **Step 4 :** Implémenter `tokenStore` (expo-secure-store en natif, `localStorage` dans un try/catch sur le web) et `auth.ts`, avec un échange de code via `exchangeCodeAsync` et `extraParams.code_verifier`.
- [ ] **Step 5 :** Lancer les tests. Attendu : ils passent.
- [ ] **Step 6 :** Commit `feat(spotify): authentification PKCE et rafraîchissement du jeton`.

### Task 3 : Client HTTP Spotify + API de lecture

**Files:**
- Create: `src/spotify/client.ts`, `src/spotify/player.ts`
- Test: `src/spotify/__tests__/client.test.ts`, `src/spotify/__tests__/player.test.ts`

**Interfaces:**
- Consumes: `getValidAccessToken()` (Task 2).
- Produces:
  - `spotifyFetch<T>(path: string, init?: RequestInit): Promise<T | null>` : préfixe `https://api.spotify.com/v1`, renvoie `null` sur 204.
  - `class SpotifyError extends Error { status: number; kind: 'no_device' | 'forbidden' | 'volume_unsupported' | 'quota' | 'rate_limited' | 'network' | 'other' }`
  - `player.getDevices(): Promise<Device[]>` avec `Device = { id: string; name: string; type: string; isActive: boolean; volumePercent: number | null; supportsVolume: boolean }`
  - `player.getState(): Promise<PlaybackState | null>` avec `PlaybackState = { deviceId: string; volumePercent: number | null; isPlaying: boolean; trackUri: string | null; progressMs: number; durationMs: number }`
  - `player.play(opts: { deviceId: string; uris: string[]; positionMs?: number })`, puis `player.pause(deviceId)`, `player.resume(deviceId)`, `player.next(deviceId)`, `player.setVolume(deviceId, percent)`, `player.seek(deviceId, ms)`

- [ ] **Step 1 :** Écrire les tests de `client.test.ts` :
  - `refreshes on 401 once` : 401 puis 200, ce qui donne 2 appels et un succès ; 401 puis 401 lève `SpotifyError` ;
  - `429 QUOTA_EXCEEDED throws kind quota without retry` : 1 seul appel ;
  - `429 with Retry-After retries at most 3 times` : attente injectée, 4 appels max ;
  - `404 NO_ACTIVE_DEVICE maps to kind no_device` (corps `{error:{reason:'NO_ACTIVE_DEVICE'}}`) ;
  - `403 on /me/player/volume maps to kind volume_unsupported` ;
  - `network failure maps to kind network`.
- [ ] **Step 2 :** Écrire les tests de `player.test.ts` :
  - `play sends PUT /me/player/play?device_id=… with {uris, position_ms}` ;
  - `setVolume clamps to 0..100 and rounds` ;
  - `getDevices maps supports_volume and volume_percent`.
- [ ] **Step 3 :** Lancer les tests (échec), implémenter, relancer. Attendu : tout passe.
- [ ] **Step 4 :** Commit `feat(spotify): client HTTP et API de lecture`.

### Task 4 : Spike sur appareils réels (point de décision)

**Files:**
- Create: `app/lab.tsx` (route visible seulement si `__DEV__`), `docs/spike-results.md`

**Interfaces:**
- Consumes: Tasks 2 et 3.

L'écran `lab` contient : un bouton de connexion Spotify, la liste des appareils, un champ d'URI de morceau avec un bouton « Jouer », un bouton « Fondu 100→0→100 » (paliers bruts via `setVolume`, sans le fader du Task 6), et l'affichage de `getState()` rafraîchi toutes les 2 s.

- [ ] **Step 1 :** Enregistrer les redirect URIs dans le dashboard Spotify : `lesbire://callback`, `http://127.0.0.1:8081/callback`, et l'URL EAS Hosting `/callback` (déployer une première fois avec `npx expo export -p web && eas deploy`). **Le MJ doit faire cet ajout lui-même dans le dashboard.**
- [ ] **Step 2 :** Construire un dev build Android (`eas build -p android --profile development`), l'installer, et ouvrir `lab`.
- [ ] **Step 3 :** Vérifier chaque point et consigner le résultat (OK/KO, avec les détails) dans `docs/spike-results.md` :
  1. la connexion fonctionne en natif avec `lesbire://callback` ;
  2. la connexion fonctionne sur le web via `127.0.0.1:8081` ;
  3. la lecture d'une liste de 3 URIs sur l'enceinte du MJ enchaîne seule les 3 morceaux, sans silence notable ;
  4. un fondu par volume est audible et fluide (10 paliers sur 2,5 s) sur chaque appareil réel du MJ (enceinte, PC, téléphone). Noter les appareils où `supports_volume=false` ;
  5. la lecture démarre quand l'app est en arrière-plan ou l'écran éteint, l'app pilotant le téléphone lui-même.
- [ ] **Step 4, décision :**
  - si le point 1 est KO, implémenter le repli : la page web `app/callback.tsx`, servie en HTTPS, redirige vers `lesbire://callback?code=…&state=…`, et l'URI HTTPS devient la `redirectUri` native ;
  - si le point 3 est KO, s'arrêter et en parler au MJ avant le Task 9, car l'enchaînement repose dessus ;
  - si le point 4 est KO sur tous les appareils, garder le fader (qui retombera en coupure franche) et le signaler au MJ.
- [ ] **Step 5 :** Commit `chore: spike Spotify sur appareils réels + résultats`.

### Task 5 : Domaine — types, ordre des morceaux, volume

**Files:**
- Create: `src/domain/types.ts`, `src/domain/order.ts`, `src/domain/volume.ts`
- Test: `src/domain/__tests__/order.test.ts`, `src/domain/__tests__/volume.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type Rating = 'perfect' | 'ok' | null;
  type EntryStatus = 'kept' | 'discarded';
  type Ambiance = { id: string; place: string; nuance: string; color: string; icon: string; volumeOffset: number };
  type TrackEntry = { ambianceId: string; trackUri: string; name: string; artist: string; durationMs: number;
                      status: EntryStatus; rating: Rating; skipCount: number };
  type Board = { id: string; name: string; isActive: boolean };
  type Tile = { id: string; boardId: string; position: number; ambianceId: string; label: string | null };
  orderTracks(entries: TrackEntry[], recentUris: string[], rng: () => number, max = 50): string[]
  trackWeight(e: TrackEntry): number
  effectiveVolume(master: number, offset: number): number
  clampOffset(offset: number): number
  ```

Algorithme de `orderTracks` :
- ne garder que `status === 'kept'` ;
- poids = `trackWeight(e)` : `(rating === 'perfect' ? 3 : 1) / (1 + skipCount)` ;
- mélange pondéré (Efraimidis–Spirakis) : clé = `rng() ** (1 / poids)`, tri par clé décroissante ;
- puis les URIs présentes dans `recentUris` sont déplacées en fin de liste, dans l'ordre de `recentUris`, de la plus ancienne à la plus récente ;
- tronquer à `max`.

- [ ] **Step 1 :** Écrire les tests :
  - `excludes discarded entries` ;
  - `perfect weighs 3, ok/null weigh 1, skips divide weight` : `trackWeight` vaut 3 pour perfect/0 skip, 1,5 pour perfect/1 skip, 0,5 pour null/1 skip ;
  - `recent tracks go last` ;
  - `perfect tracks come first more often` : sur 2 000 tirages avec un `rng` à graine (mulberry32), un morceau « perfect » face à un « ok » arrive en tête dans plus de 70 % des cas ;
  - `returns [] when no kept entries` ;
  - `effectiveVolume clamps to 0..100` : (90, +30) donne 100, (10, −30) donne 0 ;
  - `clampOffset bounds to −30..+30`.
- [ ] **Step 2 :** Lancer les tests (échec), implémenter, relancer. Attendu : tout passe.
- [ ] **Step 3 :** Commit `feat(domain): ordre pondéré des morceaux et volume`.

### Task 6 : Fader

**Files:**
- Create: `src/audio/fader.ts`
- Test: `src/audio/__tests__/fader.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type FadeDeps = { setVolume(p: number): Promise<void>; sleep(ms: number): Promise<void> };
  fade(from: number, to: number, deps: FadeDeps, opts?: { durationMs?: number; steps?: number; signal?: AbortSignal }):
    Promise<'done' | 'aborted' | 'unsupported'>
  ```
  Valeurs par défaut : `durationMs = 2500`, `steps = 10`. Les paliers sont linéaires et arrondis, le dernier palier vaut exactement `to`. Une `SpotifyError` de type `volume_unsupported` renvoie `'unsupported'` immédiatement. Un signal annulé renvoie `'aborted'` avant le palier suivant.

- [ ] **Step 1 :** Écrire les tests :
  - `10 steps from 60 to 0 end exactly at 0` : séquence `[54,48,…,0]` ;
  - `waits durationMs/steps between steps` ;
  - `volume refused` : le premier `setVolume` lève une erreur `volume_unsupported`, ce qui donne `'unsupported'` après 1 seul appel ;
  - `abort stops further steps`.
- [ ] **Step 2 :** Lancer les tests (échec), implémenter, relancer. Attendu : tout passe.
- [ ] **Step 3 :** Commit `feat(audio): fondu par paliers de volume`.

### Task 7 : Stockage Supabase + dépôt

**Files:**
- Create: `supabase/migrations/0001_init.sql`, `src/data/repo.ts`, `src/data/memoryRepo.ts`, `src/data/supabaseRepo.ts`, `src/data/queries.ts`
- Test: `src/data/__tests__/memoryRepo.test.ts` (contrat), `src/data/__tests__/repoContract.ts` (suite partagée)

**Interfaces:**
- Consumes: types du Task 5.
- Produces `interface LibraryRepo` :
  ```ts
  listAmbiances(): Promise<Ambiance[]>
  saveAmbiance(a: Omit<Ambiance,'id'> & { id?: string }): Promise<Ambiance>
  deleteAmbiance(id: string): Promise<void>
  mergeAmbiances(sourceId: string, targetId: string): Promise<void>
  listEntries(ambianceId: string): Promise<TrackEntry[]>
  entriesForTrack(trackUri: string): Promise<TrackEntry[]>
  upsertEntry(e: Omit<TrackEntry,'skipCount'> & { skipCount?: number }): Promise<void>
  removeEntry(ambianceId: string, trackUri: string): Promise<void>
  recordSkip(ambianceId: string, trackUri: string): Promise<void>
  listToReview(): Promise<TrackEntry[]>          // status kept && skipCount >= 1, triés par skipCount desc
  resetSkips(ambianceId: string, trackUri: string): Promise<void>
  listBoards(): Promise<Board[]>
  saveBoard(b: Omit<Board,'id'|'isActive'> & { id?: string }): Promise<Board>
  deleteBoard(id: string): Promise<void>
  setActiveBoard(id: string): Promise<void>      // désactive les autres
  getActiveBoard(): Promise<{ board: Board; tiles: Tile[] } | null>
  listTiles(boardId: string): Promise<Tile[]>
  saveTiles(boardId: string, tiles: Omit<Tile,'id'|'boardId'>[]): Promise<void>   // remplace tout ; rejette si < 5 ou > 8
  ```
  Ainsi que `useRepo()` et des hooks react-query (`useAmbiances()`, `useEntries(id)`, `useActiveBoard()`, …) qui invalident après mutation.

Schéma : tables `ambiances`, `track_entries` (PK `(ambiance_id, track_uri)`), `boards`, `tiles`, chacune avec une colonne `user_id uuid default auth.uid()`, la RLS activée et une politique `user_id = auth.uid()` pour toutes les opérations. Index unique partiel `boards(user_id) where is_active`. `track_entries.status` porte un `check (status in ('kept','discarded'))`, `rating` un `check (rating in ('perfect','ok'))` ou NULL, et `ambiances.volume_offset` un `check between -30 and 30`. Les suppressions se font en cascade depuis `ambiances` vers `track_entries` et `tiles`.

`mergeAmbiances` : déplace les entrées de la source vers la cible (en cas de conflit sur un même morceau, l'entrée de la cible est conservée), fait pointer les tuiles vers la cible, puis supprime la source.

- [ ] **Step 1 :** Écrire la suite de contrat `repoContract(makeRepo)`, avec les cas suivants :
  - `upsert then list` ;
  - `recordSkip increments` ;
  - `listToReview excludes discarded and zero-skip` ;
  - `resetSkips` ;
  - `merge keeps target on conflict and repoints tiles` ;
  - `setActiveBoard leaves exactly one active` ;
  - `saveTiles rejects 4 and 9 tiles` ;
  - `deleteAmbiance cascades entries`.
  La brancher sur `memoryRepo`.
- [ ] **Step 2 :** Lancer les tests (échec), implémenter `memoryRepo`, relancer. Attendu : tout passe.
- [ ] **Step 3 :** Écrire la migration, puis implémenter `supabaseRepo`. `mergeAmbiances` passe par une fonction SQL `merge_ambiances(source uuid, target uuid)` ajoutée à la migration, pour une opération atomique.
- [ ] **Step 4 :** Brancher la suite de contrat sur `supabaseRepo` derrière `RUN_SUPABASE_TESTS=1` (Supabase local via `supabase start`). Lancer `RUN_SUPABASE_TESTS=1 npx jest repo`. Attendu : tout passe.
- [ ] **Step 5 :** Commit `feat(data): schéma Supabase et dépôt de la bibliothèque`.

### Task 8 : Connexion et garde d'accès

**Files:**
- Create: `app/_layout.tsx`, `app/login.tsx`, `app/index.tsx`
- Test: `app/__tests__/layout.test.tsx`

**Interfaces:**
- Consumes: `useSpotifyLogin`, `tokenStore` (Task 2), le client Supabase (Task 7).
- Produces : routes protégées. Toute route sauf `login` et `callback` exige une session Supabase **et** des jetons Spotify.

`login.tsx` se fait en deux étapes visibles : (1) email + mot de passe Supabase, (2) « Se connecter à Spotify ». Une étape déjà faite s'affiche comme cochée. `index.tsx` propose deux gros boutons, « Préparer » vers `/prep/library` et « Jouer » vers `/play`. « Jouer » est désactivé s'il n'y a aucun tableau actif, avec la mention « Aucun tableau actif — prépare une séance ».

- [ ] **Step 1 :** Écrire les tests :
  - `redirects to login without supabase session` ;
  - `redirects to login without spotify tokens` ;
  - `shows home when both present` ;
  - `Jouer disabled without active board`.
- [ ] **Step 2 :** Lancer les tests (échec), implémenter, relancer. Attendu : tout passe.
- [ ] **Step 3 :** Commit `feat: connexion Supabase + Spotify et accueil`.

### Task 9 : Moteur de séance

**Files:**
- Create: `src/audio/engine.ts`
- Test: `src/audio/__tests__/engine.test.ts`

**Interfaces:**
- Consumes: `player` (Task 3), `fade` (Task 6), `orderTracks` et `effectiveVolume` (Task 5), `LibraryRepo` (Task 7).
- Produces : un store zustand `useEngine`, créé par `createEngine(deps: { player; repo: LibraryRepo; fade; rng; now })` pour les tests :
  ```ts
  state: { deviceId: string | null; master: number; currentAmbianceId: string | null; currentTrackUri: string | null;
           isPlaying: boolean; volumeSupported: boolean; error: string | null; lastSetVolume: number | null }
  actions: selectDevice(id: string): void
           setMaster(v: number): Promise<void>      // applique effectiveVolume(v, offset courant) immédiatement
           playAmbiance(id: string): Promise<void>
           next(): Promise<void>
           togglePause(): Promise<void>
           sync(): Promise<void>                    // lit getState(), met à jour currentTrackUri / isPlaying
           retry(): Promise<void>                   // refait l'action qui a échoué
  ```

Séquence de `playAmbiance(id)` :
1. Annuler toute action en cours (AbortController). La dernière action gagne.
2. Lire `getState()`. Si `volumePercent` diffère de plus de 2 de `lastSetVolume`, adopter `master = volumePercent − offset courant`. C'est le changement de volume fait hors de l'app.
3. Si quelque chose joue et que le volume est supporté, lancer un fondu sortant vers 0.
4. Construire `uris = orderTracks(entries, recentUris[id], rng)`. Si la liste est vide, mettre l'erreur « Ambiance vide », sans appel réseau.
5. Appeler `player.play({ deviceId, uris })` à volume 0 si le volume est supporté (`setVolume(0)` avant), puis un fondu entrant vers `effectiveVolume(master, offset)`.
6. Si le fader renvoie `'unsupported'`, passer `volumeSupported = false` pour la séance et jouer sans fondu (coupure franche).
7. Mémoriser l'URI dans `recentUris[id]` (5 dernières par ambiance, en mémoire seulement).

Séquence de `next()` : `repo.recordSkip(currentAmbianceId, currentTrackUri)`, fondu sortant, `player.next`, puis fondu entrant.

Les erreurs `no_device` et `network` alimentent `error` avec une ligne courte (« Aucun appareil Spotify actif », « Connexion perdue »), sans lever d'exception jusqu'à l'UI.

- [ ] **Step 1 :** Écrire les tests, avec `player` mocké, `memoryRepo` et un fade instantané :
  - `plays ordered uris on selected device with fade in to effective volume` ;
  - `fades out current before switching` ;
  - `last tap wins` : deux `playAmbiance` sans `await` entre eux, un seul `play` final, pour la seconde ambiance ;
  - `hard cut when volume unsupported` : le fade renvoie `'unsupported'`, `volumeSupported` passe à false, et l'appel suivant ne tente plus de fondu ;
  - `adopts external volume change` : `lastSetVolume=60`, l'état lu donne 40 avec un offset de 0, donc `master` vaut 40 ;
  - `next records a skip` ;
  - `no active device` : `play` lève `no_device`, `error` vaut « Aucun appareil Spotify actif », sans rejet de promesse ;
  - `empty ambiance sets error without network call`.
- [ ] **Step 2 :** Lancer les tests (échec), implémenter, relancer. Attendu : tout passe.
- [ ] **Step 3 :** Commit `feat(audio): moteur de séance (fondus, enchaînement, apprentissage par skip)`.

### Task 10 : API catalogue

**Files:**
- Create: `src/spotify/catalog.ts`
- Test: `src/spotify/__tests__/catalog.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type TrackSummary = { uri: string; name: string; artist: string; durationMs: number; imageUrl: string | null };
  type CollectionSummary = { kind: 'playlist' | 'album'; id: string; name: string; owner: string; imageUrl: string | null };
  catalog.search(q: string, offset = 0): Promise<{ tracks: TrackSummary[]; playlists: CollectionSummary[]; albums: CollectionSummary[] }>  // type=track,playlist,album, limit=10
  catalog.myPlaylists(): Promise<CollectionSummary[]>             // toutes les pages
  catalog.collectionTracks(c: CollectionSummary): Promise<TrackSummary[]>   // /playlists/{id}/items ou /albums/{id}/tracks, toutes les pages
  ```
  `collectionTracks` ignore les éléments `null` ou non-`track`. Un 404 sur une playlist renvoie une `SpotifyError` de type `other` avec le message « Playlist non lisible (playlist éditoriale Spotify ?) ».

- [ ] **Step 1 :** Écrire les tests :
  - `search sends limit=10 and maps three types` ;
  - `myPlaylists follows next pages` ;
  - `collectionTracks reads items.item and skips episodes/nulls` ;
  - `404 playlist gives explicit message`.
- [ ] **Step 2 :** Lancer les tests (échec), implémenter, relancer. Attendu : tout passe.
- [ ] **Step 3 :** Commit `feat(spotify): catalogue (recherche, playlists, albums)`.

### Task 11 : Préparation — bibliothèque d'ambiances

**Files:**
- Create: `app/prep/_layout.tsx`, `app/prep/library.tsx`, `app/prep/ambiance/[id].tsx`, `src/ui/SpotifyAttribution.tsx`
- Test: `app/prep/__tests__/library.test.tsx`

**Interfaces:**
- Consumes: les hooks de `queries.ts` (Task 7), `clampOffset` (Task 5).

`library.tsx` affiche les ambiances groupées par `place` puis triées par `nuance`, avec pour chacune le nombre de morceaux gardés et un badge « vide » s'il n'y en a aucun. On peut y créer une ambiance (lieu, nuance, couleur dans une palette de 8 couleurs, icône dans une liste fixe d'environ 20 icônes), la renommer, la fusionner (choix de la cible) ou la supprimer (avec confirmation). `ambiance/[id].tsx` liste les morceaux gardés et écartés. Pour chaque morceau, on peut changer la note (perfect/ok/aucune), retirer le morceau ou basculer entre gardé et écarté. Un réglage de décalage de volume va de −30 à +30 par pas de 5. L'écran affiche aussi `SpotifyAttribution`. Sur le web, la navigation prep est une barre latérale ; sur mobile, ce sont des onglets.

- [ ] **Step 1 :** Écrire les tests, avec `memoryRepo` injecté :
  - `groups by place` ;
  - `empty badge on ambiance without kept tracks` ;
  - `create ambiance appears in list` ;
  - `merge moves tracks to target`.
- [ ] **Step 2 :** Lancer les tests (échec), implémenter, relancer. Attendu : tout passe.
- [ ] **Step 3 :** Commit `feat(prep): bibliothèque d'ambiances`.

### Task 12 : Préparation — explorer et trier

**Files:**
- Create: `app/prep/explore.tsx`, `app/prep/triage.tsx`, `src/prep/triageStore.ts`
- Test: `src/prep/__tests__/triageStore.test.ts`, `app/prep/__tests__/triage.test.tsx`

**Interfaces:**
- Consumes: `catalog` (Task 10), `player` (Task 3), `LibraryRepo` (Task 7).
- Produces : un store zustand `useTriage` :
  ```ts
  state: { queue: TrackSummary[]; index: number; targetAmbianceId: string | null; pinned: string[] /* ≤ 9 ambiance ids */ }
  load(tracks: TrackSummary[], targetAmbianceId?: string): void
  assign(ambianceIds: string[]): Promise<void>   // upsertEntry status kept pour chacune, puis avance
  discard(): Promise<void>                       // si target : upsertEntry status discarded ; puis avance
  skip(): void
  ```
  `load` retire de la file les morceaux déjà rangés (gardés ou écartés) **dans l'ambiance cible**, quand il y en a une.

`explore.tsx` propose deux onglets, « Mes playlists » et « Recherche » (avec « Plus de résultats » pour l'offset suivant). Un morceau isolé peut être ajouté à la file ; une playlist ou un album s'envoie en entier vers `triage`, avec une ambiance cible facultative.

`triage.tsx` affiche le morceau courant (pochette, titre, artiste) et les ambiances où il est déjà rangé. L'extrait se joue sur l'appareil choisi, à partir de 30 % de la durée (`play` puis `positionMs`). Il y a une barre de 9 ambiances épinglées et un sélecteur « autre ambiance ». Raccourcis web : `Espace` lecture/pause, `1`–`9` ranger dans l'ambiance épinglée n°, `X` écarter, `→` passer, `←` revenir de ±30 s dans le morceau. Une fois la file terminée, l'écran affiche « File terminée » et propose de revenir à l'exploration.

- [ ] **Step 1 :** Écrire les tests du store :
  - `load filters tracks already sorted in target` ;
  - `assign upserts kept for each ambiance and advances` ;
  - `discard with target upserts discarded` ;
  - `discard without target only advances` ;
  - `pinned max 9`.
- [ ] **Step 2 :** Écrire le test d'écran `key 1 assigns to first pinned ambiance` (web).
- [ ] **Step 3 :** Lancer les tests (échec), implémenter, relancer. Attendu : tout passe.
- [ ] **Step 4 :** Commit `feat(prep): exploration et tri des morceaux`.

### Task 13 : Préparation — « À revoir » et tableaux de séance

**Files:**
- Create: `app/prep/review.tsx`, `app/prep/boards.tsx`, `app/prep/board/[id].tsx`
- Test: `app/prep/__tests__/review.test.tsx`, `app/prep/__tests__/board.test.tsx`

**Interfaces:**
- Consumes: `listToReview`, `resetSkips`, `upsertEntry`, et les méthodes `*Board*` et `*Tiles` de `LibraryRepo`.

`review.tsx` liste les morceaux zappés en jeu (titre, ambiance, nombre de zappages). Pour chacun : « Garder » appelle `resetSkips`, « Écarter » appelle `upsertEntry` avec le statut `discarded`, et un bouton permet d'écouter l'extrait. Un compteur sur l'onglet de préparation indique le nombre de morceaux à revoir.

`boards.tsx` permet de créer, renommer, supprimer et activer un tableau (l'actif est mis en évidence). `board/[id].tsx` permet de choisir 5 à 8 ambiances, de les réordonner (glisser sur le web, flèches haut/bas sur mobile) et de donner un libellé facultatif à chaque tuile. Un aperçu de la grille de jeu s'affiche, et le bouton « Enregistrer » est désactivé hors de la plage 5–8, avec le message « Entre 5 et 8 tuiles ». Une tuile dont l'ambiance est vide porte le badge « vide ».

- [ ] **Step 1 :** Écrire les tests :
  - `review keep resets skips and removes row` ;
  - `review discard marks discarded` ;
  - `save disabled with 4 tiles` ;
  - `flags empty ambiance` ;
  - `activate makes board active`.
- [ ] **Step 2 :** Lancer les tests (échec), implémenter, relancer. Attendu : tout passe.
- [ ] **Step 3 :** Commit `feat(prep): liste « À revoir » et tableaux de séance`.

### Task 14 : Écran de jeu

**Files:**
- Create: `app/play/_layout.tsx`, `app/play/index.tsx`, `app/play/library.tsx`, `src/ui/Tile.tsx`, `src/ui/ErrorLine.tsx`
- Test: `app/play/__tests__/play.test.tsx`

**Interfaces:**
- Consumes: `useEngine` (Task 9), `useActiveBoard` (Task 7), `player.getDevices` (Task 3).

**Lancement de séance :** si aucun appareil n'est choisi, une feuille liste les appareils. Le dernier appareil utilisé est mémorisé via `prefs` (Task 2) sous la clé `lastDeviceId` et présélectionné. On y règle aussi le volume général, 50 par défaut ou la dernière valeur mémorisée sous `prefs` `master`, puis un bouton « Commencer ».

**Grille :** 2 colonnes, 5 à 8 tuiles de grande taille. Chaque tuile affiche la couleur et l'icône de l'ambiance, plus le libellé (ou « lieu › nuance »). La tuile active est mise en évidence (bordure épaisse et légère pulsation). Une tuile vide est grisée et ne réagit pas.

**Barre du bas :** titre et artiste du morceau en cours, ⏭, ⏯, un réglage du volume général par boutons −/+ (pas de 5), et « Toute la bibliothèque ». `ErrorLine` affiche `engine.error` sur une ligne, avec « Réessayer ».

**Bibliothèque de secours :** une modale avec les ambiances groupées par lieu, en grosses cibles sans champ de recherche. Toucher une ambiance la joue et ferme la modale.

**Fonctionnement :** `useKeepAwake()` tant que l'écran de jeu est monté. `engine.sync()` toutes les 5 s quand l'app est au premier plan.

- [ ] **Step 1 :** Écrire les tests, avec le moteur mocké :
  - `tapping a tile calls playAmbiance with its ambianceId` ;
  - `active tile highlighted` ;
  - `empty tile is inert` ;
  - `error line shows and retry calls engine.retry` ;
  - `fallback library plays and closes` ;
  - `device sheet shown when no device selected`.
- [ ] **Step 2 :** Lancer les tests (échec), implémenter, relancer. Attendu : tout passe.
- [ ] **Step 3 :** Commit `feat(play): écran de jeu`.

### Task 15 : Livraison et recette sur appareils réels

**Files:**
- Modify: `app/lab.tsx` (exclu des builds `preview` et du web de prod), `README.md` (création)
- Create: `docs/recette-v1.md`

- [ ] **Step 1 :** Lancer `npx jest`. Attendu : tout passe. Lancer `npx tsc --noEmit`. Attendu : 0 erreur.
- [ ] **Step 2 :** Construire l'APK (`eas build -p android --profile preview`) et l'installer sur le téléphone du MJ. Déployer le web (`npx expo export -p web && eas deploy --prod`).
- [ ] **Step 3 :** Dérouler la recette avec le MJ et consigner le résultat dans `docs/recette-v1.md` :
  1. créer 3 ambiances sur le PC, trier une playlist existante et vérifier que les données apparaissent sur le téléphone ;
  2. composer un tableau de 6 tuiles et l'activer ;
  3. en jeu, chaque tuile démarre en fondu en environ 2 s, sans écran d'erreur ;
  4. taper 3 tuiles en rafale : seule la dernière joue ;
  5. zapper un morceau : il apparaît dans « À revoir » sur le PC ;
  6. couper le Wi-Fi 10 s puis taper une tuile : une ligne d'erreur s'affiche, puis « Réessayer » fonctionne ;
  7. changer le volume sur l'enceinte, puis taper une tuile : le nouveau niveau est respecté.
- [ ] **Step 4 :** Dans `README.md`, documenter l'installation : variables d'environnement, redirect URIs à enregistrer, `supabase db push`, build APK et déploiement web.
- [ ] **Step 5 :** Commit `chore: livraison v1, recette et README`.

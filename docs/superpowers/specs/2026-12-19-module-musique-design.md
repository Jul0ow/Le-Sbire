# Le Sbire — Module Musique (v1) : conception

Date : 2026-12-19
Statut : en attente de validation

## 1. Intention

Le Sbire est une application d'accompagnement pour maître du jeu (MJ). Le module
Musique est son premier module.

**Le problème.** Le MJ (qui joue à *Arya*, de Game of Roles) choisit aujourd'hui la musique
dans Spotify, pendant que les joueurs parlent entre eux. Ses playlists sont rangées par lieu
(combat, forêt, grotte, mer, ville…), mais il les connaît mal et elles sont incomplètes. Dans
une même playlist, tous les morceaux ne collent pas à la scène : une « forêt paisible » n'est
pas une « forêt où rôde quelque chose ». Il garde souvent un morceau par dépit, parce que
zapper casserait l'ambiance. Et chaque seconde passée sur le téléphone est une seconde loin
de la table.

**L'idée directrice.** Le travail de choix se fait *hors de la partie* :
- **En préparation** (avant la séance, sans contrainte de temps, idéalement sur PC), le MJ
  explore, écoute et range des morceaux dans des **ambiances** précises, puis compose le
  **tableau de la séance**.
- **En jeu**, il ne reste qu'un geste : toucher une tuile. Le bon morceau démarre en fondu,
  sans rien chercher.

**Critère de réussite.** Pendant une séance, changer d'ambiance prend un seul geste, environ
2 secondes, sans faire défiler de liste. La musique qui démarre convient au MJ sans qu'il ait
besoin de zapper.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs (v1)**
- Une bibliothèque d'ambiances personnelle et fine (ex. « Forêt – inquiétante »), alimentée
  par des morceaux Spotify.
- Un mode Préparation confortable pour explorer (recherche Spotify, playlists existantes du
  MJ, playlists publiques d'ambiance JDR), écouter et ranger les morceaux.
- Un tableau de séance préparé à l'avance, de 5 à 8 grosses tuiles.
- Un accès de secours, en un geste, à toute la bibliothèque, pour quand les joueurs sortent
  du prévu.
- Des transitions en fondu entre ambiances, et un enchaînement automatique dans l'ambiance
  en cours.

**Non-objectifs (v1)**
- Les sons locaux, les boucles et la superposition de sons (prévus en **v2**, voir §7).
- Les autres modules MJ (initiative, notes, PNJ…).
- Le multi-utilisateur, le partage de bibliothèques et la publication sur les stores.

**Anti-objectifs (c'est raté même si ça marche)**
- L'écran de jeu oblige à lire, à chercher ou à faire défiler une liste.
- Un changement d'ambiance coupe le son net ou laisse un silence notable.
- Un morceau jugé « à côté » revient régulièrement, ce qui oblige à zapper.
- La préparation est fastidieuse au point que le MJ ne la fait pas.

## 3. Contraintes

- **Spotify Premium** : le MJ en possède un. La lecture passe par Spotify ; l'app ne fait que
  **piloter** un appareil Spotify via la Web API (Spotify Connect).
- **Spotify Web API, mode développement (règles depuis février 2026)** : le propriétaire de
  l'app doit avoir un compte Premium ; 5 utilisateurs autorisés au maximum, ce qui suffit à
  un usage perso ; la recherche est limitée à 10 résultats par requête ; plusieurs endpoints
  ont été retirés, dont les recommandations. Le pilotage de la lecture (play, file d'attente,
  volume, choix de l'appareil) reste disponible. **À revérifier dans la documentation
  officielle au démarrage**, car les règles bougent.
- **Pas de vrai crossfade** via l'API : le fondu se simule en faisant varier le volume de
  l'appareil par paliers. Certains appareils (dont parfois le téléphone lui-même) refusent le
  contrôle du volume ; il faut alors une **dégradation propre** : coupure franche, sans
  erreur bloquante.
- **Deux appareils pour un même utilisateur** : la préparation se fait plutôt sur PC (web),
  le jeu sur téléphone. Les données (ambiances, tableaux) doivent être **les mêmes des deux
  côtés**.
- Usage solo et personnel.
- **Téléphone du MJ : Android.** Distribution par APK installé directement (build EAS
  interne ou local), sans store. Le spike et les tests du mode Jeu se font sur Android.

## 4. Approches envisagées

| | Approche | Pour | Contre |
|---|---|---|---|
| **A** ✅ | **App mobile Expo (React Native) + version web du même code** | Vraie app au téléphone pour le jeu ; audio local fiable écran verrouillé (indispensable en v2) ; prépa confortable sur PC via la version web | Installation de l'app (dev build) un peu plus lourde qu'un site |
| B | App web installable (PWA) | La plus rapide, rien à installer | Sur iPhone, l'audio local se coupe souvent quand l'écran se verrouille, ce qui compromet la v2 |
| C | PC en régie + téléphone en télécommande | Contrôle audio maximal | Il faut un PC à table, deux appareils à synchroniser : trop lourd pour une v1 |

**Choix : A**, retenu par le MJ. La partie critique est le geste unique en jeu sur le
téléphone, et la v2 (audio local) exige une app native.

## 5. Conception (v1)

### 5.1 Concepts

- **Ambiance** : un nom libre, organisé en deux niveaux, *lieu/situation* puis *nuance*. Ex. :
  « Forêt › inquiétante », « Combat › boss », « Ville › marché ». Elle a une couleur, une
  icône et une liste de morceaux Spotify. Une ambiance peut aussi avoir un **décalage de
  volume** *relatif* au volume général de la séance : un combat un peu plus fort qu'une
  taverne.
- **Morceau** : une référence Spotify (URI), plus ce que le MJ en dit pour chaque ambiance :
  *gardé* ou *écarté*, et une **note facultative** (« parfait », « ok »). Un morceau peut
  appartenir à plusieurs ambiances. Un morceau *écarté* reste mémorisé, pour ne plus jamais
  être reproposé dans cette ambiance. Chaque morceau garde aussi, par ambiance, un
  **compteur de « suivant »** pressés en jeu (voir §5.3).
- **Tableau de séance** : une liste ordonnée de 5 à 8 **tuiles**. Chaque tuile pointe vers
  une ambiance et peut porter un libellé propre au scénario (« Bois de Sombrecœur »).
  Plusieurs tableaux peuvent exister ; un seul est actif.

### 5.2 Mode Préparation (pensé pour le web/PC, utilisable au téléphone)

1. **Explorer** : sources de morceaux à trier :
   - les playlists existantes du MJ (import d'une playlist entière comme « bac à trier ») ;
   - la recherche Spotify (morceaux, albums, playlists publiques, ex. ambiances JDR) ;
   - l'ouverture d'un album ou d'une playlist trouvée, pour en trier le contenu.
2. **Trier** : une file de morceaux à écouter. Pour chacun : lecture d'un extrait (avec la
   possibilité de sauter dans le morceau), puis une action rapide : *ranger dans ambiance(s)
   X*, *écarter*, ou *passer*. Raccourcis clavier sur web. L'objectif est un tri fluide, morceau
   après morceau.
3. **Gérer la bibliothèque** : créer, renommer et fusionner des ambiances ; voir et retirer
   les morceaux d'une ambiance ; ajuster le décalage de volume.
   - **À revoir** : une liste des morceaux zappés en jeu (voir §5.3). Pour chacun : *garder*
     (le compteur repart à zéro) ou *écarter*.
4. **Composer le tableau de séance** : choisir les ambiances, ordonner les tuiles, renommer
   un libellé, puis activer le tableau.

### 5.3 Mode Jeu (téléphone)

Écran unique, lisible d'un coup d'œil, utilisable d'une main :

```
┌──────────────────────────────┐
│  Séance : Les ruines d'Ekhal │
│ ┌──────────┐ ┌──────────┐    │
│ │  Route   │ │  Bois de │    │
│ │  calme   │ │Sombrecœur│    │
│ └──────────┘ └──────────┘    │
│ ┌──────────┐ ┌──────────┐    │
│ │Embuscade │ │ Village  │    │
│ │ (combat) │ │ (soirée) │    │
│ └──────────┘ └──────────┘    │
│ ┌──────────┐ ┌──────────┐    │
│ │  Ruines  │ │   Boss   │    │
│ └──────────┘ └──────────┘    │
│ ▶ Bois de Sombrecœur  ⏭  ⏸  │
│ [ Toute la bibliothèque ]    │
└──────────────────────────────┘
```

- **Toucher une tuile** : fondu sortant sur le morceau en cours, puis démarrage en fondu
  entrant d'un morceau de l'ambiance. La tuile active est mise en évidence.
- **Choix du morceau** : aléatoire parmi les morceaux *gardés* de l'ambiance, en favorisant
  ceux notés « parfait » et en évitant ceux joués récemment. Quand un morceau se termine,
  l'app enchaîne sur un autre morceau de la même ambiance, sans silence notable.
- **« Suivant » apprend en silence** : presser *suivant* passe au morceau d'après, en fondu,
  et compte comme un signal négatif léger. Le morceau sort moins souvent dans cette ambiance
  et apparaît dans la liste **À revoir** de la préparation. Aucun geste supplémentaire en jeu.
- **Volume général** : réglé au lancement de la séance, selon la pièce et l'enceinte, et
  ajustable depuis la barre du bas, en un geste. Le volume effectif d'une ambiance vaut volume
  général + décalage de l'ambiance. Si le volume est changé hors de l'app (enceinte, appli
  Spotify), l'app adopte la nouvelle valeur comme volume général au prochain changement de
  tuile.
- **Barre du bas** : ce qui joue, *suivant*, *pause/reprise*, volume général, et l'accès à
  **toute la bibliothèque** (ambiances groupées par lieu, en grosses cibles, sans recherche
  textuelle obligatoire).
- Pas de menu profond et pas de texte à lire en jeu. L'écran reste allumé pendant le mode Jeu.

### 5.4 Appareil de sortie

L'app pilote un appareil Spotify Connect : enceinte connectée, PC avec Spotify ouvert, ou le
téléphone lui-même relié à une enceinte Bluetooth. L'appareil se choisit au lancement d'une
séance ; le dernier utilisé est mémorisé. Si aucun appareil n'est actif, un message clair
s'affiche avec un bouton « réessayer ».

### 5.5 Tolérance aux pannes en jeu

- La perte réseau ou un jeton expiré se gèrent silencieusement (rafraîchissement du jeton),
  sans écran d'erreur bloquant. Une erreur persistante s'affiche en une ligne discrète.
- Une ambiance vide ou dont tous les morceaux sont indisponibles est signalée en préparation,
  pas en jeu.

## 6. Laissé au constructeur

- **Stockage et synchronisation PC ↔ téléphone.** Contrainte : mêmes données des deux côtés,
  rien à exporter ou importer à la main, usage solo. Piste préférée : un petit backend
  hébergé (ex. Supabase) avec l'identité Spotify comme identité utilisateur. Alternative à
  évaluer : stocker les ambiances sous forme de playlists Spotify privées, si l'écriture de
  playlists est encore permise en mode développement. Trancher au début, après vérification
  de l'API.
- **Une phase de vérification technique en premier** (spike) : authentification Spotify
  (PKCE) sur l'app native et sur le web ; pilotage de la lecture ; fondus par volume sur les
  appareils réels du MJ ; enchaînement automatique à la fin d'un morceau.
- Le paramétrage du fondu (durée par défaut, environ 2–3 s, et nombre de paliers), la
  structure du code, les bibliothèques UI et la stack de tests.
- Le design visuel : sobre, sombre, adapté à une table de jeu peu éclairée.

## 7. Après la v1 (pour mémoire, non conçu ici)

- **v2 : sons locaux.** Fichiers et boucles d'ambiance (pluie, feu, foule…), joués par l'app
  elle-même et superposables à la musique Spotify, avec un volume par couche. Une tuile
  pourrait combiner musique Spotify et couches locales.
- D'autres modules MJ, plus tard.

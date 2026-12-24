// Fichier généré par scripts/generate-theme.js depuis design/tokens.json. Ne pas modifier.

export const color = {
  /** Fond de l’écran, sous la texture de cuir. Tous les textes y passent 4,5:1. */
  leather: '#140d08',
  /** Barre du bas et feuilles, sous la texture de parchemin à 62 %. */
  parchment: '#2b1d10',
  /** Page de la bibliothèque et fond d’une tuile avant le chargement de sa gravure. */
  page: '#1e140b',
  /** Intérieur des boutons ronds et rail de la jauge. */
  well: '#20140b',
  /** Fond du badge de volume et de l’égaliseur, posés sur une gravure. */
  chip: 'rgba(26,15,7,0.88)',
  /** Voile derrière une feuille ouverte. */
  scrim: 'rgba(8,5,2,0.6)',
  /** Liseré sombre de 2 dp autour d’un cadre, qui le détache de la gravure. */
  frameDark: '#1a0f07',
  /** Voile de tuile, de 0 à 38 % de la hauteur : la gravure reste intacte. */
  tileVeilTop: 'rgba(22,14,8,0)',
  /** Voile de tuile à 63 % de la hauteur : haut du nom. */
  tileVeilMid: 'rgba(22,14,8,0.82)',
  /** Voile de tuile en bas : nom et nombre de morceaux. */
  tileVeilBottom: 'rgba(22,14,8,0.98)',
  /** Noms d’ambiance et titres de feuille. Sur le voile de tuile, leather, parchment, page. */
  textStrong: '#faefd3',
  /** Morceau en cours, volume, lignes de liste. Sur parchment, page et well. */
  text: '#f6e9cb',
  /** Artiste, nombre de morceaux, explications, repères de jauge. Sur le voile de tuile, parchment, page. */
  textMuted: '#dcc9a0',
  /** Mention « Musique fournie par Spotify » seulement. Sur parchment. */
  textFaint: '#bca57a',
  /** Titre de séance, actions en texte, icônes des boutons ronds. Sur leather, parchment, well. */
  textGold: '#e8cb92',
  /** Cadre et écoinçons au repos, contour des boutons ronds. Jamais pour du texte. */
  bronze: '#a27b45',
  /** Cadre des lettrines et des feuilles, filet de la barre du bas. */
  bronzeBright: '#c2944c',
  /** Séparateurs de liste, second filet des feuilles. Décoratif. */
  bronzeLine: 'rgba(185,139,69,0.35)',
  /** Motif tracé derrière la lettre d’une lettrine au repos. */
  filigree: 'rgba(227,185,108,0.62)',
  /** Lettre d’une lettrine au repos. Au moins 7:1 sur les huit teintes field-*. */
  initial: '#f7d797',
  /** L’ambiance en cours : contour de tuile, jauge, titres de rayon. Rien d’autre à l’écran n’est ambre. */
  amber: '#e2a038',
  /** Contour qui se remplit pendant le fondu, égaliseur, ligne active d’une liste, valeur du volume relatif. */
  amberBright: '#f0b85a',
  /** Rail du contour pendant le fondu. */
  amberTrack: 'rgba(226,160,56,0.28)',
  /** Dorure de la lettrine en cours, départ du dégradé (155°, 0 %). */
  goldLight: '#f2cb78',
  /** Dorure, milieu du dégradé (48 %). */
  gold: '#d59b3e',
  /** Dorure, fin du dégradé (100 %). */
  goldDark: '#a86f24',
  /** Liseré clair d’une lettrine dorée. */
  goldEdge: '#fbe2a6',
  /** Lettre sur la dorure. */
  onGold: '#2a1306',
  /** Motif sur la dorure. */
  onGoldFiligree: 'rgba(107,62,16,0.7)',
  /** Sceau de cire du bouton lecture, losange du filet. */
  wax: '#6e1b14',
  /** Reflet du sceau. */
  waxLight: '#96362a',
  /** Creux du sceau, sous l’icône. */
  waxDeep: '#5c140f',
  /** Anneau pressé dans la cire. */
  waxRing: 'rgba(201,138,74,0.55)',
  /** Icône lecture ou pause sur wax-deep. */
  onWax: '#f6d496',
  /** Fond de la ligne d’erreur. */
  error: '#45150f',
  /** Double filet de la ligne d’erreur. Décoratif : le texte porte le sens. */
  errorLine: '#8e3a2c',
  /** Texte sur error. */
  onError: '#f7dac4',
  /** Icône et libellé de l’enceinte quand aucun appareil n’est actif. Sur leather. */
  errorText: '#f0a08a',
  /** Anneau de focus de 2 dp, écarté de 2 dp. Au moins 8:1 sur tous les fonds. */
  focus: '#f3ddb0',
  /** Fond de la lettrine Combat. */
  fieldCombat: '#6a1a13',
  /** Fond de la lettrine Forêt. */
  fieldForet: '#24402e',
  /** Fond de la lettrine Grotte. */
  fieldGrotte: '#1d3e46',
  /** Fond de la lettrine Mer. */
  fieldMer: '#1f3355',
  /** Fond de la lettrine Ville. */
  fieldVille: '#3a2b4c',
  /** Fond de la lettrine Taverne. */
  fieldTaverne: '#5f3714',
  /** Fond de la lettrine Château. */
  fieldChateau: '#33405a',
  /** Fond de la lettrine Rituel. */
  fieldRituel: '#4a2257',
  /** Encre moyenne de la gravure Combat. Les ink-* ne servent qu’aux gravures. */
  inkCombat: '#c4502c',
  /** Encre claire de la gravure Combat. */
  inkCombatLight: '#f0b469',
  /** Encre moyenne de la gravure Forêt. */
  inkForet: '#6f9c78',
  /** Encre claire de la gravure Forêt. */
  inkForetLight: '#d8dda6',
  /** Encre moyenne de la gravure Grotte. */
  inkGrotte: '#4f98a0',
  /** Encre claire de la gravure Grotte. */
  inkGrotteLight: '#c9e2cf',
  /** Encre moyenne de la gravure Mer. */
  inkMer: '#5c86b8',
  /** Encre claire de la gravure Mer. */
  inkMerLight: '#ebe0be',
  /** Encre moyenne de la gravure Ville. */
  inkVille: '#8b6fa8',
  /** Encre claire de la gravure Ville. */
  inkVilleLight: '#f4c67c',
  /** Encre moyenne de la gravure Taverne. */
  inkTaverne: '#c27a34',
  /** Encre claire de la gravure Taverne. */
  inkTaverneLight: '#ffd08a',
  /** Encre moyenne de la gravure Château. */
  inkChateau: '#7c8db4',
  /** Encre claire de la gravure Château. */
  inkChateauLight: '#efdfb6',
  /** Encre moyenne de la gravure Rituel. */
  inkRituel: '#a062c4',
  /** Encre claire de la gravure Rituel. */
  inkRituelLight: '#ebc2f2',
} as const;

export const space = {
  /** Entre deux tuiles, et entre la grille et ce qui la suit. */
  gap: 8,
  /** Marge de la grille au bord de l’écran. */
  screen: 12,
  /** Marge intérieure de la barre du bas et de l’en-tête. */
  bar: 16,
  /** Marge intérieure des feuilles. */
  sheet: 24,
  /** Du bord d’une tuile à sa lettrine. */
  inset: 11,
  /** Du bord d’une tuile à l’égaliseur ou au badge. */
  corner: 13,
  /** Entre la lettrine et la suite du nom. */
  letter: 6,
} as const;

export const radius = {
  /** Tuiles, page de la bibliothèque. */
  tile: 4,
  /** Cadre des feuilles, ligne d’erreur. */
  panel: 3,
  /** Badge et égaliseur. */
  chip: 2,
  /** Boutons ronds, jusqu’à 72 dp. */
  round: 36,
} as const;

export const size = {
  /** Zone tactile minimale : enceinte, actions en texte. */
  touch: 48,
  /** Côté d’une lettrine, sur une tuile comme dans une liste. */
  lettrine: 48,
  /** Boutons − et + du volume général. */
  round: 52,
  /** Boutons − et + du volume relatif. */
  roundLg: 72,
  /** Bouton morceau suivant. */
  next: 56,
  /** Sceau lecture ou pause. */
  seal: 74,
  /** Rangée de bibliothèque et ligne d’appareil. */
  row: 62,
  /** En-tête. */
  header: 48,
  /** Barre du bas. */
  bar: 176,
  /** Ligne d’erreur. */
  error: 36,
} as const;

export const shadow = {
  /** Contour lumineux de l’ambiance en cours. À 55 % d’opacité en pause. */
  active: 'inset 0 0 0 3px #e2a038, 0 0 16px 2px rgba(226,160,56,0.42)',
  /** Double liseré d’une lettrine au repos. */
  lettrine: 'inset 0 0 0 1.5px #c2944c, inset 0 0 0 3px rgba(20,10,4,0.75), 0 1px 5px rgba(0,0,0,0.6)',
  /** Double liseré d’une lettrine dorée. */
  gilded: 'inset 0 0 0 1.5px #fbe2a6, inset 0 0 0 3px rgba(74,38,10,0.7)',
  /** Double anneau des boutons ronds. */
  round: 'inset 0 0 0 1.5px #a27b45, inset 0 0 0 4px #20140b, inset 0 0 0 5px rgba(185,139,69,0.35)',
  /** Double filet de la ligne d’erreur. */
  error: 'inset 0 0 0 1px #8e3a2c, inset 0 0 0 3px #45150f, inset 0 0 0 4px rgba(142,58,44,0.55)',
  /** Feuille ouverte au-dessus du tableau. */
  sheet: '0 -10px 30px rgba(0,0,0,0.7)',
} as const;

export const type = {
  /** La lettre d’une lettrine de 48. */
  initialLetter: { fontFamily: 'Almendra-Bold', fontSize: 46, lineHeight: 48 },
  /** Nom d’ambiance sur une tuile, sans sa première lettre. Une seule ligne ; 26 si le nom dépasse 104 de large. */
  ambianceName: { fontFamily: 'Almendra-Bold', fontSize: 32, lineHeight: 32 },
  /** Titre d’une feuille. */
  sheetTitle: { fontFamily: 'Almendra-Bold', fontSize: 29, lineHeight: 34 },
  /** Nom d’ambiance dans la bibliothèque, sans sa première lettre. */
  rowName: { fontFamily: 'Almendra-Bold', fontSize: 26, lineHeight: 30 },
  /** Titre de rayon dans la bibliothèque, en amber. */
  sectionTitle: { fontFamily: 'Almendra-Bold', fontSize: 20, lineHeight: 28 },
  /** Nom de la séance dans l’en-tête. Une ligne, tronquée par « … ». Chiffres en Fira Sans 500. */
  sessionTitle: { fontFamily: 'Almendra-Bold', fontSize: 19.5, lineHeight: 26 },
  /** Valeur du volume relatif dans sa feuille. Chiffres tabulaires. */
  relativeValue: { fontFamily: 'FiraSans-Medium', fontSize: 52, lineHeight: 60 },
  /** Volume général. Chiffres tabulaires. */
  volumeValue: { fontFamily: 'FiraSans-Medium', fontSize: 25, lineHeight: 30 },
  /** Ligne d’une feuille de choix. */
  option: { fontFamily: 'FiraSans-Medium', fontSize: 19, lineHeight: 24 },
  /** Titre du morceau en cours. */
  track: { fontFamily: 'FiraSans-Medium', fontSize: 17, lineHeight: 24 },
  /** Artiste, à la suite du titre et sur la même ligne. */
  artist: { fontFamily: 'FiraSans-Regular', fontSize: 17, lineHeight: 24 },
  /** Action en texte et nom de l’appareil. */
  action: { fontFamily: 'FiraSans-Medium', fontSize: 15, lineHeight: 20 },
  /** Explication courte dans une feuille. */
  body: { fontFamily: 'FiraSans-Regular', fontSize: 15, lineHeight: 21 },
  /** Nombre de morceaux, état d’une ligne. */
  detail: { fontFamily: 'FiraSans-Regular', fontSize: 14, lineHeight: 17 },
  /** Badge de volume relatif. Chiffres tabulaires. */
  badge: { fontFamily: 'FiraSans-Medium', fontSize: 13, lineHeight: 21 },
  /** Mention Spotify seulement. */
  credit: { fontFamily: 'FiraSans-Regular', fontSize: 11.5, lineHeight: 16 },
  /** Ligne d’erreur : la police étroite la fait tenir sur une ligne de 366. */
  errorLine: { fontFamily: 'FiraSansExtraCondensed-Medium', fontSize: 14, lineHeight: 18 },
} as const;

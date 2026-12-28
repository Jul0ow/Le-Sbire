import { plain } from '../domain/plain';
import type { FieldId, MotifId } from './types';

type Gravure = { label: string; image: number; wideImagePosition?: `${number}%` };

export const GRAVURES: Record<FieldId, Gravure> = {
  combat: { label: 'Combat', image: require('../../assets/grimoire/gravures/combat.jpg') },
  foret: { label: 'Forêt', image: require('../../assets/grimoire/gravures/foret.jpg') },
  grotte: { label: 'Grotte', image: require('../../assets/grimoire/gravures/grotte.jpg') },
  mer: { label: 'Mer', image: require('../../assets/grimoire/gravures/mer.jpg') },
  ville: { label: 'Ville', image: require('../../assets/grimoire/gravures/ville.jpg'), wideImagePosition: '12%' },
  taverne: { label: 'Taverne', image: require('../../assets/grimoire/gravures/taverne.jpg') },
  chateau: { label: 'Château', image: require('../../assets/grimoire/gravures/chateau.jpg'), wideImagePosition: '12%' },
  rituel: { label: 'Rituel', image: require('../../assets/grimoire/gravures/rituel.jpg') },
};

/** Mots entiers, sans accents ni pluriel. */
const WORDS: [FieldId, RegExp][] = [
  ['taverne', /\b(taverne|auberge|cabaret|banquet)s?\b/],
  ['grotte', /\b(grotte|caverne|mine|souterrain|crypte|catacombe|tunnel)s?\b/],
  ['foret', /\b(foret|bois|clairiere|jungle|marais|campement|nature)s?\b/],
  ['mer', /\b(mer|ocean|port|bateau|navire|ile|plage|cote|pirate)s?\b/],
  ['chateau', /\b(chateau|palais|donjon|fort|forteresse|tour|manoir|citadelle|cour)s?x?\b/],
  ['rituel', /\b(rituel|cercle|magie|culte|sanctuaire|autel|eglise)s?\b/],
  ['ville', /\b(ville|village|temple|cite|marche|rue|quartier|place)s?\b/],
  ['combat', /\b(combat|bataille|boss|poursuite|embuscade|duel|siege|guerre)s?\b/],
];

const WORD_LIST = (words: RegExp) => /\((.*?)\)/.exec(words.source)?.[1].split('|') ?? [];

/** Gravure proposée d'après le lieu, à défaut d'après la nuance. */
export function guessMotif(place: string, nuance = ''): MotifId {
  for (const text of [place, nuance]) {
    const found = WORDS.find(([, words]) => words.test(plain(text)));
    if (found) return found[0];
  }
  return 'autre';
}

/** Gravure proposée pendant qu'on tape un lieu, dès 3 lettres ; null si rien ne correspond. */
export function suggestMotif(typed: string): FieldId | null {
  const text = plain(typed);
  if (text.length < 3) return null;
  const whole = WORDS.find(([, words]) => words.test(text));
  if (whole) return whole[0];
  const begun = WORDS.find(([, words]) => WORD_LIST(words).some((w) => w.startsWith(text)));
  return begun?.[0] ?? null;
}

type Named = { place: string; nuance: string; motif?: MotifId | null };

export const motifOf = (a: Named): MotifId => a.motif ?? guessMotif(a.place, a.nuance);

/** Image et cadrage d'un motif ; rien pour « autre ». */
export const pictureOf = (motif: MotifId): Partial<Gravure> => (motif === 'autre' ? {} : GRAVURES[motif]);

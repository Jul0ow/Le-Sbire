import { guessMotif, motifOf, suggestMotif } from '../gravures';

it.each([
  ['Forêt', 'calme', 'foret'],
  ['Château noir', '', 'chateau'],
  ['Marché', '', 'ville'],
  ['Mercenaires', '', 'autre'],
  ['Plaine', 'Combat', 'combat'],
  ['Forêt', 'combat', 'foret'],
  ['Désert', '', 'autre'],
])('%s, %s → %s', (place, nuance, motif) => {
  expect(guessMotif(place, nuance)).toBe(motif);
});

it('le choix du MJ passe avant la proposition', () => {
  expect(motifOf({ place: 'Forêt', nuance: '', motif: 'rituel' })).toBe('rituel');
  expect(motifOf({ place: 'Forêt', nuance: '', motif: 'autre' })).toBe('autre');
  expect(motifOf({ place: 'Forêt', nuance: '', motif: null })).toBe('foret');
});

it.each([
  ['fo', null],
  ['for', 'foret'],
  ['Forê', 'foret'],
  ['auberge du Gué', 'taverne'],
  ['crypte', 'grotte'],
  ['navire', 'mer'],
  ['temple', 'ville'],
  ['donjon', 'chateau'],
  ['duel', 'combat'],
  ['désert', null],
])('en tapant « %s » : %s', (typed, motif) => {
  expect(suggestMotif(typed)).toBe(motif);
});

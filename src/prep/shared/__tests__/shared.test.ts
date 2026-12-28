import { clock, groupByPlace, matches, spotifyUrl } from '../names';
import { when } from '../when';

const a = (place: string, nuance: string) => ({ place, nuance });

test('la recherche ignore accents et majuscules, sur le lieu et la nuance', () => {
  expect(matches(a('Forêt', 'Tempête'), 'foret temp')).toBe(true);
  expect(matches(a('Forêt', 'nuit'), 'mer')).toBe(false);
});

test('groupe par lieu, dans l’ordre du français', () => {
  const groups = groupByPlace([a('Ville', 'nuit'), a('Étang', 'b'), a('foret', 'aube'), a('Forêt', 'nuit'), a('Étang', 'a')]);
  expect(groups.map((g) => [g.place, g.items.length])).toEqual([['Étang', 2], ['foret', 2], ['Ville', 1]]);
  expect(groups[0].items.map((i) => i.nuance)).toEqual(['a', 'b']);
});

test.each([
  ['2026-12-28T20:59:00', 'à l’instant'],
  ['2026-12-28T08:00:00', 'aujourd’hui'],
  ['2026-12-27T23:50:00', 'hier'],
  ['2026-12-22T10:00:00', 'il y a 6 jours'],
  ['2026-12-19T10:00:00', 'le 19 décembre'],
  ['2025-05-01T10:00:00', 'le 1er mai 2025'],
])('%s : %s', (iso, text) => {
  expect(when(iso, new Date('2026-12-28T21:00:00'))).toBe(text);
});

test('durées et adresses', () => {
  expect(clock(245_900)).toBe('4:05');
  expect(spotifyUrl('spotify:track:abc')).toBe('https://open.spotify.com/track/abc');
});

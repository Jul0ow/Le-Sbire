import type { Ambiance, QueueItem, RecoEdit, TrackEntry } from '@/domain/types';

import { goalOf, pickRecos, PLACES, recosWith, type Reco } from '../recos';
import { sentStatus, standings } from '../sendable';

const forest = (id: string, nuance: string) => ({ id, place: 'Forêt', nuance }) as Ambiance;
const list = [forest('calme', 'calme'), forest('nuit', 'nuit')];
const reco = (id: string, nuances: string[]): Reco => ({ kind: 'playlist', id, name: id, owner: null, places: ['Forêt'], nuances });

describe('recommandations', () => {
  it('retire et ajoute selon les choix enregistrés', () => {
    const [first] = recosWith([]);
    const edits = [
      { kind: first.kind, id: first.id, name: first.name, owner: null, place: null, hidden: true },
      { kind: 'playlist', id: 'neuve', name: 'Neuve', owner: 'Moi', place: 'Forêt', hidden: false },
    ] as RecoEdit[];
    const after = recosWith(edits);
    expect(after[0]).toMatchObject({ id: 'neuve', places: ['Forêt'] });
    expect(after.some((r) => r.id === first.id)).toBe(false);
  });

  it('la liste fournie ne cite que des lieux filtrables', () => {
    const places = recosWith([]).flatMap((r) => r.places);
    expect(places.filter((p) => !PLACES.includes(p))).toEqual([]);
  });

  it('vise l’ambiance vide d’abord, et la met en tête', () => {
    expect(goalOf(reco('r', ['calme', 'nuit']), list, { calme: 4 })).toEqual({ text: 'Forêt · nuit, vide', empty: true });
    expect(goalOf(reco('r', ['aube']), list, {})).toEqual({ text: 'Forêt · aube', empty: false });
    const picked = pickRecos([reco('pleine', ['calme']), reco('vide', ['nuit'])], 'foret', list, { calme: 4 });
    expect(picked.map((r) => r.id)).toEqual(['vide', 'pleine']);
  });
});

describe('envoi au tri', () => {
  const entries = [{ trackUri: 'in', ambianceId: 'calme', status: 'kept' }] as TrackEntry[];
  const items = [
    { uri: 'wait', state: 'waiting' },
    { uri: 'out', state: 'discarded' },
    { uri: 'skip', state: 'skipped' },
  ] as QueueItem[];
  const of = standings(entries, list, items);

  it('n’envoie en bloc que ce qui n’a jamais été vu', () => {
    const bulk = ['in', 'wait', 'out', 'skip', 'new'].filter((uri) => of({ uri }).bulk);
    expect(bulk).toEqual(['new']);
    expect(of({ uri: 'out' }).free).toBe(true);
    expect(of({ uri: 'in' }).note).toBe('dans Forêt · calme');
  });

  it('résume', () => {
    expect(sentStatus(['in', 'wait', 'out', 'skip'].map((uri) => of({ uri })))).toBe(
      '1 morceau au tri, 1 déjà dans ta bibliothèque, 2 déjà écoutés',
    );
  });
});

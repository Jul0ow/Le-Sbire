import { gameReducer, rowState, tileState, type GameAction, type GameState } from '../game';

const start: GameState = {
  current: { id: 'foret', origin: 'board' },
  target: null,
  fadeId: 0,
  playing: true,
  device: 'Salon',
  volume: 60,
  relative: {},
  track: 3,
};
const run = (...actions: GameAction[]) => actions.reduce(gameReducer, start);
const tap = (id: string): GameAction => ({ type: 'launch', id, origin: 'board' });
const pick = (id: string): GameAction => ({ type: 'launch', id, origin: 'library' });

describe('fondu', () => {
  it('allume la cible et éteint l’ambiance en cours, puis aboutit', () => {
    const fading = run(tap('combat'));
    expect([tileState(fading, 'foret'), tileState(fading, 'combat'), tileState(fading, 'mer')]).toEqual([
      'leaving',
      'fading',
      'rest',
    ]);
    const done = gameReducer(fading, { type: 'fadeEnd', fadeId: fading.fadeId });
    expect([tileState(done, 'foret'), tileState(done, 'combat')]).toEqual(['rest', 'active']);
    expect(done.track).toBe(0);
  });

  it('en rafale, la dernière tuile gagne et la minuterie périmée est ignorée', () => {
    const s = run(tap('combat'), tap('mer'), { type: 'fadeEnd', fadeId: 1 });
    expect([tileState(s, 'combat'), tileState(s, 'mer'), tileState(s, 'foret')]).toEqual(['rest', 'fading', 'leaving']);
  });

  it('retoucher la cible ne relance pas le fondu', () => {
    expect(run(tap('combat'), tap('combat')).fadeId).toBe(1);
  });

  it('toucher la tuile sortante annule le fondu', () => {
    const s = run(tap('combat'), tap('foret'));
    expect([tileState(s, 'foret'), tileState(s, 'combat')]).toEqual(['active', 'rest']);
  });

  it('la pause termine le fondu, en pause', () => {
    const s = run(tap('combat'), { type: 'toggle' });
    expect([tileState(s, 'combat'), tileState(s, 'foret')]).toEqual(['paused', 'rest']);
  });
});

describe('bibliothèque', () => {
  it('n’allume aucune tuile, même pour une ambiance du tableau', () => {
    const fading = run(pick('combat'));
    expect(tileState(fading, 'combat')).toBe('rest');
    expect(rowState(fading, 'combat')).toBe('fading');
    const done = gameReducer(fading, { type: 'fadeEnd', fadeId: 1 });
    expect(tileState(done, 'combat')).toBe('rest');
    expect(rowState(done, 'combat')).toBe('active');
  });

  it('toucher ensuite la tuile l’allume sans relancer la musique', () => {
    const s = run(pick('combat'), { type: 'fadeEnd', fadeId: 1 }, { type: 'next' }, tap('combat'));
    expect(tileState(s, 'combat')).toBe('active');
    expect([s.fadeId, s.track]).toEqual([1, 1]);
  });

  it('choisir l’ambiance déjà en cours laisse sa tuile allumée', () => {
    expect(tileState(run(pick('foret')), 'foret')).toBe('active');
  });
});

describe('appareil', () => {
  it('perdu pendant un fondu : rien ne brille, le fondu s’arrête', () => {
    const s = run(tap('combat'), { type: 'device', name: null });
    expect(s.target).toBeNull();
    expect(['foret', 'combat'].map((id) => tileState(s, id))).toEqual(['rest', 'rest']);
  });

  it('absent : toucher une tuile ou lecture ne lance rien', () => {
    const lost = run({ type: 'device', name: null });
    expect(gameReducer(lost, tap('combat'))).toBe(lost);
    expect(gameReducer(lost, { type: 'toggle' })).toBe(lost);
  });

  it('retrouvé : l’ambiance revient en pause', () => {
    const s = run({ type: 'device', name: null }, { type: 'device', name: 'Téléphone' });
    expect(tileState(s, 'foret')).toBe('paused');
  });
});

it('borne les volumes', () => {
  const s = run({ type: 'volume', value: 105 }, { type: 'relative', id: 'mer', value: -45 });
  expect([s.volume, s.relative.mer]).toEqual([100, -30]);
});

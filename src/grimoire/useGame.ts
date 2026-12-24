import { useEffect, useReducer } from 'react';

import { FADE_MS } from './AmbianceTile';
import { gameReducer, type GameState } from './game';

/** Logique de jeu et minuterie du fondu. Le moteur Spotify prendra la place de la minuterie. */
export function useGame(start: GameState) {
  const [game, dispatch] = useReducer(gameReducer, start);
  const { fadeId } = game;
  const fading = game.target !== null;
  useEffect(() => {
    if (!fading) return;
    const timer = setTimeout(() => dispatch({ type: 'fadeEnd', fadeId }), FADE_MS);
    return () => clearTimeout(timer);
  }, [fading, fadeId]);
  return [game, dispatch] as const;
}

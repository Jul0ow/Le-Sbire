import type { GameState } from './game';
import { GameView } from './GameView';
import { BOARD, DEVICES, OFF_BOARD, sampleTrack, SESSION, START } from './sample';
import { useGame } from './useGame';

/** L'écran de jeu sur données d'exemple. */
export function GameScreen({ tileCount = BOARD.length, start = START }: { tileCount?: number; start?: GameState }) {
  const [game, dispatch] = useGame(start);
  const board = BOARD.slice(0, tileCount).map((a) => ({ ...a, volume: game.relative[a.id] }));
  const heard = [...BOARD, ...OFF_BOARD].find((a) => a.id === game.current?.id);
  return (
    <GameView
      title={SESSION}
      board={board}
      library={[
        { title: 'Hors du tableau', items: OFF_BOARD },
        { title: 'Sur le tableau de la séance', items: board },
      ]}
      game={game}
      volume={game.volume}
      track={heard && sampleTrack(heard, game.track)}
      devices={DEVICES}
      onLaunch={(id, origin) => dispatch({ type: 'launch', id, origin })}
      onToggle={() => dispatch({ type: 'toggle' })}
      onNext={() => dispatch({ type: 'next' })}
      onVolume={(value) => dispatch({ type: 'volume', value })}
      onRelative={(id, value) => dispatch({ type: 'relative', id, value })}
      onDevice={(name) => dispatch({ type: 'device', name })}
    />
  );
}

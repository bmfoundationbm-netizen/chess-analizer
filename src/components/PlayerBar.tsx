import type { GameRecord } from '../chess/types';
import { useT } from '../i18n';

/** Segundos iniciales según la etiqueta TimeControl ("180+2" → 180). */
export function initialClock(game: GameRecord): number | undefined {
  const tc = game.headers.TimeControl;
  const m = tc?.match(/^(\d+)(?:\+\d+)?$/);
  return m ? Number(m[1]) : undefined;
}

/** Reloj de un color en la posición `ply`: el de su última jugada hasta ahí. */
export function clockAt(game: GameRecord, ply: number, color: 'w' | 'b'): number | undefined {
  for (let i = Math.min(ply, game.moves.length) - 1; i >= 0; i--) {
    const m = game.moves[i];
    if (m.color === color && m.clock !== undefined) return m.clock;
  }
  return game.moves.some((m) => m.clock !== undefined) ? initialClock(game) : undefined;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const secText = s < 20 && s % 1 !== 0 ? sec.toFixed(1).padStart(4, '0') : String(Math.floor(sec)).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${secText}` : `${m}:${secText}`;
}

interface Props {
  game: GameRecord;
  color: 'w' | 'b';
  ply: number;
  toMove: boolean;
}

export function PlayerBar({ game, color, ply, toMove }: Props) {
  const t = useT();
  const player = color === 'w' ? game.white : game.black;
  const clock = clockAt(game, ply, color);
  const name = player.name || t(color === 'w' ? 'board.white' : 'board.black');

  return (
    <div className={'player' + (toMove ? ' is-to-move' : '')}>
      <span className={`player__swatch player__swatch--${color}`} aria-hidden="true" />
      <span className="player__name" title={name}>
        {name}
      </span>
      {player.rating !== undefined && <span className="player__rating">({player.rating})</span>}
      {clock !== undefined && <span className="player__clock">{formatClock(clock)}</span>}
    </div>
  );
}

import { formatScore, winPercent, type Score } from '../analysis/winPercent';

interface Props {
  score: Score | null;
  orientation: 'white' | 'black';
  /** Resultado si la partida terminó en esta posición (1-0, 0-1, ½-½). */
  result?: string;
}

/** Barra vertical con la ventaja: la parte clara es de las blancas. */
export function EvalBar({ score, orientation, result }: Props) {
  const white = score ? winPercent(score) : 50;
  const label = result ?? (score ? formatScore(score) : '');
  const whiteAhead = white >= 50;
  return (
    <div
      className={'evalbar' + (orientation === 'black' ? ' is-flipped' : '')}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white)}
      aria-label={label}
    >
      <div className="evalbar__white" style={{ height: `${white}%` }} />
      {label && <span className={'evalbar__label ' + (whiteAhead ? 'is-white' : 'is-black')}>{label.replace('−', '-')}</span>}
    </div>
  );
}

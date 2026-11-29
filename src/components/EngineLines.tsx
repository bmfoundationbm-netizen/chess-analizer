import { formatScore } from '../analysis/winPercent';
import { formatLine } from '../chess/line';
import type { EngineLine } from '../engine/types';
import { useT } from '../i18n';

interface Props {
  fen: string;
  lines: EngineLine[];
  depth: number;
  running: boolean;
  /** Mensaje cuando no hay líneas (por ejemplo, el motor está ocupado). */
  idleText?: string;
  onPlay?: (uci: string) => void;
}

/** Las mejores líneas del motor para la posición actual. */
export function EngineLines({ fen, lines, depth, running, idleText, onPlay }: Props) {
  const t = useT();
  return (
    <section className="lines" aria-live="polite" aria-label={t('live.title')}>
      <header className="lines__head">
        <span>{t('live.title')}</span>
        <span className="lines__depth">
          {running && <span className="spinner" aria-hidden="true" />}
          {depth > 0 ? t('live.depth', { n: depth }) : running ? t('live.thinking') : ''}
        </span>
      </header>
      {lines.length === 0 && !running && idleText && <p className="lines__idle">{idleText}</p>}
      <ol className="lines__list">
        {lines.map((l) => (
          <li key={l.multipv}>
            <button type="button" className="lines__line" onClick={() => onPlay?.(l.pv[0])} title={t('live.play')}>
              <span className={'lines__score' + ((l.score.mate ?? l.score.cp ?? 0) >= 0 ? ' is-white' : ' is-black')}>
                {formatScore(l.score)}
              </span>
              <span className="lines__pv">{formatLine(fen, l.pv, 12)}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

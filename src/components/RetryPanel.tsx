import type { MoveReview } from '../analysis/classify';
import type { RetryVerdict } from '../analysis/retry';
import { uciToSan } from '../chess/line';
import type { MoveRecord } from '../chess/types';
import { useT } from '../i18n';
import { ClassIcon } from './ClassIcon';

export interface RetryState {
  /** Ply de la jugada que se reintenta. */
  ply: number;
  result: RetryVerdict | 'waiting' | 'checking';
  tried?: string;
  triedUci?: string;
  tries: number;
  solution: boolean;
}

interface Props {
  move: MoveRecord;
  review: MoveReview;
  state: RetryState;
  onSolution: () => void;
  onExit: () => void;
}

/** Panel de «Reintentar jugada»: consigna, resultado de cada intento y la solución. */
export function RetryPanel({ move, review, state, onSolution, onExit }: Props) {
  const t = useT();
  const label = `${move.moveNumber}${move.color === 'w' ? '.' : '…'} ${move.san}`;
  const tried = state.tried ?? '';
  const message =
    state.result === 'ok'
      ? t('retry.ok', { move: tried })
      : state.result === 'good'
        ? t('retry.good', { move: tried })
        : state.result === 'wrong'
          ? t('retry.wrong', { move: tried })
          : state.result === 'same'
            ? t('retry.same')
            : state.result === 'checking'
              ? t('live.thinking')
              : t('retry.hint');
  const tone = state.result === 'ok' || state.result === 'good' ? 'best' : state.result === 'wrong' || state.result === 'same' ? 'mistake' : 'book';

  return (
    <div className={`feedback feedback--${tone} retry`} role="status" aria-live="polite">
      <div className="feedback__head">
        <ClassIcon cls={review.classification} size={28} />
        <p className="feedback__title">{t('retry.title', { move: label })}</p>
      </div>
      <p className={'retry__message' + (state.result === 'ok' || state.result === 'good' ? ' is-good' : state.result === 'wrong' ? ' is-bad' : '')}>
        {state.result === 'checking' && <span className="spinner" aria-hidden="true" />} {message}
      </p>
      {state.solution && review.bestUci && <p className="feedback__best">{t('retry.solutionText', { move: uciToSan(move.fenBefore, review.bestUci) })}</p>}
      <div className="actions">
        {!state.solution && state.result !== 'ok' && (
          <button type="button" className="btn btn--small" onClick={onSolution}>
            {t('retry.solution')}
          </button>
        )}
        <button type="button" className="btn btn--small btn--ghost" onClick={onExit}>
          {t('retry.exit')}
        </button>
        {state.tries > 0 && <span className="actions__hint">{t('retry.tries', { n: state.tries })}</span>}
      </div>
    </div>
  );
}

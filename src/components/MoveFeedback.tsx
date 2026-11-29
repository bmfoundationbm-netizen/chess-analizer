import type { MoveReview } from '../analysis/classify';
import type { OpeningInfo } from '../analysis/openings';
import { formatScore } from '../analysis/winPercent';
import { formatLine, uciToSan } from '../chess/line';
import type { MoveRecord } from '../chess/types';
import { useT, type MessageKey } from '../i18n';
import { ClassIcon } from './ClassIcon';

interface Props {
  move: MoveRecord;
  review: MoveReview;
  opening: OpeningInfo | null;
  /** Si está, se ofrece «Reintentar» (solo para imprecisiones y errores). */
  onRetry?: () => void;
}

/** Comentario de la jugada actual: qué fue, qué era mejor y la línea del motor. */
export function MoveFeedback({ move, review, opening, onRetry }: Props) {
  const t = useT();
  const cls = review.classification;
  const label = `${move.moveNumber}${move.color === 'w' ? '.' : '…'} ${move.san}`;
  const playedBest = review.bestUci === move.uci;
  const showBest = review.bestUci && !playedBest && !['book', 'best', 'brilliant', 'great'].includes(cls);

  return (
    <div className={`feedback feedback--${cls}`}>
      <div className="feedback__head">
        <ClassIcon cls={cls} size={28} />
        <p className="feedback__title">{t(`feedback.${cls}` as MessageKey, { move: label })}</p>
        {review.scoreAfter && <span className="feedback__eval">{formatScore(review.scoreAfter)}</span>}
      </div>
      {review.note && <p className="feedback__note">{t(`feedback.note.${review.note}` as MessageKey)}</p>}
      {cls === 'book' && opening?.name && (
        <p className="feedback__note">
          {opening.eco} · {opening.name}
        </p>
      )}
      {showBest && (
        <p className="feedback__best">
          {t('feedback.bestWas', { move: uciToSan(move.fenBefore, review.bestUci!) })}
          {review.bestScore && <span className="feedback__eval feedback__eval--small">{formatScore(review.bestScore)}</span>}
        </p>
      )}
      {review.bestPv && review.bestPv.length > 1 && !playedBest && cls !== 'book' && (
        <p className="feedback__line">{formatLine(move.fenBefore, review.bestPv, 8)}</p>
      )}
      <div className="feedback__foot">
        <p className="feedback__meta">{t('feedback.accuracy', { n: Math.round(review.accuracy) })}</p>
        {onRetry && (
          <button type="button" className="btn btn--small" onClick={onRetry}>
            ↻ {t('retry.button')}
          </button>
        )}
      </div>
    </div>
  );
}

import { CLASSIFICATIONS } from '../analysis/config';
import type { OpeningInfo } from '../analysis/openings';
import type { GameReview } from '../analysis/review';
import { estimateRating } from '../analysis/rating';
import type { GameRecord } from '../chess/types';
import { useT, type MessageKey } from '../i18n';
import { ClassIcon } from './ClassIcon';

interface Props {
  game: GameRecord;
  review: GameReview;
  opening: OpeningInfo | null;
  onSelect: (ply: number) => void;
}

/** Precisión de cada jugador, conteo por clasificación y jugadas críticas. */
export function ReviewSummary({ game, review, opening, onSelect }: Props) {
  const t = useT();
  const acc = review.accuracy;
  const fmt = (n: number | undefined) => (n === undefined ? '–' : n.toFixed(1));

  return (
    <div className="summary">
      <div className="summary__players">
        {(['w', 'b'] as const).map((c) => {
          const player = c === 'w' ? game.white : game.black;
          const accuracy = acc ? (c === 'w' ? acc.white : acc.black) : undefined;
          const ownMoves = game.moves.filter((m) => m.color === c).length;
          const rating = review.complete && accuracy !== undefined ? estimateRating(accuracy, ownMoves) : null;
          return (
            <div key={c} className="summary__player">
              <span className="summary__name">
                <span className={`player__swatch player__swatch--${c}`} aria-hidden="true" />
                {player.name || t(c === 'w' ? 'board.white' : 'board.black')}
              </span>
              <span className="summary__acc" title={t('summary.accuracy')}>
                {fmt(accuracy)}
              </span>
              <span className="summary__acc-label">{t('summary.accuracy')}</span>
              {rating !== null && (
                <span className="summary__rating" title={t('summary.ratingHint')}>
                  {t('summary.rating', { n: rating })}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <table className="summary__table">
        <tbody>
          {CLASSIFICATIONS.map((cls) => (
            <tr key={cls}>
              <td className="summary__count">{review.counts.w[cls]}</td>
              <th scope="row">
                <ClassIcon cls={cls} size={20} />
                <span>{t(`class.${cls}` as MessageKey)}</span>
              </th>
              <td className="summary__count">{review.counts.b[cls]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {opening && opening.name && (
        <p className="summary__opening">
          <strong>{t('summary.opening')}:</strong> {opening.eco} {opening.name}
        </p>
      )}

      <div className="summary__critical">
        <h3>{t('summary.critical')}</h3>
        {review.critical.length === 0 ? (
          <p className="panel__sub">{t('summary.noCritical')}</p>
        ) : (
          <div className="chips">
            {review.critical.map((ply) => {
              const m = game.moves[ply - 1];
              const r = review.moves[ply - 1]!;
              return (
                <button key={ply} type="button" className="chip" onClick={() => onSelect(ply)}>
                  <ClassIcon cls={r.classification} size={16} />
                  {m.moveNumber}
                  {m.color === 'w' ? '.' : '…'} {m.san}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

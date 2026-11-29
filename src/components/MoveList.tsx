import { Fragment, useEffect, useRef } from 'react';
import type { GameReview } from '../analysis/review';
import type { Classification } from '../analysis/config';
import type { MoveRecord } from '../chess/types';
import { ClassIcon } from './ClassIcon';
import { useT, type MessageKey } from '../i18n';
import { useStore } from '../state/store';

/** Número antes de la jugada: "5." para blancas, "5…" si una negra abre la línea. */
function moveLabel(move: MoveRecord, forceNumber: boolean): string | null {
  if (move.color === 'w') return `${move.moveNumber}.`;
  return forceNumber ? `${move.moveNumber}…` : null;
}

interface MoveButtonProps {
  move: MoveRecord;
  active: boolean;
  showNumber: boolean;
  onClick: () => void;
  cls?: Classification;
}

function MoveButton({ move, active, showNumber, onClick, cls }: MoveButtonProps) {
  const t = useT();
  const label = moveLabel(move, showNumber);
  return (
    <>
      {label && <span className="moves__num">{label}</span>}
      <button
        type="button"
        className={'moves__move' + (active ? ' is-active' : '')}
        onClick={onClick}
        aria-current={active ? 'step' : undefined}
        data-ply={move.ply}
        title={cls ? t(`class.${cls}` as MessageKey) : undefined}
      >
        {cls && <ClassIcon cls={cls} size="0.95em" />}
        {move.san}
      </button>
    </>
  );
}

export function MoveList({ review }: { review?: GameReview | null }) {
  const t = useT();
  const game = useStore((s) => s.game);
  const ply = useStore((s) => s.ply);
  const variation = useStore((s) => s.variation);
  const varIndex = useStore((s) => s.varIndex);
  const goTo = useStore((s) => s.goTo);
  const goToVariation = useStore((s) => s.goToVariation);
  const exitVariation = useStore((s) => s.exitVariation);
  const box = useRef<HTMLDivElement>(null);

  // Mantener visible la jugada actual sin mover toda la página.
  useEffect(() => {
    const container = box.current;
    const active = container?.querySelector<HTMLElement>('.is-active');
    if (!container || !active) return;
    const top = active.offsetTop - container.offsetTop;
    if (top < container.scrollTop || top + active.offsetHeight > container.scrollTop + container.clientHeight) {
      container.scrollTop = top - container.clientHeight / 2;
    }
  }, [ply, varIndex, variation]);

  if (!game) return null;
  const moves = game.moves;
  const inVariation = variation !== null && varIndex > 0;

  const variationBlock = variation && (
    <span className="moves__variation" aria-label={t('board.variation')}>
      <span className="moves__paren">(</span>
      {variation.moves.map((m, i) => (
        <MoveButton
          key={`v${i}`}
          move={m}
          active={inVariation && varIndex === i + 1}
          showNumber={i === 0}
          onClick={() => goToVariation(i + 1)}
        />
      ))}
      <span className="moves__paren">)</span>
      <button type="button" className="moves__close" onClick={exitVariation} title={t('board.backToGame')}>
        ×
      </button>
    </span>
  );

  // La variante reemplaza a la jugada fromPly+1: se muestra justo después de ella.
  const anchorPly = variation ? Math.min(variation.fromPly + 1, moves.length) : -1;

  return (
    <div className="moves" ref={box}>
      {moves.length === 0 && !variation && <p className="moves__empty">{t('board.noMoves')}</p>}
      {variation && moves.length === 0 && variationBlock}
      {moves.map((m, i) => {
        const prev = moves[i - 1];
        const afterVariation = variation !== null && prev !== undefined && prev.ply === anchorPly;
        return (
          <Fragment key={m.ply}>
            <MoveButton
              move={m}
              active={!inVariation && ply === m.ply}
              showNumber={i === 0 || afterVariation}
              onClick={() => goTo(m.ply)}
              cls={review?.moves[i]?.classification}
            />
            {m.ply === anchorPly && variationBlock}
          </Fragment>
        );
      })}
    </div>
  );
}

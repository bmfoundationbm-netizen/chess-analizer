import { useEffect } from 'react';
import { useT } from '../i18n';
import type { PieceSymbol } from '../chess/types';

const CHOICES: { piece: PieceSymbol; role: string }[] = [
  { piece: 'q', role: 'queen' },
  { piece: 'r', role: 'rook' },
  { piece: 'b', role: 'bishop' },
  { piece: 'n', role: 'knight' },
];

interface Props {
  color: 'white' | 'black';
  onChoose: (piece: PieceSymbol) => void;
  onCancel: () => void;
}

/** Selector de pieza al coronar. Usa las mismas imágenes de piezas que el tablero. */
export function PromotionDialog({ color, onChoose, onCancel }: Props) {
  const t = useT();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="promotion" role="dialog" aria-modal="true" aria-label={t('promotion.title')} onClick={onCancel}>
      <div className="promotion__box" onClick={(e) => e.stopPropagation()}>
        <p className="promotion__title">{t('promotion.title')}</p>
        <div className="promotion__choices cg-wrap">
          {CHOICES.map(({ piece, role }) => (
            <button
              key={piece}
              type="button"
              className="promotion__choice"
              onClick={() => onChoose(piece)}
              aria-label={t(`piece.${piece}` as 'piece.q')}
              title={t(`piece.${piece}` as 'piece.q')}
              autoFocus={piece === 'q'}
            >
              <piece className={`${role} ${color}`} />
            </button>
          ))}
        </div>
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          {t('promotion.cancel')}
        </button>
      </div>
    </div>
  );
}

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      piece: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

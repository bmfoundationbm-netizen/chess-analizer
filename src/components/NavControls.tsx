import { useT } from '../i18n';
import { useStore } from '../state/store';
import { IconFirst, IconFlip, IconLast, IconNext, IconPrev } from './icons';

export function NavControls() {
  const t = useT();
  const s = useStore();
  const atStart = s.ply === 0 && s.varIndex === 0;
  const inVariation = s.variation !== null && s.varIndex > 0;
  const atEnd = inVariation
    ? s.varIndex === s.variation!.moves.length
    : s.ply === (s.game?.moves.length ?? 0);

  return (
    <div className="nav" role="toolbar" aria-label={t('board.keys')}>
      <button type="button" className="nav__btn" onClick={s.first} disabled={atStart} aria-label={t('board.first')} title={t('board.first')}>
        <IconFirst />
      </button>
      <button type="button" className="nav__btn" onClick={() => s.step(-1)} disabled={atStart} aria-label={t('board.prev')} title={t('board.prev')}>
        <IconPrev />
      </button>
      <button type="button" className="nav__btn" onClick={() => s.step(1)} disabled={atEnd} aria-label={t('board.next')} title={t('board.next')}>
        <IconNext />
      </button>
      <button type="button" className="nav__btn" onClick={s.last} disabled={atEnd} aria-label={t('board.last')} title={t('board.last')}>
        <IconLast />
      </button>
      <button type="button" className="nav__btn nav__btn--flip" onClick={s.flip} aria-label={t('board.flip')} title={t('board.flip')}>
        <IconFlip />
      </button>
    </div>
  );
}

import { useCallback, useMemo, useState } from 'react';
import { gameEnd, inCheck, isPromotion, playFrom } from '../chess/line';
import { sideToMove } from '../chess/fen';
import { toPgn } from '../chess/pgn';
import type { PieceSymbol, Square } from '../chess/types';
import { useKeyboardNav } from '../hooks/useKeyboardNav';
import { useT, type MessageKey } from '../i18n';
import { currentFen, currentMove, useStore } from '../state/store';
import { Board } from './Board';
import { IconCopy } from './icons';
import { MoveList } from './MoveList';
import { NavControls } from './NavControls';
import { PlayerBar } from './PlayerBar';
import { PromotionDialog } from './PromotionDialog';

function useCopy(): [string | null, (key: string, text: string) => void] {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = useCallback((key: string, text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(key);
        setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
      },
      () => undefined,
    );
  }, []);
  return [copied, copy];
}

export function BoardScreen() {
  const t = useT();
  const state = useStore();
  const { game, orientation, ply, variation, varIndex } = state;
  const fen = currentFen(state);
  const move = currentMove(state);
  const [pending, setPending] = useState<{ from: Square; to: Square } | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [copied, copy] = useCopy();
  useKeyboardNav(!pending);

  const nextPly = (move?.ply ?? 0) + 1;
  const commit = useCallback(
    (from: Square, to: Square, promotion?: PieceSymbol) => {
      const record = playFrom(fen, { from, to, promotion }, nextPly);
      if (record) useStore.getState().play(record);
      else setResetKey((k) => k + 1);
    },
    [fen, nextPly],
  );

  const onMove = useCallback(
    (from: Square, to: Square) => {
      if (isPromotion(fen, from, to)) setPending({ from, to });
      else commit(from, to);
    },
    [fen, commit],
  );

  const lastMove = useMemo<[Square, Square] | undefined>(() => (move ? [move.from, move.to] : undefined), [move]);
  if (!game) return null;

  const turn = sideToMove(fen);
  const end = gameEnd(fen);
  const top = orientation === 'white' ? 'b' : 'w';
  const bottom = top === 'w' ? 'b' : 'w';
  // Los relojes siguen la línea principal; en una variante quedan en el punto de partida.
  const clockPly = variation && varIndex > 0 ? variation.fromPly : ply;
  const isPosition = game.source === 'fen';
  const title = [game.headers.Event, game.headers.Date?.replace(/\.\?\?/g, '')].filter((x) => x && x !== '?').join(' · ');

  return (
    <div className="board-screen">
      <section className="board-col" aria-label={t('app.name')}>
        {!isPosition && <PlayerBar game={game} color={top} ply={clockPly} toMove={turn === top} />}
        <div className="board-frame">
          <Board
            fen={fen}
            orientation={orientation}
            lastMove={lastMove}
            check={inCheck(fen)}
            interactive={!end}
            onMove={onMove}
            resetKey={resetKey}
          />
          {pending && (
            <PromotionDialog
              color={turn === 'w' ? 'white' : 'black'}
              onChoose={(p) => {
                commit(pending.from, pending.to, p);
                setPending(null);
              }}
              onCancel={() => {
                setPending(null);
                setResetKey((k) => k + 1);
              }}
            />
          )}
        </div>
        {!isPosition && <PlayerBar game={game} color={bottom} ply={clockPly} toMove={turn === bottom} />}
        <NavControls />
      </section>

      <aside className="panel">
        <header className="panel__head">
          {isPosition ? (
            <>
              <h2 className="panel__title">{t('board.position')}</h2>
              <p className="panel__sub">{t('board.positionHint')}</p>
            </>
          ) : (
            <>
              <h2 className="panel__title">
                {(game.white.name || t('board.white')) + ' – ' + (game.black.name || t('board.black'))}
              </h2>
              <p className="panel__sub">
                {title && <span>{title} · </span>}
                <span>{t(`result.${game.result}` as MessageKey)}</span>
              </p>
            </>
          )}
        </header>

        <div className="status" aria-live="polite">
          {end ? <strong>{t(`end.${end}` as MessageKey)}</strong> : <span>{t(`board.toMove.${turn}` as MessageKey)}</span>}
          {variation && varIndex > 0 && (
            <button type="button" className="btn btn--small" onClick={state.exitVariation}>
              {t('board.backToGame')}
            </button>
          )}
        </div>

        <MoveList />

        <div className="panel__tools">
          <button type="button" className="btn btn--ghost btn--small" onClick={() => copy('fen', fen)}>
            <IconCopy /> {copied === 'fen' ? t('board.copied') : t('board.copyFen')}
          </button>
          <button type="button" className="btn btn--ghost btn--small" onClick={() => copy('pgn', toPgn(game))}>
            <IconCopy /> {copied === 'pgn' ? t('board.copied') : t('board.copyPgn')}
          </button>
        </div>
        <p className="panel__hint">{t('board.keys')}</p>
      </aside>
    </div>
  );
}

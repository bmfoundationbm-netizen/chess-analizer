import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { positionScore } from '../analysis/classify';
import { canRetry, judgeFromLines, judgeFromScore, type RetryVerdict } from '../analysis/retry';
import { terminalEval } from '../engine/analyzer';
import { getEngine } from '../engine/service';
import { gameEnd, inCheck, isPromotion, playFrom } from '../chess/line';
import { sideToMove } from '../chess/fen';
import { toPgn } from '../chess/pgn';
import type { MoveRecord, PieceSymbol, Square } from '../chess/types';
import { useKeyboardNav } from '../hooks/useKeyboardNav';
import { useT, type MessageKey } from '../i18n';
import { useAnalysis, useLive } from '../state/analysis';
import { useSettings } from '../state/settings';
import { playSound, soundFor } from '../sound/sound';
import { currentFen, currentMove, useStore } from '../state/store';
import { AnalysisControls } from './AnalysisControls';
import { Board } from './Board';
import { classBadgeSvg } from './ClassIcon';
import { EngineLines } from './EngineLines';
import { EvalBar } from './EvalBar';
import { EvalGraph } from './EvalGraph';
import { IconCopy } from './icons';
import { MoveFeedback } from './MoveFeedback';
import { MoveList } from './MoveList';
import { NavControls } from './NavControls';
import { PlayerBar } from './PlayerBar';
import { PromotionDialog } from './PromotionDialog';
import { ReviewSummary } from './ReviewSummary';
import { RetryPanel, type RetryState } from './RetryPanel';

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

const NO_ARROW_CLASSES = new Set(['best', 'brilliant', 'great', 'book']);

export function BoardScreen() {
  const t = useT();
  const state = useStore();
  const { game, orientation, ply, variation, varIndex } = state;
  const fen = currentFen(state);
  const move = currentMove(state);
  const [pending, setPending] = useState<{ from: Square; to: Square } | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [tab, setTab] = useState<'moves' | 'summary'>('moves');
  const [copied, copy] = useCopy();
  const arrows = useSettings((s) => s.arrows);
  const panelRef = useRef<HTMLElement>(null);
  const [retry, setRetry] = useState<RetryState | null>(null);
  const retryRef = useRef(retry);
  retryRef.current = retry;
  useKeyboardNav(!pending);

  const analysis = useAnalysis();
  const live = useLive();
  const isPosition = game?.source === 'fen';
  const inVariation = variation !== null && varIndex > 0;

  // Vincular el análisis a la partida abierta (y traer lo que haya en el caché).
  const gameId = game?.id;
  useEffect(() => {
    const g = useStore.getState().game;
    if (g) void useAnalysis.getState().attach(g);
  }, [gameId]);

  // Al terminar el análisis se muestra el resumen.
  useEffect(() => {
    if (analysis.status === 'done' && analysis.review?.complete) setTab('summary');
  }, [analysis.status, analysis.review?.complete]);

  const attached = analysis.game?.id === game?.id && !isPosition;
  const evals = attached ? analysis.evals : [];
  const review = attached ? analysis.review : null;
  const posEval = !inVariation ? evals[ply] : undefined;
  const moveReview = !inVariation && ply > 0 ? review?.moves[ply - 1] ?? null : null;

  // «Reintentar jugada»: si la persona se va de la posición, se cancela.
  useEffect(() => {
    if (retry && (inVariation || ply !== retry.ply - 1)) setRetry(null);
  }, [ply, inVariation, retry]);
  const retryReview = retry ? review?.moves[retry.ply - 1] ?? null : null;
  const retryMove = retry && game ? game.moves[retry.ply - 1] : null;

  const startRetry = useCallback((target: number) => {
    const s = useStore.getState();
    s.exitVariation();
    s.goTo(target - 1);
    setRetry({ ply: target, result: 'waiting', tries: 0, solution: false });
    setTab('moves');
  }, []);

  const tryRetry = useCallback(
    async (record: MoveRecord) => {
      const r = retryRef.current;
      const g = useStore.getState().game;
      const rv = r ? useAnalysis.getState().review?.moves[r.ply - 1] : null;
      const before = r ? useAnalysis.getState().evals[r.ply - 1] : undefined;
      if (!r || !g || !rv || !before) return;
      const played = g.moves[r.ply - 1];
      const tries = r.tries + 1;
      let verdict: RetryVerdict = judgeFromLines(record.uci, played.uci, rv, before);
      if (verdict === 'unknown') {
        setRetry({ ...r, result: 'checking', tried: record.san, triedUci: record.uci, tries });
        try {
          const depth = Math.min(14, useAnalysis.getState().depth);
          const evaluation = terminalEval(record.fenAfter) ?? (await getEngine().analyze(record.fenAfter, { depth, multiPv: 1 }));
          const score = positionScore(evaluation);
          verdict = score ? judgeFromScore(score, rv) : 'wrong';
        } catch {
          setRetry((cur) => (cur && cur.ply === r.ply ? { ...cur, result: 'waiting' } : cur));
          return;
        }
      }
      setRetry((cur) => (cur && cur.ply === r.ply ? { ...cur, result: verdict, tried: record.san, triedUci: record.uci, tries } : cur));
    },
    [],
  );

  // Motor en vivo: posición suelta, variantes, o jugadas todavía sin analizar (nunca durante un reintento).
  const liveActive = !!game && !retry && (isPosition || inVariation || (analysis.status !== 'running' && !posEval));
  useEffect(() => {
    useLive.getState().request(liveActive ? fen : null);
  }, [fen, liveActive]);
  const liveLines = live.fen === fen ? live.lines : [];

  const nextPly = (move?.ply ?? 0) + 1;
  const commit = useCallback(
    (from: Square, to: Square, promotion?: PieceSymbol) => {
      const record = playFrom(fen, { from, to, promotion }, nextPly);
      if (record && retryRef.current) {
        // En un reintento la jugada no se agrega a la partida: se juzga y se deshace.
        setResetKey((k) => k + 1);
        void tryRetry(record);
        return;
      }
      if (record) useStore.getState().play(record);
      else setResetKey((k) => k + 1);
    },
    [fen, nextPly, tryRetry],
  );

  const onMove = useCallback(
    (from: Square, to: Square) => {
      if (isPromotion(fen, from, to)) setPending({ from, to });
      else commit(from, to);
    },
    [fen, commit],
  );

  const playUci = useCallback(
    (uci: string) => commit(uci.slice(0, 2) as Square, uci.slice(2, 4) as Square, (uci[4] as PieceSymbol) || undefined),
    [commit],
  );

  // Desde el resumen: ir a la jugada y mostrar su comentario.
  const selectFromSummary = useCallback((target: number) => {
    useStore.getState().goTo(target);
    setTab('moves');
    const panel = panelRef.current;
    if (panel && panel.scrollHeight > panel.clientHeight) panel.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Sonido al avanzar de a una jugada (o al jugar), no al saltar ni al retroceder.
  const prevMove = useRef(move);
  useEffect(() => {
    const prev = prevMove.current;
    prevMove.current = move;
    if (!move || !useSettings.getState().sound) return;
    const forward = prev ? move.ply === prev.ply + 1 && move.fenBefore === prev.fenAfter : move.ply === 1;
    if (forward) playSound(soundFor(move));
  }, [move]);

  const lastMove = useMemo<[Square, Square] | undefined>(() => (move ? [move.from, move.to] : undefined), [move]);

  const shapes = useMemo<DrawShape[]>(() => {
    const out: DrawShape[] = [];
    const arrow = (uci: string | undefined, brush: string): void => {
      if (uci) out.push({ orig: uci.slice(0, 2) as Key, dest: uci.slice(2, 4) as Key, brush });
    };
    if (retry) {
      // Sin pistas: solo la jugada probada si estuvo bien, o la solución si se pidió.
      if (retry.triedUci && (retry.result === 'ok' || retry.result === 'good')) arrow(retry.triedUci, 'engine');
      if (retry.solution) arrow(retryReview?.bestUci, 'best');
      return out;
    }
    if (arrows) {
      if (moveReview && move && !NO_ARROW_CLASSES.has(moveReview.classification) && moveReview.bestUci !== move.uci) {
        arrow(moveReview.bestUci, 'best');
      }
      if (posEval?.lines[0]) arrow(posEval.lines[0].pv[0], 'engine');
      else if (liveLines.length) {
        arrow(liveLines[0].pv[0], 'engine');
        liveLines.slice(1, 3).forEach((l) => arrow(l.pv[0], 'engine2'));
      }
    }
    if (moveReview && move) out.push({ orig: move.to as Key, customSvg: { html: classBadgeSvg(moveReview.classification) } });
    return out;
  }, [arrows, moveReview, move, posEval, liveLines, retry, retryReview]);

  if (!game) return null;

  const turn = sideToMove(fen);
  const end = gameEnd(fen);
  const top = orientation === 'white' ? 'b' : 'w';
  const bottom = top === 'w' ? 'b' : 'w';
  // Los relojes siguen la línea principal; en una variante quedan en el punto de partida.
  const clockPly = inVariation ? variation!.fromPly : ply;
  const title = [game.headers.Event, game.headers.Date?.replace(/\.\?\?/g, '')].filter((x) => x && x !== '?').join(' · ');

  const barScore = posEval ? positionScore(posEval) : retry ? null : liveLines[0]?.score ?? null;
  const barResult = end === 'checkmate' ? (turn === 'w' ? '0-1' : '1-0') : end ? '½-½' : undefined;
  const hasReview = !!review && review.moves.some(Boolean);

  const engineBox = liveActive && (
    <EngineLines
      fen={fen}
      lines={liveLines}
      depth={live.fen === fen ? live.depth : 0}
      running={live.running && live.fen === fen}
      idleText={end ? t('live.idle') : analysis.status === 'running' ? t('live.busy') : undefined}
      onPlay={playUci}
    />
  );

  const moveList = (
    <>
      <div className="status" aria-live="polite">
        {end ? <strong>{t(`end.${end}` as MessageKey)}</strong> : <span>{t(`board.toMove.${turn}` as MessageKey)}</span>}
        {inVariation && (
          <button type="button" className="btn btn--small" onClick={state.exitVariation}>
            {t('board.backToGame')}
          </button>
        )}
      </div>
      <MoveList review={review} />
    </>
  );

  return (
    <div className="board-screen">
      <section className="board-col" aria-label={t('app.name')}>
        {!isPosition && <PlayerBar game={game} color={top} ply={clockPly} toMove={turn === top} />}
        <div className="board-row">
          <EvalBar score={barScore} orientation={orientation} result={barResult} />
          <div className="board-frame">
            <Board
              fen={fen}
              orientation={orientation}
              lastMove={lastMove}
              check={inCheck(fen)}
              interactive={!end}
              onMove={onMove}
              shapes={shapes}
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
        </div>
        {!isPosition && <PlayerBar game={game} color={bottom} ply={clockPly} toMove={turn === bottom} />}
        <NavControls />
      </section>

      <aside className="panel" ref={panelRef}>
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
                {analysis.opening?.name && attached && (
                  <span>
                    {' '}
                    · {analysis.opening.eco} {analysis.opening.name}
                  </span>
                )}
              </p>
            </>
          )}
        </header>

        {!isPosition && game.moves.length > 0 && <AnalysisControls />}

        {retry && retryMove && retryReview ? (
          <RetryPanel
            move={retryMove}
            review={retryReview}
            state={retry}
            onSolution={() => setRetry((r) => (r ? { ...r, solution: true } : r))}
            onExit={() => setRetry(null)}
          />
        ) : moveReview && move ? (
          <MoveFeedback
            move={move}
            review={moveReview}
            opening={analysis.opening}
            onRetry={analysis.status === 'done' && canRetry(moveReview) ? () => startRetry(move.ply) : undefined}
          />
        ) : (
          engineBox
        )}

        {!isPosition && evals.length > 1 && (
          <EvalGraph evals={evals} review={review} total={game.moves.length + 1} ply={inVariation ? variation!.fromPly : ply} onSelect={state.goTo} />
        )}

        {hasReview ? (
          <>
            <div className="tabs tabs--small" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'moves'} className={'tabs__tab' + (tab === 'moves' ? ' is-active' : '')} onClick={() => setTab('moves')}>
                {t('summary.movesTab')}
              </button>
              <button type="button" role="tab" aria-selected={tab === 'summary'} className={'tabs__tab' + (tab === 'summary' ? ' is-active' : '')} onClick={() => setTab('summary')}>
                {t('summary.tab')}
              </button>
            </div>
            {tab === 'moves' ? moveList : <ReviewSummary game={game} review={review!} opening={analysis.opening} onSelect={selectFromSummary} />}
          </>
        ) : (
          moveList
        )}

        <div className="panel__tools">
          <label className="toggle">
            <input type="checkbox" checked={arrows} onChange={(e) => useSettings.getState().set({ arrows: e.target.checked })} />
            <span>{t('board.arrows')}</span>
          </label>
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

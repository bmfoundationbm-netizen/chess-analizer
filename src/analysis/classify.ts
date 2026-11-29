import { Chess } from 'chess.js';
import type { MoveRecord } from '../chess/types';
import type { EngineLine, PositionEval } from '../engine/types';
import { moveAccuracy } from './accuracy';
import { DEFAULT_CONFIG, type AnalysisConfig, type Classification } from './config';
import { detectSacrifice } from './material';
import { scoreToCp, winPercentFor, winPercentFromCp, type Score } from './winPercent';

/** Evaluación de una posición desde las blancas (las terminales se resuelven sin motor). */
export function positionScore(evaluation: PositionEval): Score | null {
  if (evaluation.terminal === 'checkmate') {
    // Mueve el que recibió mate: gana el otro.
    const mated = evaluation.fen.split(' ')[1];
    return { mate: mated === 'w' ? -1 : 1 };
  }
  if (evaluation.terminal) return { cp: 0 };
  return evaluation.lines[0]?.score ?? null;
}

export interface MoveReview {
  ply: number;
  color: 'w' | 'b';
  classification: Classification;
  /** Win% (de quien mueve) con la mejor jugada. */
  winBest: number;
  /** Win% (de quien mueve) después de la jugada hecha. */
  winPlayed: number;
  /** Pérdida de win% frente a la mejor jugada (≥ 0). */
  loss: number;
  /** Precisión de la jugada al estilo Lichess (0–100). */
  accuracy: number;
  /** Mejor jugada según el motor (UCI) y su línea. */
  bestUci?: string;
  bestPv?: string[];
  bestScore?: Score;
  /** Evaluación (desde las blancas) después de la jugada. */
  scoreAfter: Score | null;
  /** Detalle para explicar «Genial» y «Brillante». */
  note?: 'onlyMove' | 'outcomeChange' | 'sacrifice';
}

export interface ClassifyInput {
  move: MoveRecord;
  before: PositionEval;
  after: PositionEval;
  /** La jugada anterior (del rival), para descartar recapturas obvias. */
  previous?: MoveRecord;
  isBook: boolean;
}

type Bucket = 0 | 1 | 2;
function outcomeBucket(win: number, cfg: AnalysisConfig): Bucket {
  if (win < cfg.great.losingBelow) return 0;
  if (win > cfg.great.winningAbove) return 2;
  return 1;
}

function baseClassification(loss: number, isBest: boolean, cfg: AnalysisConfig): Classification {
  const t = cfg.thresholds;
  if (isBest) return 'best';
  if (loss <= t.excellent) return 'excellent';
  if (loss <= t.good) return 'good';
  if (loss <= t.inaccuracy) return 'inaccuracy';
  if (loss <= t.mistake) return 'mistake';
  return 'blunder';
}

/** Clasifica una jugada comparándola con lo que proponía el motor. */
export function classifyMove(input: ClassifyInput, cfg: AnalysisConfig = DEFAULT_CONFIG): MoveReview {
  const { move, before, after, previous, isBook } = input;
  const mover = move.color;
  const mateValue = cfg.winPercent.mateWinPercent;
  const lines = before.lines;
  const best: EngineLine | undefined = lines[0];

  // Lo que vale la jugada hecha: si el motor la tenía entre sus líneas usamos esa
  // evaluación (misma búsqueda, más coherente); si no, la de la posición siguiente.
  const playedLine = lines.find((l) => l.pv[0] === move.uci);
  const scoreAfter = positionScore(after);
  const playedScore: Score | null = playedLine?.score ?? scoreAfter;

  const winBest = best ? winPercentFor(best.score, mover, mateValue) : 50;
  const winPlayed = playedScore ? winPercentFor(playedScore, mover, mateValue) : winBest;
  const isBestMove = best?.pv[0] === move.uci;
  const rawLoss = winBest - winPlayed;
  const loss = isBestMove ? 0 : Math.max(0, rawLoss);
  const isBest = isBestMove || rawLoss <= cfg.thresholds.best;

  // Precisión: igual que Lichess, con las evaluaciones de las posiciones (mate = ±1000 cp).
  const beforeScore = positionScore(before);
  let accuracy = 100;
  if (beforeScore && scoreAfter) {
    const wb = winPercentFromCp(scoreToCp(beforeScore));
    const wa = winPercentFromCp(scoreToCp(scoreAfter));
    accuracy = mover === 'w' ? moveAccuracy(wb, wa, cfg.accuracy.uncertaintyBonus) : moveAccuracy(100 - wb, 100 - wa, cfg.accuracy.uncertaintyBonus);
  }

  const review: MoveReview = {
    ply: move.ply,
    color: mover,
    classification: baseClassification(loss, isBest, cfg),
    winBest,
    winPlayed,
    loss,
    accuracy,
    bestUci: best?.pv[0],
    bestPv: best?.pv,
    bestScore: best?.score,
    scoreAfter,
  };

  if (isBook) {
    review.classification = 'book';
    return review;
  }

  const legalCount = new Chess(move.fenBefore).moves().length;
  if (legalCount < 2) return review; // jugada forzada: no hay nada que elegir

  // Las alternativas a la jugada hecha.
  const others = lines.filter((l) => l.pv[0] !== move.uci).map((l) => winPercentFor(l.score, mover, mateValue));
  const bestOther = others.length ? Math.max(...others) : null;

  // Brillante: sacrificio real, sin estar ya ganado ni quedar perdido.
  if (loss <= cfg.brilliant.maxLoss && bestOther !== null) {
    const alreadyWon = bestOther >= cfg.brilliant.maxWinWithoutIt;
    const lostAfter = winPlayed < cfg.brilliant.minWinAfter;
    if (!alreadyWon && !lostAfter) {
      const replyPv = after.lines[0]?.pv ?? [];
      if (detectSacrifice(move, replyPv, cfg).isSacrifice) {
        review.classification = 'brilliant';
        review.note = 'sacrifice';
        return review;
      }
    }
  }

  // Genial: la única buena, o la que cambia el resultado esperado.
  if (review.classification === 'best' && bestOther !== null && legalCount >= 3) {
    const gap = winPlayed - bestOther;
    const obviousRecapture = !!previous?.captured && previous.to === move.to && !!move.captured;
    // Dar mate en una no cuenta como «Genial»: es la mejor, sin más.
    const deliversMate = after.terminal === 'checkmate';
    // «Única buena»: la alternativa pierde mucho y además ya no deja la posición ganada.
    const onlyMove = gap >= cfg.great.onlyMoveGap && bestOther <= cfg.great.winningAbove;
    const outcomeChange =
      gap >= cfg.great.outcomeChangeMinGap && outcomeBucket(bestOther, cfg) < outcomeBucket(winPlayed, cfg);
    if (!obviousRecapture && !deliversMate && winPlayed >= cfg.great.minWinAfter && (onlyMove || outcomeChange)) {
      review.classification = 'great';
      review.note = outcomeChange ? 'outcomeChange' : 'onlyMove';
    }
  }

  return review;
}

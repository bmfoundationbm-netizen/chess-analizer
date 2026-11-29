import type { GameRecord } from '../chess/types';
import type { PositionEval } from '../engine/types';
import { gameAccuracy, type GameAccuracy } from './accuracy';
import { classifyMove, positionScore, type MoveReview } from './classify';
import { CLASSIFICATIONS, DEFAULT_CONFIG, type AnalysisConfig, type Classification } from './config';
import { scoreToCp } from './winPercent';

export type ClassCounts = Record<Classification, number>;

export interface GameReview {
  /** Una entrada por jugada (índice = ply − 1); null si todavía faltan sus evaluaciones. */
  moves: (MoveReview | null)[];
  accuracy: GameAccuracy | null;
  counts: { w: ClassCounts; b: ClassCounts };
  /** Plies de las jugadas que vale la pena mirar: errores, errores graves, geniales y brillantes. */
  critical: number[];
  complete: boolean;
}

export function emptyCounts(): ClassCounts {
  return Object.fromEntries(CLASSIFICATIONS.map((c) => [c, 0])) as ClassCounts;
}

const CRITICAL: Classification[] = ['brilliant', 'great', 'mistake', 'blunder'];

/**
 * Arma la revisión con las evaluaciones que haya hasta el momento: sirve para
 * ir mostrando resultados mientras el análisis avanza.
 *
 * @param evals evaluación de cada posición (índice = ply, 0 = inicial)
 * @param bookPlies cuántas jugadas iniciales son de libro
 */
export function buildReview(
  game: GameRecord,
  evals: (PositionEval | undefined)[],
  bookPlies = 0,
  config: AnalysisConfig = DEFAULT_CONFIG,
): GameReview {
  const counts = { w: emptyCounts(), b: emptyCounts() };
  const critical: number[] = [];
  const moves = game.moves.map((move, i) => {
    const before = evals[i];
    const after = evals[i + 1];
    if (!before || !after) return null;
    const review = classifyMove(
      { move, before, after, previous: game.moves[i - 1], isBook: move.ply <= bookPlies },
      config,
    );
    counts[move.color][review.classification]++;
    if (CRITICAL.includes(review.classification)) critical.push(move.ply);
    return review;
  });

  const complete = evals.length >= game.moves.length + 1 && evals.slice(0, game.moves.length + 1).every(Boolean);
  const cps = Array.from({ length: game.moves.length + 1 }, (_, i) => {
    const e = evals[i];
    const score = e ? positionScore(e) : null;
    return score ? scoreToCp(score, config.winPercent.cpCeiling) : null;
  });
  const startColor = game.startFen.split(' ')[1] === 'b' ? 'b' : 'w';
  const accuracy = game.moves.length >= 2 ? gameAccuracy(startColor, cps, config.accuracy.uncertaintyBonus) : null;

  return { moves, accuracy, counts, critical, complete };
}

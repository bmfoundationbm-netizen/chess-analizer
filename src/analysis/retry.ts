import type { PositionEval } from '../engine/types';
import type { MoveReview } from './classify';
import { DEFAULT_CONFIG, type AnalysisConfig } from './config';
import { winPercentFor, type Score } from './winPercent';

/**
 * «Reintentar jugada»: la persona vuelve a la posición de un error y prueba
 * otra cosa. Resultado de cada intento:
 * - ok: es la mejor jugada del motor.
 * - good: no es la mejor, pero pierde poco (≤ umbral de «Buena»).
 * - wrong: no mejora la posición.
 * - same: repitió la jugada de la partida.
 * - unknown: no estaba entre las líneas calculadas; hay que preguntarle al motor.
 */
export type RetryVerdict = 'ok' | 'good' | 'wrong' | 'same' | 'unknown';

export function judgeFromLines(
  uci: string,
  playedUci: string,
  review: MoveReview,
  before: PositionEval,
  config: AnalysisConfig = DEFAULT_CONFIG,
): RetryVerdict {
  if (uci === playedUci) return 'same';
  if (uci === review.bestUci) return 'ok';
  const line = before.lines.find((l) => l.pv[0] === uci);
  if (!line) return 'unknown';
  return verdictForWin(winPercentFor(line.score, review.color, config.winPercent.mateWinPercent), review, config);
}

/** Con la evaluación (desde las blancas) de la posición después del intento. */
export function judgeFromScore(scoreAfter: Score, review: MoveReview, config: AnalysisConfig = DEFAULT_CONFIG): RetryVerdict {
  return verdictForWin(winPercentFor(scoreAfter, review.color, config.winPercent.mateWinPercent), review, config);
}

function verdictForWin(win: number, review: MoveReview, config: AnalysisConfig): RetryVerdict {
  const loss = review.winBest - win;
  if (loss <= config.thresholds.best) return 'ok';
  if (loss <= config.thresholds.good) return 'good';
  return 'wrong';
}

/** Solo se ofrece reintentar las jugadas que perdieron algo de verdad. */
export function canRetry(review: MoveReview | null | undefined): boolean {
  return !!review && ['inaccuracy', 'mistake', 'blunder'].includes(review.classification) && !!review.bestUci;
}

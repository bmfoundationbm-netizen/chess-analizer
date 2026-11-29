import { DEFAULT_CONFIG } from './config';

/**
 * Evaluación desde el punto de vista de las blancas. `mate` positivo: las
 * blancas dan mate en N; negativo: las negras. En una posición de mate ya
 * dado se usa ±1 (el ganador) y la posición se marca como terminal aparte.
 */
export type Score = { cp: number; mate?: undefined } | { mate: number; cp?: undefined };

const { multiplier, cpCeiling, mateWinPercent } = DEFAULT_CONFIG.winPercent;

/** Win% de las blancas según los centipeones (curva de Lichess, cp limitado a ±1000). */
export function winPercentFromCp(cp: number, ceiling = cpCeiling): number {
  const c = Math.max(-ceiling, Math.min(ceiling, cp));
  const chances = 2 / (1 + Math.exp(multiplier * c)) - 1;
  return 50 + 50 * Math.max(-1, Math.min(1, chances));
}

/** Centipeones «forzados» como hace Lichess: el mate cuenta como ±1000. */
export function scoreToCp(score: Score, ceiling = cpCeiling): number {
  if (score.mate !== undefined) return score.mate > 0 ? ceiling : -ceiling;
  return Math.max(-ceiling, Math.min(ceiling, score.cp));
}

/**
 * Win% de las blancas para clasificar jugadas. El mate se trata como extremo
 * (100 o 0) en vez de ±1000 cp, así perder un mate forzado cuenta.
 */
export function winPercent(score: Score, mateValue = mateWinPercent): number {
  if (score.mate !== undefined) return score.mate > 0 ? mateValue : 100 - mateValue;
  return winPercentFromCp(score.cp);
}

/** Win% desde el punto de vista de un color. */
export function winPercentFor(score: Score, color: 'w' | 'b', mateValue = mateWinPercent): number {
  const white = winPercent(score, mateValue);
  return color === 'w' ? white : 100 - white;
}

/** Texto corto de una evaluación: «+1.2», «−0.5», «M3», «−M2». */
export function formatScore(score: Score): string {
  if (score.mate !== undefined) {
    const n = Math.abs(score.mate);
    return score.mate > 0 ? `M${n}` : `−M${n}`;
  }
  const pawns = score.cp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return (pawns > 0 ? '+' : '−') + Math.abs(pawns).toFixed(Math.abs(pawns) >= 10 ? 0 : 1);
}

/** Pasa una evaluación del punto de vista de quien mueve al de las blancas. */
export function toWhitePov(score: Score, sideToMove: 'w' | 'b'): Score {
  if (sideToMove === 'w') return score;
  return score.mate !== undefined ? { mate: -score.mate } : { cp: -score.cp };
}

import { DEFAULT_CONFIG, type AnalysisConfig } from './config';

/**
 * Rating aproximado según la precisión de la partida (interpolación lineal en
 * la tabla del config). Devuelve null si hay pocas jugadas para estimar.
 * Es una estimación gruesa: una sola partida dice poco del nivel real.
 */
export function estimateRating(accuracy: number, ownMoves: number, config: AnalysisConfig = DEFAULT_CONFIG): number | null {
  const { table, minMoves } = config.ratingEstimate;
  if (ownMoves < minMoves || !Number.isFinite(accuracy) || table.length === 0) return null;
  if (accuracy <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [a1, e1] = table[i];
    if (accuracy <= a1) {
      const [a0, e0] = table[i - 1];
      const elo = e0 + ((accuracy - a0) / (a1 - a0)) * (e1 - e0);
      return Math.round(elo / 25) * 25;
    }
  }
  return table[table.length - 1][1];
}

import type { Score } from '../analysis/winPercent';

/** Una línea del motor (MultiPV), con la evaluación desde las blancas. */
export interface EngineLine {
  multipv: number;
  depth: number;
  score: Score;
  /** Jugadas en UCI, empezando por la que se recomienda. */
  pv: string[];
}

export type Terminal = 'checkmate' | 'stalemate' | 'insufficient' | 'fiftyMoves';

/** Resultado del análisis de una posición. */
export interface PositionEval {
  fen: string;
  depth: number;
  /** Ordenadas de mejor a peor. Vacío si la posición es terminal. */
  lines: EngineLine[];
  terminal?: Terminal;
}

export interface AnalyzeOptions {
  depth: number;
  multiPv: number;
  /** Tope de tiempo en ms (0 o ausente: sin tope). */
  movetime?: number;
}

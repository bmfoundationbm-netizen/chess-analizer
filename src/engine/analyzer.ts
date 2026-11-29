import { Chess } from 'chess.js';
import { gameEnd } from '../chess/line';
import type { GameRecord } from '../chess/types';
import type { EvalCache } from './cache';
import type { Engine } from './engine';
import type { PositionEval } from './types';

/** Evaluación de una posición terminal, sin preguntarle al motor. */
export function terminalEval(fen: string): PositionEval | null {
  const end = gameEnd(fen);
  if (!end) return null;
  return { fen, depth: 0, lines: [], terminal: end };
}

/** Todas las posiciones de una partida, empezando por la inicial. */
export function gamePositions(game: GameRecord): string[] {
  return [game.startFen, ...game.moves.map((m) => m.fenAfter)];
}

export interface GameAnalysisOptions {
  depth: number;
  multiPv: number;
  movetime?: number;
  /** Se llama con cada posición terminada (índice = ply). */
  onPosition: (ply: number, evaluation: PositionEval, fromCache: boolean) => void;
  signal: AbortSignal;
}

/**
 * Analiza todas las posiciones de una partida en orden. Usa el caché cuando
 * puede y guarda cada resultado nuevo. Corta si se aborta la señal.
 */
export async function analyzeGame(
  engine: Engine,
  cache: EvalCache,
  game: GameRecord,
  { depth, multiPv, movetime, onPosition, signal }: GameAnalysisOptions,
): Promise<void> {
  const fens = gamePositions(game);
  let newGameSent = false;

  for (let ply = 0; ply < fens.length; ply++) {
    if (signal.aborted) return;
    const fen = fens[ply];

    const terminal = terminalEval(fen);
    if (terminal) {
      onPosition(ply, terminal, true);
      continue;
    }

    const cached = await cache.get(fen, depth, multiPv);
    if (cached) {
      onPosition(ply, cached, true);
      continue;
    }

    if (!newGameSent) {
      await engine.newGame();
      newGameSent = true;
    }
    const onAbort = () => engine.stop();
    signal.addEventListener('abort', onAbort, { once: true });
    try {
      // Con menos jugadas legales que líneas pedidas, el motor devuelve las que hay.
      const legal = new Chess(fen).moves().length;
      const result = await engine.analyze(fen, { depth, movetime, multiPv: Math.min(multiPv, Math.max(1, legal)) });
      if (signal.aborted) return;
      await cache.set(result, depth, multiPv);
      onPosition(ply, result, false);
    } finally {
      signal.removeEventListener('abort', onAbort);
    }
  }
}

import type { Color, PieceSymbol, Square } from 'chess.js';

export type { Color, PieceSymbol, Square };

export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*';

export type GameSource = 'pgn' | 'fen' | 'chesscom' | 'lichess';

/** Una jugada ya validada, con las posiciones antes y después. */
export interface MoveRecord {
  /** Número de medio movimiento: 1 es la primera jugada de la partida. */
  ply: number;
  /** Número de jugada como se escribe en PGN (1. e4 e5 2. ...). */
  moveNumber: number;
  san: string;
  /** Notación UCI: e2e4, e7e8q. */
  uci: string;
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
  color: Color;
  piece: PieceSymbol;
  captured?: PieceSymbol;
  fenBefore: string;
  fenAfter: string;
  check: boolean;
  /** Segundos que le quedaban en el reloj después de mover ([%clk]). */
  clock?: number;
  /** Comentario del PGN sin las marcas [%...]. */
  comment?: string;
}

export interface PlayerInfo {
  name: string;
  rating?: number;
}

export interface GameRecord {
  /** Identificador estable: sirve de clave para el caché del análisis. */
  id: string;
  source: GameSource;
  headers: Record<string, string>;
  white: PlayerInfo;
  black: PlayerInfo;
  result: GameResult;
  startFen: string;
  moves: MoveRecord[];
}

/** Resumen liviano de una partida dentro de un PGN con varias. */
export interface GameSummary {
  index: number;
  white: string;
  black: string;
  whiteElo?: string;
  blackElo?: string;
  result: string;
  date?: string;
  event?: string;
  /** Cantidad aproximada de jugadas completas (según el último número de jugada). */
  moveCount: number;
  raw: string;
}

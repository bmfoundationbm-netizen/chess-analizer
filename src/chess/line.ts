import { Chess, type Move } from 'chess.js';
import type { MoveRecord, PieceSymbol, Square } from './types';

/** Convierte una jugada de chess.js en nuestro registro. `ply` es el número de medio movimiento. */
export function toMoveRecord(move: Move, ply: number): MoveRecord {
  const moveNumber = Number(move.before.split(' ')[5]) || Math.ceil(ply / 2);
  return {
    ply,
    moveNumber,
    san: move.san,
    uci: move.from + move.to + (move.promotion ?? ''),
    from: move.from,
    to: move.to,
    promotion: move.promotion,
    color: move.color,
    piece: move.piece,
    captured: move.captured,
    fenBefore: move.before,
    fenAfter: move.after,
    check: move.san.includes('+') || move.san.includes('#'),
  };
}

/** Intenta jugar una jugada desde un FEN. Devuelve null si es ilegal. */
export function playFrom(
  fen: string,
  move: { from: Square; to: Square; promotion?: PieceSymbol } | string,
  ply: number,
): MoveRecord | null {
  const chess = new Chess(fen);
  try {
    const played = chess.move(move);
    return toMoveRecord(played, ply);
  } catch {
    return null;
  }
}

/** Juega una lista de jugadas en UCI desde un FEN (para mostrar las líneas del motor). */
export function playUciLine(fen: string, uciMoves: string[], firstPly = 1): MoveRecord[] {
  const chess = new Chess(fen);
  const out: MoveRecord[] = [];
  for (let i = 0; i < uciMoves.length; i++) {
    const uci = uciMoves[i];
    try {
      const played = chess.move({
        from: uci.slice(0, 2) as Square,
        to: uci.slice(2, 4) as Square,
        promotion: (uci[4] as PieceSymbol | undefined) ?? undefined,
      });
      out.push(toMoveRecord(played, firstPly + i));
    } catch {
      break;
    }
  }
  return out;
}

/** Casillas de destino legales por casilla de origen, como las pide chessground. */
export function legalDests(fen: string): Map<Square, Square[]> {
  const chess = new Chess(fen);
  const dests = new Map<Square, Square[]>();
  for (const m of chess.moves({ verbose: true })) {
    const list = dests.get(m.from);
    if (list) list.push(m.to);
    else dests.set(m.from, [m.to]);
  }
  return dests;
}

/** ¿Mover de `from` a `to` es una coronación? */
export function isPromotion(fen: string, from: Square, to: Square): boolean {
  const chess = new Chess(fen);
  const piece = chess.get(from);
  if (!piece || piece.type !== 'p') return false;
  return (piece.color === 'w' && to[1] === '8') || (piece.color === 'b' && to[1] === '1');
}

export type GameEnd = 'checkmate' | 'stalemate' | 'insufficient' | 'fiftyMoves' | null;

export function gameEnd(fen: string): GameEnd {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) return 'checkmate';
  if (chess.isStalemate()) return 'stalemate';
  if (chess.isInsufficientMaterial()) return 'insufficient';
  if (Number(fen.split(' ')[4]) >= 100) return 'fiftyMoves';
  return null;
}

export function inCheck(fen: string): boolean {
  return new Chess(fen).inCheck();
}

/** Línea en notación algebraica con números: «12. Nf3 Nc6 13. Bb5» o «12… Nc6 13. Bb5». */
export function formatLine(fen: string, uciMoves: string[], maxPlies = 10): string {
  const moves = playUciLine(fen, uciMoves.slice(0, maxPlies));
  return moves
    .map((m, i) => {
      if (m.color === 'w') return `${m.moveNumber}. ${m.san}`;
      return i === 0 ? `${m.moveNumber}… ${m.san}` : m.san;
    })
    .join(' ');
}

/** SAN de una jugada UCI desde un FEN, o la UCI si no es legal. */
export function uciToSan(fen: string, uci: string): string {
  return playUciLine(fen, [uci])[0]?.san ?? uci;
}

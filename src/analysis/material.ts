import { Chess, type Square } from 'chess.js';
import type { MoveRecord, PieceSymbol } from '../chess/types';
import { DEFAULT_CONFIG, type AnalysisConfig } from './config';

type Values = AnalysisConfig['pieceValues'];

/** Material de `color` menos el del rival, en peones, leído del FEN. */
export function materialBalance(fen: string, color: 'w' | 'b', values: Values = DEFAULT_CONFIG.pieceValues): number {
  let balance = 0;
  for (const ch of fen.split(' ')[0]) {
    const lower = ch.toLowerCase() as PieceSymbol;
    if (!(lower in values)) continue;
    const owner = ch === lower ? 'b' : 'w';
    balance += owner === color ? values[lower] : -values[lower];
  }
  return balance;
}

/**
 * Intercambio estático en una casilla: cuánto material gana el bando que mueve
 * si empieza a capturar ahí, siempre con la pieza de menor valor y pudiendo
 * parar cuando ya no le conviene. 0 si no gana nada.
 */
export function staticExchange(fen: string, square: Square, values: Values = DEFAULT_CONFIG.pieceValues, depth = 0): number {
  if (depth > 12) return 0;
  const chess = new Chess(fen);
  const target = chess.get(square);
  if (!target) return 0;
  const captures = chess
    .moves({ verbose: true })
    .filter((m) => m.to === square && m.captured && (!m.promotion || m.promotion === 'q'));
  if (!captures.length) return 0;
  // El rey vale 0 en `values`, pero tiene que ser el último en capturar.
  const cost = (p: PieceSymbol) => (p === 'k' ? 100 : values[p]);
  captures.sort((a, b) => cost(a.piece) - cost(b.piece));
  const capture = captures[0];
  chess.move(capture);
  const gained = values[target.type] + (capture.promotion ? values.q - values.p : 0);
  return Math.max(0, gained - staticExchange(chess.fen(), square, values, depth + 1));
}

export interface SacrificeCheck {
  isSacrifice: boolean;
  /** Material neto entregado (positivo), si hubo sacrificio. */
  amount: number;
  reason?: 'line' | 'hanging';
}

/**
 * ¿La jugada entrega material de verdad?
 *
 * 1. Siguiendo la línea del motor: el rival le captura una pieza (no un
 *    peón), quien movió llega a estar `minSacrifice` peones abajo respecto de
 *    antes de mover, y después de su próxima jugada sigue al menos
 *    `minNetSacrifice` abajo (si recupera todo, fue un cambio). Así cuenta
 *    también «caballo por dos peones».
 * 2. Ofrecida: la pieza que se movió (no peón ni rey) queda colgada: el rival
 *    gana al menos `minSacrifice` capturándola y el neto (descontando lo que
 *    la jugada capturó) es al menos `minNetSacrifice`, aunque la línea del
 *    motor no la tome.
 */
export function detectSacrifice(
  move: MoveRecord,
  replyPv: string[],
  config: AnalysisConfig = DEFAULT_CONFIG,
): SacrificeCheck {
  const { minSacrifice, minNetSacrifice, lookaheadPlies } = config.brilliant;
  const values = config.pieceValues;
  const mover = move.color;
  const base = materialBalance(move.fenBefore, mover, values);

  // 1. Material a lo largo de la línea.
  const chess = new Chess(move.fenAfter);
  const deltas: number[] = [materialBalance(move.fenAfter, mover, values) - base];
  const lostPiece: boolean[] = [false];
  let pieceTaken = false;
  for (const uci of replyPv.slice(0, lookaheadPlies)) {
    let played;
    try {
      played = chess.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] as PieceSymbol | undefined });
    } catch {
      break;
    }
    if (played.color !== mover && played.captured && played.captured !== 'p') pieceTaken = true;
    deltas.push(materialBalance(chess.fen(), mover, values) - base);
    lostPiece.push(pieceTaken);
  }
  const lineEndsGame = chess.isGameOver();
  for (let i = 1; i < deltas.length; i++) {
    if (!lostPiece[i] || deltas[i] > -minSacrifice) continue;
    const next = deltas[i + 1];
    const persists = next === undefined ? lineEndsGame : next <= -minNetSacrifice;
    if (persists) return { isSacrifice: true, amount: -(next ?? deltas[i]), reason: 'line' };
  }

  // 2. Pieza ofrecida.
  if (move.piece !== 'p' && move.piece !== 'k') {
    const gain = staticExchange(move.fenAfter, move.to, values);
    // Si la jugada ya capturó algo, el sacrificio neto es lo que se pierde menos lo que se ganó.
    const net = gain - (move.captured ? values[move.captured] : 0);
    if (gain >= minSacrifice && net >= minNetSacrifice) return { isSacrifice: true, amount: net, reason: 'hanging' };
  }

  return { isSacrifice: false, amount: 0 };
}

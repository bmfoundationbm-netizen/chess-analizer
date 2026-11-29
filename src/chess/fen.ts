import { Chess, DEFAULT_POSITION, validateFen } from 'chess.js';

export const START_FEN = DEFAULT_POSITION;

export type FenError =
  | 'empty'
  | 'format'
  | 'kings'
  | 'pawnsOnBackRank'
  | 'opponentInCheck'
  | 'invalid';

export type FenResult = { ok: true; fen: string } | { ok: false; error: FenError; detail?: string };

/**
 * Valida un FEN escrito o pegado por una persona y lo devuelve normalizado.
 * Acepta FEN incompletos: solo la colocación de piezas (se asume que mueven
 * las blancas), o sin los contadores de jugadas.
 */
export function parseFenInput(input: string): FenResult {
  const text = input.trim().replace(/\s+/g, ' ');
  if (!text) return { ok: false, error: 'empty' };

  const fields = text.split(' ');
  if (fields.length > 6) return { ok: false, error: 'format' };
  const defaults = ['', 'w', '-', '-', '0', '1'];
  for (let i = fields.length; i < 6; i++) fields.push(defaults[i]);
  const fen = fields.join(' ');

  const placement = fields[0];
  const ranks = placement.split('/');
  if (ranks.length !== 8) return { ok: false, error: 'format' };

  if (/[pP]/.test(ranks[0]) || /[pP]/.test(ranks[7])) {
    return { ok: false, error: 'pawnsOnBackRank' };
  }
  const whiteKings = (placement.match(/K/g) ?? []).length;
  const blackKings = (placement.match(/k/g) ?? []).length;
  if (whiteKings !== 1 || blackKings !== 1) return { ok: false, error: 'kings' };

  const check = validateFen(fen);
  if (!check.ok) return { ok: false, error: 'invalid', detail: check.error };

  // El bando que no mueve no puede estar en jaque: sería una posición imposible.
  const flipped = [fields[0], fields[1] === 'w' ? 'b' : 'w', fields[2], '-', fields[4], fields[5]].join(' ');
  try {
    if (new Chess(flipped).inCheck()) return { ok: false, error: 'opponentInCheck' };
  } catch (e) {
    return { ok: false, error: 'invalid', detail: (e as Error).message };
  }

  return { ok: true, fen };
}

/** La parte del FEN que identifica la posición, sin los contadores de jugadas. */
export function positionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

export function sideToMove(fen: string): 'w' | 'b' {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w';
}

import { positionKey, START_FEN } from '../chess/fen';
import type { GameRecord } from '../chess/types';

export interface OpeningBook {
  names: [eco: string, name: string][];
  /** FEN sin contadores → índice del nombre, o -1 si es parte de una línea sin nombre propio. */
  positions: Record<string, number>;
}

export interface OpeningInfo {
  eco: string;
  name: string;
  /** Hasta qué ply las jugadas fueron de libro. */
  bookPlies: number;
}

let loading: Promise<OpeningBook> | null = null;

/** Carga la base de aperturas (≈ 90 kB comprimida) la primera vez que hace falta. */
export function loadOpeningBook(): Promise<OpeningBook> {
  loading ??= import('../data/openings.json').then((m) => (m.default ?? m) as unknown as OpeningBook);
  return loading;
}

/**
 * Cuántas jugadas seguidas desde el comienzo son de libro, y el nombre de la
 * apertura más específica alcanzada. Solo para partidas desde la posición inicial.
 */
export function detectOpening(game: GameRecord, book: OpeningBook): OpeningInfo | null {
  if (positionKey(game.startFen) !== positionKey(START_FEN)) return null;
  let bookPlies = 0;
  let named: [string, string] | null = null;
  for (const move of game.moves) {
    const index = book.positions[positionKey(move.fenAfter)];
    if (index === undefined) break;
    bookPlies = move.ply;
    if (index >= 0) named = book.names[index];
  }
  // Aunque la partida salga del libro, el nombre puede aparecer más adelante por transposición.
  if (!named) {
    for (const move of game.moves.slice(bookPlies, bookPlies + 10)) {
      const index = book.positions[positionKey(move.fenAfter)];
      if (index !== undefined && index >= 0) named = book.names[index];
    }
  }
  if (!named && bookPlies === 0) return null;
  return { eco: named?.[0] ?? '', name: named?.[1] ?? '', bookPlies };
}

import { describe, expect, it } from 'vitest';
import { parsePgnGame } from '../chess/pgn';
import { playFrom } from '../chess/line';
import type { EngineLine, PositionEval } from '../engine/types';
import { classifyMove } from './classify';
import { DEFAULT_CONFIG } from './config';
import { detectSacrifice, materialBalance, staticExchange } from './material';
import { buildReview } from './review';
import { detectOpening, type OpeningBook } from './openings';
import openingsJson from '../data/openings.json';
import type { Score } from './winPercent';

const line = (uci: string, score: Score, pv: string[] = [uci], multipv = 1): EngineLine => ({ multipv, depth: 18, score, pv });
const evalOf = (fen: string, ...lines: EngineLine[]): PositionEval => ({ fen, depth: 18, lines });

/** Arma la entrada de classifyMove para una jugada desde un FEN con evaluaciones inventadas. */
function setup(fen: string, san: string, beforeLines: EngineLine[], afterLines: EngineLine[]) {
  const move = playFrom(fen, san, 1)!;
  return { move, before: evalOf(fen, ...beforeLines), after: evalOf(move.fenAfter, ...afterLines), isBook: false };
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('clasificación por pérdida de win%', () => {
  // cp desde las blancas → win% de las blancas: 0→50, −20→48.2, −45→45.9, −100→40.9, −200→32.4, −600→9.9
  const cases: [number, string][] = [
    [0, 'best'],
    [-20, 'excellent'],
    [-45, 'good'],
    [-100, 'inaccuracy'],
    [-200, 'mistake'],
    [-600, 'blunder'],
  ];
  for (const [cpAfter, expected] of cases) {
    it(`${cpAfter} cp después de 0 cp → ${expected}`, () => {
      const input = setup(START, 'a3', [line('e2e4', { cp: 0 }), line('d2d4', { cp: 0 }, ['d2d4'], 2)], [line('e7e5', { cp: cpAfter })]);
      const r = classifyMove(input);
      expect(r.classification).toBe(expected);
    });
  }

  it('la mejor del motor es «Mejor» y no pierde nada', () => {
    const input = setup(START, 'e4', [line('e2e4', { cp: 30 }), line('d2d4', { cp: 28 }, ['d2d4'], 2)], [line('e7e5', { cp: 25 })]);
    const r = classifyMove(input);
    expect(r).toMatchObject({ classification: 'best', loss: 0, bestUci: 'e2e4' });
  });

  it('una jugada empatada con la mejor (dentro de la tolerancia) también es «Mejor»', () => {
    const input = setup(START, 'd4', [line('e2e4', { cp: 30 }), line('d2d4', { cp: 30 }, ['d2d4'], 2)], [line('d7d5', { cp: 30 })]);
    expect(classifyMove(input).classification).toBe('best');
  });

  it('usa la evaluación de la línea del motor si la jugada estaba entre las propuestas', () => {
    // La posición siguiente dice −300, pero la línea 2 (misma búsqueda) dice +20: manda la línea.
    const input = setup(START, 'd4', [line('e2e4', { cp: 30 }), line('d2d4', { cp: 20 }, ['d2d4'], 2)], [line('d7d5', { cp: -300 })]);
    expect(classifyMove(input).classification).toBe('excellent');
  });

  it('se mide desde quien mueve: un error de las negras', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const input = setup(fen, 'f6', [line('e7e5', { cp: 30 }), line('c7c5', { cp: 35 }, ['c7c5'], 2)], [line('d2d4', { cp: 200 })]);
    const r = classifyMove(input);
    expect(r.color).toBe('b');
    expect(r.classification).toBe('mistake');
    expect(r.loss).toBeGreaterThan(10);
  });

  it('perder un mate forzado cuenta como error grave (mate = extremo)', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
    const input = setup(fen, 'Kf1', [line('d1d8', { mate: 1 }), line('g1f1', { cp: 450 }, ['g1f1'], 2)], [line('g8f8', { cp: 450 })]);
    const r = classifyMove(input);
    expect(r.winBest).toBe(100);
    expect(r.classification).toBe('mistake');
  });

  it('el libro tiene prioridad', () => {
    const input = { ...setup(START, 'e4', [line('e2e4', { cp: 30 })], [line('e7e5', { cp: 30 })]), isBook: true };
    expect(classifyMove(input).classification).toBe('book');
  });

  it('una jugada forzada (única legal) es «Mejor» y nada más', () => {
    const fen = '7k/8/8/8/8/8/6q1/7K w - - 0 1';
    const input = setup(fen, 'Kxg2', [line('h1g2', { cp: 0 })], [line('h8g7', { cp: 0 })]);
    expect(classifyMove(input).classification).toBe('best');
  });

  it('la precisión de la jugada usa el criterio de Lichess', () => {
    const input = setup(START, 'a3', [line('e2e4', { cp: 0 }), line('d2d4', { cp: 0 }, ['d2d4'], 2)], [line('e7e5', { cp: -600 })]);
    const r = classifyMove(input);
    expect(r.accuracy).toBeGreaterThan(0);
    expect(r.accuracy).toBeLessThan(20);
  });
});

describe('Genial', () => {
  it('la única buena jugada (la segunda pierde mucho)', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    const input = setup(fen, 'Bb5', [line('f1b5', { cp: 150 }), line('f1c4', { cp: -150 }, ['f1c4'], 2)], [line('a7a6', { cp: 150 })]);
    expect(classifyMove(input)).toMatchObject({ classification: 'great', note: 'onlyMove' });
  });

  it('la que pasa de igualada a ganada', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    const input = setup(fen, 'Bb5', [line('f1b5', { cp: 250 }), line('f1c4', { cp: 0 }, ['f1c4'], 2)], [line('a7a6', { cp: 250 })]);
    expect(classifyMove(input)).toMatchObject({ classification: 'great', note: 'outcomeChange' });
  });

  it('no es genial si la segunda es casi igual', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    const input = setup(fen, 'Bb5', [line('f1b5', { cp: 40 }), line('f1c4', { cp: 30 }, ['f1c4'], 2)], [line('a7a6', { cp: 40 })]);
    expect(classifyMove(input).classification).toBe('best');
  });

  it('una recaptura obvia no es genial aunque sea la única', () => {
    // 1. e4 d5 2. exd5 Qxd5: la dama recaptura en d5.
    const g = parsePgnGame('1. e4 d5 2. exd5 Qxd5 *');
    const [, , prev, move] = g.moves;
    const r = classifyMove({
      move,
      previous: prev,
      isBook: false,
      before: evalOf(move.fenBefore, line('d8d5', { cp: 30 }), line('g8f6', { cp: 300 }, ['g8f6'], 2)),
      after: evalOf(move.fenAfter, line('b1c3', { cp: 30 })),
    });
    expect(r.classification).toBe('best');
  });
});

describe('Brillante', () => {
  it('detecta el sacrificio de dama de Morphy (16. Db8+!!) como sacrificio', () => {
    const g = parsePgnGame(
      '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0',
    );
    const qb8 = g.moves[30];
    expect(qb8.san).toBe('Qb8+');
    expect(detectSacrifice(qb8, ['d7b8', 'd1d8']).isSacrifice).toBe(true);

    // 13. Txd7: sacrificio de calidad (torre por caballo).
    const rxd7 = g.moves[24];
    expect(rxd7.san).toBe('Rxd7');
    expect(detectSacrifice(rxd7, ['d8d7', 'h1d1'])).toMatchObject({ isSacrifice: true, amount: 2 });

    // 10. Cxb5: caballo por peón.
    const nxb5 = g.moves[18];
    expect(detectSacrifice(nxb5, ['c6b5', 'c4b5', 'b8d7'])).toMatchObject({ isSacrifice: true });
  });

  it('un cambio normal no es sacrificio', () => {
    const g = parsePgnGame('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6 dxc6 *');
    const bxc6 = g.moves[6];
    expect(detectSacrifice(bxc6, ['d7c6', 'e1g1']).isSacrifice).toBe(false);
  });

  it('clasifica como brillante un sacrificio bueno sin estar ya ganado', () => {
    const g = parsePgnGame('1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 *');
    const move = g.moves[18];
    const r = classifyMove({
      move,
      previous: g.moves[17],
      isBook: false,
      before: evalOf(move.fenBefore, line('c3b5', { cp: 250 }, ['c3b5', 'c6b5']), line('c4d5', { cp: 120 }, ['c4d5'], 2)),
      after: evalOf(move.fenAfter, line('c6b5', { cp: 250 }, ['c6b5', 'c4b5', 'b8d7'])),
    });
    expect(r).toMatchObject({ classification: 'brilliant', note: 'sacrifice' });
  });

  it('no es brillante si ya estaba ganado sin el sacrificio', () => {
    const g = parsePgnGame('1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 *');
    const move = g.moves[18];
    const r = classifyMove({
      move,
      isBook: false,
      before: evalOf(move.fenBefore, line('c3b5', { cp: 900 }), line('c4d5', { cp: 800 }, ['c4d5'], 2)),
      after: evalOf(move.fenAfter, line('c6b5', { cp: 900 }, ['c6b5', 'c4b5'])),
    });
    expect(r.classification).not.toBe('brilliant');
  });

  it('material y SEE', () => {
    expect(materialBalance(START, 'w')).toBe(0);
    expect(materialBalance('4k3/8/8/8/8/8/8/3QK3 w - - 0 1', 'b')).toBe(-9);
    // Caballo en e5 atacado por un peón de d6 y defendido por el peón de d4: lo pierde igual (3 − 1).
    expect(staticExchange('4k3/8/3p4/4N3/3P4/8/8/4K3 b - - 0 1', 'e5')).toBe(2);
    // Peón defendido atacado por una torre: no conviene capturar.
    expect(staticExchange('4k3/8/4p3/3p4/8/8/8/3RK3 w - - 0 1', 'd5')).toBe(0);
    expect(staticExchange('4k3/8/8/3p4/8/8/8/3RK3 w - - 0 1', 'd5')).toBe(1);
  });
});

describe('revisión completa', () => {
  const book = openingsJson as unknown as OpeningBook;

  it('detecta la apertura y las jugadas de libro', () => {
    const g = parsePgnGame('1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 *');
    const info = detectOpening(g, book)!;
    expect(info.eco).toBe('C41');
    expect(info.name).toMatch(/Philidor/);
    expect(info.bookPlies).toBeGreaterThanOrEqual(5);
  });

  it('no hay libro si la partida empieza desde otra posición', () => {
    const g = parsePgnGame('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/4K2R w K - 0 1"]\n\n1. Rh8+ *');
    expect(detectOpening(g, book)).toBeNull();
  });

  it('arma conteos, precisión y jugadas críticas con evaluaciones parciales y completas', () => {
    const g = parsePgnGame('1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0');
    const fens = [g.startFen, ...g.moves.map((m) => m.fenAfter)];
    const cps = [30, 30, 30, -10, 0, 0, 0];
    const best = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g7g6', 'h5f7'];
    const evals: PositionEval[] = fens.slice(0, 7).map((fen, i) =>
      evalOf(fen, line(best[i], { cp: cps[i] }), line('a2a3', { cp: cps[i] - 100 }, ['a2a3'], 2)),
    );
    // Antes de Cf6 el motor ya ve el mate: la posición después de 3...Cf6 es mate en 1 para las blancas.
    evals[6] = evalOf(fens[6], line('h5f7', { mate: 1 }), line('a2a3', { cp: 0 }, ['a2a3'], 2));
    evals[5] = evalOf(fens[5], line('d8e7', { cp: 0 }), line('g8f6', { mate: 1 }, ['g8f6'], 2));
    evals.push({ fen: fens[7], depth: 0, lines: [], terminal: 'checkmate' });

    const partial = buildReview(g, evals.slice(0, 3), 2);
    expect(partial.complete).toBe(false);
    expect(partial.moves.filter(Boolean)).toHaveLength(2);

    const r = buildReview(g, evals, 2);
    expect(r.complete).toBe(true);
    expect(r.moves[0]?.classification).toBe('book');
    expect(r.moves[5]?.classification).toBe('blunder'); // 3...Cf6?? permite el mate
    expect(r.moves[6]?.classification).toBe('best'); // 4. Dxf7#
    expect(r.counts.b.blunder).toBe(1);
    expect(r.critical).toContain(6);
    expect(r.accuracy!.white).toBeGreaterThan(r.accuracy!.black);
  });

  it('el config por defecto tiene los umbrales pedidos', () => {
    expect(DEFAULT_CONFIG.thresholds).toMatchObject({ excellent: 2, good: 5, inaccuracy: 10, mistake: 20 });
    expect(DEFAULT_CONFIG.depths).toEqual({ fast: 12, normal: 18, deep: 24 });
  });
});

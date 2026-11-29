import { describe, expect, it } from 'vitest';
import { gameFromFen, parseClock, parsePgnGame, PgnError, splitPgn, summarizePgn, toPgn } from './pgn';
import { START_FEN } from './fen';

const CHESSCOM = `[Event "Live Chess"]
[Site "Chess.com"]
[Date "2026.11.20"]
[Round "-"]
[White "jugadorA"]
[Black "jugadorB"]
[Result "1-0"]
[WhiteElo "1520"]
[BlackElo "1498"]
[TimeControl "180"]

1. e4 {[%clk 0:02:59.9]} 1... e5 {[%clk 0:02:58.1]} 2. Bc4 {[%clk 0:02:57]} 2... Nc6 {[%clk 0:02:55.4]}
3. Qh5 {[%clk 0:02:55]} 3... Nf6 {[%clk 0:02:50.2]} 4. Qxf7# {[%clk 0:02:54]} 1-0`;

const LICHESS = `[Event "Rated blitz game"]
[Site "https://lichess.org/abcdefgh"]
[White "Blanco"]
[Black "Negro"]
[Result "0-1"]
[UTCDate "2026.10.01"]
[Variant "Standard"]

1. f3 { [%eval -0.5] [%clk 0:05:00] } 1... e5 { [%eval -0.4] [%clk 0:05:00] }
2. g4?? { Un error grave
que ocupa dos líneas. } 2... Qh4# 0-1`;

const NO_HEADERS = `1. d4 d5 2. c4 e6 *

1. e4 c5 1/2-1/2`;

describe('splitPgn', () => {
  it('devuelve una sola partida cuando hay una', () => {
    expect(splitPgn(CHESSCOM)).toHaveLength(1);
  });

  it('separa varias partidas con etiquetas', () => {
    const games = splitPgn(`${CHESSCOM}\n\n${LICHESS}\n`);
    expect(games).toHaveLength(2);
    expect(games[0]).toContain('jugadorA');
    expect(games[1]).toContain('Blanco');
  });

  it('separa partidas sin etiquetas por el resultado', () => {
    const games = splitPgn(NO_HEADERS);
    expect(games).toHaveLength(2);
    expect(games[1]).toBe('1. e4 c5 1/2-1/2');
  });

  it('no corta dentro de un comentario que contiene corchetes ni en variantes', () => {
    const pgn = `[White "A"]
[Black "B"]

1. e4 {comentario
[Event "esto es texto"] sigue} e5 (1... c5 2. Nf3 1-0) 2. Nf3 *`;
    expect(splitPgn(pgn)).toHaveLength(1);
  });

  it('separa partidas pegadas sin línea en blanco entre ellas', () => {
    const pgn = `[White "A"]\n1. e4 e5 *\n[White "C"]\n1. d4 *`;
    expect(splitPgn(pgn)).toHaveLength(2);
  });

  it('tolera BOM, CRLF y texto vacío', () => {
    expect(splitPgn('﻿' + CHESSCOM.replace(/\n/g, '\r\n'))).toHaveLength(1);
    expect(splitPgn('   \n\n  ')).toHaveLength(0);
  });
});

describe('summarizePgn', () => {
  it('lee jugadores, elo, resultado y cantidad de jugadas', () => {
    const s = summarizePgn(CHESSCOM, 0);
    expect(s).toMatchObject({ white: 'jugadorA', black: 'jugadorB', whiteElo: '1520', result: '1-0', date: '2026.11.20', moveCount: 4 });
  });

  it('prefiere UTCDate y no cuenta números de comentarios', () => {
    const s = summarizePgn(LICHESS, 1);
    expect(s.date).toBe('2026.10.01');
    expect(s.moveCount).toBe(2);
  });
});

describe('parsePgnGame', () => {
  it('arma las jugadas con FEN antes y después, UCI y relojes', () => {
    const g = parsePgnGame(CHESSCOM);
    expect(g.moves).toHaveLength(7);
    expect(g.startFen).toBe(START_FEN);
    expect(g.moves[0]).toMatchObject({ ply: 1, moveNumber: 1, san: 'e4', uci: 'e2e4', color: 'w', clock: 179.9 });
    expect(g.moves[1]).toMatchObject({ ply: 2, moveNumber: 1, san: 'e5', color: 'b', clock: 178.1 });
    const mate = g.moves[6];
    expect(mate).toMatchObject({ san: 'Qxf7#', captured: 'p', check: true, piece: 'q' });
    expect(mate.fenBefore).toBe(g.moves[5].fenAfter);
    expect(g.white).toEqual({ name: 'jugadorA', rating: 1520 });
    expect(g.result).toBe('1-0');
  });

  it('separa el texto del comentario de las marcas [%eval] y [%clk]', () => {
    const g = parsePgnGame(LICHESS);
    expect(g.moves[0].comment).toBeUndefined();
    expect(g.moves[0].clock).toBe(300);
    expect(g.moves[2].comment).toBe('Un error grave que ocupa dos líneas.');
    expect(g.moves.at(-1)?.san).toBe('Qh4#');
  });

  it('respeta una posición inicial con [FEN]', () => {
    const fen = '4k3/8/8/8/8/8/8/4K2R w K - 0 1';
    const g = parsePgnGame(`[SetUp "1"]\n[FEN "${fen}"]\n\n1. O-O Kd7 *`);
    expect(g.startFen).toBe(fen);
    expect(g.moves.map((m) => m.san)).toEqual(['O-O', 'Kd7']);
    expect(g.moves[0].uci).toBe('e1g1');
  });

  it('ignora variantes y deja solo la línea principal', () => {
    const g = parsePgnGame('1. e4 e5 (1... c5 2. Nf3 d6) 2. Nf3 Nc6 *');
    expect(g.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
  });

  it('acepta un PGN con solo jugadas, sin resultado', () => {
    const g = parsePgnGame('1. e4 e5 2. Nf3');
    expect(g.moves).toHaveLength(3);
    expect(g.result).toBe('*');
    expect(g.white.name).toBe('');
  });

  it('marca la coronación en UCI', () => {
    const g = parsePgnGame('[SetUp "1"]\n[FEN "8/P7/8/8/8/8/7k/K7 w - - 0 1"]\n\n1. a8=Q *');
    expect(g.moves[0]).toMatchObject({ uci: 'a7a8q', promotion: 'q' });
  });

  it('falla con una jugada ilegal', () => {
    expect(() => parsePgnGame('1. e4 e5 2. Ke3 *')).toThrowError(PgnError);
    try {
      parsePgnGame('1. e4 e5 2. Ke3 *');
    } catch (e) {
      expect((e as PgnError).code).toBe('illegal');
    }
  });

  it('falla con texto que no es PGN', () => {
    try {
      parsePgnGame('1. e4 e5 2. Kf9');
      expect.unreachable();
    } catch (e) {
      expect((e as PgnError).code).toBe('syntax');
    }
  });

  it('rechaza variantes no soportadas', () => {
    try {
      parsePgnGame('[Variant "Chess960"]\n\n1. e4 *');
      expect.unreachable();
    } catch (e) {
      expect((e as PgnError).code).toBe('variant');
    }
  });

  it('da el mismo id a la misma partida y distinto a otra', () => {
    expect(parsePgnGame(CHESSCOM).id).toBe(parsePgnGame(CHESSCOM.replace(/\n/g, '\r\n')).id);
    expect(parsePgnGame(CHESSCOM).id).not.toBe(parsePgnGame(LICHESS).id);
  });

  it('exporta de nuevo a PGN y vuelve a leerse igual', () => {
    const g = parsePgnGame(LICHESS);
    const again = parsePgnGame(toPgn(g));
    expect(again.moves.map((m) => m.uci)).toEqual(g.moves.map((m) => m.uci));
    expect(again.white.name).toBe('Blanco');
  });
});

describe('parseClock', () => {
  it('lee distintos formatos', () => {
    expect(parseClock('[%clk 1:02:03]')).toBe(3723);
    expect(parseClock('[%clk 0:00:09.5]')).toBe(9.5);
    expect(parseClock('[%clk 2:30]')).toBe(150);
    expect(parseClock('sin reloj')).toBeUndefined();
  });
});

describe('gameFromFen', () => {
  it('crea una partida vacía desde la posición', () => {
    const fen = '8/8/8/4k3/8/8/4K3/8 w - - 0 1';
    const g = gameFromFen(fen);
    expect(g).toMatchObject({ source: 'fen', startFen: fen, moves: [] });
  });
});

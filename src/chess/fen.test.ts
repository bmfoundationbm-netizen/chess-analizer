import { describe, expect, it } from 'vitest';
import { parseFenInput, positionKey, START_FEN } from './fen';
import { isPromotion, legalDests, playFrom, playUciLine, gameEnd } from './line';

describe('parseFenInput', () => {
  it('acepta un FEN completo', () => {
    expect(parseFenInput(START_FEN)).toEqual({ ok: true, fen: START_FEN });
  });

  it('completa los campos que faltan', () => {
    expect(parseFenInput('  rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR   b  KQkq e3 ')).toEqual({
      ok: true,
      fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
    });
    expect(parseFenInput('8/8/8/4k3/8/8/4K3/8')).toEqual({ ok: true, fen: '8/8/8/4k3/8/8/4K3/8 w - - 0 1' });
  });

  it('rechaza texto vacío o mal formado', () => {
    expect(parseFenInput('')).toMatchObject({ ok: false, error: 'empty' });
    expect(parseFenInput('hola')).toMatchObject({ ok: false, error: 'format' });
    expect(parseFenInput('8/8/8/8/8/8/8/8 w - - 0 1 extra')).toMatchObject({ ok: false, error: 'format' });
  });

  it('rechaza posiciones imposibles', () => {
    expect(parseFenInput('8/8/8/8/8/8/8/8 w - - 0 1')).toMatchObject({ ok: false, error: 'kings' });
    expect(parseFenInput('4k3/8/8/8/8/8/8/2K1K3 w - - 0 1')).toMatchObject({ ok: false, error: 'kings' });
    expect(parseFenInput('P3k3/8/8/8/8/8/8/4K3 w - - 0 1')).toMatchObject({ ok: false, error: 'pawnsOnBackRank' });
    // Mueven las blancas pero el rey negro está en jaque: imposible.
    expect(parseFenInput('4k3/8/8/8/8/8/8/R3K3 w - - 0 1')).toMatchObject({ ok: true });
    expect(parseFenInput('4k3/4R3/8/8/8/8/8/4K3 w - - 0 1')).toMatchObject({ ok: false, error: 'opponentInCheck' });
  });

  it('positionKey ignora los contadores', () => {
    expect(positionKey(START_FEN)).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -');
  });
});

describe('jugadas desde un FEN', () => {
  it('playFrom devuelve la jugada o null si es ilegal', () => {
    expect(playFrom(START_FEN, { from: 'e2', to: 'e4' }, 1)).toMatchObject({ san: 'e4', uci: 'e2e4', ply: 1 });
    expect(playFrom(START_FEN, { from: 'e2', to: 'e5' }, 1)).toBeNull();
    expect(playFrom(START_FEN, 'Nf3', 1)?.uci).toBe('g1f3');
  });

  it('legalDests da los destinos de cada pieza', () => {
    const dests = legalDests(START_FEN);
    expect(dests.get('g1')?.sort()).toEqual(['f3', 'h3']);
    expect(dests.get('e2')?.sort()).toEqual(['e3', 'e4']);
    expect(dests.has('e1')).toBe(false);
  });

  it('isPromotion detecta coronaciones', () => {
    const fen = '8/P7/8/8/8/8/7k/K7 w - - 0 1';
    expect(isPromotion(fen, 'a7', 'a8')).toBe(true);
    expect(isPromotion(START_FEN, 'e2', 'e4')).toBe(false);
  });

  it('playUciLine corta en la primera jugada ilegal', () => {
    const line = playUciLine(START_FEN, ['e2e4', 'e7e5', 'g1f3', 'e1e8'], 1);
    expect(line.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3']);
    expect(line[2].ply).toBe(3);
  });

  it('gameEnd reconoce mate y ahogado', () => {
    expect(gameEnd('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')).toBe('checkmate');
    expect(gameEnd('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toBe('stalemate');
    expect(gameEnd(START_FEN)).toBeNull();
  });
});

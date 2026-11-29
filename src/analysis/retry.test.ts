import { describe, expect, it } from 'vitest';
import type { PositionEval } from '../engine/types';
import type { MoveReview } from './classify';
import { canRetry, judgeFromLines, judgeFromScore } from './retry';

const review: MoveReview = {
  ply: 12,
  color: 'b',
  classification: 'mistake',
  winBest: 40,
  winPlayed: 25,
  loss: 15,
  accuracy: 60,
  bestUci: 'd8d7',
  scoreAfter: { cp: 250 },
};

// Desde las blancas: +40 cp → las negras tienen ~46 %; +300 → ~25 %.
const before: PositionEval = {
  fen: 'x',
  depth: 18,
  lines: [
    { multipv: 1, depth: 18, score: { cp: 120 }, pv: ['d8d7'] },
    { multipv: 2, depth: 18, score: { cp: 140 }, pv: ['d8e7'] },
  ],
};

describe('reintentar jugada', () => {
  it('reconoce la mejor, la de la partida y las de las líneas', () => {
    expect(judgeFromLines('d8d7', 'g8f6', review, before)).toBe('ok');
    expect(judgeFromLines('g8f6', 'g8f6', review, before)).toBe('same');
    // d8e7: +1.4 desde las blancas → las negras 37 %: pierde 3 → «good».
    expect(judgeFromLines('d8e7', 'g8f6', review, before)).toBe('good');
    expect(judgeFromLines('a7a6', 'g8f6', review, before)).toBe('unknown');
  });

  it('con la evaluación del motor decide si mejora', () => {
    expect(judgeFromScore({ cp: 100 }, review)).toBe('ok'); // negras ~41 %: no pierde nada
    expect(judgeFromScore({ cp: 160 }, review)).toBe('good'); // ~35,7 %
    expect(judgeFromScore({ cp: 300 }, review)).toBe('wrong');
    expect(judgeFromScore({ mate: 3 }, review)).toBe('wrong');
    expect(judgeFromScore({ mate: -2 }, review)).toBe('ok');
  });

  it('solo se ofrece en imprecisiones y errores', () => {
    expect(canRetry(review)).toBe(true);
    expect(canRetry({ ...review, classification: 'best' })).toBe(false);
    expect(canRetry({ ...review, classification: 'blunder', bestUci: undefined })).toBe(false);
    expect(canRetry(null)).toBe(false);
  });
});

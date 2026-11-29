import { describe, expect, it } from 'vitest';
import { estimateRating } from './rating';

describe('rating estimado', () => {
  it('interpola en la tabla y redondea a 25', () => {
    expect(estimateRating(80, 30)).toBe(1500);
    expect(estimateRating(82.5, 30)).toBe(1650);
    expect(estimateRating(30, 30)).toBe(400);
    expect(estimateRating(100, 30)).toBe(3000);
  });

  it('crece con la precisión', () => {
    let prev = 0;
    for (let acc = 40; acc <= 100; acc += 2.5) {
      const elo = estimateRating(acc, 30)!;
      expect(elo).toBeGreaterThanOrEqual(prev);
      prev = elo;
    }
  });

  it('no estima con pocas jugadas', () => {
    expect(estimateRating(90, 5)).toBeNull();
  });
});

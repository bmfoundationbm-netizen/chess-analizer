import { describe, expect, it } from 'vitest';
import { gameAccuracy, harmonicMean, moveAccuracy, standardDeviation, weightedMean } from './accuracy';
import { formatScore, scoreToCp, toWhitePov, winPercent, winPercentFor, winPercentFromCp } from './winPercent';

const close = (actual: number, expected: number, delta: number) => {
  expect(Math.abs(actual - expected), `${actual} ≈ ${expected} ± ${delta}`).toBeLessThanOrEqual(delta);
};

describe('win%', () => {
  it('sigue la curva de Lichess', () => {
    expect(winPercentFromCp(0)).toBe(50);
    close(winPercentFromCp(100), 59.1, 0.1);
    close(winPercentFromCp(-300), 24.9, 0.1);
    // Limitado a ±1000 cp
    expect(winPercentFromCp(5000)).toBe(winPercentFromCp(1000));
    close(winPercentFromCp(1000), 97.5, 0.1);
  });

  it('trata el mate como extremo al clasificar y como ±1000 en la precisión', () => {
    expect(winPercent({ mate: 3 })).toBe(100);
    expect(winPercent({ mate: -1 })).toBe(0);
    expect(winPercentFor({ mate: -2 }, 'b')).toBe(100);
    expect(scoreToCp({ mate: 5 })).toBe(1000);
    expect(scoreToCp({ mate: -5 })).toBe(-1000);
    expect(scoreToCp({ cp: 1500 })).toBe(1000);
  });

  it('cambia el punto de vista y formatea', () => {
    expect(toWhitePov({ cp: 50 }, 'b')).toEqual({ cp: -50 });
    expect(toWhitePov({ mate: 2 }, 'b')).toEqual({ mate: -2 });
    expect(formatScore({ cp: 123 })).toBe('+1.2');
    expect(formatScore({ cp: -40 })).toBe('−0.4');
    expect(formatScore({ cp: 2 })).toBe('0.0');
    expect(formatScore({ mate: -3 })).toBe('−M3');
  });
});

describe('precisión por jugada', () => {
  it('es 100 si no se pierde nada y baja con la pérdida', () => {
    expect(moveAccuracy(60, 60)).toBe(100);
    expect(moveAccuracy(60, 70)).toBe(100);
    close(moveAccuracy(60, 50), 100 * 0 + 103.1668 * Math.exp(-0.4354) - 3.1669 + 1, 0.01);
    expect(moveAccuracy(100, 0)).toBe(0);
  });

  it('respeta el bonus configurable', () => {
    close(moveAccuracy(50, 40, 0) + 1, moveAccuracy(50, 40, 1), 1e-9);
  });
});

describe('estadística', () => {
  it('desvío poblacional, medias', () => {
    expect(standardDeviation([2, 4, 4, 4, 5, 5, 7, 9])).toBe(2);
    expect(harmonicMean([1, 4, 4])).toBe(2);
    expect(harmonicMean([0, 0])).toBe(1); // cada valor cuenta como mínimo 1
    expect(harmonicMean([])).toBeNull();
    expect(weightedMean([[10, 1], [20, 3]])).toBe(17.5);
    expect(weightedMean([[10, 0]])).toBeNull();
  });
});

// Casos copiados de lila: modules/analyse/src/test/AccuracyPercentTest.scala
describe('precisión de la partida (casos de Lichess)', () => {
  const compute = (cps: number[]) => gameAccuracy('w', [15, ...cps]);
  const computeBlack = (cps: number[]) => gameAccuracy('b', [15, ...cps]);
  const fill = <T,>(n: number, x: T): T[] => Array.from({ length: n }, () => x);

  it('partida vacía o de una sola jugada', () => {
    expect(compute([])).toBeNull();
    expect(compute([15])).toBeNull();
  });
  it('dos jugadas buenas', () => {
    const a = compute([15, 15])!;
    close(a.white, 100, 1);
    close(a.black, 100, 1);
  });
  it('las blancas cometen un error grave en la primera jugada', () => {
    const a = compute([-900, -900])!;
    close(a.white, 10, 5);
    close(a.black, 100, 1);
  });
  it('las negras cometen un error grave en la primera jugada', () => {
    const a = compute([15, 900])!;
    close(a.white, 100, 1);
    close(a.black, 10, 5);
  });
  it('los dos cometen un error grave', () => {
    const a = compute([-900, 0])!;
    close(a.white, 10, 5);
    close(a.black, 10, 5);
  });
  it('20 jugadas perfectas', () => {
    const a = compute(fill(20, 15))!;
    close(a.white, 100, 1);
    close(a.black, 100, 1);
  });
  it('20 jugadas perfectas y un error grave de las blancas', () => {
    const a = compute([...fill(20, 15), -900])!;
    close(a.white, 50, 5);
    close(a.black, 100, 1);
  });
  it('21 jugadas perfectas y un error grave de las negras', () => {
    const a = compute([...fill(21, 15), 900])!;
    close(a.white, 100, 1);
    close(a.black, 50, 5);
  });
  it('5 jugadas promedio (65 cpl) de cada lado', () => {
    const a = compute(fill(5, [-50, 15]).flat())!;
    close(a.white, 76, 8);
    close(a.black, 76, 8);
  });
  it('50 jugadas promedio (65 cpl) de cada lado', () => {
    const a = compute(fill(50, [-50, 15]).flat())!;
    close(a.white, 76, 8);
    close(a.black, 76, 8);
  });
  it('50 jugadas mediocres (150 cpl) de cada lado', () => {
    const a = compute(fill(50, [-135, 15]).flat())!;
    close(a.white, 54, 8);
    close(a.black, 54, 8);
  });
  it('50 jugadas malas (500 cpl) de cada lado', () => {
    const a = compute(fill(50, [-435, 15]).flat())!;
    close(a.white, 20, 8);
    close(a.black, 20, 8);
  });
  it('empiezan las negras', () => {
    expect(computeBlack([])).toBeNull();
    expect(computeBlack([15])).toBeNull();
    let a = computeBlack([15, 15])!;
    close(a.black, 100, 1);
    close(a.white, 100, 1);
    a = computeBlack([900, 900])!;
    close(a.black, 10, 5);
    close(a.white, 100, 1);
    a = computeBlack([15, -900])!;
    close(a.black, 100, 1);
    close(a.white, 10, 5);
    a = computeBlack([900, 0])!;
    close(a.black, 10, 5);
    close(a.white, 10, 5);
  });
  it('ignora las posiciones sin evaluación', () => {
    const a = gameAccuracy('w', [15, null, 15, 15, 15])!;
    expect(a.white).toBeGreaterThan(90);
  });
});

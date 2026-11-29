/**
 * Precisión al estilo Lichess. Reimplementado a partir de lila
 * (modules/analyse/src/main/AccuracyPercent.scala), scalachess (WinPercent) y
 * scalalib (Maths), verificado el 2026-11-28.
 */
import { DEFAULT_CONFIG } from './config';
import { winPercentFromCp } from './winPercent';

/**
 * Precisión de una jugada (0–100) según el win% de quien mueve antes y
 * después. Si no perdió nada, 100.
 */
export function moveAccuracy(winBefore: number, winAfter: number, bonus = DEFAULT_CONFIG.accuracy.uncertaintyBonus): number {
  if (winAfter >= winBefore) return 100;
  const diff = winBefore - winAfter;
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * diff) - 3.166924740191411;
  return Math.max(0, Math.min(100, raw + bonus));
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/** Desvío estándar poblacional (divide por n, como scalalib). */
export function standardDeviation(xs: number[]): number {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / xs.length);
}

/** Media armónica con cada valor como mínimo 1 (evita dividir por cero). */
export function harmonicMean(xs: number[]): number | null {
  if (!xs.length) return null;
  return xs.length / xs.reduce((acc, v) => acc + 1 / Math.max(1, v), 0);
}

export function weightedMean(pairs: [value: number, weight: number][]): number | null {
  if (!pairs.length) return null;
  let sum = 0;
  let weights = 0;
  for (const [v, w] of pairs) {
    sum += v * w;
    weights += w;
  }
  return weights === 0 ? null : sum / weights;
}

export interface GameAccuracy {
  white: number;
  black: number;
}

/**
 * Precisión de la partida por jugador: promedio entre la media ponderada por
 * volatilidad y la media armónica de las precisiones por jugada.
 *
 * @param startColor quién mueve en la primera posición
 * @param cps evaluación en centipeones (punto de vista de las blancas) de cada
 *   posición, empezando por la inicial. `null` si falta. El mate tiene que
 *   venir como ±1000 (ver `scoreToCp`).
 * @returns null si alguno de los dos no hizo ninguna jugada evaluada.
 */
export function gameAccuracy(
  startColor: 'w' | 'b',
  cps: (number | null)[],
  bonus = DEFAULT_CONFIG.accuracy.uncertaintyBonus,
): GameAccuracy | null {
  const wins = cps.map((cp) => (cp === null ? null : winPercentFromCp(cp)));
  if (wins.length < 2) return null;
  const windowSize = clamp(Math.floor((cps.length - 1) / 10), 2, 8);

  // Las primeras jugadas reusan la primera ventana, igual que lila.
  const windows: (number | null)[][] = [];
  const first = wins.slice(0, windowSize);
  for (let i = 0; i < Math.min(windowSize, wins.length) - 2; i++) windows.push(first);
  if (wins.length <= windowSize) windows.push(wins.slice());
  else for (let i = 0; i + windowSize <= wins.length; i++) windows.push(wins.slice(i, i + windowSize));

  const weights = windows.map((w) =>
    w.some((x) => x === null) ? null : clamp(standardDeviation(w as number[]), 0.5, 12),
  );

  const weighted: Record<'w' | 'b', [number, number][]> = { w: [], b: [] };
  const plain: Record<'w' | 'b', number[]> = { w: [], b: [] };
  const pairs = Math.min(wins.length - 1, weights.length);
  for (let i = 0; i < pairs; i++) {
    const color: 'w' | 'b' = (i % 2 === 0) === (startColor === 'w') ? 'w' : 'b';
    const prev = wins[i];
    const next = wins[i + 1];
    const weight = weights[i];
    if (prev === null || next === null || weight === null) continue;
    const acc = color === 'w' ? moveAccuracy(prev, next, bonus) : moveAccuracy(100 - prev, 100 - next, bonus);
    weighted[color].push([acc, weight]);
    plain[color].push(acc);
  }

  const forColor = (c: 'w' | 'b'): number | null => {
    const wm = weightedMean(weighted[c]);
    const hm = harmonicMean(plain[c]);
    return wm === null || hm === null ? null : (wm + hm) / 2;
  };
  const white = forColor('w');
  const black = forColor('b');
  if (white === null || black === null) return null;
  return { white, black };
}

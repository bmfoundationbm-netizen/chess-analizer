/**
 * Parámetros del análisis. Todo lo que define cómo se clasifica una jugada
 * está acá, para poder ajustarlo sin tocar la lógica. Las heurísticas están
 * explicadas en el README («Cómo se clasifican las jugadas»).
 *
 * Todos los porcentajes son de «win%» (0–100) desde el punto de vista de
 * quien mueve.
 */

export type Classification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

/** Orden en que se muestran en el resumen. */
export const CLASSIFICATIONS: Classification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'blunder',
];

export interface AnalysisConfig {
  /** Profundidades de los tres modos. */
  depths: { fast: number; normal: number; deep: number };
  /**
   * Tope de tiempo por posición (ms) de cada modo: el motor para al llegar a la
   * profundidad o al tope, lo que pase primero. En una PC casi nunca corta antes;
   * en un celular evita esperas de varios minutos. 0 = sin tope.
   */
  timeCapsMs: { fast: number; normal: number; deep: number };
  /** Líneas que calcula el motor por posición al revisar una partida (hace falta 2 para «Genial»). */
  reviewMultiPv: number;
  /** Líneas que muestra el análisis de una posición suelta. */
  positionMultiPv: number;

  winPercent: {
    /** Coeficiente de la curva de Lichess: 50 + 50·(2/(1+e^(k·cp)) − 1). */
    multiplier: number;
    /** Límite en centipeones antes de convertir (Lichess usa ±1000). */
    cpCeiling: number;
    /**
     * Win% de un mate para clasificar jugadas. 100 = el mate es el extremo.
     * La precisión siempre usa el criterio de Lichess (mate = ±1000 cp).
     */
    mateWinPercent: number;
  };

  /** Pérdida máxima de win% para cada categoría (si se pasa, cae en la siguiente). */
  thresholds: {
    /** Hasta esta pérdida se considera «Mejor» aunque el motor prefiera otra jugada (ruido de profundidad). */
    best: number;
    excellent: number;
    good: number;
    inaccuracy: number;
    mistake: number;
    // Más que `mistake` es «Error grave».
  };

  accuracy: {
    /** Lichess suma 1 punto a la precisión de cada jugada por la imprecisión del propio análisis. */
    uncertaintyBonus: number;
  };

  great: {
    /** «Única buena jugada»: la segunda mejor pierde al menos esto. */
    onlyMoveGap: number;
    /** Para «cambia el resultado» la diferencia con la segunda tiene que ser al menos esta. */
    outcomeChangeMinGap: number;
    /** Debajo de esto la posición se considera perdida para quien mueve. */
    losingBelow: number;
    /** Encima de esto la posición se considera ganada para quien mueve. */
    winningAbove: number;
    /** Si después de la jugada quien mueve sigue por debajo de esto, no hay «Genial». */
    minWinAfter: number;
  };

  brilliant: {
    /** La jugada puede perder como máximo esto frente a la mejor. */
    maxLoss: number;
    /** Material (en peones) que tiene que llegar a estar entregado en algún momento. */
    minSacrifice: number;
    /** Material que tiene que seguir entregado después de la respuesta (si no, fue un cambio). */
    minNetSacrifice: number;
    /** Cuántas medias jugadas de la línea del motor se miran para seguir el material. */
    lookaheadPlies: number;
    /** Si la segunda mejor jugada ya daba esto o más, la posición ya estaba ganada: no es brillante. */
    maxWinWithoutIt: number;
    /** Si después de la jugada quien mueve queda por debajo de esto, estaba perdido: no es brillante. */
    minWinAfter: number;
  };

  /** Valor de las piezas en peones. */
  pieceValues: Record<'p' | 'n' | 'b' | 'r' | 'q' | 'k', number>;

  /**
   * Rating estimado a partir de la precisión de la partida. Es una tabla
   * aproximada (precisión → Elo) con interpolación lineal, armada con promedios
   * públicos de precisión por rating. No es un rating oficial.
   */
  ratingEstimate: {
    table: [accuracy: number, elo: number][];
    /** Con menos jugadas propias que esto no se estima (la precisión es poco confiable). */
    minMoves: number;
  };
}

export const DEFAULT_CONFIG: AnalysisConfig = {
  depths: { fast: 12, normal: 18, deep: 24 },
  timeCapsMs: { fast: 1500, normal: 4000, deep: 15000 },
  reviewMultiPv: 2,
  positionMultiPv: 3,

  winPercent: {
    multiplier: -0.00368208,
    cpCeiling: 1000,
    mateWinPercent: 100,
  },

  thresholds: {
    best: 0.2,
    excellent: 2,
    good: 5,
    inaccuracy: 10,
    mistake: 20,
  },

  accuracy: {
    uncertaintyBonus: 1,
  },

  great: {
    onlyMoveGap: 15,
    outcomeChangeMinGap: 8,
    losingBelow: 33,
    winningAbove: 67,
    minWinAfter: 30,
  },

  brilliant: {
    maxLoss: 2,
    minSacrifice: 2,
    minNetSacrifice: 1,
    lookaheadPlies: 8,
    maxWinWithoutIt: 90,
    minWinAfter: 50,
  },

  pieceValues: { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 },

  ratingEstimate: {
    table: [
      [50, 400],
      [60, 600],
      [65, 800],
      [70, 1000],
      [75, 1250],
      [80, 1500],
      [85, 1800],
      [88, 2000],
      [91, 2250],
      [94, 2550],
      [97, 2850],
      [100, 3000],
    ],
    minMoves: 10,
  },
};

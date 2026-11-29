import { create } from 'zustand';
import { DEFAULT_CONFIG } from '../analysis/config';
import { detectOpening, loadOpeningBook, type OpeningInfo } from '../analysis/openings';
import { buildReview, type GameReview } from '../analysis/review';
import type { GameRecord } from '../chess/types';
import { analyzeGame, gamePositions, terminalEval } from '../engine/analyzer';
import { AbortedError } from '../engine/engine';
import { getCache, getEngine } from '../engine/service';
import type { EngineLine, PositionEval } from '../engine/types';

export type AnalysisMode = keyof typeof DEFAULT_CONFIG.depths;
export type AnalysisStatus = 'idle' | 'running' | 'done' | 'cancelled' | 'error';

const MODE_KEY = 'ca.analysisMode';

function storedMode(): AnalysisMode {
  try {
    const m = globalThis.localStorage?.getItem(MODE_KEY);
    return m === 'fast' || m === 'deep' ? m : 'normal';
  } catch {
    return 'normal';
  }
}

interface AnalysisState {
  game: GameRecord | null;
  mode: AnalysisMode;
  /** Profundidad con la que se hizo (o se está haciendo) el análisis actual. */
  depth: number;
  status: AnalysisStatus;
  error: string | null;
  evals: (PositionEval | undefined)[];
  done: number;
  total: number;
  opening: OpeningInfo | null;
  review: GameReview | null;

  setMode(mode: AnalysisMode): void;
  /** Prepara el estado para una partida nueva y carga lo que haya en el caché. */
  attach(game: GameRecord): Promise<void>;
  start(): Promise<void>;
  cancel(): void;
}

let controller: AbortController | null = null;

export const useAnalysis = create<AnalysisState>((set, get) => {
  const rebuild = () => {
    const { game, evals, opening } = get();
    if (!game) return;
    set({ review: buildReview(game, evals, opening?.bookPlies ?? 0) });
  };

  return {
    game: null,
    mode: storedMode(),
    depth: DEFAULT_CONFIG.depths[storedMode()],
    status: 'idle',
    error: null,
    evals: [],
    done: 0,
    total: 0,
    opening: null,
    review: null,

    setMode(mode) {
      try {
        globalThis.localStorage?.setItem(MODE_KEY, mode);
      } catch {
        /* sin almacenamiento */
      }
      set({ mode });
    },

    async attach(game) {
      controller?.abort();
      controller = null;
      const total = game.moves.length + 1;
      set({ game, status: 'idle', error: null, evals: [], done: 0, total, opening: null, review: null });

      if (game.source !== 'fen') {
        loadOpeningBook()
          .then((book) => {
            if (get().game !== game) return;
            set({ opening: detectOpening(game, book) });
            rebuild();
          })
          .catch(() => undefined);
      }

      // Si la partida ya se analizó con este modo, se muestra al instante desde el caché.
      const depth = DEFAULT_CONFIG.depths[get().mode];
      const cache = getCache();
      const evals: PositionEval[] = [];
      for (const fen of gamePositions(game)) {
        const hit = terminalEval(fen) ?? (await cache.get(fen, depth, DEFAULT_CONFIG.reviewMultiPv));
        if (!hit) return;
        evals.push(hit);
      }
      if (get().game !== game) return;
      set({ evals, done: total, depth, status: 'done' });
      rebuild();
    },

    async start() {
      const { game, mode } = get();
      if (!game) return;
      controller?.abort();
      const own = new AbortController();
      controller = own;
      const depth = DEFAULT_CONFIG.depths[mode];
      const evals: (PositionEval | undefined)[] = [];
      set({ status: 'running', error: null, depth, evals, done: 0, review: null });
      useLive.getState().pause();

      let done = 0;
      let lastPaint = 0;
      try {
        const engine = getEngine();
        await analyzeGame(engine, getCache(), game, {
          depth,
          movetime: DEFAULT_CONFIG.timeCapsMs[mode],
          multiPv: DEFAULT_CONFIG.reviewMultiPv,
          signal: own.signal,
          onPosition: (ply, evaluation) => {
            if (controller !== own) return;
            evals[ply] = evaluation;
            done++;
            // Repintar como mucho cada 150 ms para no trabar la interfaz con el caché.
            const now = performance.now();
            if (now - lastPaint > 150 || done === game.moves.length + 1) {
              lastPaint = now;
              set({ evals: [...evals], done });
              rebuild();
            }
          },
        });
        if (controller !== own) return;
        set({ status: 'done', evals: [...evals], done });
        rebuild();
      } catch (e) {
        if (controller !== own) return;
        if (e instanceof AbortedError) {
          set({ status: 'cancelled', evals: [...evals], done });
          rebuild();
        } else {
          set({ status: 'error', error: (e as Error)?.message ?? String(e) });
        }
      } finally {
        if (controller === own) controller = null;
        useLive.getState().resume();
      }
    },

    cancel() {
      controller?.abort();
    },
  };
});

/* ---------- Motor en vivo (posición suelta y variantes) ---------- */

interface LiveState {
  fen: string | null;
  lines: EngineLine[];
  depth: number;
  running: boolean;
  paused: boolean;
  request(fen: string | null): void;
  pause(): void;
  resume(): void;
}

let liveTimer: ReturnType<typeof setTimeout> | null = null;
let liveToken = 0;

export const useLive = create<LiveState>((set, get) => ({
  fen: null,
  lines: [],
  depth: 0,
  running: false,
  paused: false,

  request(fen) {
    if (fen === get().fen && (get().running || get().lines.length)) return;
    if (liveTimer) clearTimeout(liveTimer);
    const token = ++liveToken;
    set({ fen, lines: [], depth: 0, running: false });
    if (!fen || get().paused) return;

    const terminal = terminalEval(fen);
    if (terminal) return;

    // Pequeña espera: si la persona recorre jugadas rápido, no arrancamos cada una.
    liveTimer = setTimeout(async () => {
      if (token !== liveToken || get().paused) return;
      const mode = useAnalysis.getState().mode;
      const depth = DEFAULT_CONFIG.depths[mode];
      const multiPv = DEFAULT_CONFIG.positionMultiPv;
      const cache = getCache();
      const cached = await cache.get(fen, depth, multiPv);
      if (token !== liveToken) return;
      if (cached) {
        set({ lines: cached.lines, depth: cached.depth, running: false });
        return;
      }
      const engine = getEngine();
      engine.cancelAll();
      set({ running: true });
      try {
        // En vivo el tope es más generoso: se ve cómo va subiendo la profundidad.
        const movetime = DEFAULT_CONFIG.timeCapsMs[mode] * 3;
        const result = await engine.analyze(fen, { depth, multiPv, movetime }, (partial) => {
          if (token === liveToken) set({ lines: partial.lines, depth: partial.depth });
        });
        if (token !== liveToken) return;
        set({ lines: result.lines, depth: result.depth, running: false });
        await cache.set(result, depth, multiPv);
      } catch (e) {
        if (token === liveToken) set({ running: false });
        if (!(e instanceof AbortedError)) console.error(e);
      }
    }, 120);
  },

  pause() {
    liveToken++;
    if (liveTimer) clearTimeout(liveTimer);
    if (get().running) getEngine().cancelAll();
    set({ paused: true, running: false });
  },

  resume() {
    const fen = get().fen;
    set({ paused: false, fen: null });
    if (fen) get().request(fen);
  },
}));

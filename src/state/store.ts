import { create } from 'zustand';
import type { GameRecord, GameSummary, MoveRecord } from '../chess/types';

export type Screen = 'import' | 'list' | 'online' | 'board' | 'settings';
export type Orientation = 'white' | 'black';

/** Línea alternativa que la persona juega desde una posición de la partida. */
export interface Variation {
  /** Ply de la partida desde el que sale la variante (0 = posición inicial). */
  fromPly: number;
  moves: MoveRecord[];
}

interface State {
  screen: Screen;
  collection: GameSummary[];
  game: GameRecord | null;
  /** Posición actual en la línea principal: 0 es la posición inicial. */
  ply: number;
  variation: Variation | null;
  /** Si es mayor que 0, estamos parados en la jugada `varIndex` de la variante. */
  varIndex: number;
  orientation: Orientation;
  /** A qué lista vuelve el botón «Volver» desde el tablero. */
  returnTo: 'list' | 'online' | null;
  /** Pantalla a la que vuelve la configuración. */
  beforeSettings: Screen;

  showImport(): void;
  showCollection(list: GameSummary[]): void;
  showOnline(): void;
  toggleSettings(): void;
  openGame(game: GameRecord, orientation?: Orientation, from?: 'list' | 'online'): void;
  goBack(): void;
  goTo(ply: number): void;
  goToVariation(index: number): void;
  step(delta: number): void;
  first(): void;
  last(): void;
  play(move: MoveRecord): void;
  exitVariation(): void;
  flip(): void;
}

export const useStore = create<State>((set, get) => ({
  screen: 'import',
  collection: [],
  game: null,
  ply: 0,
  variation: null,
  varIndex: 0,
  orientation: 'white',
  returnTo: null,
  beforeSettings: 'import',

  showImport: () => set({ screen: 'import' }),
  showCollection: (collection) => set({ collection, screen: 'list' }),
  showOnline: () => set({ screen: 'online' }),
  toggleSettings: () => {
    const { screen, beforeSettings } = get();
    if (screen === 'settings') set({ screen: beforeSettings });
    else set({ screen: 'settings', beforeSettings: screen });
  },

  openGame: (game, orientation = 'white', from) =>
    set({ game, orientation, ply: 0, variation: null, varIndex: 0, screen: 'board', returnTo: from ?? null }),

  goBack: () => {
    const { returnTo } = get();
    set({ screen: returnTo ?? 'import' });
  },

  goTo: (ply) => {
    const { game } = get();
    if (!game) return;
    set({ ply: clamp(ply, 0, game.moves.length), varIndex: 0 });
  },

  goToVariation: (index) => {
    const { variation } = get();
    if (!variation) return;
    if (index <= 0) set({ ply: variation.fromPly, varIndex: 0 });
    else set({ ply: variation.fromPly, varIndex: clamp(index, 1, variation.moves.length) });
  },

  step: (delta) => {
    const { game, ply, variation, varIndex } = get();
    if (!game) return;
    if (variation && varIndex > 0) {
      const next = varIndex + delta;
      if (next <= 0) set({ ply: variation.fromPly, varIndex: 0 });
      else set({ varIndex: Math.min(next, variation.moves.length) });
      return;
    }
    set({ ply: clamp(ply + delta, 0, game.moves.length) });
  },

  first: () => set({ ply: 0, varIndex: 0 }),
  last: () => {
    const { game, variation, varIndex } = get();
    if (variation && varIndex > 0) set({ varIndex: variation.moves.length });
    else if (game) set({ ply: game.moves.length });
  },

  play: (move) => {
    const { game, ply, variation, varIndex } = get();
    if (!game) return;

    // Dentro de una variante: avanzar si es la misma jugada, o reemplazar lo que seguía.
    if (variation && varIndex > 0) {
      if (variation.moves[varIndex]?.uci === move.uci) {
        set({ varIndex: varIndex + 1 });
        return;
      }
      const moves = [...variation.moves.slice(0, varIndex), move];
      set({ variation: { ...variation, moves }, varIndex: moves.length });
      return;
    }

    const next = game.moves[ply];
    if (next?.uci === move.uci) {
      set({ ply: ply + 1 });
      return;
    }

    // En el modo posición, la línea principal es la que va jugando la persona.
    if (game.source === 'fen') {
      const moves = [...game.moves.slice(0, ply), move];
      set({ game: { ...game, moves }, ply: moves.length, variation: null, varIndex: 0 });
      return;
    }

    set({ variation: { fromPly: ply, moves: [move] }, varIndex: 1 });
  },

  exitVariation: () => {
    const { variation } = get();
    set({ variation: null, varIndex: 0, ply: variation ? variation.fromPly : get().ply });
  },

  flip: () => set({ orientation: get().orientation === 'white' ? 'black' : 'white' }),
}));

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/** La jugada que llevó a la posición actual, si la hay. */
export function currentMove(s: Pick<State, 'game' | 'ply' | 'variation' | 'varIndex'>): MoveRecord | null {
  if (s.variation && s.varIndex > 0) return s.variation.moves[s.varIndex - 1] ?? null;
  if (!s.game || s.ply === 0) return null;
  return s.game.moves[s.ply - 1] ?? null;
}

export function currentFen(s: Pick<State, 'game' | 'ply' | 'variation' | 'varIndex'>): string {
  const move = currentMove(s);
  if (move) return move.fenAfter;
  return s.game?.startFen ?? '';
}

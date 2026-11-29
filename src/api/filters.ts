import type { OnlineGame, TimeClass } from './types';

export type ResultFilter = 'all' | 'win' | 'loss' | 'draw';
export type ColorFilter = 'all' | 'w' | 'b';

export interface OnlineFilters {
  timeClass: TimeClass | 'all';
  result: ResultFilter;
  color: ColorFilter;
  /** AAAA-MM-DD, inclusive. */
  from: string;
  to: string;
}

export const NO_FILTERS: OnlineFilters = { timeClass: 'all', result: 'all', color: 'all', from: '', to: '' };

/** Aplica los filtros de la lista (exportado para los tests). */
export function filterGames(games: OnlineGame[], f: OnlineFilters): OnlineGame[] {
  const from = f.from ? new Date(f.from + 'T00:00:00').getTime() : -Infinity;
  const to = f.to ? new Date(f.to + 'T23:59:59.999').getTime() : Infinity;
  return games.filter(
    (g) =>
      (f.timeClass === 'all' || g.timeClass === f.timeClass) &&
      (f.result === 'all' || g.userResult === f.result) &&
      (f.color === 'all' || g.userColor === f.color) &&
      g.endTime >= from &&
      g.endTime <= to,
  );
}

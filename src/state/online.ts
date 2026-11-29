import { create } from 'zustand';
import { fetchChessComGames } from '../api/chesscom';
import { ApiError } from '../api/http';
import { fetchLichessGames, type LichessPerf } from '../api/lichess';
import type { FetchProgress, OnlineGame } from '../api/types';
import { t, type MessageKey } from '../i18n';
import { useStore } from './store';

export type OnlineSource = 'chesscom' | 'lichess';
type Status = 'idle' | 'loading' | 'done' | 'error' | 'cancelled';

interface OnlineState {
  source: OnlineSource | null;
  username: string;
  games: OnlineGame[];
  status: Status;
  progress: FetchProgress | null;
  error: string | null;
  fetchChessCom(user: string, months: number): Promise<void>;
  fetchLichess(user: string, options: { max: number; since?: number; perfTypes: LichessPerf[]; token?: string }): Promise<void>;
  cancel(): void;
}

let controller: AbortController | null = null;

const SITE: Record<OnlineSource, string> = { chesscom: 'Chess.com', lichess: 'Lichess' };

export function apiErrorMessage(error: unknown, source: OnlineSource, user: string): string {
  if (error instanceof ApiError) {
    if (error.code === 'invalid' && error.message === 'usuario') return t('online.error.badUser');
    return t(`online.error.${error.code}` as MessageKey, { site: SITE[source], user, status: error.status ?? '' });
  }
  return t('online.error.network', { site: SITE[source] });
}

export const useOnline = create<OnlineState>((set, get) => {
  async function run(source: OnlineSource, user: string, task: (signal: AbortSignal, onProgress: (p: FetchProgress) => void) => Promise<OnlineGame[]>) {
    controller?.abort();
    const own = new AbortController();
    controller = own;
    set({ source, username: user.trim(), games: [], status: 'loading', progress: { games: 0 }, error: null });
    try {
      const games = await task(own.signal, (progress) => {
        if (controller === own) set({ progress });
      });
      if (controller !== own) return;
      set({ games, status: 'done', progress: null });
      if (games.length) useStore.getState().showOnline();
      else set({ error: t('online.error.noGames', { site: SITE[source], user }) , status: 'error' });
    } catch (e) {
      if (controller !== own) return;
      if (e instanceof ApiError && e.code === 'aborted') set({ status: 'cancelled', progress: null });
      else set({ status: 'error', progress: null, error: apiErrorMessage(e, source, user.trim()) });
    } finally {
      if (controller === own) controller = null;
    }
  }

  return {
    source: null,
    username: '',
    games: [],
    status: 'idle',
    progress: null,
    error: null,

    fetchChessCom: (user, months) =>
      run('chesscom', user, (signal, onProgress) => fetchChessComGames(user, { months, signal, onProgress })),

    fetchLichess: (user, options) =>
      run('lichess', user, (signal, onProgress) => fetchLichessGames(user, { ...options, signal, onProgress })),

    cancel() {
      controller?.abort();
      if (get().status === 'loading') set({ status: 'cancelled', progress: null });
    },
  };
});

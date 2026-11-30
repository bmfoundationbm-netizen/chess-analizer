/**
 * API pública de Chess.com (https://www.chess.com/news/view/published-data-api).
 * Sin clave. Devuelve CORS `*`. Pide no hacer requests en paralelo: van de a una.
 *
 *   /pub/player/{user}/games/archives  → lista de URLs, una por mes
 *   /pub/player/{user}/games/{YYYY}/{MM} → partidas de ese mes
 */
import { ApiError, getWithRetry, serial, type HttpDeps, type RequestOptions } from './http';
import { userOutcome, type FetchProgress, type OnlineGame, type TimeClass } from './types';

const BASE = 'https://api.chess.com/pub/player/';

interface ChessComPlayer {
  username: string;
  rating?: number;
  result: string;
}

export interface ChessComGame {
  url: string;
  uuid?: string;
  pgn?: string;
  time_class: string;
  time_control?: string;
  rules: string;
  rated?: boolean;
  end_time: number;
  white: ChessComPlayer;
  black: ChessComPlayer;
  accuracies?: { white: number; black: number };
  eco?: string;
}

const DRAWS = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);

function resultOf(game: ChessComGame): OnlineGame['result'] {
  if (game.white.result === 'win') return '1-0';
  if (game.black.result === 'win') return '0-1';
  if (DRAWS.has(game.white.result) || DRAWS.has(game.black.result)) return '1/2-1/2';
  return '*';
}

function timeClassOf(tc: string): TimeClass {
  return tc === 'bullet' || tc === 'blitz' || tc === 'rapid' ? tc : tc === 'daily' ? 'daily' : 'classical';
}

/**
 * Chess.com manda la apertura como URL: «…/openings/Pirc-Defense-Classical-Variation-4...Bg7-5.Be3».
 * Nos quedamos con el nombre, sin las jugadas del final.
 */
export function openingFromUrl(url: string | undefined): string | undefined {
  const slug = url?.split('/').pop();
  if (!slug) return undefined;
  const words: string[] = [];
  for (const part of slug.split('-')) {
    if (/^\d/.test(part)) break;
    words.push(part);
  }
  return words.join(' ') || undefined;
}

/** Normaliza una partida de Chess.com. Devuelve null si no es ajedrez clásico o no trae PGN. */
export function normalizeChessCom(game: ChessComGame, username: string): OnlineGame | null {
  if (game.rules !== 'chess' || !game.pgn) return null;
  const userColor = game.black.username.toLowerCase() === username.toLowerCase() ? 'b' : 'w';
  const result = resultOf(game);
  const opening = openingFromUrl(game.eco);
  return {
    source: 'chesscom',
    id: game.uuid ?? game.url,
    url: game.url,
    pgn: game.pgn,
    white: { name: game.white.username, rating: game.white.rating },
    black: { name: game.black.username, rating: game.black.rating },
    result,
    timeClass: timeClassOf(game.time_class),
    rated: game.rated ?? true,
    endTime: game.end_time * 1000,
    userColor,
    userResult: userOutcome(result, userColor),
    accuracies: game.accuracies,
    opening,
  };
}

export interface ChessComOptions {
  /** Cuántos meses hacia atrás traer (desde el último con partidas). */
  months: number;
  signal?: AbortSignal;
  onProgress?: (p: FetchProgress) => void;
}

function cleanUser(user: string): string {
  const u = user.trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,30}$/.test(u)) throw new ApiError('invalid', undefined, 'usuario');
  return u;
}

async function getJson<T>(url: string, options: RequestOptions, deps?: HttpDeps): Promise<T> {
  return serial(async () => {
    const res = await getWithRetry(url, { rateLimitWaitMs: 5_000, ...options }, deps);
    try {
      return (await res.json()) as T;
    } catch {
      throw new ApiError('invalid', res.status, 'json');
    }
  });
}

/** Trae las partidas de los últimos `months` meses, de la más nueva a la más vieja. */
export async function fetchChessComGames(user: string, { months, signal, onProgress }: ChessComOptions, deps?: HttpDeps): Promise<OnlineGame[]> {
  const username = cleanUser(user);
  let waitingMs: number | undefined;
  const onWait = (ms: number) => {
    waitingMs = ms;
    onProgress?.({ games: out.length, step, steps, waitingMs });
  };
  const out: OnlineGame[] = [];
  let step = 0;
  let steps = 0;

  const { archives } = await getJson<{ archives: string[] }>(`${BASE}${encodeURIComponent(username)}/games/archives`, { signal, onWait }, deps);
  const chosen = [...(archives ?? [])].sort().slice(-Math.max(1, months)).reverse();
  steps = chosen.length;
  onProgress?.({ games: 0, step: 0, steps });

  for (const url of chosen) {
    step++;
    waitingMs = undefined;
    onProgress?.({ games: out.length, step, steps });
    // Las URLs vienen de la propia API, pero solo aceptamos su dominio.
    if (!url.startsWith('https://api.chess.com/pub/player/')) continue;
    let games: ChessComGame[] | undefined;
    try {
      ({ games } = await getJson<{ games: ChessComGame[] }>(url, { signal, onWait }, deps));
    } catch (e) {
      // A veces Chess.com lista un mes en /archives pero responde 404 al pedirlo
      // (visto en noviembre de 2026). Se saltea ese mes y se siguen trayendo los demás.
      if (e instanceof ApiError && e.code === 'notFound') continue;
      throw e;
    }
    for (const g of games ?? []) {
      const normalized = normalizeChessCom(g, username);
      if (normalized) out.push(normalized);
    }
    onProgress?.({ games: out.length, step, steps });
  }
  return out.sort((a, b) => b.endTime - a.endTime);
}

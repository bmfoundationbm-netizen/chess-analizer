/**
 * Exportación de partidas de Lichess (https://lichess.org/api#tag/Games/operation/apiGamesUser).
 * CORS `*`, acepta el header Authorization. Sin token: ~20-25 partidas por
 * segundo. Ante un 429 hay que esperar un minuto completo. Una request a la vez.
 */
import { ApiError, getWithRetry, serial, type HttpDeps } from './http';
import { userOutcome, type FetchProgress, type OnlineGame, type TimeClass } from './types';

const BASE = 'https://lichess.org/api/games/user/';
const USER = 'https://lichess.org/api/user/';

export type LichessPerf = 'ultraBullet' | 'bullet' | 'blitz' | 'rapid' | 'classical' | 'correspondence';

export interface LichessOptions {
  max: number;
  /** Desde esta fecha (ms). */
  since?: number;
  until?: number;
  perfTypes?: LichessPerf[];
  /** Token personal (opcional) para ver partidas privadas y bajar más rápido. */
  token?: string;
  signal?: AbortSignal;
  onProgress?: (p: FetchProgress) => void;
}

interface LichessPlayer {
  user?: { name: string; id: string };
  aiLevel?: number;
  rating?: number;
}

export interface LichessGame {
  id: string;
  rated: boolean;
  variant: string;
  speed: string;
  perf?: string;
  createdAt: number;
  lastMoveAt: number;
  status: string;
  players: { white: LichessPlayer; black: LichessPlayer };
  winner?: 'white' | 'black';
  opening?: { eco: string; name: string };
  pgn?: string;
}

const UNFINISHED = new Set(['created', 'started', 'aborted', 'unknownFinish']);

function playerName(p: LichessPlayer): string {
  if (p.user) return p.user.name;
  if (p.aiLevel) return `Stockfish nivel ${p.aiLevel}`;
  return '?';
}

function timeClassOf(speed: string): TimeClass {
  if (speed === 'correspondence') return 'daily';
  if (speed === 'ultraBullet' || speed === 'bullet' || speed === 'blitz' || speed === 'rapid' || speed === 'classical') return speed;
  return 'classical';
}

/** Normaliza una partida de Lichess. Devuelve null para variantes o partidas sin terminar. */
export function normalizeLichess(game: LichessGame, username: string): OnlineGame | null {
  if (game.variant !== 'standard' && game.variant !== 'fromPosition') return null;
  if (!game.pgn) return null;
  const user = username.toLowerCase();
  const userColor = game.players.black.user?.id === user ? 'b' : 'w';
  const result: OnlineGame['result'] = game.winner
    ? game.winner === 'white'
      ? '1-0'
      : '0-1'
    : UNFINISHED.has(game.status)
      ? '*'
      : '1/2-1/2';
  return {
    source: 'lichess',
    id: game.id,
    url: `https://lichess.org/${game.id}`,
    pgn: game.pgn,
    white: { name: playerName(game.players.white), rating: game.players.white.rating },
    black: { name: playerName(game.players.black), rating: game.players.black.rating },
    result,
    timeClass: timeClassOf(game.speed),
    rated: game.rated,
    endTime: game.lastMoveAt,
    userColor,
    userResult: userOutcome(result, userColor),
    opening: game.opening ? `${game.opening.eco} ${game.opening.name}` : undefined,
  };
}

export function lichessUrl(user: string, { max, since, until, perfTypes }: Pick<LichessOptions, 'max' | 'since' | 'until' | 'perfTypes'>): string {
  const params = new URLSearchParams({
    max: String(Math.max(1, Math.min(max, 1000))),
    pgnInJson: 'true',
    clocks: 'true',
    opening: 'true',
    finished: 'true',
  });
  if (since) params.set('since', String(since));
  if (until) params.set('until', String(until));
  if (perfTypes?.length) params.set('perfType', perfTypes.join(','));
  return `${BASE}${encodeURIComponent(user)}?${params}`;
}

/** Lee un stream NDJSON y llama a `onLine` con cada objeto apenas llega. */
export async function readNdjson(body: ReadableStream<Uint8Array>, onLine: (value: unknown) => void, signal?: AbortSignal): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const flushLine = (line: string) => {
    const text = line.trim();
    if (!text) return;
    try {
      onLine(JSON.parse(text));
    } catch {
      throw new ApiError('invalid', undefined, 'ndjson');
    }
  };
  try {
    for (;;) {
      if (signal?.aborted) throw new ApiError('aborted');
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        flushLine(buffer.slice(0, nl));
        buffer = buffer.slice(nl + 1);
      }
    }
    buffer += decoder.decode();
    flushLine(buffer);
  } catch (e) {
    if (signal?.aborted || (e as Error)?.name === 'AbortError') throw new ApiError('aborted');
    throw e;
  } finally {
    reader.releaseLock();
  }
}

export async function fetchLichessGames(user: string, options: LichessOptions, deps?: HttpDeps): Promise<OnlineGame[]> {
  const username = user.trim();
  if (!/^[A-Za-z0-9_-]{2,30}$/.test(username)) throw new ApiError('invalid', undefined, 'usuario');
  const { token, signal, onProgress } = options;
  const headers: Record<string, string> = { Accept: 'application/x-ndjson' };
  if (token?.trim()) headers.Authorization = `Bearer ${token.trim()}`;
  const out: OnlineGame[] = [];

  return serial(async () => {
    const onWait = (ms: number) => onProgress?.({ games: out.length, waitingMs: ms });
    let res: Response;
    try {
      res = await getWithRetry(lichessUrl(username, options), { headers, signal, rateLimitWaitMs: 60_000, onWait }, deps);
    } catch (e) {
      // Lichess responde 404 también a lo que parece un robot (por ejemplo un
      // navegador automatizado). Si el usuario existe, el problema es otro.
      if (e instanceof ApiError && e.code === 'notFound') {
        const exists = await getWithRetry(USER + encodeURIComponent(username), { signal, rateLimitWaitMs: 60_000, onWait, maxRetries: 1 }, deps).then(
          () => true,
          () => false,
        );
        if (exists) throw new ApiError('blocked', 404);
      }
      throw e;
    }
    if (!res.body) throw new ApiError('invalid', res.status, 'sin cuerpo');
    onProgress?.({ games: 0 });
    await readNdjson(
      res.body,
      (value) => {
        const g = normalizeLichess(value as LichessGame, username);
        if (g) {
          out.push(g);
          onProgress?.({ games: out.length });
        }
      },
      signal,
    );
    return out;
  });
}

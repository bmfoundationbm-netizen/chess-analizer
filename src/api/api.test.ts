import { describe, expect, it } from 'vitest';
import { fetchChessComGames, normalizeChessCom, openingFromUrl, type ChessComGame } from './chesscom';
import { ApiError, getWithRetry, serial, type HttpDeps } from './http';
import { fetchLichessGames, lichessUrl, normalizeLichess, readNdjson, type LichessGame } from './lichess';

const PGN = '[White "a"]\n[Black "b"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';

/** fetch simulado: responde según la URL con una lista de respuestas en orden. */
function fakeFetch(routes: Record<string, (Response | Error | (() => Response))[]>) {
  const calls: { url: string; headers?: HeadersInit }[] = [];
  let active = 0;
  let maxActive = 0;
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, headers: init?.headers });
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, 5));
    active--;
    const key = Object.keys(routes).find((k) => url.includes(k));
    const queue = key ? routes[key] : undefined;
    const next = queue && (queue.length > 1 ? queue.shift() : queue[0]);
    if (!next) return new Response('not found', { status: 404 });
    if (next instanceof Error) throw next;
    return typeof next === 'function' ? next() : next.clone();
  }) as typeof fetch;
  return { impl, calls, maxActive: () => maxActive };
}

function deps(f: { impl: typeof fetch }) {
  const sleeps: number[] = [];
  const d: HttpDeps = {
    fetch: f.impl,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  };
  return { d, sleeps };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

const ccGame = (over: Partial<ChessComGame> = {}): ChessComGame => ({
  url: 'https://www.chess.com/game/live/1',
  uuid: 'u1',
  pgn: PGN,
  time_class: 'blitz',
  rules: 'chess',
  rated: true,
  end_time: 1_700_000_000,
  white: { username: 'Ana', rating: 1500, result: 'win' },
  black: { username: 'beto', rating: 1480, result: 'checkmated' },
  ...over,
});

describe('http', () => {
  it('reintenta ante un error de red con espera creciente', async () => {
    const f = fakeFetch({ '/x': [new TypeError('Failed to fetch'), new TypeError('Failed to fetch'), json({ ok: 1 })] });
    const { d, sleeps } = deps(f);
    const res = await getWithRetry('https://h/x', {}, d);
    expect(await res.json()).toEqual({ ok: 1 });
    expect(sleeps).toEqual([1000, 2000]);
  });

  it('ante un 429 espera lo que diga Retry-After (o el mínimo) y sigue', async () => {
    const f = fakeFetch({ '/x': [json({}, 429, { 'Retry-After': '30' }), json({ ok: 1 })] });
    const { d, sleeps } = deps(f);
    const waits: number[] = [];
    await getWithRetry('https://h/x', { rateLimitWaitMs: 10_000, onWait: (ms) => waits.push(ms) }, d);
    expect(sleeps).toEqual([30_000]);
    expect(waits).toEqual([30_000]);
  });

  it('se rinde después de varios 429', async () => {
    const f = fakeFetch({ '/x': [json({}, 429)] });
    const { d } = deps(f);
    await expect(getWithRetry('https://h/x', { maxRetries: 2 }, d)).rejects.toMatchObject({ code: 'rateLimited' });
  });

  it('traduce los errores HTTP', async () => {
    const { d } = deps(fakeFetch({ '/a': [json({}, 404)], '/b': [json({}, 401)], '/c': [json({}, 500)] }));
    await expect(getWithRetry('https://h/a', {}, d)).rejects.toMatchObject({ code: 'notFound' });
    await expect(getWithRetry('https://h/b', {}, d)).rejects.toMatchObject({ code: 'badToken' });
    await expect(getWithRetry('https://h/c', { maxRetries: 1 }, d)).rejects.toMatchObject({ code: 'server' });
  });

  it('se puede cancelar', async () => {
    const controller = new AbortController();
    controller.abort();
    const { d } = deps(fakeFetch({ '/x': [json({})] }));
    await expect(getWithRetry('https://h/x', { signal: controller.signal }, d)).rejects.toMatchObject({ code: 'aborted' });
  });

  it('serial: nunca corre dos tareas a la vez', async () => {
    let active = 0;
    let max = 0;
    const task = async () => {
      active++;
      max = Math.max(max, active);
      await new Promise((r) => setTimeout(r, 10));
      active--;
    };
    await Promise.all([serial(task), serial(task), serial(task)]);
    expect(max).toBe(1);
    // Una tarea que falla no traba a la siguiente.
    await expect(serial(async () => Promise.reject(new Error('x')))).rejects.toThrow('x');
    await expect(serial(async () => 7)).resolves.toBe(7);
  });
});

describe('Chess.com', () => {
  it('normaliza resultado, color del usuario y ritmo', () => {
    const g = normalizeChessCom(ccGame(), 'BETO')!;
    expect(g).toMatchObject({ result: '1-0', userColor: 'b', userResult: 'loss', timeClass: 'blitz', endTime: 1_700_000_000_000 });
    const draw = normalizeChessCom(ccGame({ white: { username: 'a', result: 'agreed' }, black: { username: 'b', result: 'agreed' } }), 'a')!;
    expect(draw).toMatchObject({ result: '1/2-1/2', userResult: 'draw' });
    expect(normalizeChessCom(ccGame({ time_class: 'daily' }), 'ana')!.timeClass).toBe('daily');
  });

  it('limpia el nombre de la apertura que viene en la URL', () => {
    expect(openingFromUrl('https://www.chess.com/openings/Pirc-Defense-Classical-Variation-4...Bg7-5.Be3-O-O-6.Qd2')).toBe('Pirc Defense Classical Variation');
    expect(openingFromUrl('https://www.chess.com/openings/Four-Knights-Game-Glek-Variation')).toBe('Four Knights Game Glek Variation');
    expect(openingFromUrl(undefined)).toBeUndefined();
  });

  it('descarta variantes y partidas sin PGN', () => {
    expect(normalizeChessCom(ccGame({ rules: 'chess960' }), 'ana')).toBeNull();
    expect(normalizeChessCom(ccGame({ pgn: undefined }), 'ana')).toBeNull();
  });

  it('trae los últimos N meses, de a uno y del más nuevo al más viejo', async () => {
    const base = 'https://api.chess.com/pub/player/ana/games/';
    const f = fakeFetch({
      '/games/archives': [json({ archives: [`${base}2026/09`, `${base}2026/10`, `${base}2026/11`] })],
      '/games/2026/11': [json({ games: [ccGame({ uuid: 'nov', end_time: 1_800_000_000 })] })],
      '/games/2026/10': [json({ games: [ccGame({ uuid: 'oct', end_time: 1_790_000_000 }), ccGame({ uuid: 'x', rules: 'bughouse' })] })],
      '/games/2026/09': [json({ games: [ccGame({ uuid: 'sep' })] })],
    });
    const { d } = deps(f);
    const progress: string[] = [];
    const games = await fetchChessComGames('Ana', { months: 2, onProgress: (p) => progress.push(`${p.step}/${p.steps}:${p.games}`) }, d);
    expect(games.map((g) => g.id)).toEqual(['nov', 'oct']);
    expect(f.calls.map((c) => c.url.replace('https://api.chess.com/pub/player/', ''))).toEqual([
      'ana/games/archives',
      'ana/games/2026/11',
      'ana/games/2026/10',
    ]);
    expect(f.maxActive()).toBe(1);
    expect(progress.at(-1)).toBe('2/2:2');
  });

  it('si un mes listado responde 404, lo saltea y trae los demás', async () => {
    const base = 'https://api.chess.com/pub/player/ana/games/';
    const f = fakeFetch({
      '/games/archives': [json({ archives: [`${base}2026/09`, `${base}2026/10`, `${base}2026/11`] })],
      '/games/2026/11': [json({ games: [ccGame({ uuid: 'nov', end_time: 1_800_000_000 })] })],
      '/games/2026/10': [json({ code: 0, message: 'not found' }, 404)],
      '/games/2026/09': [json({ games: [ccGame({ uuid: 'sep' })] })],
    });
    const { d } = deps(f);
    const progress: string[] = [];
    const games = await fetchChessComGames('ana', { months: 3, onProgress: (p) => progress.push(`${p.step}/${p.steps}:${p.games}`) }, d);
    expect(games.map((g) => g.id)).toEqual(['nov', 'sep']);
    expect(progress.at(-1)).toBe('3/3:2');
    // Otros errores del mes siguen cortando la búsqueda.
    const g = fakeFetch({
      '/games/archives': [json({ archives: [`${base}2026/11`] })],
      '/games/2026/11': [json({}, 401)],
    });
    await expect(fetchChessComGames('ana', { months: 1 }, deps(g).d)).rejects.toMatchObject({ code: 'badToken' });
  });

  it('usuario inexistente → notFound; usuario inválido → invalid', async () => {
    const { d } = deps(fakeFetch({ '/archives': [json({ code: 0, message: 'User not found' }, 404)] }));
    await expect(fetchChessComGames('nadie', { months: 1 }, d)).rejects.toMatchObject({ code: 'notFound' });
    await expect(fetchChessComGames('no válido!', { months: 1 }, d)).rejects.toBeInstanceOf(ApiError);
  });
});

const liGame = (over: Partial<LichessGame> = {}): LichessGame => ({
  id: 'abc12345',
  rated: true,
  variant: 'standard',
  speed: 'blitz',
  createdAt: 1,
  lastMoveAt: 1_795_905_772_893,
  status: 'mate',
  players: { white: { user: { name: 'Thibault', id: 'thibault' }, rating: 1749 }, black: { user: { name: 'Otro', id: 'otro' }, rating: 1752 } },
  winner: 'white',
  opening: { eco: 'C01', name: 'French Defense' },
  pgn: PGN,
  ...over,
});

function ndjsonResponse(objects: unknown[], chunkSize = 37, status = 200) {
  const text = objects.map((o) => JSON.stringify(o)).join('\n') + '\n';
  const bytes = new TextEncoder().encode(text);
  return () =>
    new Response(
      new ReadableStream({
        start(controller) {
          for (let i = 0; i < bytes.length; i += chunkSize) controller.enqueue(bytes.slice(i, i + chunkSize));
          controller.close();
        },
      }),
      { status, headers: { 'Content-Type': 'application/x-ndjson' } },
    );
}

describe('Lichess', () => {
  it('arma la URL con max, since, perfType y pgnInJson', () => {
    const url = new URL(lichessUrl('Thibault', { max: 50, since: 1700000000000, perfTypes: ['blitz', 'rapid'] }));
    expect(url.pathname).toBe('/api/games/user/Thibault');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ max: '50', since: '1700000000000', perfType: 'blitz,rapid', pgnInJson: 'true', clocks: 'true' });
  });

  it('normaliza partidas, la IA y descarta variantes', () => {
    expect(normalizeLichess(liGame(), 'thibault')).toMatchObject({ result: '1-0', userColor: 'w', userResult: 'win', opening: 'C01 French Defense' });
    expect(normalizeLichess(liGame({ winner: undefined, status: 'draw' }), 'otro')).toMatchObject({ result: '1/2-1/2', userColor: 'b', userResult: 'draw' });
    expect(normalizeLichess(liGame({ speed: 'correspondence' }), 'otro')!.timeClass).toBe('daily');
    expect(normalizeLichess(liGame({ players: { white: { aiLevel: 5 }, black: { user: { name: 'Otro', id: 'otro' } } } }), 'otro')!.white.name).toBe('Stockfish nivel 5');
    expect(normalizeLichess(liGame({ variant: 'chess960' }), 'thibault')).toBeNull();
  });

  it('lee NDJSON aunque las líneas lleguen cortadas en pedazos', async () => {
    const seen: unknown[] = [];
    const body = ndjsonResponse([{ a: 1 }, { b: 'ñandú ♞' }, { c: [1, 2] }], 3)().body!;
    await readNdjson(body, (v) => seen.push(v));
    expect(seen).toEqual([{ a: 1 }, { b: 'ñandú ♞' }, { c: [1, 2] }]);
  });

  it('descarga en stream, manda el token y avisa el progreso', async () => {
    const f = fakeFetch({ '/api/games/user/thibault': [ndjsonResponse([liGame({ id: '1' }), liGame({ id: '2', variant: 'atomic' }), liGame({ id: '3' })])] });
    const { d } = deps(f);
    const progress: number[] = [];
    const games = await fetchLichessGames('thibault', { max: 10, token: ' lip_abc ', onProgress: (p) => progress.push(p.games) }, d);
    expect(games.map((g) => g.id)).toEqual(['1', '3']);
    expect((f.calls[0].headers as Record<string, string>).Authorization).toBe('Bearer lip_abc');
    expect((f.calls[0].headers as Record<string, string>).Accept).toBe('application/x-ndjson');
    expect(progress.at(-1)).toBe(2);
  });

  it('sin token no manda Authorization', async () => {
    const f = fakeFetch({ '/api/games/user/': [ndjsonResponse([])] });
    const { d } = deps(f);
    await fetchLichessGames('thibault', { max: 5 }, d);
    expect((f.calls[0].headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('ante un 429 espera un minuto completo', async () => {
    const f = fakeFetch({ '/api/games/user/': [json({}, 429), ndjsonResponse([liGame()])] });
    const { d, sleeps } = deps(f);
    const games = await fetchLichessGames('thibault', { max: 5 }, d);
    expect(sleeps).toEqual([60_000]);
    expect(games).toHaveLength(1);
  });

  it('token inválido → badToken; usuario inexistente → notFound', async () => {
    const { d } = deps(fakeFetch({ '/user/malo': [json({ error: 'No such token' }, 401)], '/user/nadie': [json({ error: 'Not found' }, 404)] }));
    await expect(fetchLichessGames('malo', { max: 1, token: 'x' }, d)).rejects.toMatchObject({ code: 'badToken' });
    await expect(fetchLichessGames('nadie', { max: 1 }, d)).rejects.toMatchObject({ code: 'notFound' });
  });

  it('404 de un usuario que existe → blocked (filtro anti-robots de Lichess)', async () => {
    const f = fakeFetch({ '/api/games/user/thibault': [json({ error: 'Not found' }, 404)], '/api/user/thibault': [json({ id: 'thibault' })] });
    const { d } = deps(f);
    await expect(fetchLichessGames('thibault', { max: 1 }, d)).rejects.toMatchObject({ code: 'blocked' });
    expect(f.calls.map((c) => new URL(c.url).pathname)).toEqual(['/api/games/user/thibault', '/api/user/thibault']);
  });
});

import { filterGames, NO_FILTERS } from './filters';
import type { OnlineGame } from './types';

describe('filtros de la lista', () => {
  const day = (iso: string) => new Date(iso + 'T12:00:00').getTime();
  const base = normalizeChessCom(ccGame(), 'ana')!;
  const games: OnlineGame[] = [
    { ...base, id: '1', timeClass: 'blitz', userResult: 'win', userColor: 'w', endTime: day('2026-11-01') },
    { ...base, id: '2', timeClass: 'rapid', userResult: 'loss', userColor: 'b', endTime: day('2026-11-15') },
    { ...base, id: '3', timeClass: 'blitz', userResult: 'draw', userColor: 'b', endTime: day('2026-11-20') },
  ];
  const ids = (f: Partial<typeof NO_FILTERS>) => filterGames(games, { ...NO_FILTERS, ...f }).map((g) => g.id);

  it('por ritmo, resultado y color', () => {
    expect(ids({})).toEqual(['1', '2', '3']);
    expect(ids({ timeClass: 'blitz' })).toEqual(['1', '3']);
    expect(ids({ result: 'loss' })).toEqual(['2']);
    expect(ids({ color: 'b', timeClass: 'blitz' })).toEqual(['3']);
  });

  it('por fechas, con los extremos incluidos', () => {
    expect(ids({ from: '2026-11-15' })).toEqual(['2', '3']);
    expect(ids({ to: '2026-11-15' })).toEqual(['1', '2']);
    expect(ids({ from: '2026-11-02', to: '2026-11-19' })).toEqual(['2']);
  });
});

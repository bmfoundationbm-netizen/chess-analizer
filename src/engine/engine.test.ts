import { createRequire } from 'node:module';
import { afterAll, describe, expect, it } from 'vitest';
import { parsePgnGame } from '../chess/pgn';
import { START_FEN } from '../chess/fen';
import { analyzeGame, terminalEval } from './analyzer';
import { MemoryCache, cacheKey } from './cache';
import { AbortedError, Engine, type EngineTransport } from './engine';
import { LineCollector, parseBestMove, parseInfo } from './uci';
import type { PositionEval } from './types';

describe('parser UCI', () => {
  it('lee depth, multipv, score y pv', () => {
    const info = parseInfo(
      'info depth 10 seldepth 17 multipv 2 score cp -36 nodes 29808 nps 334921 hashfull 9 time 89 pv c7c5 g1f3 e7e6',
    );
    expect(info).toMatchObject({ depth: 10, multipv: 2, score: { cp: -36 }, bound: false, pv: ['c7c5', 'g1f3', 'e7e6'], nodes: 29808 });
  });

  it('lee mates y cotas', () => {
    expect(parseInfo('info depth 5 score mate -3 pv e1e2')?.score).toEqual({ mate: -3 });
    expect(parseInfo('info depth 5 score cp 20 lowerbound pv e2e4')?.bound).toBe(true);
  });

  it('ignora líneas sin evaluación', () => {
    expect(parseInfo('info string NNUE evaluation using nn.bin')).toBeNull();
    expect(parseInfo('info depth 1 currmove e2e4 currmovenumber 1')).toBeNull();
    expect(parseInfo('readyok')).toBeNull();
  });

  it('lee bestmove', () => {
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toBe('e2e4');
    expect(parseBestMove('bestmove (none)')).toBeNull();
    expect(parseBestMove('info depth 1')).toBeUndefined();
  });

  it('pasa la evaluación al punto de vista de las blancas', () => {
    const c = new LineCollector();
    c.add(parseInfo('info depth 3 multipv 1 score cp 50 pv e7e5')!);
    c.add(parseInfo('info depth 3 multipv 2 score mate 2 pv d8h4')!);
    const lines = c.result('b');
    expect(lines[0].score).toEqual({ cp: -50 });
    expect(lines[1].score).toEqual({ mate: -2 });
    expect(c.depth).toBe(3);
  });
});

/** Motor de mentira: responde lo mínimo de UCI con una línea fija. */
function fakeTransport(delayMs = 5): EngineTransport & { sent: string[] } {
  let listener: (l: string) => void = () => {};
  let pending: ReturnType<typeof setTimeout> | null = null;
  const sent: string[] = [];
  const emit = (l: string) => setTimeout(() => listener(l), 0);
  return {
    sent,
    send(cmd) {
      sent.push(cmd);
      if (cmd === 'uci') emit('uciok');
      else if (cmd === 'isready') emit('readyok');
      else if (cmd.startsWith('go')) {
        pending = setTimeout(() => {
          listener('info depth 1 multipv 1 score cp 10 pv e2e4');
          listener('bestmove e2e4');
          pending = null;
        }, delayMs);
      } else if (cmd === 'stop' && pending) {
        clearTimeout(pending);
        pending = null;
        emit('bestmove e2e4');
      }
    },
    onLine(l) {
      listener = l;
    },
    terminate() {},
  };
}

describe('cola del motor', () => {
  it('analiza de a una posición por vez, en orden', async () => {
    const t = fakeTransport();
    const engine = new Engine(t);
    const results = await Promise.all([
      engine.analyze(START_FEN, { depth: 5, multiPv: 1 }),
      engine.analyze(START_FEN, { depth: 6, multiPv: 2 }),
    ]);
    expect(results[0].lines[0].pv[0]).toBe('e2e4');
    const gos = t.sent.filter((c) => c.startsWith('go'));
    expect(gos).toEqual(['go depth 5', 'go depth 6']);
    expect(t.sent).toContain('setoption name MultiPV value 2');
  });

  it('stop corta el análisis actual y cancelAll descarta la cola', async () => {
    const t = fakeTransport(1000);
    const engine = new Engine(t);
    const settled = Promise.allSettled([
      engine.analyze(START_FEN, { depth: 30, multiPv: 1 }),
      engine.analyze(START_FEN, { depth: 30, multiPv: 1 }),
    ]);
    await engine.ready();
    await new Promise((r) => setTimeout(r, 20));
    engine.cancelAll();
    for (const r of await settled) {
      expect(r.status).toBe('rejected');
      expect((r as PromiseRejectedResult).reason).toBeInstanceOf(AbortedError);
    }
    expect(engine.busy).toBe(false);
  });
});

describe('caché', () => {
  it('ignora los contadores de jugadas en la clave', async () => {
    const cache = new MemoryCache();
    const e: PositionEval = { fen: START_FEN, depth: 12, lines: [] };
    await cache.set(e, 12, 2);
    const other = START_FEN.replace(/0 1$/, '4 9');
    expect(await cache.get(other, 12, 2)).toEqual({ ...e, fen: other });
    expect(await cache.get(START_FEN, 18, 2)).toBeUndefined();
    expect(cacheKey(START_FEN, 12, 2)).toBe(`12|2|${START_FEN.split(' ').slice(0, 4).join(' ')}`);
  });
});

describe('posiciones terminales', () => {
  it('no le pregunta al motor por un mate o un ahogado', () => {
    expect(terminalEval('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')?.terminal).toBe('checkmate');
    expect(terminalEval(START_FEN)).toBeNull();
  });
});

// Integración con Stockfish de verdad (el mismo motor WASM que usa la app, en Node).
const require = createRequire(import.meta.url);
function nodeTransport(): EngineTransport {
  let listener: (l: string) => void = () => {};
  const sf = require('stockfish')('lite-single', (line: string) => listener(line));
  return {
    send: (c) => sf.processCommand(c),
    onLine: (l) => {
      listener = l;
    },
    terminate: () => sf.terminate(),
  };
}

describe('Stockfish real', () => {
  const engine = new Engine(nodeTransport());
  afterAll(() => engine.terminate());

  it('encuentra el mate en 1', async () => {
    // Mate del pastor: Dxf7#
    const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
    const result = await engine.analyze(fen, { depth: 8, multiPv: 2 });
    expect(result.lines[0].pv[0]).toBe('h5f7');
    expect(result.lines[0].score).toEqual({ mate: 1 });
    expect(result.lines).toHaveLength(2);
  });

  it('da la evaluación desde las blancas aunque muevan las negras', async () => {
    // Las negras están sin dama: tiene que dar ventaja grande para las blancas.
    const fen = 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2';
    const result = await engine.analyze(fen, { depth: 8, multiPv: 1 });
    expect(result.lines[0].score.cp).toBeGreaterThan(500);
  });

  it('analiza una partida entera, usa el caché y se puede cancelar', async () => {
    const game = parsePgnGame('1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0');
    const cache = new MemoryCache();
    const seen: number[] = [];
    await analyzeGame(engine, cache, game, {
      depth: 8,
      multiPv: 2,
      signal: new AbortController().signal,
      onPosition: (ply) => seen.push(ply),
    });
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(await cache.count()).toBe(7); // la posición final de mate no se guarda

    const fromCache: boolean[] = [];
    await analyzeGame(engine, cache, game, {
      depth: 8,
      multiPv: 2,
      signal: new AbortController().signal,
      onPosition: (_, __, cached) => fromCache.push(cached),
    });
    expect(fromCache.every(Boolean)).toBe(true);

    const controller = new AbortController();
    const partial: number[] = [];
    const run = analyzeGame(engine, new MemoryCache(), game, {
      depth: 30,
      multiPv: 2,
      signal: controller.signal,
      onPosition: (ply) => partial.push(ply),
    });
    setTimeout(() => controller.abort(), 50);
    await expect(run).rejects.toBeInstanceOf(AbortedError);
    expect(partial.length).toBeLessThan(8);
    expect(engine.busy).toBe(false);
  }, 60_000);
});

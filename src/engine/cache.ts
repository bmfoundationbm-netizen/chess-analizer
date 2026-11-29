import { openDB, type IDBPDatabase } from 'idb';
import { positionKey } from '../chess/fen';
import type { PositionEval } from './types';

/** Caché de evaluaciones por posición + profundidad + cantidad de líneas. */
export interface EvalCache {
  get(fen: string, depth: number, multiPv: number): Promise<PositionEval | undefined>;
  set(evaluation: PositionEval, depth: number, multiPv: number): Promise<void>;
  clear(): Promise<void>;
  count(): Promise<number>;
}

export function cacheKey(fen: string, depth: number, multiPv: number): string {
  return `${depth}|${multiPv}|${positionKey(fen)}`;
}

/** Caché en memoria (tests, o navegadores sin IndexedDB). */
export class MemoryCache implements EvalCache {
  private map = new Map<string, PositionEval>();
  async get(fen: string, depth: number, multiPv: number) {
    const hit = this.map.get(cacheKey(fen, depth, multiPv));
    return hit && { ...hit, fen };
  }
  async set(evaluation: PositionEval, depth: number, multiPv: number) {
    this.map.set(cacheKey(evaluation.fen, depth, multiPv), evaluation);
  }
  async clear() {
    this.map.clear();
  }
  async count() {
    return this.map.size;
  }
}

const DB_NAME = 'chess-analizer';
const STORE = 'evals';

/** Caché persistente en IndexedDB: una partida ya analizada vuelve a abrir al instante. */
export class IdbCache implements EvalCache {
  private db: Promise<IDBPDatabase>;
  constructor() {
    this.db = openDB(DB_NAME, 1, {
      upgrade(db) {
        db.createObjectStore(STORE);
      },
    });
  }
  async get(fen: string, depth: number, multiPv: number) {
    try {
      const hit = (await (await this.db).get(STORE, cacheKey(fen, depth, multiPv))) as PositionEval | undefined;
      // La clave ignora los contadores de jugadas: devolvemos el FEN pedido.
      return hit && { ...hit, fen };
    } catch {
      return undefined;
    }
  }
  async set(evaluation: PositionEval, depth: number, multiPv: number) {
    try {
      await (await this.db).put(STORE, evaluation, cacheKey(evaluation.fen, depth, multiPv));
    } catch {
      /* sin espacio o modo privado: seguimos sin caché */
    }
  }
  async clear() {
    await (await this.db).clear(STORE);
  }
  async count() {
    return (await this.db).count(STORE);
  }
}

export function createCache(): EvalCache {
  return typeof indexedDB === 'undefined' ? new MemoryCache() : new IdbCache();
}

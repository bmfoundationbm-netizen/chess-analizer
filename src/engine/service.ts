import { createCache, type EvalCache } from './cache';
import { Engine, workerTransport } from './engine';

export interface EngineInfo {
  multiThread: boolean;
  threads: number;
}

let engine: Engine | null = null;
let cache: EvalCache | null = null;
let loadError: string | null = null;

/** El motor multi-hilo necesita SharedArrayBuffer, que solo existe con cross-origin isolation. */
export function engineInfo(): EngineInfo {
  const isolated = typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined';
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 1 : 1;
  const threads = isolated ? Math.max(1, Math.min(cores - 1, 4)) : 1;
  return { multiThread: isolated && threads > 1, threads };
}

const listeners = new Set<(error: string) => void>();
export function onEngineError(listener: (error: string) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** El motor se crea recién cuando hace falta (descarga ~1,8 MB la primera vez). */
export function getEngine(): Engine {
  if (engine) return engine;
  const { multiThread, threads } = engineInfo();
  const flavor = multiThread ? 'lite' : 'lite-single';
  const url = new URL(`engine/stockfish-${flavor}.js`, document.baseURI);
  const worker = new Worker(url);
  worker.addEventListener('error', (e) => {
    loadError = e.message || 'error';
    listeners.forEach((l) => l(loadError!));
  });
  engine = new Engine(workerTransport(worker), { threads, hashMb: multiThread ? 64 : 32 });
  return engine;
}

export function engineError(): string | null {
  return loadError;
}

export function getCache(): EvalCache {
  cache ??= createCache();
  return cache;
}

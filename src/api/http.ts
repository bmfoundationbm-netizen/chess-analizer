/**
 * Cliente HTTP compartido por las APIs de Chess.com y Lichess.
 *
 * - Una sola request a la vez en toda la app (las dos APIs lo piden: en
 *   paralelo devuelven 429).
 * - Reintentos con espera creciente ante errores de red y 5xx.
 * - Ante un 429 espera lo que diga Retry-After o el mínimo de cada sitio
 *   (Lichess pide un minuto completo) y reintenta.
 */

export type ApiErrorCode = 'notFound' | 'blocked' | 'rateLimited' | 'network' | 'badToken' | 'server' | 'aborted' | 'invalid';

export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    public status?: number,
    detail?: string,
  ) {
    super(detail ?? code);
    this.name = 'ApiError';
  }
}

export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Espera mínima ante un 429, en ms. */
  rateLimitWaitMs?: number;
  /** Se avisa antes de cada espera (para mostrar «esperando N s»). */
  onWait?: (ms: number, reason: 'rateLimit' | 'retry') => void;
  maxRetries?: number;
}

export interface HttpDeps {
  fetch: typeof fetch;
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
}

export function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ApiError('aborted'));
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new ApiError('aborted'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

const defaultDeps: HttpDeps = {
  fetch: (...args) => globalThis.fetch(...args),
  sleep: abortableSleep,
};

/** Cola global: cada request espera a que termine la anterior (incluida su lectura). */
let tail: Promise<unknown> = Promise.resolve();

export function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = tail.then(task, task);
  tail = run.catch(() => undefined);
  return run;
}

function retryAfterMs(res: Response): number | null {
  const value = res.headers.get('Retry-After');
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : null;
}

/**
 * Hace un GET con reintentos. Devuelve la Response con status 2xx; el que
 * llama la lee. Hay que usarla dentro de `serial` para respetar el orden.
 */
export async function getWithRetry(url: string, options: RequestOptions = {}, deps: HttpDeps = defaultDeps): Promise<Response> {
  const { headers, signal, rateLimitWaitMs = 10_000, onWait, maxRetries = 3 } = options;
  let attempt = 0;
  for (;;) {
    if (signal?.aborted) throw new ApiError('aborted');
    let res: Response;
    try {
      res = await deps.fetch(url, { headers, signal });
    } catch (e) {
      if (signal?.aborted || (e as Error)?.name === 'AbortError') throw new ApiError('aborted');
      if (attempt >= maxRetries) throw new ApiError('network', undefined, (e as Error)?.message);
      const wait = 1000 * 2 ** attempt;
      onWait?.(wait, 'retry');
      await deps.sleep(wait, signal);
      attempt++;
      continue;
    }

    if (res.ok) return res;
    // Se lee el cuerpo del error (es corto) para que esta request termine del
    // todo antes de la siguiente: si no, su descarga se pisa con la próxima.
    await res.text().catch(() => undefined);
    if (res.status === 404) throw new ApiError('notFound', 404);
    if (res.status === 401 || res.status === 403) throw new ApiError('badToken', res.status);
    if (res.status === 429) {
      if (attempt >= maxRetries) throw new ApiError('rateLimited', 429);
      const wait = Math.max(rateLimitWaitMs, retryAfterMs(res) ?? 0);
      onWait?.(wait, 'rateLimit');
      await deps.sleep(wait, signal);
      attempt++;
      continue;
    }
    if (res.status >= 500 && attempt < maxRetries) {
      const wait = 1000 * 2 ** attempt;
      onWait?.(wait, 'retry');
      await deps.sleep(wait, signal);
      attempt++;
      continue;
    }
    throw new ApiError(res.status >= 500 ? 'server' : 'invalid', res.status);
  }
}

import { sideToMove } from '../chess/fen';
import { parseBestMove, parseInfo, LineCollector } from './uci';
import type { AnalyzeOptions, PositionEval } from './types';

/** Lo mínimo que necesitamos de un Worker (sirve también para el motor de Node en los tests). */
export interface EngineTransport {
  send(command: string): void;
  onLine(listener: (line: string) => void): void;
  terminate(): void;
}

export interface EngineSettings {
  threads: number;
  hashMb: number;
}

export class AbortedError extends Error {
  constructor() {
    super('aborted');
    this.name = 'AbortedError';
  }
}

interface Job {
  fen: string;
  options: AnalyzeOptions;
  onUpdate?: (partial: PositionEval) => void;
  resolve: (result: PositionEval) => void;
  reject: (error: unknown) => void;
  aborted?: boolean;
  searching?: boolean;
}

/**
 * Habla UCI con Stockfish. Los análisis se encolan y corren de a uno; `stop()`
 * corta el que está corriendo (devuelve lo calculado hasta ahí, marcado como
 * incompleto) y `cancelAll()` además descarta los que esperaban.
 */
export class Engine {
  private listeners = new Set<(line: string) => void>();
  private queue: Job[] = [];
  private running: Job | null = null;
  private multiPv = 1;
  private readyPromise: Promise<void>;
  private dead = false;

  constructor(
    private transport: EngineTransport,
    private settings: EngineSettings = { threads: 1, hashMb: 32 },
  ) {
    transport.onLine((line) => this.listeners.forEach((l) => l(line)));
    this.readyPromise = this.init();
  }

  private waitFor(predicate: (line: string) => boolean): Promise<string> {
    return new Promise((resolve) => {
      const listener = (line: string) => {
        if (predicate(line)) {
          this.listeners.delete(listener);
          resolve(line);
        }
      };
      this.listeners.add(listener);
    });
  }

  private async init(): Promise<void> {
    const uciok = this.waitFor((l) => l === 'uciok');
    this.transport.send('uci');
    await uciok;
    if (this.settings.threads > 1) this.transport.send(`setoption name Threads value ${this.settings.threads}`);
    this.transport.send(`setoption name Hash value ${this.settings.hashMb}`);
    await this.isReady();
  }

  private async isReady(): Promise<void> {
    const ready = this.waitFor((l) => l === 'readyok');
    this.transport.send('isready');
    await ready;
  }

  ready(): Promise<void> {
    return this.readyPromise;
  }

  /** Avisa que empieza otra partida (limpia la tabla hash). */
  async newGame(): Promise<void> {
    await this.readyPromise;
    this.transport.send('ucinewgame');
    await this.isReady();
  }

  analyze(fen: string, options: AnalyzeOptions, onUpdate?: (partial: PositionEval) => void): Promise<PositionEval> {
    if (this.dead) return Promise.reject(new AbortedError());
    return new Promise((resolve, reject) => {
      this.queue.push({ fen, options, onUpdate, resolve, reject });
      void this.pump();
    });
  }

  private async pump(): Promise<void> {
    if (this.running) return;
    const job = this.queue.shift();
    if (!job) return;
    this.running = job;
    try {
      await this.readyPromise;
      job.resolve(await this.search(job));
    } catch (e) {
      job.reject(e);
    } finally {
      this.running = null;
      void this.pump();
    }
  }

  private async search(job: Job): Promise<PositionEval> {
    const { fen, options } = job;
    if (job.aborted) throw new AbortedError();
    if (options.multiPv !== this.multiPv) {
      this.transport.send(`setoption name MultiPV value ${options.multiPv}`);
      this.multiPv = options.multiPv;
    }
    const stm = sideToMove(fen);
    const collector = new LineCollector();
    let lastReported = 0;

    const done = new Promise<void>((resolve) => {
      const listener = (line: string) => {
        const info = parseInfo(line);
        if (info) {
          collector.add(info);
          // Avisamos una vez por profundidad completa (cuando llega la última línea multipv).
          if (job.onUpdate && info.multipv === options.multiPv && info.depth > lastReported) {
            lastReported = info.depth;
            job.onUpdate({ fen, depth: info.depth, lines: collector.result(stm) });
          }
          return;
        }
        if (parseBestMove(line) !== undefined) {
          this.listeners.delete(listener);
          resolve();
        }
      };
      this.listeners.add(listener);
    });

    job.searching = true;
    this.transport.send(`position fen ${fen}`);
    this.transport.send(`go depth ${options.depth}` + (options.movetime ? ` movetime ${options.movetime}` : ''));
    await done;
    job.searching = false;
    if (job.aborted) throw new AbortedError();
    return { fen, depth: collector.depth, lines: collector.result(stm) };
  }

  /** Corta la búsqueda actual. La promesa de ese análisis se rechaza con AbortedError. */
  stop(): void {
    const job = this.running;
    if (!job || job.aborted) return;
    job.aborted = true;
    if (job.searching) this.transport.send('stop');
  }

  /** Corta la búsqueda actual y descarta todo lo que estaba en cola. */
  cancelAll(): void {
    const pending = this.queue.splice(0);
    pending.forEach((job) => job.reject(new AbortedError()));
    this.stop();
  }

  get busy(): boolean {
    return this.running !== null || this.queue.length > 0;
  }

  terminate(): void {
    this.dead = true;
    this.cancelAll();
    this.transport.terminate();
  }
}

/** Transporte sobre un Web Worker del navegador. */
export function workerTransport(worker: Worker): EngineTransport {
  return {
    send: (command) => worker.postMessage(command),
    onLine: (listener) => {
      worker.onmessage = (e: MessageEvent) => {
        if (typeof e.data === 'string') listener(e.data);
      };
    },
    terminate: () => worker.terminate(),
  };
}

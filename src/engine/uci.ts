import { toWhitePov, type Score } from '../analysis/winPercent';
import type { EngineLine } from './types';

export interface InfoLine {
  depth: number;
  multipv: number;
  score: Score;
  /** true si es una cota (lowerbound/upperbound) y no un valor exacto. */
  bound: boolean;
  pv: string[];
  nodes?: number;
  nps?: number;
}

/**
 * Lee una línea «info» de UCI. Devuelve null si no trae evaluación y jugadas
 * (por ejemplo «info string …» o «info currmove …»).
 * La evaluación queda desde el punto de vista de quien mueve, como la da el motor.
 */
export function parseInfo(line: string): InfoLine | null {
  if (!line.startsWith('info ')) return null;
  const tokens = line.split(/\s+/);
  let depth = 0;
  let multipv = 1;
  let score: Score | null = null;
  let bound = false;
  let pv: string[] = [];
  let nodes: number | undefined;
  let nps: number | undefined;

  for (let i = 1; i < tokens.length; i++) {
    const tok = tokens[i];
    switch (tok) {
      case 'depth':
        depth = Number(tokens[++i]);
        break;
      case 'multipv':
        multipv = Number(tokens[++i]);
        break;
      case 'nodes':
        nodes = Number(tokens[++i]);
        break;
      case 'nps':
        nps = Number(tokens[++i]);
        break;
      case 'score': {
        const kind = tokens[++i];
        const value = Number(tokens[++i]);
        score = kind === 'mate' ? { mate: value } : { cp: value };
        if (tokens[i + 1] === 'lowerbound' || tokens[i + 1] === 'upperbound') {
          bound = true;
          i++;
        }
        break;
      }
      case 'pv':
        pv = tokens.slice(i + 1).filter(Boolean);
        i = tokens.length;
        break;
      case 'string':
        return null;
      default:
        break;
    }
  }
  if (!score || pv.length === 0 || !depth) return null;
  return { depth, multipv, score, bound, pv, nodes, nps };
}

/** Lee «bestmove e2e4 ponder e7e5». Devuelve la jugada o null («(none)»). */
export function parseBestMove(line: string): string | null | undefined {
  if (!line.startsWith('bestmove')) return undefined;
  const move = line.split(/\s+/)[1];
  return move && move !== '(none)' ? move : null;
}

/** Convierte una línea info a EngineLine con la evaluación desde las blancas. */
export function toEngineLine(info: InfoLine, sideToMove: 'w' | 'b'): EngineLine {
  return { multipv: info.multipv, depth: info.depth, score: toWhitePov(info.score, sideToMove), pv: info.pv };
}

/**
 * Acumula líneas info y se queda con la última línea completa de cada multipv.
 * Las cotas se ignoran salvo que no haya nada mejor para ese multipv.
 */
export class LineCollector {
  private lines = new Map<number, InfoLine>();

  add(info: InfoLine): void {
    const prev = this.lines.get(info.multipv);
    if (info.bound && prev && !prev.bound && prev.depth >= info.depth) return;
    this.lines.set(info.multipv, info);
  }

  /** Líneas ordenadas por multipv. */
  result(sideToMove: 'w' | 'b'): EngineLine[] {
    return [...this.lines.values()].sort((a, b) => a.multipv - b.multipv).map((l) => toEngineLine(l, sideToMove));
  }

  get depth(): number {
    return this.lines.get(1)?.depth ?? 0;
  }
}

import { Chess } from 'chess.js';
import { START_FEN } from './fen';
import { fnv1a } from './hash';
import { toMoveRecord } from './line';
import type { GameRecord, GameResult, GameSource, GameSummary } from './types';

const TAG_LINE = /^\s*\[([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\s*\]/;
const TAG_GLOBAL = /^\s*\[([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\s*\]/gm;
const RESULT_TOKEN = /^(1-0|0-1|1\/2-1\/2|\*)$/;

export class PgnError extends Error {
  constructor(
    public code: 'empty' | 'illegal' | 'syntax' | 'variant',
    public detail?: string,
  ) {
    super(detail ?? code);
  }
}

function normalize(text: string): string {
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

/**
 * Separa un texto con una o varias partidas PGN. Corta cuando aparece una
 * etiqueta nueva después de las jugadas, o jugadas nuevas después de un
 * resultado. Respeta comentarios {…} de varias líneas y variantes (…).
 */
export function splitPgn(input: string): string[] {
  const lines = normalize(input).split('\n');
  const games: string[][] = [];
  let current: string[] = [];
  let seenMoves = false;
  let ended = false;
  let inBrace = false;
  let parenDepth = 0;

  const flush = () => {
    if (current.some((l) => l.trim())) games.push(current);
    current = [];
    seenMoves = false;
    ended = false;
    parenDepth = 0;
  };

  for (const line of lines) {
    if (!inBrace && line.startsWith('%')) continue; // línea de escape del estándar PGN

    if (!inBrace && TAG_LINE.test(line)) {
      if (seenMoves || ended) flush();
      current.push(line);
      continue;
    }

    // Texto de jugadas: buscamos las fichas fuera de comentarios y variantes.
    let topLevel = '';
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inBrace) {
        if (ch === '}') inBrace = false;
        continue;
      }
      if (ch === ';') break; // comentario hasta fin de línea
      if (ch === '{') inBrace = true;
      else if (ch === '(') parenDepth++;
      else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
      else {
        if (parenDepth === 0) topLevel += ch;
        continue;
      }
      topLevel += ' '; // separa las fichas que rodean al comentario o variante
    }

    const tokens = topLevel.split(/\s+/).filter(Boolean);
    if (ended && tokens.length > 0) flush();
    current.push(line);
    for (const token of tokens) {
      if (RESULT_TOKEN.test(token)) ended = true;
      else seenMoves = true;
    }
  }
  flush();
  return games.map((g) => g.join('\n').trim()).filter(Boolean);
}

export function readHeaders(pgn: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const m of pgn.matchAll(TAG_GLOBAL)) {
    headers[m[1]] = m[2].replace(/\\(["\\])/g, '$1');
  }
  return headers;
}

function cleanDate(date?: string): string | undefined {
  if (!date || date.startsWith('????')) return undefined;
  return date.replace(/\.\?\?/g, '');
}

/** Resumen sin validar jugadas: sirve para listar miles de partidas rápido. */
export function summarizePgn(pgn: string, index: number): GameSummary {
  const h = readHeaders(pgn);
  const body = pgn.replace(TAG_GLOBAL, '').replace(/\{[^}]*\}/g, ' ').replace(/\([^)]*\)/g, ' ');
  const numbers = [...body.matchAll(/(\d+)\s*\.(?!\d)/g)].map((m) => Number(m[1]));
  const moveCount = numbers.length ? Math.max(...numbers) : 0;
  return {
    index,
    white: h.White && h.White !== '?' ? h.White : '',
    black: h.Black && h.Black !== '?' ? h.Black : '',
    whiteElo: h.WhiteElo && h.WhiteElo !== '?' ? h.WhiteElo : undefined,
    blackElo: h.BlackElo && h.BlackElo !== '?' ? h.BlackElo : undefined,
    result: h.Result ?? '*',
    date: cleanDate(h.UTCDate ?? h.Date),
    event: h.Event && h.Event !== '?' ? h.Event : undefined,
    moveCount,
    raw: pgn,
  };
}

/** Lee la marca [%clk h:mm:ss(.d)] de un comentario y la pasa a segundos. */
export function parseClock(comment: string | undefined): number | undefined {
  if (!comment) return undefined;
  const m = comment.match(/\[%clk\s+(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)\]/);
  if (!m) return undefined;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function stripCommands(comment: string): string {
  return comment.replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
}

function toResult(value: string | undefined): GameResult {
  return value === '1-0' || value === '0-1' || value === '1/2-1/2' ? value : '*';
}

function toRating(value: string | undefined): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

const SUPPORTED_VARIANTS = new Set(['', 'standard', 'from position', 'fromposition']);

/** Valida todas las jugadas de una partida y arma el registro completo. */
export function parsePgnGame(pgn: string, source: GameSource = 'pgn'): GameRecord {
  const text = normalize(pgn).trim();
  if (!text) throw new PgnError('empty');

  const headers = readHeaders(text);
  const variant = (headers.Variant ?? '').trim().toLowerCase();
  if (!SUPPORTED_VARIANTS.has(variant)) throw new PgnError('variant', headers.Variant);

  const chess = new Chess();
  try {
    chess.loadPgn(text);
  } catch (e) {
    const message = (e as Error).message;
    throw new PgnError(/Invalid move/i.test(message) ? 'illegal' : 'syntax', message);
  }

  const comments = new Map(chess.getComments().map((c) => [c.fen, c.comment]));
  const history = chess.history({ verbose: true });
  const startFen = history[0]?.before ?? (headers.FEN || START_FEN);
  const moves = history.map((m, i) => {
    const record = toMoveRecord(m, i + 1);
    const comment = comments.get(m.after);
    if (comment) {
      record.clock = parseClock(comment);
      const clean = stripCommands(comment);
      if (clean) record.comment = clean;
    }
    return record;
  });

  return {
    id: fnv1a(startFen + '|' + moves.map((m) => m.uci).join(' ') + '|' + (headers.White ?? '') + (headers.Black ?? '') + (headers.Date ?? '')),
    source,
    headers,
    white: { name: headers.White && headers.White !== '?' ? headers.White : '', rating: toRating(headers.WhiteElo) },
    black: { name: headers.Black && headers.Black !== '?' ? headers.Black : '', rating: toRating(headers.BlackElo) },
    result: toResult(headers.Result),
    startFen,
    moves,
  };
}

/** Partida vacía que arranca en un FEN: el modo "analizar posición". */
export function gameFromFen(fen: string): GameRecord {
  return {
    id: fnv1a('fen|' + fen),
    source: 'fen',
    headers: { SetUp: '1', FEN: fen },
    white: { name: '' },
    black: { name: '' },
    result: '*',
    startFen: fen,
    moves: [],
  };
}

/** Exporta la línea como PGN (para copiar). */
export function toPgn(game: GameRecord): string {
  const chess = new Chess(game.startFen);
  const keep = ['Event', 'Site', 'Date', 'Round', 'White', 'Black', 'Result', 'WhiteElo', 'BlackElo', 'TimeControl', 'ECO', 'Opening'];
  for (const key of keep) {
    if (game.headers[key]) chess.setHeader(key, game.headers[key]);
  }
  if (game.startFen !== START_FEN) {
    chess.setHeader('SetUp', '1');
    chess.setHeader('FEN', game.startFen);
  }
  for (const m of game.moves) chess.move(m.san);
  return chess.pgn();
}

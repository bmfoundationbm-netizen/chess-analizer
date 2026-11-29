/** Partida descargada de Chess.com o Lichess, normalizada para la lista. */
export interface OnlineGame {
  source: 'chesscom' | 'lichess';
  id: string;
  url?: string;
  pgn: string;
  white: { name: string; rating?: number };
  black: { name: string; rating?: number };
  result: '1-0' | '0-1' | '1/2-1/2' | '*';
  /** bullet, blitz, rapid, classical, daily (correspondencia), ultraBullet. */
  timeClass: TimeClass;
  rated: boolean;
  /** Fin de la partida (ms desde 1970). */
  endTime: number;
  /** Color del usuario buscado. */
  userColor: 'w' | 'b';
  userResult: 'win' | 'loss' | 'draw' | 'unknown';
  /** Precisión que calculó el sitio, si la hay (Chess.com la publica a veces). */
  accuracies?: { white: number; black: number };
  opening?: string;
}

export type TimeClass = 'ultraBullet' | 'bullet' | 'blitz' | 'rapid' | 'classical' | 'daily';

export const TIME_CLASSES: TimeClass[] = ['ultraBullet', 'bullet', 'blitz', 'rapid', 'classical', 'daily'];

export interface FetchProgress {
  /** Partidas recibidas hasta ahora. */
  games: number;
  /** Chess.com: mes actual y total de meses. */
  step?: number;
  steps?: number;
  /** Si estamos esperando por el límite de pedidos, cuántos ms. */
  waitingMs?: number;
}

export function userOutcome(result: OnlineGame['result'], color: 'w' | 'b'): OnlineGame['userResult'] {
  if (result === '1/2-1/2') return 'draw';
  if (result === '*') return 'unknown';
  return (result === '1-0') === (color === 'w') ? 'win' : 'loss';
}

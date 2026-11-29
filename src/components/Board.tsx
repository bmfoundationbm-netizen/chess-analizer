import { useEffect, useRef } from 'react';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.cburnett.css';
import { legalDests } from '../chess/line';
import { sideToMove } from '../chess/fen';
import type { Square } from '../chess/types';

export interface BoardProps {
  fen: string;
  orientation: 'white' | 'black';
  lastMove?: [Square, Square];
  check: boolean;
  /** Si es falso, el tablero solo se mira. */
  interactive: boolean;
  onMove: (from: Square, to: Square) => void;
  shapes?: DrawShape[];
  /** Cambiarlo fuerza a redibujar la posición (por ejemplo al cancelar una coronación). */
  resetKey?: number;
}

/**
 * Envoltorio React de chessground. Chessground maneja el DOM del tablero por
 * su cuenta: acá solo le pasamos la configuración cuando cambia algo.
 */
export function Board({ fen, orientation, lastMove, check, interactive, onMove, shapes, resetKey }: BoardProps) {
  const el = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    if (!el.current) return;
    api.current = Chessground(el.current, {
      coordinates: true,
      animation: { enabled: true, duration: 180 },
      highlight: { lastMove: true, check: true },
      premovable: { enabled: false },
      draggable: { enabled: true, showGhost: true },
      movable: {
        free: false,
        showDests: true,
        events: { after: (orig, dest) => onMoveRef.current(orig as Square, dest as Square) },
      },
      drawable: { enabled: true, visible: true },
    });
    const observer = new ResizeObserver(() => api.current?.redrawAll());
    observer.observe(el.current);
    return () => {
      observer.disconnect();
      api.current?.destroy();
      api.current = null;
    };
  }, []);

  const lastKey = lastMove?.join('');
  useEffect(() => {
    const turn = sideToMove(fen) === 'w' ? 'white' : 'black';
    api.current?.set({
      fen,
      orientation,
      turnColor: turn,
      lastMove: lastMove as Key[] | undefined,
      check,
      movable: {
        color: interactive ? turn : undefined,
        dests: interactive ? (legalDests(fen) as Map<Key, Key[]>) : new Map(),
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, orientation, lastKey, check, interactive, resetKey]);

  useEffect(() => {
    api.current?.setAutoShapes(shapes ?? []);
  }, [shapes]);

  return <div ref={el} className="board" />;
}

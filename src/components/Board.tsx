import { useEffect, useLayoutEffect, useRef } from 'react';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.cburnett.css';
import { legalDests } from '../chess/line';
import { sideToMove } from '../chess/fen';
import type { Square } from '../chess/types';
import { useSettings } from '../state/settings';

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
  const shapesRef = useRef(shapes);
  shapesRef.current = shapes;

  /**
   * Dibuja flechas e íconos solo si el tablero tiene tamaño: con 0×0 (fuera de
   * la página o todavía sin layout) chessground calcula coordenadas NaN.
   */
  const drawShapes = () => {
    const cg = api.current;
    const node = el.current;
    if (!cg || !node) return;
    if (!node.isConnected || node.clientWidth === 0 || node.clientHeight === 0) return;
    cg.setAutoShapes(shapesRef.current ?? []);
  };

  // useLayoutEffect: el tablero se destruye antes de que el navegador pinte, así
  // el ResizeObserver interno de chessground no llega a redibujarlo ya fuera de la página.
  useLayoutEffect(() => {
    if (!el.current) return;
    // Se crea ya con la posición real: si no, anima desde la posición inicial.
    api.current = Chessground(el.current, {
      fen,
      orientation,
      lastMove: lastMove as Key[] | undefined,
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
      drawable: {
        enabled: true,
        visible: true,
        brushes: {
          // Los colores de «best» y «engine» los pone el tema (ver efecto de abajo).
          best: { key: 'best', color: '#3fae5d', opacity: 0.85, lineWidth: 12 },
          engine: { key: 'engine', color: '#3d7fd6', opacity: 0.8, lineWidth: 11 },
          engine2: { key: 'engine2', color: '#3d7fd6', opacity: 0.4, lineWidth: 8 },
          green: { key: 'g', color: '#15781B', opacity: 1, lineWidth: 10 },
          red: { key: 'r', color: '#882020', opacity: 1, lineWidth: 10 },
          blue: { key: 'b', color: '#003088', opacity: 1, lineWidth: 10 },
          yellow: { key: 'y', color: '#e68f00', opacity: 1, lineWidth: 10 },
        },
      },
    });
    const node = el.current;
    const observer = new ResizeObserver(() => {
      if (node.clientWidth === 0 || node.clientHeight === 0) return;
      api.current?.redrawAll();
      drawShapes();
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      // Sin flechas antes de destruir: si chessground tenía un redibujado
      // pendiente, ya no dibuja nada fuera de la página.
      api.current?.setAutoShapes([]);
      api.current?.setShapes([]);
      api.current?.destroy();
      api.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // Colores de las flechas según el tema activo.
  const arrowBest = useSettings((s) => s.theme().arrows.best);
  const arrowEngine = useSettings((s) => s.theme().arrows.engine);
  useEffect(() => {
    const cg = api.current;
    if (!cg) return;
    const brushes = cg.state.drawable.brushes;
    brushes.best = { key: 'best', color: arrowBest, opacity: 0.85, lineWidth: 12 };
    brushes.engine = { key: 'engine', color: arrowEngine, opacity: 0.8, lineWidth: 11 };
    brushes.engine2 = { key: 'engine2', color: arrowEngine, opacity: 0.4, lineWidth: 8 };
    cg.redrawAll();
    drawShapes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrowBest, arrowEngine]);

  useEffect(() => {
    drawShapes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shapes]);

  return <div ref={el} className="board" />;
}

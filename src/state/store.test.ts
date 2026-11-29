import { beforeEach, describe, expect, it } from 'vitest';
import { parsePgnGame, gameFromFen } from '../chess/pgn';
import { playFrom } from '../chess/line';
import { START_FEN } from '../chess/fen';
import { currentFen, currentMove, useStore } from './store';

const game = parsePgnGame('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *');

describe('navegación y variantes', () => {
  beforeEach(() => useStore.getState().openGame(game));

  it('arranca en la posición inicial y avanza', () => {
    const s = useStore.getState();
    expect(s.ply).toBe(0);
    expect(currentFen(s)).toBe(START_FEN);
    s.step(1);
    expect(currentMove(useStore.getState())?.san).toBe('e4');
    s.last();
    expect(useStore.getState().ply).toBe(6);
    s.step(5);
    expect(useStore.getState().ply).toBe(6);
    s.first();
    expect(useStore.getState().ply).toBe(0);
  });

  it('jugar la jugada de la partida solo avanza', () => {
    const s = useStore.getState();
    s.play(playFrom(START_FEN, 'e4', 1)!);
    expect(useStore.getState()).toMatchObject({ ply: 1, variation: null });
  });

  it('jugar otra jugada crea una variante y se puede salir de ella', () => {
    const s = useStore.getState();
    s.goTo(2);
    const fen = currentFen(useStore.getState());
    s.play(playFrom(fen, 'Bc4', 3)!);
    let st = useStore.getState();
    expect(st.variation?.fromPly).toBe(2);
    expect(st.varIndex).toBe(1);
    expect(currentMove(st)?.san).toBe('Bc4');

    st.play(playFrom(currentFen(st), 'Nf6', 4)!);
    st = useStore.getState();
    expect(st.variation?.moves.map((m) => m.san)).toEqual(['Bc4', 'Nf6']);

    st.step(-1);
    st.step(-1);
    st = useStore.getState();
    expect(st.varIndex).toBe(0);
    expect(st.ply).toBe(2);
    expect(currentMove(st)?.san).toBe('e5');

    st.exitVariation();
    expect(useStore.getState().variation).toBeNull();
  });

  it('en el modo posición la línea principal se reemplaza', () => {
    const s = useStore.getState();
    s.openGame(gameFromFen(START_FEN));
    s.play(playFrom(START_FEN, 'd4', 1)!);
    s.play(playFrom(currentFen(useStore.getState()), 'd5', 2)!);
    s.goTo(1);
    s.play(playFrom(currentFen(useStore.getState()), 'Nf6', 2)!);
    const st = useStore.getState();
    expect(st.game?.moves.map((m) => m.san)).toEqual(['d4', 'Nf6']);
    expect(st.variation).toBeNull();
  });

  it('flip gira el tablero', () => {
    useStore.getState().flip();
    expect(useStore.getState().orientation).toBe('black');
  });
});

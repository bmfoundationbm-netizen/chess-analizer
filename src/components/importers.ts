import { parsePgnGame, PgnError, splitPgn, summarizePgn } from '../chess/pgn';
import { t, type MessageKey } from '../i18n';
import { useStore } from '../state/store';

/** Texto de error legible para una partida que no se pudo leer. */
export function pgnErrorMessage(error: unknown): string {
  if (error instanceof PgnError) {
    const base = t(`error.pgn.${error.code}` as MessageKey, { variant: error.detail ?? '' });
    return error.detail && error.code !== 'variant' ? `${base} ${t('error.detail', { detail: error.detail })}` : base;
  }
  return t('error.pgn.syntax');
}

/**
 * Carga un texto PGN: si hay una sola partida la abre, si hay varias muestra la
 * lista. Devuelve un mensaje de error o null.
 */
export function loadPgnText(text: string): string | null {
  const parts = splitPgn(text);
  if (parts.length === 0) return t('error.pgn.empty');
  const store = useStore.getState();
  if (parts.length === 1) {
    try {
      store.openGame(parsePgnGame(parts[0]));
      return null;
    } catch (e) {
      return pgnErrorMessage(e);
    }
  }
  store.showCollection(parts.map((raw, i) => summarizePgn(raw, i)));
  return null;
}

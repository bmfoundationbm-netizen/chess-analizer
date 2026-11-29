import { useEffect } from 'react';
import { useSettings } from '../state/settings';
import { applyTheme, findTheme, pieceSetCss } from './apply';
import { DEFAULT_PIECE_SET } from './themes';

/** Aplica tema, set de piezas y tamaño del tablero cada vez que cambian. */
export function useApplySettings(): void {
  const themeId = useSettings((s) => s.themeId);
  const customThemes = useSettings((s) => s.customThemes);
  const pieceSet = useSettings((s) => s.pieceSet);
  const boardScale = useSettings((s) => s.boardScale);

  useEffect(() => {
    applyTheme(findTheme(themeId, customThemes));
  }, [themeId, customThemes]);

  useEffect(() => {
    let style = document.getElementById('piece-set') as HTMLStyleElement | null;
    if (pieceSet === DEFAULT_PIECE_SET) {
      // cburnett ya viene incluido en el CSS de chessground.
      style?.remove();
      return;
    }
    if (!style) {
      style = document.createElement('style');
      style.id = 'piece-set';
      document.head.appendChild(style);
    }
    style.textContent = pieceSetCss(pieceSet, new URL('./', document.baseURI).href);
  }, [pieceSet]);

  useEffect(() => {
    document.documentElement.style.setProperty('--board-scale', String(boardScale));
  }, [boardScale]);
}

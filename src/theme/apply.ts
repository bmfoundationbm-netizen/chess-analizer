import { CLASSIFICATIONS } from '../analysis/config';
import { BUILT_IN_THEMES, DEFAULT_CLASS_COLORS, type Theme } from './themes';

const HEX = /^#[0-9a-f]{6}$/i;

export function isHex(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value);
}

/** #rrggbb + opacidad → rgba(). */
export function hexToRgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Variables CSS de un tema (todas las que usan los estilos). */
export function themeToCssVars(theme: Theme): Record<string, string> {
  const { ui, board, eval: ev, classes } = theme;
  const vars: Record<string, string> = {
    'color-scheme': ui.scheme,
    '--bg': ui.bg,
    '--surface': ui.surface,
    '--surface-2': ui.surface2,
    '--surface-3': ui.surface3,
    '--border': ui.border,
    '--text': ui.text,
    '--text-dim': ui.textDim,
    '--accent': ui.accent,
    '--accent-text': ui.accentText,
    '--danger': ui.danger,
    '--sq-light': board.light,
    '--sq-dark': board.dark,
    // Las coordenadas usan el color de la casilla contraria, como en un tablero físico.
    '--coord-on-light': board.dark,
    '--coord-on-dark': board.light,
    '--hl-last': hexToRgba(board.lastMove, 0.42),
    '--hl-selected': hexToRgba(board.selected, 0.55),
    '--hl-dest': hexToRgba(board.dest, 0.3),
    '--hl-check': hexToRgba(board.check, 0.95),
    '--eval-white': ev.white,
    '--eval-black': ev.black,
  };
  for (const c of CLASSIFICATIONS) vars[`--cls-${c}`] = classes[c] ?? DEFAULT_CLASS_COLORS[c];
  return vars;
}

/** Aplica el tema al documento (variables CSS en <html> y color de la barra del navegador). */
export function applyTheme(theme: Theme, doc: Document = document): void {
  const root = doc.documentElement;
  for (const [name, value] of Object.entries(themeToCssVars(theme))) root.style.setProperty(name, value);
  root.dataset.scheme = theme.ui.scheme;
  const meta = doc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme.ui.bg);
}

const ROLES: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };

/** CSS que cambia las imágenes de las piezas de chessground por las de un set. */
export function pieceSetCss(setId: string, base: string): string {
  const rules: string[] = [];
  for (const color of ['w', 'b'] as const) {
    for (const [letter, role] of Object.entries(ROLES)) {
      const url = `${base}pieces/${setId}/${color}${letter}.svg`;
      rules.push(`.cg-wrap piece.${role}.${color === 'w' ? 'white' : 'black'}{background-image:url("${url}")}`);
    }
  }
  return rules.join('\n');
}

export function findTheme(id: string, custom: Theme[]): Theme {
  return custom.find((t) => t.id === id) ?? BUILT_IN_THEMES.find((t) => t.id === id) ?? BUILT_IN_THEMES[0];
}

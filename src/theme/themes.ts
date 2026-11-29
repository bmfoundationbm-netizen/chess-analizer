import type { Classification } from '../analysis/config';

/**
 * Un tema define todos los colores de la app. Los colores son hex (#rrggbb)
 * porque es lo que maneja el selector de color del navegador; las
 * transparencias de los resaltados se aplican al convertirlos a CSS.
 */
export interface Theme {
  id: string;
  name: string;
  builtIn?: boolean;
  ui: {
    scheme: 'dark' | 'light';
    bg: string;
    surface: string;
    surface2: string;
    surface3: string;
    border: string;
    text: string;
    textDim: string;
    accent: string;
    accentText: string;
    danger: string;
  };
  board: {
    light: string;
    dark: string;
    lastMove: string;
    selected: string;
    dest: string;
    check: string;
  };
  arrows: {
    best: string;
    engine: string;
  };
  eval: { white: string; black: string };
  classes: Record<Classification, string>;
}

export const DEFAULT_CLASS_COLORS: Record<Classification, string> = {
  brilliant: '#1fb5c4',
  great: '#5b7fe0',
  best: '#3fae5d',
  excellent: '#63b96a',
  good: '#8aa58c',
  book: '#b08d63',
  inaccuracy: '#e3b02c',
  mistake: '#ef8a2c',
  blunder: '#e0473b',
};

export interface BoardPreset {
  id: string;
  name: string;
  light: string;
  dark: string;
}

/** Colores de casillas propios (no copiados de ningún sitio). */
export const BOARD_PRESETS: BoardPreset[] = [
  { id: 'nogal', name: 'Nogal', light: '#dcd3c1', dark: '#8b7660' },
  { id: 'pizarra', name: 'Pizarra', light: '#dfe3e8', dark: '#7b8a9e' },
  { id: 'laguna', name: 'Laguna', light: '#d8e6e3', dark: '#5f8f8a' },
  { id: 'oliva', name: 'Oliva', light: '#e4e4cf', dark: '#8a9a5b' },
  { id: 'arena', name: 'Arena', light: '#f1e4c8', dark: '#c9a66b' },
  { id: 'coral', name: 'Coral', light: '#f2dcd4', dark: '#c27c6b' },
  { id: 'lavanda', name: 'Lavanda', light: '#e6e1f0', dark: '#8c7fb0' },
  { id: 'grafito', name: 'Grafito', light: '#d4d4d4', dark: '#6b6b6b' },
];

const baseBoard = (light: string, dark: string): Theme['board'] => ({
  light,
  dark,
  lastMove: '#e3a33b',
  selected: '#e3a33b',
  dest: '#1e1e1e',
  check: '#eb4034',
});

export const BUILT_IN_THEMES: Theme[] = [
  {
    id: 'oscuro',
    name: 'Oscuro',
    builtIn: true,
    ui: {
      scheme: 'dark',
      bg: '#15171c',
      surface: '#1e2128',
      surface2: '#272b34',
      surface3: '#323743',
      border: '#363b47',
      text: '#ebe8e1',
      textDim: '#a3a6b0',
      accent: '#e3a33b',
      accentText: '#1b1406',
      danger: '#f07167',
    },
    board: baseBoard('#dcd3c1', '#8b7660'),
    arrows: { best: '#3fae5d', engine: '#3d7fd6' },
    eval: { white: '#f1eee6', black: '#2e3038' },
    classes: DEFAULT_CLASS_COLORS,
  },
  {
    id: 'claro',
    name: 'Claro',
    builtIn: true,
    ui: {
      scheme: 'light',
      bg: '#f4f2ee',
      surface: '#ffffff',
      surface2: '#f0ede7',
      surface3: '#e4e0d8',
      border: '#d9d4ca',
      text: '#1f2125',
      textDim: '#5d616b',
      accent: '#b86f0a',
      accentText: '#ffffff',
      danger: '#c63b31',
    },
    board: { ...baseBoard('#e6dcc8', '#a08463'), lastMove: '#f0b23e' },
    arrows: { best: '#2f9a4d', engine: '#2f6fc4' },
    eval: { white: '#ffffff', black: '#3a3c44' },
    classes: DEFAULT_CLASS_COLORS,
  },
  {
    id: 'medianoche',
    name: 'Medianoche',
    builtIn: true,
    ui: {
      scheme: 'dark',
      bg: '#0f1420',
      surface: '#161d2c',
      surface2: '#1e2739',
      surface3: '#283349',
      border: '#2c3850',
      text: '#e6ebf5',
      textDim: '#93a0b9',
      accent: '#5aa9ff',
      accentText: '#06101f',
      danger: '#ff7a70',
    },
    board: { ...baseBoard('#dfe3e8', '#7b8a9e'), lastMove: '#5aa9ff', selected: '#5aa9ff' },
    arrows: { best: '#45c46a', engine: '#f0b23e' },
    eval: { white: '#eef2f8', black: '#232c3d' },
    classes: DEFAULT_CLASS_COLORS,
  },
  {
    id: 'bosque',
    name: 'Bosque',
    builtIn: true,
    ui: {
      scheme: 'dark',
      bg: '#121814',
      surface: '#19211b',
      surface2: '#212b23',
      surface3: '#2b372d',
      border: '#334036',
      text: '#e8eee6',
      textDim: '#9fac9f',
      accent: '#8fd07a',
      accentText: '#0c1709',
      danger: '#f07167',
    },
    board: { ...baseBoard('#e4e4cf', '#8a9a5b'), lastMove: '#e3c94a', selected: '#e3c94a' },
    arrows: { best: '#2e9c4e', engine: '#3d7fd6' },
    eval: { white: '#f0f2ea', black: '#253027' },
    classes: DEFAULT_CLASS_COLORS,
  },
  {
    id: 'contraste',
    name: 'Alto contraste',
    builtIn: true,
    ui: {
      scheme: 'dark',
      bg: '#000000',
      surface: '#0b0b0b',
      surface2: '#1a1a1a',
      surface3: '#2e2e2e',
      border: '#8a8a8a',
      text: '#ffffff',
      textDim: '#d6d6d6',
      accent: '#ffd400',
      accentText: '#000000',
      danger: '#ff5c5c',
    },
    board: { ...baseBoard('#f2f2f2', '#5c5c5c'), lastMove: '#ffd400', selected: '#ffd400', dest: '#000000' },
    arrows: { best: '#00c853', engine: '#2979ff' },
    eval: { white: '#ffffff', black: '#1f1f1f' },
    classes: DEFAULT_CLASS_COLORS,
  },
];

export const DEFAULT_THEME_ID = 'oscuro';

export interface PieceSetInfo {
  id: string;
  name: string;
  author: string;
  license: string;
}

/** Sets de piezas incluidos (public/pieces/), todos con licencia compatible con GPL-3.0. */
export const PIECE_SETS: PieceSetInfo[] = [
  { id: 'cburnett', name: 'Clásico (cburnett)', author: 'Colin M.L. Burnett', license: 'GPLv2+' },
  { id: 'merida', name: 'Mérida', author: 'Armando Hernandez Marroquin', license: 'GPLv2+' },
  { id: 'chessnut', name: 'Chessnut', author: 'Alexis Luengas', license: 'Apache-2.0' },
  { id: 'mpchess', name: 'MPChess', author: 'Maxime Chupin', license: 'GPLv3+' },
  { id: 'fantasy', name: 'Fantasy', author: 'Maurizio Monge', license: 'MIT' },
  { id: 'celtic', name: 'Celtic', author: 'Maurizio Monge', license: 'MIT' },
  { id: 'spatial', name: 'Spatial', author: 'Maurizio Monge', license: 'MIT' },
  { id: 'rhosgfx', name: 'RhosGFX', author: 'RhosGFX', license: 'CC0-1.0' },
  { id: 'shapes', name: 'Formas', author: 'flugsio', license: 'CC BY-SA 4.0' },
  { id: 'kiwen-suwi', name: 'Kiwen-suwi', author: 'neverRare', license: 'CC BY 4.0' },
  { id: 'totoy', name: 'Totoy', author: 'Kosal Sen', license: 'CC BY 4.0' },
  { id: 'papercut', name: 'Papercut', author: 'Nikolay Anzarov', license: 'CC BY 4.0' },
];

export const DEFAULT_PIECE_SET = 'cburnett';

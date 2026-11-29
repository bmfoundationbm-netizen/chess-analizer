import { CLASSIFICATIONS, type Classification } from '../analysis/config';
import { isHex } from './apply';
import { BUILT_IN_THEMES, type Theme } from './themes';

export const THEME_FILE_VERSION = 1;

export interface ThemeFile {
  app: 'chess-analizer';
  version: number;
  theme: Omit<Theme, 'id' | 'builtIn'>;
}

/** JSON para compartir un tema (sin id: al importarlo se le asigna uno nuevo). */
export function exportTheme(theme: Theme): string {
  const { id: _id, builtIn: _b, ...rest } = theme;
  void _id;
  void _b;
  const file: ThemeFile = { app: 'chess-analizer', version: THEME_FILE_VERSION, theme: rest };
  return JSON.stringify(file, null, 2);
}

export function newThemeId(): string {
  return 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/** Nombre que no choque con los existentes: «Mi tema», «Mi tema (2)», … */
export function uniqueName(name: string, taken: string[]): string {
  const clean = name.trim().slice(0, 40) || 'Tema';
  if (!taken.includes(clean)) return clean;
  for (let i = 2; ; i++) {
    const candidate = `${clean} (${i})`;
    if (!taken.includes(candidate)) return candidate;
  }
}

export type ImportResult = { ok: true; theme: Theme } | { ok: false; error: 'json' | 'format' };

type Group = Record<string, unknown>;

function pickColors<T extends Record<string, string>>(source: unknown, fallback: T): T {
  const out = { ...fallback };
  if (source && typeof source === 'object') {
    for (const key of Object.keys(fallback)) {
      const value = (source as Group)[key];
      if (isHex(value)) (out as Record<string, string>)[key] = value.toLowerCase();
    }
  }
  return out;
}

/**
 * Lee un tema exportado. Acepta archivos con colores de menos (completa con
 * el tema base) e ignora todo lo que no sea un color hex válido, así un JSON
 * ajeno no puede meter CSS raro.
 */
export function importTheme(json: string, takenNames: string[]): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, error: 'json' };
  }
  const raw = (data as Partial<ThemeFile>)?.theme ?? data;
  if (!raw || typeof raw !== 'object' || !('ui' in raw) || !('board' in raw)) return { ok: false, error: 'format' };
  const src = raw as Group;
  const scheme = (src.ui as Group | undefined)?.scheme === 'light' ? 'light' : 'dark';
  const base = BUILT_IN_THEMES.find((t) => t.ui.scheme === scheme) ?? BUILT_IN_THEMES[0];
  const { scheme: _s, ...uiColors } = base.ui;
  void _s;
  const classes = {} as Record<Classification, string>;
  const srcClasses = (src.classes ?? {}) as Group;
  for (const c of CLASSIFICATIONS) classes[c] = isHex(srcClasses[c]) ? (srcClasses[c] as string).toLowerCase() : base.classes[c];

  const theme: Theme = {
    id: newThemeId(),
    name: uniqueName(typeof src.name === 'string' ? src.name : 'Tema importado', takenNames),
    ui: { scheme, ...pickColors(src.ui, uiColors) },
    board: pickColors(src.board, base.board),
    arrows: pickColors(src.arrows, base.arrows),
    eval: pickColors(src.eval, base.eval),
    classes,
  };
  return { ok: true, theme };
}

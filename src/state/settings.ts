import { create } from 'zustand';
import { findTheme } from '../theme/apply';
import { newThemeId, uniqueName } from '../theme/io';
import { BUILT_IN_THEMES, DEFAULT_PIECE_SET, DEFAULT_THEME_ID, PIECE_SETS, type Theme } from '../theme/themes';
import { readLocal, writeLocal } from './storage';

/** Configuración de la persona, guardada en localStorage. */
export interface Settings {
  themeId: string;
  customThemes: Theme[];
  pieceSet: string;
  /** Tamaño del tablero respecto del máximo que entra en pantalla (0,6 a 1). */
  boardScale: number;
  sound: boolean;
  arrows: boolean;
}

const KEY = 'ca.settings';
export const DEFAULT_SETTINGS: Settings = {
  themeId: DEFAULT_THEME_ID,
  customThemes: [],
  pieceSet: DEFAULT_PIECE_SET,
  boardScale: 1,
  sound: true,
  arrows: true,
};

/** Valida lo guardado: si algo está roto se usa el valor por defecto. */
export function sanitizeSettings(raw: unknown): Settings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>;
  const customThemes = Array.isArray(s.customThemes)
    ? s.customThemes.filter((t): t is Theme => !!t && typeof t.id === 'string' && typeof t.name === 'string' && !!t.ui && !!t.board)
    : [];
  const themeExists = [...BUILT_IN_THEMES, ...customThemes].some((t) => t.id === s.themeId);
  return {
    themeId: themeExists ? (s.themeId as string) : DEFAULT_THEME_ID,
    customThemes,
    pieceSet: PIECE_SETS.some((p) => p.id === s.pieceSet) ? (s.pieceSet as string) : DEFAULT_PIECE_SET,
    boardScale: typeof s.boardScale === 'number' && s.boardScale >= 0.6 && s.boardScale <= 1 ? s.boardScale : 1,
    sound: typeof s.sound === 'boolean' ? s.sound : true,
    arrows: typeof s.arrows === 'boolean' ? s.arrows : true,
  };
}

function load(): Settings {
  const raw = readLocal(KEY);
  if (raw) {
    try {
      return sanitizeSettings(JSON.parse(raw));
    } catch {
      return DEFAULT_SETTINGS;
    }
  }
  // Versión anterior: solo se guardaba la preferencia de flechas.
  try {
    const old = JSON.parse(readLocal('ca.prefs') ?? '{}');
    return sanitizeSettings({ arrows: old.arrows });
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface SettingsState extends Settings {
  set(patch: Partial<Settings>): void;
  /** El tema activo (incluido o propio). */
  theme(): Theme;
  /**
   * Cambia colores del tema activo. Si es un tema incluido, primero crea una
   * copia propia («Oscuro (personalizado)») y la selecciona.
   */
  editTheme(update: (theme: Theme) => Theme): void;
  saveThemeAs(name: string): Theme;
  addTheme(theme: Theme): void;
  renameTheme(id: string, name: string): void;
  deleteTheme(id: string): void;
  reset(): void;
}

export const useSettings = create<SettingsState>((set, get) => {
  const persist = () => {
    const { themeId, customThemes, pieceSet, boardScale, sound, arrows } = get();
    writeLocal(KEY, JSON.stringify({ themeId, customThemes, pieceSet, boardScale, sound, arrows }));
  };
  const commit = (patch: Partial<Settings>) => {
    set(patch);
    persist();
  };
  const names = () => [...BUILT_IN_THEMES, ...get().customThemes].map((t) => t.name);

  return {
    ...load(),
    set: commit,
    theme: () => findTheme(get().themeId, get().customThemes),

    editTheme(update) {
      const current = get().theme();
      if (current.builtIn) {
        const copy: Theme = update({ ...structuredClone(current), builtIn: undefined, id: newThemeId(), name: uniqueName(`${current.name} (personalizado)`, names()) });
        commit({ customThemes: [...get().customThemes, copy], themeId: copy.id });
        return;
      }
      commit({ customThemes: get().customThemes.map((t) => (t.id === current.id ? update(structuredClone(t)) : t)) });
    },

    saveThemeAs(name) {
      const current = get().theme();
      const copy: Theme = { ...structuredClone(current), builtIn: undefined, id: newThemeId(), name: uniqueName(name, names()) };
      commit({ customThemes: [...get().customThemes, copy], themeId: copy.id });
      return copy;
    },

    addTheme(theme) {
      commit({ customThemes: [...get().customThemes, theme], themeId: theme.id });
    },

    renameTheme(id, name) {
      const others = names().filter((n) => n !== get().customThemes.find((t) => t.id === id)?.name);
      commit({ customThemes: get().customThemes.map((t) => (t.id === id ? { ...t, name: uniqueName(name, others) } : t)) });
    },

    deleteTheme(id) {
      const customThemes = get().customThemes.filter((t) => t.id !== id);
      commit({ customThemes, themeId: get().themeId === id ? DEFAULT_THEME_ID : get().themeId });
    },

    reset() {
      commit({ ...DEFAULT_SETTINGS, customThemes: get().customThemes });
    },
  };
});

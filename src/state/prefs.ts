import { create } from 'zustand';

/** Preferencias de la persona, guardadas en localStorage. */
export interface Prefs {
  arrows: boolean;
}

const KEY = 'ca.prefs';
const DEFAULTS: Prefs = { arrows: true };

function load(): Prefs {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

interface PrefsState extends Prefs {
  set(patch: Partial<Prefs>): void;
}

export const usePrefs = create<PrefsState>((set, get) => ({
  ...load(),
  set(patch) {
    set(patch);
    const { set: _omit, ...prefs } = { ...get() };
    void _omit;
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* sin almacenamiento */
    }
  },
}));

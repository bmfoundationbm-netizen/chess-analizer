import { useSyncExternalStore } from 'react';
import { en } from './en';
import { es, type MessageKey } from './es';

export type Locale = 'es' | 'en';
export type { MessageKey };

const dictionaries: Record<Locale, Partial<Record<MessageKey, string>>> = { es, en };
const STORAGE_KEY = 'ca.locale';

let locale: Locale = readStoredLocale();
const listeners = new Set<() => void>();

function readStoredLocale(): Locale {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
    return stored === 'en' ? 'en' : 'es';
  } catch {
    return 'es';
  }
}

export function getLocale(): Locale {
  return locale;
}

export function setLocale(next: Locale): void {
  locale = next;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, next);
  } catch {
    /* modo privado: no se guarda */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  listeners.forEach((l) => l());
}

export type Params = Record<string, string | number>;

/** Traduce una clave. Si falta en el idioma actual usa el español. */
export function t(key: MessageKey, params?: Params): string {
  const text = dictionaries[locale][key] ?? es[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}

/** Hook que vuelve a renderizar el componente cuando cambia el idioma. */
export function useT(): typeof t {
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => locale,
  );
  return t;
}

/** Acceso a localStorage que no falla en modo privado ni fuera del navegador. */
export function readLocal(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: string | null): void {
  try {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, value);
  } catch {
    /* sin almacenamiento */
  }
}

export const KEYS = {
  chesscomUser: 'ca.chesscomUser',
  lichessUser: 'ca.lichessUser',
  /** El token de Lichess se guarda solo acá, en este navegador. */
  lichessToken: 'ca.lichessToken',
};

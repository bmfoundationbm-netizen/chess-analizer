import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLASSIFICATIONS } from '../analysis/config';
import { sanitizeSettings, DEFAULT_SETTINGS } from '../state/settings';
import { soundFor } from '../sound/sound';
import { findTheme, hexToRgba, isHex, pieceSetCss, themeToCssVars } from './apply';
import { exportTheme, importTheme, uniqueName } from './io';
import { BOARD_PRESETS, BUILT_IN_THEMES, PIECE_SETS } from './themes';

const walkColors = (obj: unknown, out: string[] = []): string[] => {
  if (typeof obj === 'string') out.push(obj);
  else if (obj && typeof obj === 'object') Object.values(obj).forEach((v) => walkColors(v, out));
  return out;
};

describe('temas incluidos', () => {
  it('hay al menos claro y oscuro, con todos los colores en hex', () => {
    expect(BUILT_IN_THEMES.map((t) => t.ui.scheme)).toEqual(expect.arrayContaining(['dark', 'light']));
    for (const t of BUILT_IN_THEMES) {
      const { scheme: _s, ...ui } = t.ui;
      void _s;
      const colors = walkColors([ui, t.board, t.arrows, t.eval, t.classes]);
      expect(colors.every(isHex), t.name).toBe(true);
      expect(Object.keys(t.classes).sort()).toEqual([...CLASSIFICATIONS].sort());
    }
    expect(new Set(BUILT_IN_THEMES.map((t) => t.id)).size).toBe(BUILT_IN_THEMES.length);
    expect(BOARD_PRESETS.every((p) => isHex(p.light) && isHex(p.dark))).toBe(true);
  });

  it('convierte el tema a variables CSS', () => {
    const vars = themeToCssVars(BUILT_IN_THEMES[0]);
    expect(vars['--bg']).toBe(BUILT_IN_THEMES[0].ui.bg);
    expect(vars['--sq-light']).toBe(BUILT_IN_THEMES[0].board.light);
    // Las coordenadas usan el color de la casilla contraria.
    expect(vars['--coord-on-light']).toBe(BUILT_IN_THEMES[0].board.dark);
    expect(vars['--hl-last']).toMatch(/^rgba\(/);
    for (const c of CLASSIFICATIONS) expect(vars[`--cls-${c}`]).toBeDefined();
    expect(vars['color-scheme']).toBe('dark');
  });

  it('hexToRgba', () => {
    expect(hexToRgba('#ff8000', 0.5)).toBe('rgba(255, 128, 0, 0.5)');
  });

  it('findTheme cae al tema por defecto si no existe', () => {
    expect(findTheme('no-existe', []).id).toBe('oscuro');
  });
});

describe('exportar e importar temas', () => {
  it('ida y vuelta conserva los colores y asigna id y nombre nuevos', () => {
    const original = BUILT_IN_THEMES[1];
    const json = exportTheme(original);
    expect(JSON.parse(json)).toMatchObject({ app: 'chess-analizer', version: 1 });
    const result = importTheme(json, ['Claro']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.theme.id).not.toBe(original.id);
    expect(result.theme.name).toBe('Claro (2)');
    expect(result.theme.builtIn).toBeUndefined();
    expect(result.theme.board).toEqual(original.board);
    expect(result.theme.classes).toEqual(original.classes);
    expect(result.theme.ui.scheme).toBe('light');
  });

  it('completa lo que falta e ignora valores que no son colores', () => {
    const json = JSON.stringify({
      theme: {
        name: 'Raro',
        ui: { scheme: 'dark', accent: '#ABCDEF', bg: 'red; background: url(https://x)' },
        board: { light: '#ffffff', dark: 'javascript:alert(1)' },
        classes: { blunder: '#000000', brilliant: 42 },
      },
    });
    const result = importTheme(json, []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.theme.ui.accent).toBe('#abcdef');
    expect(result.theme.ui.bg).toBe(BUILT_IN_THEMES[0].ui.bg);
    expect(result.theme.board.light).toBe('#ffffff');
    expect(result.theme.board.dark).toBe(BUILT_IN_THEMES[0].board.dark);
    expect(result.theme.classes.blunder).toBe('#000000');
    expect(result.theme.classes.brilliant).toBe(BUILT_IN_THEMES[0].classes.brilliant);
    expect(walkColors([result.theme.board, result.theme.arrows, result.theme.eval, result.theme.classes]).every(isHex)).toBe(true);
  });

  it('rechaza JSON roto o que no es un tema', () => {
    expect(importTheme('{ no es json', [])).toEqual({ ok: false, error: 'json' });
    expect(importTheme('{"hola": 1}', [])).toEqual({ ok: false, error: 'format' });
    expect(importTheme('[1,2,3]', [])).toEqual({ ok: false, error: 'format' });
  });

  it('nombres únicos', () => {
    expect(uniqueName('Mi tema', [])).toBe('Mi tema');
    expect(uniqueName('Mi tema', ['Mi tema', 'Mi tema (2)'])).toBe('Mi tema (3)');
    expect(uniqueName('   ', [])).toBe('Tema');
  });
});

describe('sets de piezas', () => {
  it('cada set tiene sus 12 SVG en public/pieces y su licencia', () => {
    for (const set of PIECE_SETS) {
      for (const c of ['w', 'b']) {
        for (const p of ['K', 'Q', 'R', 'B', 'N', 'P']) {
          expect(existsSync(`public/pieces/${set.id}/${c}${p}.svg`), `${set.id}/${c}${p}`).toBe(true);
        }
      }
      expect(set.license).toBeTruthy();
    }
    const licenses = readFileSync('public/pieces/LICENSES.md', 'utf8');
    for (const set of PIECE_SETS) expect(licenses).toContain(`| ${set.id} |`);
    // Ninguna licencia «no comercial» ni AGPL.
    expect(PIECE_SETS.some((s) => /NC|AGPL/i.test(s.license))).toBe(false);
  });

  it('genera el CSS para chessground', () => {
    const css = pieceSetCss('merida', 'https://x/app/');
    expect(css.split('\n')).toHaveLength(12);
    expect(css).toContain('.cg-wrap piece.knight.black{background-image:url("https://x/app/pieces/merida/bN.svg")}');
  });
});

describe('configuración guardada', () => {
  it('valida lo que viene de localStorage', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({ themeId: 'inventado', pieceSet: 'xx', boardScale: 3, sound: 'sí' })).toEqual(DEFAULT_SETTINGS);
    const s = sanitizeSettings({ themeId: 'claro', pieceSet: 'merida', boardScale: 0.8, sound: false, arrows: false });
    expect(s).toMatchObject({ themeId: 'claro', pieceSet: 'merida', boardScale: 0.8, sound: false, arrows: false });
  });

  it('conserva temas propios válidos y descarta los rotos', () => {
    const custom = { ...BUILT_IN_THEMES[0], id: 'custom-1', name: 'Mío', builtIn: undefined };
    const s = sanitizeSettings({ themeId: 'custom-1', customThemes: [custom, { id: 3 }, null] });
    expect(s.customThemes).toHaveLength(1);
    expect(s.themeId).toBe('custom-1');
  });
});

describe('sonidos', () => {
  it('elige el sonido según la jugada', () => {
    expect(soundFor({ san: 'e4' })).toBe('move');
    expect(soundFor({ san: 'Nxe5', captured: 'p' })).toBe('capture');
    expect(soundFor({ san: 'Qxf7+', captured: 'p' })).toBe('check');
    expect(soundFor({ san: 'Qxf7#', captured: 'p' })).toBe('end');
    expect(soundFor({ san: 'O-O-O' })).toBe('castle');
    expect(soundFor({ san: 'e8=Q', promotion: 'q' })).toBe('promote');
  });
});

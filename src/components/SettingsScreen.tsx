import { useEffect, useRef, useState } from 'react';
import { CLASSIFICATIONS } from '../analysis/config';
import { getCache } from '../engine/service';
import { getLocale, setLocale, useT, type Locale, type MessageKey } from '../i18n';
import { useSettings } from '../state/settings';
import { playSound } from '../sound/sound';
import { exportTheme, importTheme } from '../theme/io';
import { BOARD_PRESETS, BUILT_IN_THEMES, PIECE_SETS, type Theme } from '../theme/themes';
import { Board } from './Board';
import { InstallButton } from './PwaPrompts';
import { classBadgeSvg, ClassIcon } from './ClassIcon';

const PREVIEW_FEN = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';

type ColorField = { label: MessageKey; get: (t: Theme) => string; set: (t: Theme, v: string) => void };

const UI_FIELDS: ColorField[] = [
  { label: 'settings.color.bg', get: (t) => t.ui.bg, set: (t, v) => (t.ui.bg = v) },
  { label: 'settings.color.surface', get: (t) => t.ui.surface, set: (t, v) => (t.ui.surface = v) },
  { label: 'settings.color.surface2', get: (t) => t.ui.surface2, set: (t, v) => (t.ui.surface2 = v) },
  { label: 'settings.color.border', get: (t) => t.ui.border, set: (t, v) => (t.ui.border = v) },
  { label: 'settings.color.text', get: (t) => t.ui.text, set: (t, v) => (t.ui.text = v) },
  { label: 'settings.color.textDim', get: (t) => t.ui.textDim, set: (t, v) => (t.ui.textDim = v) },
  { label: 'settings.color.accent', get: (t) => t.ui.accent, set: (t, v) => (t.ui.accent = v) },
  { label: 'settings.color.accentText', get: (t) => t.ui.accentText, set: (t, v) => (t.ui.accentText = v) },
];

const BOARD_FIELDS: ColorField[] = [
  { label: 'settings.color.light', get: (t) => t.board.light, set: (t, v) => (t.board.light = v) },
  { label: 'settings.color.dark', get: (t) => t.board.dark, set: (t, v) => (t.board.dark = v) },
  { label: 'settings.color.lastMove', get: (t) => t.board.lastMove, set: (t, v) => (t.board.lastMove = v) },
  { label: 'settings.color.selected', get: (t) => t.board.selected, set: (t, v) => (t.board.selected = v) },
  { label: 'settings.color.dest', get: (t) => t.board.dest, set: (t, v) => (t.board.dest = v) },
  { label: 'settings.color.check', get: (t) => t.board.check, set: (t, v) => (t.board.check = v) },
  { label: 'settings.color.arrowBest', get: (t) => t.arrows.best, set: (t, v) => (t.arrows.best = v) },
  { label: 'settings.color.arrowEngine', get: (t) => t.arrows.engine, set: (t, v) => (t.arrows.engine = v) },
  { label: 'settings.color.evalWhite', get: (t) => t.eval.white, set: (t, v) => (t.eval.white = v) },
  { label: 'settings.color.evalBlack', get: (t) => t.eval.black, set: (t, v) => (t.eval.black = v) },
];

function ColorInput({ field, theme }: { field: ColorField; theme: Theme }) {
  const t = useT();
  const value = field.get(theme);
  return (
    <label className="color-field">
      <input
        type="color"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          useSettings.getState().editTheme((th) => {
            field.set(th, v);
            return th;
          });
        }}
      />
      <span>{t(field.label)}</span>
    </label>
  );
}

function ThemeCard({ theme, active }: { theme: Theme; active: boolean }) {
  return (
    <button
      type="button"
      className={'theme-card' + (active ? ' is-active' : '')}
      onClick={() => useSettings.getState().set({ themeId: theme.id })}
      aria-pressed={active}
      style={{ background: theme.ui.bg, color: theme.ui.text, borderColor: active ? theme.ui.accent : theme.ui.border }}
    >
      <span className="theme-card__board" aria-hidden="true">
        <span style={{ background: theme.board.light }} />
        <span style={{ background: theme.board.dark }} />
        <span style={{ background: theme.board.dark }} />
        <span style={{ background: theme.board.light }} />
      </span>
      <span className="theme-card__name">{theme.name}</span>
      <span className="theme-card__accent" style={{ background: theme.ui.accent }} aria-hidden="true" />
    </button>
  );
}

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SettingsScreen() {
  const t = useT();
  const settings = useSettings();
  const theme = settings.theme();
  const [message, setMessage] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [importText, setImportText] = useState('');
  const [cacheCount, setCacheCount] = useState<number | null>(null);
  const [locale, setLoc] = useState<Locale>(getLocale());
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getCache().count().then(setCacheCount, () => setCacheCount(null));
  }, []);

  const flash = (text: string) => {
    setMessage(text);
    setTimeout(() => setMessage((m) => (m === text ? null : m)), 3000);
  };

  const doImport = (json: string) => {
    const taken = [...BUILT_IN_THEMES, ...settings.customThemes].map((x) => x.name);
    const result = importTheme(json, taken);
    if (!result.ok) {
      flash(t(result.error === 'json' ? 'settings.import.badJson' : 'settings.import.badFormat'));
      return;
    }
    useSettings.getState().addTheme(result.theme);
    setImportText('');
    flash(t('settings.import.ok', { name: result.theme.name }));
  };

  const all = [...BUILT_IN_THEMES, ...settings.customThemes];

  return (
    <main className="settings">
      <h1 className="card__title">{t('settings.title')}</h1>
      {message && (
        <p className="toast" role="status">
          {message}
        </p>
      )}

      <div className="settings__layout">
        <div className="settings__preview">
          <div className="board-frame">
            <Board
              fen={PREVIEW_FEN}
              orientation="white"
              lastMove={['g8', 'f6']}
              check={false}
              interactive={false}
              onMove={() => undefined}
              shapes={[
                { orig: 'h5', dest: 'f7', brush: 'best' },
                { orig: 'g1', dest: 'f3', brush: 'engine' },
                { orig: 'f6', customSvg: { html: classBadgeSvg('blunder') } },
              ]}
            />
          </div>
          <div className="settings__classes" aria-hidden="true">
            {CLASSIFICATIONS.map((c) => (
              <ClassIcon key={c} cls={c} size={22} />
            ))}
          </div>
        </div>

        <div className="settings__sections">
          <section className="card settings__section">
            <h2>{t('settings.themes')}</h2>
            <div className="theme-grid">
              {all.map((th) => (
                <ThemeCard key={th.id} theme={th} active={th.id === theme.id} />
              ))}
            </div>
          </section>

          <section className="card settings__section">
            <h2>{t('settings.colors', { name: theme.name })}</h2>
            {theme.builtIn && <p className="field__hint">{t('settings.builtInHint')}</p>}
            {!theme.builtIn && (
              <label className="field">
                <span className="field__label">{t('settings.themeName')}</span>
                <input className="input" defaultValue={theme.name} key={theme.id} onBlur={(e) => useSettings.getState().renameTheme(theme.id, e.target.value)} />
              </label>
            )}
            <div className="segmented segmented--2">
              {(['dark', 'light'] as const).map((scheme) => (
                <button
                  key={scheme}
                  type="button"
                  className={'segmented__opt' + (theme.ui.scheme === scheme ? ' is-active' : '')}
                  onClick={() =>
                    useSettings.getState().editTheme((th) => {
                      th.ui.scheme = scheme;
                      return th;
                    })
                  }
                >
                  {t(`settings.scheme.${scheme}` as MessageKey)}
                </button>
              ))}
            </div>
            <h3>{t('settings.group.ui')}</h3>
            <div className="color-grid">
              {UI_FIELDS.map((f) => (
                <ColorInput key={f.label} field={f} theme={theme} />
              ))}
            </div>
            <h3>{t('settings.group.board')}</h3>
            <div className="presets" role="group" aria-label={t('settings.presets')}>
              {BOARD_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="preset"
                  title={p.name}
                  onClick={() =>
                    useSettings.getState().editTheme((th) => {
                      th.board.light = p.light;
                      th.board.dark = p.dark;
                      return th;
                    })
                  }
                >
                  <span className="preset__swatch" style={{ background: `linear-gradient(135deg, ${p.light} 50%, ${p.dark} 50%)` }} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
            <div className="color-grid">
              {BOARD_FIELDS.map((f) => (
                <ColorInput key={f.label} field={f} theme={theme} />
              ))}
            </div>
            <h3>{t('settings.group.classes')}</h3>
            <div className="color-grid">
              {CLASSIFICATIONS.map((c) => (
                <label key={c} className="color-field">
                  <input
                    type="color"
                    value={theme.classes[c]}
                    onChange={(e) => {
                      const v = e.target.value;
                      useSettings.getState().editTheme((th) => {
                        th.classes = { ...th.classes, [c]: v };
                        return th;
                      });
                    }}
                  />
                  <ClassIcon cls={c} size={18} />
                  <span>{t(`class.${c}` as MessageKey)}</span>
                </label>
              ))}
            </div>

            <div className="settings__actions">
              <form
                className="inline-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newName.trim()) return;
                  const saved = useSettings.getState().saveThemeAs(newName);
                  setNewName('');
                  flash(t('settings.saved', { name: saved.name }));
                }}
              >
                <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t('settings.newNamePlaceholder')} aria-label={t('settings.newNamePlaceholder')} />
                <button type="submit" className="btn" disabled={!newName.trim()}>
                  {t('settings.saveAs')}
                </button>
              </form>
              <button type="button" className="btn" onClick={() => download(`tema-${theme.name.replace(/[^\w-]+/g, '_')}.json`, exportTheme(theme))}>
                {t('settings.export')}
              </button>
              <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
                {t('settings.importFile')}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) doImport(await file.text());
                }}
              />
              {!theme.builtIn && (
                <button
                  type="button"
                  className="btn btn--danger"
                  onClick={() => {
                    if (confirm(t('settings.deleteConfirm', { name: theme.name }))) useSettings.getState().deleteTheme(theme.id);
                  }}
                >
                  {t('settings.delete')}
                </button>
              )}
            </div>
            <details className="token">
              <summary>{t('settings.importPaste')}</summary>
              <textarea className="input input--area" rows={5} value={importText} onChange={(e) => setImportText(e.target.value)} placeholder='{"app": "chess-analizer", "theme": { … } }' spellCheck={false} />
              <button type="button" className="btn btn--small" disabled={!importText.trim()} onClick={() => doImport(importText)}>
                {t('settings.importButton')}
              </button>
            </details>
          </section>

          <section className="card settings__section">
            <h2>{t('settings.pieces')}</h2>
            <div className="piece-grid">
              {PIECE_SETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={'piece-card' + (settings.pieceSet === p.id ? ' is-active' : '')}
                  aria-pressed={settings.pieceSet === p.id}
                  onClick={() => useSettings.getState().set({ pieceSet: p.id })}
                >
                  <span className="piece-card__imgs" aria-hidden="true">
                    <img src={`pieces/${p.id}/wN.svg`} alt="" loading="lazy" />
                    <img src={`pieces/${p.id}/bQ.svg`} alt="" loading="lazy" />
                  </span>
                  <span className="piece-card__name">{p.name}</span>
                  <span className="piece-card__license">
                    {p.author} · {p.license}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="card settings__section">
            <h2>{t('settings.boardAndSound')}</h2>
            <label className="field">
              <span className="field__label">{t('settings.boardSize', { n: Math.round(settings.boardScale * 100) })}</span>
              <input
                type="range"
                min={60}
                max={100}
                step={5}
                value={Math.round(settings.boardScale * 100)}
                onChange={(e) => useSettings.getState().set({ boardScale: Number(e.target.value) / 100 })}
              />
            </label>
            <label className="toggle">
              <input type="checkbox" checked={settings.sound} onChange={(e) => useSettings.getState().set({ sound: e.target.checked })} />
              <span>{t('settings.sound')}</span>
            </label>
            <label className="toggle">
              <input type="checkbox" checked={settings.arrows} onChange={(e) => useSettings.getState().set({ arrows: e.target.checked })} />
              <span>{t('board.arrows')}</span>
            </label>
            <div className="actions">
              {(['move', 'capture', 'check', 'end'] as const).map((k) => (
                <button key={k} type="button" className="btn btn--small" onClick={() => playSound(k)} disabled={!settings.sound}>
                  ♪ {t(`settings.soundTest.${k}` as MessageKey)}
                </button>
              ))}
            </div>
            <label className="field">
              <span className="field__label">{t('settings.language')}</span>
              <select
                className="input"
                value={locale}
                onChange={(e) => {
                  const next = e.target.value as Locale;
                  setLocale(next);
                  setLoc(next);
                }}
              >
                <option value="es">Español</option>
                <option value="en">English (parcial)</option>
              </select>
            </label>
          </section>

          <section className="card settings__section about">
            <h2>{t('about.title')}</h2>
            <p>{t('about.text', { version: __APP_VERSION__ })}</p>
            <p className="field__hint">{t('about.notAffiliated')}</p>
            <div className="actions">
              <a className="btn btn--small" href={__SOURCE_URL__} target="_blank" rel="noopener noreferrer">
                {t('about.source')}
              </a>
              <a className="btn btn--small" href="LICENSE.txt" target="_blank" rel="noopener">
                {t('about.license')} (GPL-3.0)
              </a>
              <a className="btn btn--small" href="ATTRIBUTIONS.md" target="_blank" rel="noopener">
                {t('about.credits')}
              </a>
              <InstallButton />
            </div>
            <p className="field__hint">{t('pwa.iosHint')}</p>
          </section>

          <section className="card settings__section">
            <h2>{t('settings.data')}</h2>
            <p className="field__hint">{t('settings.cacheInfo', { n: cacheCount ?? '…' })}</p>
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  await getCache().clear();
                  setCacheCount(0);
                  flash(t('settings.cacheCleared'));
                }}
              >
                {t('settings.clearCache')}
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  if (confirm(t('settings.resetConfirm'))) useSettings.getState().reset();
                }}
              >
                {t('settings.reset')}
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

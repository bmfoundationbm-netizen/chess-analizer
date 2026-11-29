import { useT } from './i18n';
import { useStore } from './state/store';
import { BoardScreen } from './components/BoardScreen';
import { GameList } from './components/GameList';
import { ImportScreen } from './components/ImportScreen';
import { OnlineList } from './components/OnlineList';
import { IconBack, IconGear, IconPlus, Logo } from './components/icons';
import { SettingsScreen } from './components/SettingsScreen';
import { InstallButton, PwaPrompts } from './components/PwaPrompts';
import { useApplySettings } from './theme/useApplySettings';

export function App() {
  const t = useT();
  const screen = useStore((s) => s.screen);
  const returnTo = useStore((s) => s.returnTo);
  useApplySettings();

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => useStore.getState().showImport()}>
          <Logo className="brand__logo" />
          <span className="brand__name">{t('app.name')}</span>
        </button>
        <nav className="topbar__actions">
          <InstallButton />
          {screen === 'board' && returnTo && (
            <button type="button" className="btn btn--ghost btn--small" onClick={() => useStore.getState().goBack()}>
              <IconBack /> {t('app.back')}
            </button>
          )}
          {screen !== 'import' && screen !== 'settings' && (
            <button
              type="button"
              className="btn btn--small"
              onClick={() => useStore.getState().showImport()}
              aria-label={t('app.newGame')}
              title={t('app.newGame')}
            >
              <IconPlus /> <span className="hide-narrow">{t('app.newGame')}</span>
            </button>
          )}
          <button
            type="button"
            className={'btn btn--small btn--icon' + (screen === 'settings' ? ' is-active' : '')}
            onClick={() => useStore.getState().toggleSettings()}
            aria-label={t('settings.title')}
            aria-pressed={screen === 'settings'}
            title={t('settings.title')}
          >
            <IconGear />
          </button>
        </nav>
      </header>
      {screen === 'import' && <ImportScreen />}
      {screen === 'list' && <GameList />}
      {screen === 'online' && <OnlineList />}
      {screen === 'board' && <BoardScreen />}
      {screen === 'settings' && <SettingsScreen />}
      <PwaPrompts />
    </div>
  );
}

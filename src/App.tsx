import { useT } from './i18n';
import { useStore } from './state/store';
import { BoardScreen } from './components/BoardScreen';
import { GameList } from './components/GameList';
import { ImportScreen } from './components/ImportScreen';
import { OnlineList } from './components/OnlineList';
import { IconBack, IconPlus, Logo } from './components/icons';

export function App() {
  const t = useT();
  const screen = useStore((s) => s.screen);
  const returnTo = useStore((s) => s.returnTo);

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => useStore.getState().showImport()}>
          <Logo className="brand__logo" />
          <span className="brand__name">{t('app.name')}</span>
        </button>
        <nav className="topbar__actions">
          {screen === 'board' && returnTo && (
            <button type="button" className="btn btn--ghost btn--small" onClick={() => useStore.getState().goBack()}>
              <IconBack /> {t('app.back')}
            </button>
          )}
          {screen !== 'import' && (
            <button type="button" className="btn btn--small" onClick={() => useStore.getState().showImport()}>
              <IconPlus /> {t('app.newGame')}
            </button>
          )}
        </nav>
      </header>
      {screen === 'import' && <ImportScreen />}
      {screen === 'list' && <GameList />}
      {screen === 'online' && <OnlineList />}
      {screen === 'board' && <BoardScreen />}
    </div>
  );
}

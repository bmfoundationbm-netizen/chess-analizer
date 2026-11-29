import { useMemo, useState } from 'react';
import { filterGames, NO_FILTERS, type ColorFilter, type OnlineFilters, type ResultFilter } from '../api/filters';
import { TIME_CLASSES, type OnlineGame } from '../api/types';
import { parsePgnGame } from '../chess/pgn';
import { getLocale, useT, type MessageKey } from '../i18n';
import { useOnline } from '../state/online';
import { useStore } from '../state/store';
import { pgnErrorMessage } from './importers';

const PAGE = 60;

export function OnlineList() {
  const t = useT();
  const { games, source, username } = useOnline();
  const [filters, setFilters] = useState<OnlineFilters>(NO_FILTERS);
  const [limit, setLimit] = useState(PAGE);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<OnlineFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setLimit(PAGE);
  };

  const presentClasses = useMemo(() => TIME_CLASSES.filter((c) => games.some((g) => g.timeClass === c)), [games]);
  const filtered = useMemo(() => filterGames(games, filters), [games, filters]);
  const stats = useMemo(() => {
    const s = { win: 0, loss: 0, draw: 0 };
    for (const g of filtered) if (g.userResult !== 'unknown') s[g.userResult]++;
    return s;
  }, [filtered]);

  const dateFmt = useMemo(() => new Intl.DateTimeFormat(getLocale() === 'en' ? 'en' : 'es-AR', { dateStyle: 'medium' }), []);

  const open = (g: OnlineGame) => {
    try {
      const record = parsePgnGame(g.pgn, g.source);
      useStore.getState().openGame(record, g.userColor === 'b' ? 'black' : 'white', 'online');
    } catch (e) {
      setErrors((prev) => ({ ...prev, [g.id]: pgnErrorMessage(e) }));
    }
  };

  return (
    <main className="list">
      <div className="list__head">
        <h1 className="card__title">
          {t('online.listTitle', { user: username, site: source === 'lichess' ? 'Lichess' : 'Chess.com' })}
        </h1>
        <p className="panel__sub">
          {t('online.count', { shown: filtered.length, total: games.length })} · {t('online.stats', stats)}
        </p>
      </div>

      <div className="filters">
        <div className="chips" role="group" aria-label={t('online.filter.mode')}>
          <button type="button" className={'chip' + (filters.timeClass === 'all' ? ' is-active' : '')} onClick={() => set({ timeClass: 'all' })}>
            {t('online.filter.all')}
          </button>
          {presentClasses.map((c) => (
            <button key={c} type="button" className={'chip' + (filters.timeClass === c ? ' is-active' : '')} onClick={() => set({ timeClass: c })}>
              {t(`time.${c}` as MessageKey)}
            </button>
          ))}
        </div>
        <div className="filters__row">
          <label className="field">
            <span className="field__label">{t('online.filter.result')}</span>
            <select className="input" value={filters.result} onChange={(e) => set({ result: e.target.value as ResultFilter })}>
              <option value="all">{t('online.filter.all')}</option>
              <option value="win">{t('online.filter.win')}</option>
              <option value="loss">{t('online.filter.loss')}</option>
              <option value="draw">{t('online.filter.draw')}</option>
            </select>
          </label>
          <label className="field">
            <span className="field__label">{t('online.filter.color')}</span>
            <select className="input" value={filters.color} onChange={(e) => set({ color: e.target.value as ColorFilter })}>
              <option value="all">{t('online.filter.both')}</option>
              <option value="w">{t('board.white')}</option>
              <option value="b">{t('board.black')}</option>
            </select>
          </label>
          <label className="field">
            <span className="field__label">{t('online.filter.from')}</span>
            <input className="input" type="date" value={filters.from} onChange={(e) => set({ from: e.target.value })} />
          </label>
          <label className="field">
            <span className="field__label">{t('online.filter.to')}</span>
            <input className="input" type="date" value={filters.to} onChange={(e) => set({ to: e.target.value })} />
          </label>
        </div>
      </div>

      {filtered.length === 0 && <p className="list__empty">{t('list.empty')}</p>}
      <ul className="list__items">
        {filtered.slice(0, limit).map((g) => {
          const opponent = g.userColor === 'w' ? g.black : g.white;
          const me = g.userColor === 'w' ? g.white : g.black;
          return (
            <li key={g.id}>
              <button type="button" className="game-row online-row" onClick={() => open(g)}>
                <span className={`outcome outcome--${g.userResult}`} aria-label={t(`online.outcome.${g.userResult}` as MessageKey)}>
                  {t(`online.outcomeShort.${g.userResult}` as MessageKey)}
                </span>
                <span className="online-row__main">
                  <span className="game-row__player">
                    <span className={`player__swatch player__swatch--${g.userColor === 'w' ? 'b' : 'w'}`} aria-hidden="true" />
                    <span className="online-row__name">{opponent.name}</span>
                    {opponent.rating && <span className="game-row__elo">{opponent.rating}</span>}
                  </span>
                  <span className="game-row__meta">
                    <span>{t(`time.${g.timeClass}` as MessageKey)}</span>
                    <span>{dateFmt.format(g.endTime)}</span>
                    <span>
                      {t('online.you', { color: t(g.userColor === 'w' ? 'board.white' : 'board.black') })}
                      {me.rating ? ` · ${me.rating}` : ''}
                    </span>
                    {g.accuracies && (
                      <span>{t('online.siteAccuracy', { me: (g.userColor === 'w' ? g.accuracies.white : g.accuracies.black).toFixed(1) })}</span>
                    )}
                    {g.opening && <span className="game-row__event">{g.opening}</span>}
                  </span>
                </span>
              </button>
              {errors[g.id] && (
                <p className="error" role="alert">
                  {errors[g.id]}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {filtered.length > limit && (
        <button type="button" className="btn" onClick={() => setLimit((l) => l + PAGE)}>
          + {Math.min(PAGE, filtered.length - limit)}
        </button>
      )}
    </main>
  );
}

import { useMemo, useState } from 'react';
import { parsePgnGame } from '../chess/pgn';
import { useT } from '../i18n';
import { useStore } from '../state/store';
import { pgnErrorMessage } from './importers';

const PAGE = 100;

/** Lista para elegir una partida cuando el PGN trae varias. */
export function GameList() {
  const t = useT();
  const collection = useStore((s) => s.collection);
  const [query, setQuery] = useState('');
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [limit, setLimit] = useState(PAGE);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return collection;
    return collection.filter((g) => `${g.white} ${g.black} ${g.event ?? ''} ${g.date ?? ''}`.toLowerCase().includes(q));
  }, [collection, query]);

  const open = (index: number) => {
    const summary = collection[index];
    try {
      useStore.getState().openGame(parsePgnGame(summary.raw), 'white', 'list');
    } catch (e) {
      setErrors((prev) => ({ ...prev, [index]: pgnErrorMessage(e) }));
    }
  };

  return (
    <main className="list">
      <div className="list__head">
        <h1 className="card__title">{t('list.title', { n: collection.length })}</h1>
        <input
          className="input"
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(PAGE);
          }}
          placeholder={t('list.filter')}
          aria-label={t('list.filter')}
        />
      </div>
      {filtered.length === 0 && <p className="list__empty">{t('list.empty')}</p>}
      <ul className="list__items">
        {filtered.slice(0, limit).map((g) => (
          <li key={g.index}>
            <button type="button" className="game-row" onClick={() => open(g.index)}>
              <span className="game-row__players">
                <span className="game-row__player">
                  <span className="player__swatch player__swatch--w" aria-hidden="true" />
                  {g.white || t('list.unknownPlayer')}
                  {g.whiteElo && <span className="game-row__elo">{g.whiteElo}</span>}
                </span>
                <span className="game-row__player">
                  <span className="player__swatch player__swatch--b" aria-hidden="true" />
                  {g.black || t('list.unknownPlayer')}
                  {g.blackElo && <span className="game-row__elo">{g.blackElo}</span>}
                </span>
              </span>
              <span className="game-row__meta">
                <strong className="game-row__result">{g.result}</strong>
                <span>{t('list.moves', { n: g.moveCount })}</span>
                {g.date && <span>{g.date}</span>}
                {g.event && <span className="game-row__event">{g.event}</span>}
              </span>
            </button>
            {errors[g.index] && (
              <p className="error" role="alert">
                {errors[g.index]}
              </p>
            )}
          </li>
        ))}
      </ul>
      {filtered.length > limit && (
        <button type="button" className="btn" onClick={() => setLimit((l) => l + PAGE)}>
          + {Math.min(PAGE, filtered.length - limit)}
        </button>
      )}
    </main>
  );
}

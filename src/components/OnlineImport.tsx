import { useState, type FormEvent } from 'react';
import type { LichessPerf } from '../api/lichess';
import { useT, type MessageKey } from '../i18n';
import { useOnline, type OnlineSource } from '../state/online';
import { KEYS, readLocal, writeLocal } from '../state/storage';

function Progress({ only }: { only: OnlineSource }) {
  const t = useT();
  const { status, progress, source, cancel } = useOnline();
  if (status !== 'loading' || !progress || source !== only) return null;
  const waiting = progress.waitingMs ? Math.round(progress.waitingMs / 1000) : 0;
  const pct = progress.steps ? Math.round(((progress.step ?? 0) / progress.steps) * 100) : null;
  return (
    <div className="fetching" role="status" aria-live="polite">
      <div className="progress-row">
        <div className="progress" aria-hidden="true">
          <div className={'progress__bar' + (pct === null ? ' is-indeterminate' : '')} style={{ width: pct === null ? '30%' : `${pct}%` }} />
        </div>
        <button type="button" className="btn btn--small" onClick={cancel}>
          {t('analysis.cancel')}
        </button>
      </div>
      <p className="fetching__text">
        {waiting
          ? t('online.waiting', { s: waiting, site: source === 'lichess' ? 'Lichess' : 'Chess.com' })
          : progress.steps
            ? t('online.progressMonths', { step: progress.step ?? 0, steps: progress.steps, games: progress.games })
            : t('online.progressGames', { games: progress.games })}
      </p>
    </div>
  );
}

function ErrorBox({ only }: { only: OnlineSource }) {
  const { status, error, source } = useOnline();
  if (status !== 'error' || !error || source !== only) return null;
  return (
    <p className="error" role="alert">
      {error}
    </p>
  );
}

export function ChessComTab() {
  const t = useT();
  const [user, setUser] = useState(readLocal(KEYS.chesscomUser) ?? '');
  const [months, setMonths] = useState(3);
  const loading = useOnline((s) => s.status === 'loading');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!user.trim()) return;
    writeLocal(KEYS.chesscomUser, user.trim());
    void useOnline.getState().fetchChessCom(user, months);
  };

  return (
    <form onSubmit={submit}>
      <label className="field">
        <span className="field__label">{t('online.chesscom.user')}</span>
        <input className="input" value={user} onChange={(e) => setUser(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="hikaru" />
      </label>
      <label className="field">
        <span className="field__label">{t('online.chesscom.months')}</span>
        <select className="input" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
          {[1, 3, 6, 12, 24].map((m) => (
            <option key={m} value={m}>
              {t(m === 1 ? 'online.month' : 'online.months', { n: m })}
            </option>
          ))}
        </select>
      </label>
      <ErrorBox only="chesscom" />
      <Progress only="chesscom" />
      <div className="actions">
        <button type="submit" className="btn btn--primary" disabled={!user.trim() || loading}>
          {t('online.search')}
        </button>
      </div>
      <p className="field__hint">{t('online.chesscom.hint')}</p>
    </form>
  );
}

const PERFS: LichessPerf[] = ['ultraBullet', 'bullet', 'blitz', 'rapid', 'classical', 'correspondence'];

export function LichessTab() {
  const t = useT();
  const [user, setUser] = useState(readLocal(KEYS.lichessUser) ?? '');
  const [max, setMax] = useState(50);
  const [since, setSince] = useState('');
  const [perfs, setPerfs] = useState<LichessPerf[]>([]);
  const [token, setToken] = useState(readLocal(KEYS.lichessToken) ?? '');
  const [savedToken, setSavedToken] = useState(!!readLocal(KEYS.lichessToken));
  const loading = useOnline((s) => s.status === 'loading');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!user.trim()) return;
    writeLocal(KEYS.lichessUser, user.trim());
    if (token.trim()) {
      writeLocal(KEYS.lichessToken, token.trim());
      setSavedToken(true);
    }
    void useOnline.getState().fetchLichess(user, {
      max,
      since: since ? new Date(since + 'T00:00:00').getTime() : undefined,
      perfTypes: perfs,
      token: token.trim() || undefined,
    });
  };

  const togglePerf = (p: LichessPerf) => setPerfs((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));

  return (
    <form onSubmit={submit}>
      <label className="field">
        <span className="field__label">{t('online.lichess.user')}</span>
        <input className="input" value={user} onChange={(e) => setUser(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="DrNykterstein" />
      </label>
      <div className="field-row">
        <label className="field">
          <span className="field__label">{t('online.lichess.max')}</span>
          <select className="input" value={max} onChange={(e) => setMax(Number(e.target.value))}>
            {[20, 50, 100, 200, 500].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{t('online.lichess.since')}</span>
          <input className="input" type="date" value={since} onChange={(e) => setSince(e.target.value)} />
        </label>
      </div>
      <fieldset className="field checks">
        <legend className="field__label">{t('online.lichess.perf')}</legend>
        {PERFS.map((p) => (
          <label key={p} className="check">
            <input type="checkbox" checked={perfs.includes(p)} onChange={() => togglePerf(p)} />
            <span>{t(`time.${p === 'correspondence' ? 'daily' : p}` as MessageKey)}</span>
          </label>
        ))}
      </fieldset>
      <details className="token">
        <summary>{t('online.lichess.tokenTitle')}</summary>
        <label className="field">
          <span className="field__label">{t('online.lichess.token')}</span>
          <input className="input input--mono" type="password" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" spellCheck={false} placeholder="lip_…" />
          <span className="field__hint">{t('online.lichess.tokenHint')}</span>
        </label>
        {savedToken && (
          <button
            type="button"
            className="btn btn--small btn--ghost"
            onClick={() => {
              writeLocal(KEYS.lichessToken, null);
              setToken('');
              setSavedToken(false);
            }}
          >
            {t('online.lichess.forget')}
          </button>
        )}
      </details>
      <ErrorBox only="lichess" />
      <Progress only="lichess" />
      <div className="actions">
        <button type="submit" className="btn btn--primary" disabled={!user.trim() || loading}>
          {t('online.search')}
        </button>
      </div>
    </form>
  );
}

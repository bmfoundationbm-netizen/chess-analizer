import { useRef, useState, type DragEvent } from 'react';
import { parseFenInput, START_FEN } from '../chess/fen';
import { gameFromFen } from '../chess/pgn';
import { SAMPLE_PGN } from '../chess/sample';
import { useT, type MessageKey } from '../i18n';
import { useStore } from '../state/store';
import { IconUpload } from './icons';
import { loadPgnText } from './importers';
import { ChessComTab, LichessTab } from './OnlineImport';

type Tab = 'pgn' | 'fen' | 'chesscom' | 'lichess';

function PgnTab() {
  const t = useT();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const submit = (value: string) => setError(loadPgnText(value));

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const content = await file.text();
      setText(content.length > 200_000 ? content.slice(0, 200_000) + '\n…' : content);
      submit(content);
    } catch {
      setError(t('error.file'));
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void readFile(e.dataTransfer.files[0]);
  };

  return (
    <div
      className={'dropzone' + (dragging ? ' is-dragging' : '')}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <label className="field">
        <span className="field__label">{t('import.pgn.label')}</span>
        <textarea
          className="input input--area"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('import.pgn.placeholder')}
          spellCheck={false}
          rows={9}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="button" className="btn btn--primary" onClick={() => submit(text)} disabled={!text.trim()}>
          {t('import.pgn.load')}
        </button>
        <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
          <IconUpload /> {t('import.pgn.upload')}
        </button>
        <span className="actions__hint">{t('import.pgn.drop')}</span>
        <input
          ref={fileInput}
          type="file"
          accept=".pgn,.txt,application/x-chess-pgn,text/plain"
          hidden
          onChange={(e) => {
            void readFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      <button type="button" className="link" onClick={() => submit(SAMPLE_PGN)}>
        {t('import.pgn.sample')}
      </button>
    </div>
  );
}

function FenTab() {
  const t = useT();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (value: string) => {
    const result = parseFenInput(value);
    if (!result.ok) {
      const base = t(`error.fen.${result.error}` as MessageKey);
      setError(result.detail ? `${base} ${t('error.detail', { detail: result.detail })}` : base);
      return;
    }
    setError(null);
    const turn = result.fen.split(' ')[1] === 'b' ? 'black' : 'white';
    useStore.getState().openGame(gameFromFen(result.fen), turn);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(text);
      }}
    >
      <label className="field">
        <span className="field__label">{t('import.fen.label')}</span>
        <input
          className="input input--mono"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={START_FEN}
          spellCheck={false}
          autoComplete="off"
        />
        <span className="field__hint">{t('import.fen.hint')}</span>
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="btn btn--primary" disabled={!text.trim()}>
          {t('import.fen.load')}
        </button>
        <button type="button" className="btn" onClick={() => submit(START_FEN)}>
          {t('import.fen.start')}
        </button>
      </div>
    </form>
  );
}

export function ImportScreen() {
  const t = useT();
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('ca.importTab') as Tab | null) ?? 'pgn');
  const choose = (next: Tab) => {
    setTab(next);
    sessionStorage.setItem('ca.importTab', next);
  };
  const tabs: { id: Tab; label: string }[] = [
    { id: 'pgn', label: t('import.tab.pgn') },
    { id: 'fen', label: t('import.tab.fen') },
    { id: 'chesscom', label: t('import.tab.chesscom') },
    { id: 'lichess', label: t('import.tab.lichess') },
  ];

  return (
    <main className="import">
      <div className="card">
        <h1 className="card__title">{t('import.title')}</h1>
        <div className="tabs" role="tablist">
          {tabs.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              id={`tab-${x.id}`}
              aria-selected={tab === x.id}
              aria-controls={`panel-${x.id}`}
              className={'tabs__tab' + (tab === x.id ? ' is-active' : '')}
              onClick={() => choose(x.id)}
            >
              {x.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tabs__panel">
          {tab === 'pgn' && <PgnTab />}
          {tab === 'fen' && <FenTab />}
          {tab === 'chesscom' && <ChessComTab />}
          {tab === 'lichess' && <LichessTab />}
        </div>
      </div>
      <p className="privacy">{t('import.privacy')}</p>
    </main>
  );
}

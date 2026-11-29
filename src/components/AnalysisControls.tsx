import { DEFAULT_CONFIG } from '../analysis/config';
import { engineInfo } from '../engine/service';
import { useT, type MessageKey } from '../i18n';
import { useAnalysis, type AnalysisMode } from '../state/analysis';

const MODES: AnalysisMode[] = ['fast', 'normal', 'deep'];

/** Elegir profundidad, arrancar, ver el progreso y cancelar. */
export function AnalysisControls() {
  const t = useT();
  const { mode, status, done, total, depth, error, setMode, start, cancel } = useAnalysis();
  const running = status === 'running';
  const pct = total ? Math.round((done / total) * 100) : 0;
  const info = engineInfo();
  const modeDepth = DEFAULT_CONFIG.depths[mode];

  return (
    <section className="analysis" aria-label={t('analysis.title')}>
      <div className="segmented" role="radiogroup" aria-label={t('analysis.depthLabel')}>
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            className={'segmented__opt' + (mode === m ? ' is-active' : '')}
            onClick={() => setMode(m)}
            disabled={running}
          >
            <span>{t(`analysis.mode.${m}` as MessageKey)}</span>
            <small>{DEFAULT_CONFIG.depths[m]}</small>
          </button>
        ))}
      </div>

      {running ? (
        <div className="progress-row">
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <div className="progress__bar" style={{ width: `${pct}%` }} />
          </div>
          <span className="progress__text">{t('analysis.progress', { done, total })}</span>
          <button type="button" className="btn btn--small" onClick={cancel}>
            {t('analysis.cancel')}
          </button>
        </div>
      ) : (
        <div className="analysis__row">
          {status === 'done' && depth === modeDepth ? (
            <span className="analysis__status">{t('analysis.done', { depth })}</span>
          ) : (
            <button type="button" className="btn btn--primary" onClick={() => void start()}>
              {status === 'done' ? t('analysis.again', { depth: modeDepth }) : status === 'cancelled' ? t('analysis.resume') : t('analysis.start')}
            </button>
          )}
          <span className="analysis__engine">
            {t('analysis.engine', { threads: info.multiThread ? t('analysis.threads', { n: info.threads }) : t('analysis.singleThread') })}
          </span>
        </div>
      )}
      {status === 'cancelled' && <p className="analysis__note">{t('analysis.cancelled')}</p>}
      {status === 'error' && (
        <p className="error" role="alert">
          {t('analysis.error', { detail: error ?? '' })}
        </p>
      )}
    </section>
  );
}

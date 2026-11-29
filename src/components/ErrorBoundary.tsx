import { Component, type ErrorInfo, type ReactNode } from 'react';
import { t } from '../i18n';

interface State {
  error: Error | null;
}

/** Si algo de la interfaz falla, muestra un aviso en vez de una pantalla en blanco. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="import">
        <div className="card">
          <h1 className="card__title">{t('crash.title')}</h1>
          <p>{t('crash.text')}</p>
          <pre className="crash__detail">{this.state.error.message}</pre>
          <div className="actions">
            <button type="button" className="btn btn--primary" onClick={() => location.reload()}>
              {t('crash.reload')}
            </button>
          </div>
        </div>
      </main>
    );
  }
}

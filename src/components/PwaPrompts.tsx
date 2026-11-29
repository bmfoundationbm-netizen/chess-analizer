import { useEffect } from 'react';
import { useT } from '../i18n';
import { usePwa } from '../pwa';

/** Avisos de la app instalable: versión nueva y lista para usar sin conexión. */
export function PwaPrompts() {
  const t = useT();
  const { needRefresh, offlineReady, update, dismiss } = usePwa();

  useEffect(() => {
    if (!offlineReady) return;
    const timer = setTimeout(() => usePwa.setState({ offlineReady: false }), 5000);
    return () => clearTimeout(timer);
  }, [offlineReady]);

  if (needRefresh) {
    return (
      <div className="pwa-toast" role="status">
        <span>{t('pwa.update')}</span>
        <button type="button" className="btn btn--primary btn--small" onClick={update}>
          {t('pwa.reload')}
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={dismiss}>
          {t('pwa.later')}
        </button>
      </div>
    );
  }
  if (offlineReady) {
    return (
      <div className="pwa-toast" role="status">
        <span>{t('pwa.offline')}</span>
      </div>
    );
  }
  return null;
}

/** Botón «Instalar» (aparece solo si el navegador lo permite). */
export function InstallButton() {
  const t = useT();
  const { installEvent, install } = usePwa();
  if (!installEvent) return null;
  return (
    <button type="button" className="btn btn--small" onClick={() => void install()}>
      {t('pwa.install')}
    </button>
  );
}

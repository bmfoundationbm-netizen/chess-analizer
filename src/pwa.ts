import { create } from 'zustand';

/** Evento no estándar de Chrome/Edge/Android para ofrecer instalar la app. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaState {
  needRefresh: boolean;
  offlineReady: boolean;
  installEvent: BeforeInstallPromptEvent | null;
  installed: boolean;
  update(): void;
  install(): Promise<void>;
  dismiss(): void;
}

let updateSW: ((reload?: boolean) => Promise<void>) | null = null;

export const usePwa = create<PwaState>((set, get) => ({
  needRefresh: false,
  offlineReady: false,
  installEvent: null,
  installed: typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches,
  update() {
    void updateSW?.(true);
  },
  async install() {
    const event = get().installEvent;
    if (!event) return;
    await event.prompt();
    const choice = await event.userChoice;
    set({ installEvent: null, installed: choice.outcome === 'accepted' });
  },
  dismiss() {
    set({ needRefresh: false, offlineReady: false });
  },
}));

/** Registra el service worker (solo en el build de producción). */
export async function setupPwa(): Promise<void> {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    usePwa.setState({ installEvent: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => usePwa.setState({ installEvent: null, installed: true }));

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { registerSW } = await import('virtual:pwa-register');
  updateSW = registerSW({
    onNeedRefresh: () => usePwa.setState({ needRefresh: true }),
    onOfflineReady: () => usePwa.setState({ offlineReady: true }),
  });
}

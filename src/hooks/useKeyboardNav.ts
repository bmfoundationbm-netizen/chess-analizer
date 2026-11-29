import { useEffect } from 'react';
import { useStore } from '../state/store';

/** Flechas para moverse por la partida y F para girar el tablero. */
export function useKeyboardNav(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (document.querySelector('[aria-modal="true"]')) return;

      const s = useStore.getState();
      switch (e.key) {
        case 'ArrowLeft':
          s.step(-1);
          break;
        case 'ArrowRight':
          s.step(1);
          break;
        case 'ArrowUp':
        case 'Home':
          s.first();
          break;
        case 'ArrowDown':
        case 'End':
          s.last();
          break;
        case 'f':
        case 'F':
          s.flip();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

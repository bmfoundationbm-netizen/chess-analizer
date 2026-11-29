import type { Classification } from '../analysis/config';

/**
 * Íconos propios de clasificación: un círculo del color de la categoría con
 * el símbolo de anotación clásico (!!, !, ?!, ?, ??) o un dibujo simple. El
 * color sale de variables CSS (--cls-…), así se puede cambiar desde los temas.
 */

const TEXT: Partial<Record<Classification, string>> = {
  brilliant: '!!',
  great: '!',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
};

const SHAPES: Partial<Record<Classification, string>> = {
  // Estrella de cinco puntas
  best: '<path d="M50 17l9.8 20.6 22.5 2.9-16.5 15.6 4.2 22.3L50 67.6 30 78.4l4.2-22.3L17.7 40.5l22.5-2.9z" fill="#fff"/>',
  // Tilde gruesa
  excellent: '<path d="M27 52l15 15 32-34" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>',
  // Tilde fina
  good: '<path d="M30 52l13 13 28-30" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
  // Libro abierto
  book: '<path d="M50 34c-7-5-17-7-27-6v38c10-1 20 1 27 6 7-5 17-7 27-6V28c-10-1-20 1-27 6z" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M50 34v38" stroke="#fff" stroke-width="5"/>',
};

function glyph(cls: Classification): string {
  const text = TEXT[cls];
  if (text) {
    const size = text.length === 1 ? 64 : 50;
    return `<text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-weight="800" font-size="${size}" fill="#fff" letter-spacing="-3">${text}</text>`;
  }
  return SHAPES[cls] ?? '';
}

/** SVG interno (viewBox 0 0 100 100) del ícono. */
export function classIconInner(cls: Classification): string {
  return `<circle cx="50" cy="50" r="48" style="fill: var(--cls-${cls})" stroke="rgba(0,0,0,.25)" stroke-width="3"/>${glyph(cls)}`;
}

/** Ícono para dibujar sobre una casilla con chessground (esquina superior derecha). */
export function classBadgeSvg(cls: Classification): string {
  return `<g transform="translate(64 -6) scale(0.42)" style="filter: drop-shadow(0 2px 2px rgba(0,0,0,.35))">${classIconInner(cls)}</g>`;
}

interface Props {
  cls: Classification;
  size?: number | string;
  title?: string;
  className?: string;
}

export function ClassIcon({ cls, size = '1.1em', title, className }: Props) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={'cls-icon ' + (className ?? '')}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      dangerouslySetInnerHTML={{ __html: (title ? `<title>${title}</title>` : '') + classIconInner(cls) }}
    />
  );
}

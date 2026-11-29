/** Íconos propios en SVG (trazos simples, heredan el color del texto). */
import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function Svg(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    />
  );
}

export const IconFirst = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 5v14" />
    <path d="M18 6l-8 6 8 6z" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconPrev = (p: IconProps) => (
  <Svg {...p}>
    <path d="M16 5l-9 7 9 7z" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconNext = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 5l9 7-9 7z" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconLast = (p: IconProps) => (
  <Svg {...p}>
    <path d="M18 5v14" />
    <path d="M6 6l8 6-8 6z" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconFlip = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 4v13" />
    <path d="M3.5 13.5L7 17l3.5-3.5" />
    <path d="M17 20V7" />
    <path d="M13.5 10.5L17 7l3.5 3.5" />
  </Svg>
);
export const IconCopy = (p: IconProps) => (
  <Svg {...p}>
    <rect x="8" y="8" width="12" height="12" rx="2" />
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </Svg>
);
export const IconUpload = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 16V4" />
    <path d="M7 9l5-5 5 5" />
    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
  </Svg>
);
export const IconBack = (p: IconProps) => (
  <Svg {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);
export const IconPlus = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const IconClose = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

export const IconGear = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    <circle cx="12" cy="12" r="6.6" />
  </Svg>
);

/** Logo propio: un alfil estilizado dentro de una lupa. */
export const Logo = (p: IconProps) => (
  <svg viewBox="0 0 32 32" width="1em" height="1em" aria-hidden="true" focusable="false" {...p}>
    <circle cx="13.5" cy="13.5" r="10" fill="none" stroke="currentColor" strokeWidth="2.6" />
    <path d="M20.8 20.8L28 28" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    <path
      d="M13.5 6.2c1.2 0 2 .9 2 1.9 0 .5-.2 1-.5 1.3 1.7 1.2 2.6 2.9 2.6 4.6 0 1.4-.6 2.5-1.4 3.2h-5.4c-.8-.7-1.4-1.8-1.4-3.2 0-1.7.9-3.4 2.6-4.6-.3-.3-.5-.8-.5-1.3 0-1 .8-1.9 2-1.9z"
      fill="currentColor"
    />
    <path d="M9.6 19h7.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

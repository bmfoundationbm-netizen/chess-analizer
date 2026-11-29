import { useRef, type PointerEvent } from 'react';
import { positionScore } from '../analysis/classify';
import type { Classification } from '../analysis/config';
import type { GameReview } from '../analysis/review';
import { winPercent } from '../analysis/winPercent';
import type { PositionEval } from '../engine/types';
import { useT } from '../i18n';

interface Props {
  evals: (PositionEval | undefined)[];
  review: GameReview | null;
  total: number;
  ply: number;
  onSelect: (ply: number) => void;
}

const MARKED: Classification[] = ['brilliant', 'great', 'mistake', 'blunder'];
const W = 600;
const H = 120;

/**
 * Gráfico de win% de las blancas a lo largo de la partida. Se puede tocar o
 * arrastrar para ir a una jugada. Las jugadas destacadas llevan un punto.
 */
export function EvalGraph({ evals, review, total, ply, onSelect }: Props) {
  const t = useT();
  const svg = useRef<SVGSVGElement>(null);
  const plies = Math.max(1, total - 1);
  const x = (i: number) => (i / plies) * W;
  const y = (win: number) => H - (win / 100) * H;

  const points: [number, number][] = [];
  evals.forEach((e, i) => {
    const score = e ? positionScore(e) : null;
    if (score) points.push([x(i), y(winPercent(score))]);
  });

  const area =
    points.length > 1
      ? `M0,${H} ` + points.map(([px, py]) => `L${px.toFixed(1)},${py.toFixed(1)}`).join(' ') + ` L${points[points.length - 1][0].toFixed(1)},${H} Z`
      : '';
  const line = points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSelect(Math.round(ratio * plies));
  };

  return (
    <svg
      ref={svg}
      className="graph"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={t('graph.label')}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons) pick(e);
      }}
    >
      <rect x="0" y="0" width={W} height={H} className="graph__bg" />
      {area && <path d={area} className="graph__area" />}
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} className="graph__mid" />
      {line && <path d={line} className="graph__line" />}
      <line x1={x(ply)} x2={x(ply)} y1="0" y2={H} className="graph__cursor" />
      {review?.moves.map((m) => {
        if (!m || !MARKED.includes(m.classification)) return null;
        const e = evals[m.ply];
        const score = e ? positionScore(e) : null;
        if (!score) return null;
        return (
          <circle
            key={m.ply}
            cx={x(m.ply)}
            cy={y(winPercent(score))}
            r="5"
            style={{ fill: `var(--cls-${m.classification})` }}
            className="graph__dot"
          />
        );
      })}
    </svg>
  );
}

import { personId } from '@/components/drawing/CrowdStill';
import type { Ink, Pen } from '@/lib/drawing/pen';

const COLOR: Record<Ink, string> = {
  accent: 'rgb(var(--accent))',
  ink: 'rgb(var(--ink))',
  signal: 'rgb(var(--signal))',
  paper: 'rgb(var(--paper))',
  surface: 'rgb(var(--surface))',
  shade: 'rgb(11 31 51)',
};

/**
 * One of the scenes after Work, finished and still: the same drawing the live
 * page makes, put on an SVG pen once. It is what reduced motion, no WebGL and
 * no JavaScript show (Contact's is made by a script, for size); where the
 * scenes move, it is not displayed.
 */
export function SceneStill({ width, height, draw, behind, front, className = '' }: { width: number; height: number; draw: (pen: Pen) => void; behind?: React.ReactNode; front?: React.ReactNode; className?: string }) {
  const n = (v: number) => String(Math.round(v));
  const paths: { style: string; d: string; props: React.SVGAttributes<SVGElement>; end: string; person?: string }[] = [];
  // Strokes in one style that follow each other become one path; the order never changes.
  // Light is the exception: its faint layers lie over each other, and one path would be one layer.
  const add = (style: string, props: React.SVGAttributes<SVGElement>, from: string, rest: string, end = '') => {
    const last = paths[paths.length - 1];
    if (last?.style !== style || !style) paths.push({ style, props, d: from + rest, end });
    else {
      last.d += (end && last.end === from ? '' : from) + rest;
      last.end = end;
    }
  };
  draw({
    line(ax, ay, bx, by, w, ink, alpha) {
      const a = Math.round(Math.min(1, alpha) * 10) / 10, sw = Math.round(w * 2) / 2;
      if (a > 0) add(`l${ink}${a}${sw}`, { stroke: COLOR[ink], strokeWidth: sw, opacity: a < 1 ? a : undefined }, `M${n(ax)} ${n(ay)}`, `L${n(bx)} ${n(by)}`, `M${n(bx)} ${n(by)}`);
    },
    quad(ax, ay, bx, by, cx, cy, dx, dy, ink, alpha) {
      const step = alpha < 0.1 ? 100 : 10, a = Math.round(Math.min(1, alpha) * step) / step;
      if (a > 0) add(alpha < (ink === 'signal' ? 0.2 : 0.04) ? '' : `q${ink}${a}`, { fill: COLOR[ink], opacity: a < 1 ? a : undefined }, `M${n(ax)} ${n(ay)}`, `L${n(bx)} ${n(by)} ${n(cx)} ${n(cy)} ${n(dx)} ${n(dy)}Z`);
    },
    person(x, y, h, body, who, look, alpha) {
      const id = personId(body, who);
      if (!id) return false;
      paths.push({ style: '', d: '', end: '', person: id, props: { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})scale(${(h / 1000).toFixed(3)})`, fill: COLOR[look.fill], color: COLOR[look.tone ? look.tone[0] : look.fill], stroke: COLOR[look.line], strokeWidth: Math.round((look.width * 2000) / h), strokeOpacity: alpha < 1 ? alpha.toFixed(1) : undefined } });
      return true;
    },
  });
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`} className={`h-auto w-full overflow-visible moving:hidden ${className}`} fill="none">
      {behind}
      {paths.map(({ d, props, person }, i) => (person ? <use key={i} href={`#${person}`} {...props} /> : <path key={i} d={d} {...props} />))}
      {front}
    </svg>
  );
}

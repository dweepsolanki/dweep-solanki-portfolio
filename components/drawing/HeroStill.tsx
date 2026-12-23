import { still, type HeroForm } from '@/lib/drawing/heroForms';

const FIT = { cover: 'xMidYMid slice', contain: 'xMidYMid meet', stretch: 'none' } as const;

/**
 * A hero drawing as a still: on the page before any script runs, and the
 * whole drawing for reduced motion and browsers without WebGL. Lines are
 * collected into a few paths by part and strength, and pieces that continue
 * each other are joined, which keeps the HTML small. `onTrail`: one of the
 * drawings between the hero and Work, which stay stills on phones too.
 */
export function HeroStill({ form, className = '', onTrail = false }: { form: HeroForm; className?: string; onTrail?: boolean }) {
  const [x0, y0, x1, y1] = form.view.box;
  const n = (v: number) => String(Math.round(v * 1000));
  const groups = new Map<number, Map<string, { d: string; end: string; dir: number }>>();
  for (const { a, b, width, alpha, part } of still(form, form.still)) {
    if (alpha < 0.11) continue;
    const margin = 0.05;
    if (Math.max(a[0], b[0]) < x0 - margin || Math.min(a[0], b[0]) > x1 + margin || Math.max(a[1], b[1]) < y0 - margin || Math.min(a[1], b[1]) > y1 + margin) continue;
    const key = `${width} ${Math.max(1, Math.round(alpha * 5)) / 5}`;
    const styles = groups.get(part) ?? groups.set(part, new Map()).get(part)!;
    const path = styles.get(key) ?? styles.set(key, { d: '', end: '', dir: 9 }).get(key)!;
    const from = `${n(a[0])} ${n(a[1])}`, to = `${n(b[0])} ${n(b[1])}`;
    if (from === to) continue;
    const dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (from !== path.end) path.d += `M${from}L${to}`;
    else if (Math.abs(dir - path.dir) < 0.004) path.d = path.d.slice(0, path.d.lastIndexOf('L')) + `L${to}`;
    else path.d += `L${to}`;
    path.end = to;
    path.dir = dir;
  }
  return (
    <svg
      data-form-svg={onTrail ? undefined : ''}
      data-trail-svg={onTrail ? '' : undefined}
      aria-hidden="true"
      viewBox={[x0, y0, x1 - x0, y1 - y0].map((v) => Math.round(v * 1000)).join(' ')}
      preserveAspectRatio={FIT[form.fit]}
      className={`h-full w-full overflow-visible text-accent ${className}`}
      fill="none"
      stroke="currentColor"
    >
      {[...groups].sort(([a], [b]) => a - b).map(([part, styles]) => (
        <g key={part} data-part={part} style={{ '--i': part } as React.CSSProperties}>
          {[...styles].map(([key, { d }]) => {
            const [width, alpha] = key.split(' ');
            return <path key={key} d={d} strokeWidth={width} opacity={alpha} vectorEffect="non-scaling-stroke" />;
          })}
        </g>
      ))}
    </svg>
  );
}

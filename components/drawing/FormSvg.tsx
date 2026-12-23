import { INK, project, type Form, type Segment } from '@/lib/drawing/forms';

const SCALE = 100;

function pathOf(segments: Segment[], { ry, rx }: Form['view']): string {
  const n = (v: number) => String(Math.round(v * SCALE * 10) / 10);
  let d = '';
  let end = '';
  for (const [a, b] of segments) {
    const p = project(a, ry, rx), q = project(b, ry, rx);
    const from = `${n(p[0])} ${n(p[1])}`, to = `${n(q[0])} ${n(q[1])}`;
    d += from === end ? `L${to}` : `M${from}L${to}`;
    end = to;
  }
  return d;
}

/**
 * A flat form as a still drawing: a hairline with its points on top. It is
 * what the page shows before the WebGL drawing starts, and the whole drawing
 * for reduced motion and browsers without WebGL (hidden by
 * html[data-gl='on']). `still` keeps it up regardless, where the live drawing
 * doesn't go.
 */
export function FormSvg({ form, className = '', still = false }: { form: Form; className?: string; still?: boolean }) {
  const [x0, y0, x1, y1] = form.view.box;
  const inked = form.segments.filter((s) => s[4] === INK);
  const d = pathOf(inked.length ? form.segments.filter((s) => s[4] !== INK) : form.segments, form.view);
  return (
    <svg
      data-form-svg
      data-still={still || undefined}
      aria-hidden="true"
      viewBox={[x0, y0, x1 - x0, y1 - y0].map((v) => Math.round(v * SCALE)).join(' ')}
      className={`h-full w-full overflow-visible text-accent ${className}`}
      fill="none"
      stroke="currentColor"
    >
      {inked.length > 0 && <path d={pathOf(inked, form.view)} className="text-ink" strokeWidth={inked[0]![3]} vectorEffect="non-scaling-stroke" />}
      <path d={d} strokeWidth="1" opacity="0.45" vectorEffect="non-scaling-stroke" />
      <path d={d} strokeWidth="1.8" strokeLinecap="round" strokeDasharray="0 3.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

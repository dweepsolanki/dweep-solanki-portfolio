/**
 * The drawings, as plain line segments. Each form is used twice: by the WebGL
 * drawing (lib/drawing/engine.ts), and as a still SVG (components/drawing/
 * FormSvg.tsx) that is on the page before any script runs and is all that
 * reduced-motion and no-WebGL visitors need.
 *
 * Segment order matters: it is the order the line is drawn in, and point n
 * sits n/N of the way along it. Units are the form's own; `view` says how the
 * form is turned and which part of the plane it fills.
 */
export type Vec3 = readonly [number, number, number];
/** From, to, then optionally: part, line width, strength (0–1; INK for a line in ink). */
export type Segment = readonly [Vec3, Vec3, part?: number, width?: number, strength?: number];

/** Strength of a line drawn in the text colour instead of the accent. */
export const INK = 2;

export interface Form {
  segments: Segment[];
  view: {
    /** Resting rotation in radians. */
    ry: number;
    rx: number;
    /** Projected extents the form is fitted by: x0, y0, x1, y1. */
    box: readonly [number, number, number, number];
  };
}

/** Viewer distance, in form units. Shared by the SVG and the shader. */
export const PERSPECTIVE = 3.6;

export function project([x, y, z]: Vec3, ry: number, rx: number): [number, number, number] {
  const c = Math.cos(ry), s = Math.sin(ry), C = Math.cos(rx), S = Math.sin(rx);
  const X = x * c + z * s, Z = z * c - x * s;
  const Y = y * C - Z * S, Q = y * S + Z * C;
  const k = PERSPECTIVE / (PERSPECTIVE + Q);
  return [X * k, Y * k, Q];
}

/** Total length up to the end of each segment, as a share of the whole. */
export function progressAlong(segments: Segment[]): Float32Array {
  const out = new Float32Array(segments.length + 1);
  segments.forEach(([a, b], i) => {
    out[i + 1] = out[i]! + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  });
  const total = out[segments.length] || 1;
  return out.map((v) => v / total);
}

export const flat = (...p: [number, number][]): Segment[] =>
  p.slice(1).map((q, i) => [[p[i]![0], p[i]![1], 0], [q[0], q[1], 0]] as Segment);

export const curve = (at: (u: number) => [number, number], n: number): Segment[] =>
  flat(...Array.from({ length: n + 1 }, (_, i) => at(i / n)));

/**
 * Pension Pathfinder's real pipeline (see the steps in data/projects.ts), one
 * glyph per step, in a 16-wide strip:
 *  1. five profile inputs join into one line
 *  2. one projection, year by year, with uneven growth
 *  3. the corpus deflated to today's money
 *  4. a 15–95 confidence gauge
 *  5. four lifestyle tiers
 */
export const GROWTH = Array.from({ length: 19 }, (_, i) => 0.12 * Math.exp(i * 0.148) + ((i * 7) % 5) * 0.045 - 0.12);

function pensionGlyphs(): Segment[][] {
  const base = 2.2;
  const year = (i: number) => base - 0.25 - GROWTH[i]!;
  const top = year(18);

  const profile: Segment[] = [];
  for (let i = 0; i < 5; i++) profile.push(...flat([0, 0.75 + i * 0.3], [0.9, 0.75 + i * 0.3], [2.05, 1.35]));

  const simulate = flat([2.05, 1.35], [2.75, 1.95]);
  for (let i = 0; i < 18; i++) {
    const x = 2.75 + i * 0.2;
    simulate.push(...flat([x, year(i)], [x, base]), ...flat([x, year(i)], [x + 0.2, year(i)], [x + 0.2, year(i + 1)]));
  }

  const deflate = [
    ...curve((u) => [6.35 + u * 2.6, top + (1 - Math.cos(u * 1.57)) * 0.85], 24),
    ...curve((u) => [6.35 + u * 2.6, base - (1 - Math.cos(u * 1.57)) * (base - top - 0.85)], 24),
  ];

  const cx = 10.6, cy = base, r = 1.2;
  const arc = (u: number, k: number): [number, number] => [cx - Math.cos(u * Math.PI) * r * k, cy - Math.sin(u * Math.PI) * r * k];
  const score = [...flat([8.95, top + 0.85], arc(0, 1)), ...curve((u) => arc(u, 1), 40)];
  for (let i = 0; i <= 10; i++) score.push(...flat(arc(i / 10, 1), arc(i / 10, i % 5 ? 0.9 : 0.8)));
  score.push(...flat([cx, cy], arc(0.68, 0.72)));

  const tiers = flat(arc(1, 1), [12.7, base]);
  for (let i = 0; i < 4; i++) {
    const x = 12.7 + i * 0.825, y = base - 0.4 - i * 0.52;
    tiers.push(...flat([x, base], [x, y], [x + 0.825, y], [x + 0.825, base], [x, base]));
  }
  return [profile, simulate, deflate, score, tiers];
}

export interface PipelineForm extends Form {
  /** For each step: where its label begins (0–1 across the box) and the share of the line drawn when it lands. */
  steps: { x: number; at: number }[];
}

export function pipeline(glyphs: Segment[][], view: Form['view'], starts?: number[]): PipelineForm {
  const segments = glyphs.flat();
  const along = progressAlong(segments);
  const [x0, , x1] = view.box;
  let n = 0;
  return {
    segments,
    view,
    steps: glyphs.map((g, i) => {
      const from = along[n]!;
      n += g.length;
      return { x: ((starts?.[i] ?? 0) - x0) / (x1 - x0), at: from + (along[n]! - from) * 0.4 };
    }),
  };
}

export const pension = pipeline(pensionGlyphs(), { ry: 0, rx: 0, box: [0, -0.1, 16, 2.25] }, [0, 2.75, 6.35, 9.4, 12.7]);

/** The same five glyphs stacked for a phone, joined down the left side. */
export const pensionTall: PipelineForm = (() => {
  const starts = [0, 2.05, 6.35, 8.95, 11.8];
  const ends = [2.05, 6.35, 8.95, 11.8, 16];
  const ROW = 3.1, WIDE = 4.2;
  const rows = pensionGlyphs().map((g, i) => {
    const s = Math.min(1, WIDE / (ends[i]! - starts[i]!));
    const move = ([x, y]: Vec3): Vec3 => [(x - starts[i]!) * s, 2.2 - (2.2 - y) * s + i * ROW, 0];
    // The lead-in stroke from the glyph before is replaced by the row link.
    const own = i === 1 || i === 3 || i === 4 ? g.slice(1) : g;
    const link = i === 0 ? [] : flat([0, (i - 1) * ROW + 2.2], [0, i * ROW + 2.2]);
    return [...link, ...own.map(([a, b]) => [move(a), move(b)] as Segment)];
  });
  return pipeline(rows, { ry: 0, rx: 0, box: [0, 0, 4.4, 4 * ROW + 2.3] });
})();

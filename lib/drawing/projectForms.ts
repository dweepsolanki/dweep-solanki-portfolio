import { curve, flat, INK, pension, pensionTall, pipeline, type PipelineForm, type Segment, type Vec3 } from './forms';
import { hash, TAU } from './heroForms';

/**
 * One drawing per project, in the same 16-wide strip as Pension Pathfinder's.
 * Each glyph is a step from data/projects.ts and nothing else is drawn.
 * Solid lines are built; dashed lines are simulated or still in development;
 * blacked out means confidential.
 */
type P = [number, number];
interface Glyph {
  /** Where the glyph starts and ends across the strip. */
  span: [number, number];
  /** The stroke that joins it to the glyph before. Left out on phones, where the rows are joined down the side. */
  lead?: Segment[];
  own: Segment[];
}

const M = 1.35; // height of the main line
const join = (...parts: Segment[][]) => parts.flat();
const rect = (x0: number, y0: number, x1: number, y1: number) => flat([x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]);
const ring = (cx: number, cy: number, r: number, from = 0, to = 1, n = 32) =>
  curve((u) => [cx + Math.sin((from + (to - from) * u) * TAU) * r, cy - Math.cos((from + (to - from) * u) * TAU) * r], n);
/** Rounded rectangle, starting at the middle of its left side. */
function rounded(x0: number, y0: number, x1: number, y1: number, r: number): Segment[] {
  const arc = (cx: number, cy: number, a: number): P[] => Array.from({ length: 7 }, (_, i) => [cx + Math.cos(a + (i / 6) * (TAU / 4)) * r, cy + Math.sin(a + (i / 6) * (TAU / 4)) * r]);
  const q = TAU / 4;
  return flat([x0, (y0 + y1) / 2], ...arc(x0 + r, y0 + r, 2 * q), ...arc(x1 - r, y0 + r, 3 * q), ...arc(x1 - r, y1 - r, 0), ...arc(x0 + r, y1 - r, q), [x0, (y0 + y1) / 2]);
}
const tick = (x: number, y: number, s: number) => flat([x - s, y], [x - s * 0.25, y + s * 0.75], [x + s, y - s * 0.8]);
/** The same lines, broken into dashes. */
function dashed(segments: Segment[], on = 0.11, off = 0.08): Segment[] {
  const out: Segment[] = [];
  let pos = 0;
  for (const [a, b] of segments) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = (d: number): Vec3 => [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l, 0];
    for (let d = 0; d < l - 1e-6; ) {
      const phase = (pos + d) % (on + off), drawing = phase < on - 1e-6;
      const next = Math.min(l, d + Math.max(1e-3, (drawing ? on : on + off) - phase));
      if (drawing) out.push([at(d), at(next)]);
      d = next;
    }
    pos += l;
  }
  return out;
}

const VIEW = { ry: 0, rx: 0, box: [0, -0.1, 16, 2.25] } as const;
const strip = (glyphs: Glyph[]) =>
  pipeline(glyphs.map((g) => join(g.lead ?? [], g.own)), VIEW, glyphs.map((g) => g.span[0]));

/** The same glyphs stacked for a phone, joined down the left side. */
function stacked(glyphs: Glyph[]): PipelineForm {
  const ROW = 3.1, WIDE = 4.2;
  const rows = glyphs.map(({ span: [x0, x1], own }, i) => {
    const s = Math.min(1, WIDE / (x1 - x0));
    const move = ([x, y]: Vec3): Vec3 => [(x - x0) * s, 2.2 - (2.2 - y) * s + i * ROW, 0];
    const link = i === 0 ? [] : flat([0, (i - 1) * ROW + 2.2], [0, i * ROW + 2.2]);
    return [...link, ...own.map(([a, b, ...style]) => [move(a), move(b), ...style] as Segment)];
  });
  return pipeline(rows, { ry: 0, rx: 0, box: [0, 0, 4.4, (glyphs.length - 1) * ROW + 2.3] });
}

/**
 * RBI HaRBInger. The hero ends with a voice understood as one line; this is
 * what happens to that line next. It is written down, filled into the bank's
 * form, sorted, grouped with its repeats, matched to past cases, and goes all
 * the way back to the person who spoke: the whole drawing is one closed loop.
 */
const rbi: Glyph[] = [
  {
    span: [0, 2.05],
    own: join(
      flat([0, M], [0.3, M]),
      rounded(0.3, 0.62, 1.95, 1.85, 0.2),
      flat([0.62, 1.85], [0.55, 2.2], [0.95, 1.85]),
      flat([0.58, 0.98], [1.62, 0.98]),
      flat([0.58, 1.24], [1.4, 1.24]),
      flat([0.58, 1.5], [1.1, 1.5])
    ),
  },
  {
    // The form's four fields: transaction type, amount, date, reference ID.
    span: [2.6, 4.35],
    lead: flat([1.95, M], [2.6, M]),
    own: join(
      rect(2.6, 0.42, 4.35, 2.2),
      ...[0, 1, 2, 3].map((i) => {
        const y = 0.72 + i * 0.4;
        return join(flat([2.8, y], [3.1 + (i % 2) * 0.12, y]), rect(3.4, y - 0.13, 4.17, y + 0.13), tick(3.56, y, 0.07));
      })
    ),
  },
  {
    // Sorted to a department with a priority; a known issue leaves at the top.
    span: [4.95, 7.25],
    lead: flat([4.35, M], [4.95, M]),
    own: join(
      flat([4.95, M], [5.4, 0.85], [5.85, M], [5.4, 1.85], [4.95, M]),
      flat([5.4, 0.85], [5.4, 0.45], [6.5, 0.45]),
      flat([6.5, 0.32], [6.5, 0.58]),
      ...[0.85, 1.35, 1.85].map((y, i) => join(flat([5.85, M], [6.2, y], [6.7, y]), rect(6.7, y - 0.11 + i * 0.02, 7.25 - i * 0.16, y + 0.11 - i * 0.02)))
    ),
  },
  {
    // Repeats of one problem slide together into one.
    span: [7.85, 9.85],
    lead: flat([7.09, M], [7.85, M]),
    own: join(
      ...[0, 0.42, 0.74, 0.96, 1.08].map((d) => rect(7.85 + d, 0.42 + d * 0.5, 8.77 + d, 1.58 + d * 0.5)),
      ...[1.28, 1.58, 1.88].map((y, i) => flat([9.12, y], [i === 2 ? 9.42 : 9.66, y]))
    ),
  },
  {
    // The five most similar past cases become one draft.
    span: [10.3, 12.75],
    lead: flat([9.85, M], [10.3, M]),
    own: join(
      ...[0, 1, 2, 3, 4].map((i) => {
        const y = 0.43 + i * 0.41;
        return join(rect(10.3, y - 0.13, 10.72, y + 0.13), curve((u) => [10.72 + u * 0.88, y + (M - y) * u * u * (3 - 2 * u)], 14));
      }),
      flat([11.6, 0.65], [12.5, 0.65], [12.75, 0.9], [12.75, 2.05], [11.6, 2.05], [11.6, 0.65]),
      flat([11.8, 1.05], [12.5, 1.05]),
      flat([11.8, 1.35], [12.55, 1.35]),
      flat([11.8, 1.65], [12.25, 1.65])
    ),
  },
  {
    // A clock with its 24, 48 and 72-hour marks.
    span: [13.35, 14.85],
    lead: flat([12.75, M], [13.35, M]),
    own: join(ring(14.1, M, 0.75, 0.75, 1.75, 44), ...[1 / 3, 2 / 3, 1].map((a) => flat([14.1 + Math.sin(a * TAU) * 0.58, M - Math.cos(a * TAU) * 0.58], [14.1 + Math.sin(a * TAU) * 0.75, M - Math.cos(a * TAU) * 0.75])), flat([14.1, 0.92], [14.1, M], [14.42, 1.53])),
  },
];
/** Back over the top of everything, to the speaker. */
const rbiReturn = join(
  flat([14.85, M], [15.55, M]),
  curve((u) => [15.55 + Math.sin((u * TAU) / 4) * 0.4, 0.95 + Math.cos((u * TAU) / 4) * 0.4], 8),
  flat([15.95, 0.95], [15.95, 0.4]),
  curve((u) => [15.55 + Math.cos((u * TAU) / 4) * 0.4, 0.4 - Math.sin((u * TAU) / 4) * 0.4], 8),
  ...Array.from({ length: 24 }, (_, i) => flat([15.55 - (i * 14.02) / 24, 0], [15.55 - ((i + 1) * 14.02) / 24, 0])),
  curve((u) => [1.53 - Math.sin((u * TAU) / 4) * 0.4, 0.4 - Math.cos((u * TAU) / 4) * 0.4], 8),
  flat([1.13, 0.4], [1.13, 0.6]),
  flat([1.01, 0.46], [1.13, 0.6], [1.25, 0.46])
);

/** YellowSense. Client work is confidential, so its lines are blacked out and no step is drawn. */
function blackout(rows: P[][], h: number): Segment[] {
  // Inked in stroke by stroke, as with a marker.
  const strokes = Math.round(h / 0.03);
  return rows.flatMap((bars, r) =>
    bars.flatMap(([x0, x1], i) => {
      const y = 0.18 + r * (h + 0.24);
      const next = bars[i + 1];
      return join(
        Array.from({ length: strokes + 1 }, (_, k): Segment => {
          const v = y + (k / strokes) * h, a: Vec3 = [x0, v, 0], b: Vec3 = [x1, v, 0];
          return k % 2 ? [b, a, 0, 3.2, INK] : [a, b, 0, 3.2, INK];
        }),
        next ? flat([x1, y + h / 2], [next[0], y + h / 2]) : []
      );
    })
  );
}
const yellow: Segment[] = join(
  flat([0, M], [0.35, M], [0.35, 0.38], [0.8, 0.38]),
  blackout([
    [[0.8, 4.3], [4.75, 6.4], [6.85, 11.9], [12.35, 15.1]],
    [[0.8, 2.6], [3.05, 8.2], [8.65, 10.3], [10.75, 15.6]],
    [[0.8, 5.6], [6.05, 9.4], [9.85, 11.6]],
  ], 0.4)
);
const yellowTall: Segment[] = blackout(
  [[[0, 2.9], [3.2, 4.3]], [[0, 1.4], [1.7, 4.3]], [[0, 3.6]], [[0, 2.2], [2.5, 4.3]], [[0, 0.9], [1.2, 3.4]], [[0, 4.3]], [[0, 2.6]]],
  0.42
);

/** GTM Signal: a level floor of noise, and the three signals that stand out of it. */
const PEAKS = [[5.95, 0.6], [7.2, 1.36], [8.45, 0.94]] as const;
const spectrum = (x: number) => {
  const peak = PEAKS.reduce((m, [c, h]) => Math.max(m, h * Math.exp(-(((x - c) / 0.1) ** 2)) + h * 0.2 * Math.exp(-(((x - c) / 0.3) ** 2))), 0);
  return 1.95 - peak - hash(Math.round(x * 60) + 3) * 0.2;
};
const gtm: Glyph[] = [
  {
    // The four parts of the brief: a company URL, and three things about the sale.
    span: [0, 2.35],
    own: join(
      flat([0, M], [0.2, M], [0.2, 0.98], [0.35, 0.98]),
      rounded(0.35, 0.78, 2.35, 1.18, 0.2),
      ring(0.6, 0.98, 0.08, 0, 1, 12),
      flat([0.82, 0.98], [1.75, 0.98]),
      flat([1.86, 0.87], [1.86, 1.09]),
      ...([[0.35, 0.95], [1.07, 1.75], [1.87, 2.35]] as P[]).map(([a, b]) => rounded(a, 1.42, b, 1.7, 0.1))
    ),
  },
  {
    // The public page gets through; a private address is turned back.
    span: [2.95, 4.75],
    lead: flat([2.35, 0.98], [2.65, 0.98], [2.65, M], [2.95, M]),
    own: join(
      flat([2.95, M], [4.75, M]),
      flat([3.85, 0.42], [4.4, 0.62], [4.4, 1.3]),
      curve((u) => [4.4 - u * 0.55, 1.3 + Math.sin((u * TAU) / 4) * 0.85], 10),
      curve((u) => [3.85 - u * 0.55, 2.15 - (1 - Math.cos((u * TAU) / 4)) * 0.85], 10),
      flat([3.3, 1.3], [3.3, 0.62], [3.85, 0.42]),
      flat([2.95, 0.3], [3.3, 0.85], [2.95, 0.98]),
      flat([2.8, 0.9], [2.96, 1.06]),
      flat([2.96, 0.9], [2.8, 1.06])
    ),
  },
  {
    span: [5.1, 9.35],
    lead: flat([4.75, M], [4.95, M], [5.1, spectrum(5.1)]),
    own: join(
      flat(...Array.from({ length: 256 }, (_, i): P => [5.1 + i / 60, spectrum(5.1 + i / 60)])),
      ...PEAKS.map(([x, h]) => ring(x, 1.95 - h * 1.2 - 0.24, 0.09, 0, 1, 14))
    ),
  },
  {
    // The strongest sentence per signal, in order, each still tied to its source.
    span: [9.9, 12.75],
    lead: flat([9.35, spectrum(9.35)], [9.55, 1.95], [9.9, 1.95]),
    own: join(
      flat([9.9, 1.95], [9.9, 0.55]),
      ...([[0.55, 2.45], [1.15, 1.7], [1.75, 0.95]] as P[]).map(([y, w]) => join(rect(9.9, y - 0.17, 9.9 + w, y + 0.17), flat([9.9 + w, y], [10.1 + w, y]), ring(10.2 + w, y, 0.1, 0.75, 1.75, 14)))
    ),
  },
  {
    // An email, under its 0–100 confidence.
    span: [13.4, 15.75],
    lead: flat([12.65, 0.55], [12.95, 0.55], [12.95, 1.5], [13.4, 1.5]),
    own: join(
      rect(13.4, 0.85, 15.75, 2.18),
      flat([13.4, 0.85], [14.575, 1.62], [15.75, 0.85]),
      flat([13.4, 2.18], [14.25, 1.42]),
      flat([15.75, 2.18], [14.9, 1.42]),
      flat([13.4, 0.42], [15.75, 0.42]),
      ...Array.from({ length: 11 }, (_, i) => flat([13.4 + i * 0.235, 0.42], [13.4 + i * 0.235, i % 5 ? 0.33 : 0.24])),
      flat([14.92, 0.62], [15.045, 0.46], [15.17, 0.62], [14.92, 0.62])
    ),
  },
];

/** SecureShareVault: a file, its scrambled copy, and boxes inside boxes. */
const sheet = (x: number, y0: number, w: number, h: number) =>
  join(
    flat([x, y0], [x + w * 0.72, y0], [x + w, y0 + w * 0.28], [x + w, y0 + h], [x, y0 + h], [x, y0]),
    flat([x + w * 0.72, y0], [x + w * 0.72, y0 + w * 0.28], [x + w, y0 + w * 0.28]),
    ...[0.38, 0.54, 0.7, 0.86].map((v, i) => flat([x + w * 0.18, y0 + h * v], [x + w * (i === 3 ? 0.55 : 0.82), y0 + h * v]))
  );
const secure: Glyph[] = [
  {
    span: [0, 2.05],
    own: join(
      flat([0, M], [0.25, M]),
      rounded(0.25, 1.08, 2.05, 1.62, 0.12),
      ...[0, 1, 2, 3, 4, 5].map((i) => join(...[0, 1, 2].map((k) => {
        const x = 0.52 + i * 0.25, a = (k / 6) * TAU;
        return flat([x - Math.cos(a) * 0.075, M - Math.sin(a) * 0.075], [x + Math.cos(a) * 0.075, M + Math.sin(a) * 0.075]);
      }))),
      ring(1.15, 0.36, 0.2, 0, 1, 20),
      curve((u) => [1.15 - Math.cos((u * TAU) / 2) * 0.42, 0.98 - Math.sin((u * TAU) / 2) * 0.32], 16)
    ),
  },
  {
    // The same sheet, before and after.
    span: [2.55, 5],
    lead: flat([2.05, M], [2.55, M]),
    own: join(
      sheet(2.55, 0.6, 1.05, 1.5),
      flat([3.6, M], [3.95, M]),
      rect(3.95, 0.6, 5, 2.1),
      ...Array.from({ length: 70 }, (_, i) => {
        const x = 3.95 + (i % 7) * 0.15, y = 0.6 + Math.floor(i / 7) * 0.15;
        return hash(i * 1.37 + 9) > 0.52 ? flat([x, y + 0.15], [x, y], [x + 0.15, y], [x + 0.15, y + 0.15], [x, y + 0.15], [x + 0.15, y]) : [];
      })
    ),
  },
  {
    // Simulated in this prototype, so dashed. The key inside is real, and unwrapped.
    span: [5.6, 7.7],
    lead: dashed(flat([5, M], [5.6, M])),
    own: join(
      dashed(rect(5.6, 0.12, 7.7, 2.2)),
      dashed(rect(5.95, 0.47, 7.35, 1.85)),
      ring(6.4, 1.16, 0.19, 0.25, 1.25, 20),
      flat([6.59, 1.16], [7.08, 1.16], [7.08, 1.34]),
      flat([6.92, 1.16], [6.92, 1.3])
    ),
  },
  {
    span: [8.3, 10.05],
    lead: flat([7.7, M], [8.3, M]),
    own: join(
      ...[0.42, 1.2, 1.98].map((y) => join(curve((u) => [8.3 + u * 1.3, M + (y - M) * u * u * (3 - 2 * u)], 16), ring(9.8, y - 0.08, 0.11, 0.75, 1.75, 14), curve((u) => [9.8 - Math.cos((u * TAU) / 2) * 0.22, y + 0.22 - Math.sin((u * TAU) / 2) * 0.17], 10)))
    ),
  },
  {
    // Three checks: ownership, permission, expiry. Then the sheet again.
    span: [10.7, 13.15],
    lead: flat([10.05, 1.2], [10.35, 1.2], [10.35, M], [10.7, M]),
    own: join(
      ...[0, 1, 2].map((i) => {
        const x = 10.8 + i * 0.4;
        return join(flat([x - (i ? 0.4 : 0.1), M], [x, M]), flat([x, 0.75], [x, 1.2]), flat([x, 1.5], [x, 2.1]), tick(x, 0.5, 0.1));
      }),
      flat([11.6, M], [12.1, M]),
      sheet(12.1, 0.6, 1.05, 1.5)
    ),
  },
  {
    // The log, and keys that rotate.
    span: [13.6, 16],
    lead: flat([13.15, M], [13.6, M]),
    own: join(
      flat([13.6, 0.5], [13.6, 2.1]),
      ...[0, 1, 2, 3, 4].map((i) => join(tick(13.82, 0.6 + i * 0.35, 0.07), flat([14, 0.6 + i * 0.35], [14.5 + hash(i + 2) * 0.3, 0.6 + i * 0.35]))),
      ring(15.4, M, 0.55, 0.04, 0.44, 18),
      flat([15.62, 1.98], [15.6, 1.82], [15.78, 1.76]),
      ring(15.4, M, 0.55, 0.54, 0.94, 18),
      flat([15.18, 0.72], [15.2, 0.88], [15.02, 0.94])
    ),
  },
];

/** Project Mactus is in development, so all of it is dashed: three things in one app. */
const icon = (cx: number) => dashed(rounded(cx - 1, 0.12, cx + 1, 2.12, 0.46), 0.13, 0.09);
const mactus: Glyph[] = [
  { span: [1.9, 3.9], lead: dashed(flat([0, M], [1.9, M])), own: join(icon(2.9), dashed(ring(2.9, 1.12, 0.58, 0.12, 1, 40), 0.13, 0.09), flat([2.9, 1.12], [3.24, 0.71])) },
  { span: [7, 9], lead: dashed(flat([3.9, M], [7, M])), own: join(icon(8), dashed(rounded(7.52, 0.64, 8.48, 1.6, 0.2), 0.09, 0.07), flat([7.78, 0.9], [8.22, 1.34]), flat([8.22, 0.9], [7.78, 1.34])) },
  {
    span: [12.1, 14.1],
    lead: dashed(flat([9, M], [12.1, M])),
    own: join(icon(13.1), ...([[0.72, 0.62], [1.12, 0.3], [1.52, 0.78]] as P[]).map(([y, k]) => join(dashed(flat([12.55, y], [12.55 + k * 1.1 - 0.09, y]), 0.09, 0.07), ring(12.55 + k * 1.1, y, 0.09, 0.75, 1.75, 14), dashed(flat([12.64 + k * 1.1, y], [13.65, y]), 0.09, 0.07)))),
  },
];

const rbiTall = stacked(rbi);
const only = (segments: Segment[], box: PipelineForm['view']['box']): PipelineForm => ({ segments, view: { ry: 0, rx: 0, box }, steps: [] });

export const projectForms: Record<string, { wide: PipelineForm; tall: PipelineForm }> = {
  'pension-pathfinder': { wide: pension, tall: pensionTall },
  'rbi-harbinger': { wide: strip(rbi.map((g, i) => (i === 5 ? { ...g, own: join(g.own, rbiReturn) } : g))), tall: rbiTall },
  yellowsense: { wide: only(yellow, VIEW.box), tall: only(yellowTall, [0, 0, 4.4, 4.7]) },
  'gtm-signal': { wide: strip(gtm), tall: stacked(gtm) },
  'secureshare-vault': { wide: strip(secure), tall: stacked(secure) },
  'project-mactus': { wide: strip(mactus), tall: stacked(mactus) },
};

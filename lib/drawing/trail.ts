import type { Form, Vec3 } from './forms';
import { flatten, turned, type HeroForm, type Pose } from './heroForms';

/**
 * The line that joins the drawings: out of the hero's answer, down the page,
 * through About and Build, and into the first project. It is worked out from
 * where the drawings are, not stored: the WebGL drawing does it every frame
 * in screen pixels, and the still and phone version (components/drawing/
 * Trail.tsx) once per layout in page pixels.
 */
export type Pt = readonly [number, number];
export interface Box { x: number; y: number; w: number; h: number }
/** x, y, scale x, scale y (px). */
export type Transform = [number, number, number, number];

export function fitForm({ view }: Form, b: Box, how: HeroForm['fit'] | 'width'): Transform {
  const [x0, y0, x1, y1] = view.box;
  let sx = b.w / (x1 - x0), sy = b.h / (y1 - y0);
  if (how === 'width') return [b.x - x0 * sx, b.y - y0 * sx, sx, sx];
  if (how === 'cover') sx = sy = Math.max(sx, sy);
  if (how === 'contain') sx = sy = Math.min(sx, sy);
  return [b.x + b.w / 2 - ((x0 + x1) / 2) * sx, b.y + b.h / 2 - ((y0 + y1) / 2) * sy, sx, sy];
}

/** Where a point of a form is, in pixels. */
export function placed(at: Vec3, part: number, pose: Pose, rot: readonly [number, number], xf: Transform): Pt {
  const [x, y] = flatten(turned(at, part, pose, rot[0], rot[1]));
  return [xf[0] + x * xf[2], xf[1] + y * xf[3]];
}

interface TrailAnchors {
  width: number;
  /** One column (phone, small window) or two. */
  narrow: boolean;
  /** Where the hero lets go of the line. */
  from: Pt;
  /** About, software, security, AI: where the line enters and leaves each. */
  forms: { entry: Pt; exit: Pt }[];
  /** Page heights of the empty bands it crosses: before Build, between its rows, before Work. */
  gaps: readonly number[];
  /** The first project's first step. */
  to: Pt;
}

/** The five stretches between the drawings, corners not yet rounded. */
export function trailRoutes({ width, narrow, from, forms, gaps, to }: TrailAnchors): Pt[][] {
  const [about, software, security, ai] = forms as [TrailAnchors['forms'][0], TrailAnchors['forms'][0], TrailAnchors['forms'][0], TrailAnchors['forms'][0]];
  const [g0, g1, g2, g3] = gaps as [number, number, number, number];
  const margin = narrow ? 12 : Math.max(16, width * 0.02);
  const L = margin, R = width - margin;
  if (narrow) {
    const aboveSoftware = software.entry[1] - 4, belowSoftware = software.exit[1] + 4;
    return [
      [from, [R, from[1]], [R, about.entry[1]], about.entry],
      [about.exit, [about.exit[0], about.exit[1] + 46], [R, about.exit[1] + 46], [R, aboveSoftware], [software.entry[0], aboveSoftware], software.entry],
      [software.exit, [software.exit[0], belowSoftware], [L, belowSoftware], [L, security.entry[1]], security.entry],
      [security.exit, [R, security.exit[1]], [R, g2], [L, g2], [L, ai.entry[1]], ai.entry],
      [ai.exit, [R, ai.exit[1]], [R, g3], [L, g3], [L, to[1]], to],
    ];
  }
  // Between the lock on the left and the words on its right.
  const middle = Math.max(security.exit[0] + 26, width * 0.492);
  return [
    [from, [R, from[1]], [R, about.entry[1]], about.entry],
    [about.exit, [about.exit[0], g0], [software.entry[0], g0], software.entry],
    [software.exit, [software.exit[0], g1], [L, g1], [L, security.entry[1]], security.entry],
    [security.exit, [middle, security.exit[1]], [middle, ai.entry[1]], ai.entry],
    [ai.exit, [R, ai.exit[1]], [R, g3], [L, g3], [L, to[1]], to],
  ];
}

const ARC = 6;
/** The same path with its corners rounded, as x, y, distance along it. */
export function rounded(points: readonly Pt[], radius: number): number[][] {
  const out: number[][] = [];
  const add = (x: number, y: number) => {
    const last = out[out.length - 1];
    out.push([x, y, last ? last[2]! + Math.hypot(x - last[0]!, y - last[1]!) : 0]);
  };
  points.forEach((p, i) => {
    const a = points[i - 1], b = points[i + 1];
    const la = a ? Math.hypot(a[0] - p[0], a[1] - p[1]) : 0, lb = b ? Math.hypot(b[0] - p[0], b[1] - p[1]) : 0;
    const r = Math.min(radius, la / 2, lb / 2);
    if (!a || !b || r < 0.5) return add(p[0], p[1]);
    const from: Pt = [p[0] + ((a[0] - p[0]) / la) * r, p[1] + ((a[1] - p[1]) / la) * r];
    const to: Pt = [p[0] + ((b[0] - p[0]) / lb) * r, p[1] + ((b[1] - p[1]) / lb) * r];
    for (let k = 0; k <= ARC; k++) {
      const t = k / ARC, u = 1 - t;
      add(u * u * from[0] + 2 * u * t * p[0] + t * t * to[0], u * u * from[1] + 2 * u * t * p[1] + t * t * to[1]);
    }
  });
  return out;
}

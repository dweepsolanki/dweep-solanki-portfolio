import { lerp } from '../motion';
import type { Body, Look, Person } from './figure';
import type { Box } from './trail';

/**
 * The pen the scenes after Work are drawn with. A scene is a plain function of
 * the scroll that puts lines and faces on a pen; the live drawing hands it a
 * WebGL pen every frame, and a page without the live drawing an SVG one, once
 * (components/drawing/SceneStill.tsx). Later strokes cover earlier ones, so a
 * face filled with the page colour hides what stands behind it.
 *
 * `shade` is the one dark tone that is the same in both themes: laid thinly over a colour it darkens it. */
export type Ink = 'accent' | 'ink' | 'signal' | 'paper' | 'surface' | 'shade';
export interface Pen {
  line(ax: number, ay: number, bx: number, by: number, width: number, ink: Ink, alpha: number): void;
  /** Corners in order around the shape. */
  quad(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number, ink: Ink, alpha: number): void;
  /** Someone, as one shape, if this pen knows them in this pose: a pen for still pages does, so a crowd stays small. */
  person?(x: number, y: number, h: number, body: Body, who: Person, look: Look, alpha: number): boolean;
}
/** A scene's place on the canvas, in pixels. `narrow`: the phone version. */
export interface Stage extends Box { narrow: boolean }
export type P2 = readonly [number, number];
export type P3 = readonly [number, number, number];

export function square(pen: Pen, x: number, y: number, size: number, ink: Ink, alpha = 1) {
  const s = size / 2;
  pen.quad(x - s, y - s, x + s, y - s, x + s, y + s, x - s, y + s, ink, alpha);
}

export function lengthOf(path: readonly P2[]): number {
  let l = 0;
  for (let i = 1; i < path.length; i++) l += Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
  return l;
}
/** The point this far along a path (0–1). */
export function pointAt(path: readonly P2[], t: number): P2 {
  let left = lengthOf(path) * t;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= l && l > 0) return [lerp(a[0], b[0], left / l), lerp(a[1], b[1], left / l)];
    left -= l;
  }
  return path[path.length - 1]!;
}
/** A path, or the stretch of it between two shares of its length. `dash`: length drawn and left out. */
export function stroke(pen: Pen, path: readonly P2[], width: number, ink: Ink, alpha = 1, from = 0, to = 1, dash?: readonly [number, number]) {
  if (to <= from || alpha <= 0) return;
  const total = lengthOf(path), a0 = from * total, b0 = to * total;
  let at = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const s = Math.max(a0, at), e = Math.min(b0, at + l);
    if (l > 0 && e > s) {
      const seg = (u: number, v: number) =>
        pen.line(lerp(a[0], b[0], (u - at) / l), lerp(a[1], b[1], (u - at) / l), lerp(a[0], b[0], (v - at) / l), lerp(a[1], b[1], (v - at) / l), width, ink, alpha);
      if (!dash) seg(s, e);
      else {
        const step = dash[0] + dash[1];
        for (let d = Math.floor(s / step) * step; d < e; d += step) {
          const u = Math.max(s, d), v = Math.min(e, d + dash[0]);
          if (v > u) seg(u, v);
        }
      }
    }
    at += l;
  }
}
/** Corners rounded, for a line that is laid out as a few straight runs. */
export function curved(points: readonly P2[], radius: number): P2[] {
  const out: P2[] = [];
  points.forEach((p, i) => {
    const a = points[i - 1], b = points[i + 1];
    const la = a ? Math.hypot(a[0] - p[0], a[1] - p[1]) : 0, lb = b ? Math.hypot(b[0] - p[0], b[1] - p[1]) : 0;
    const r = Math.min(radius, la / 2, lb / 2);
    if (!a || !b || r < 0.5) return void out.push(p);
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, u = 1 - t;
      const mix = (n: 0 | 1) => u * u * (p[n] + ((a[n] - p[n]) / la) * r) + 2 * u * t * p[n] + t * t * (p[n] + ((b[n] - p[n]) / lb) * r);
      out.push([mix(0), mix(1)]);
    }
  });
  return out;
}

/**
 * A viewer standing in a scene. x is right, y up, z ahead. `pitch` −π/2 looks
 * straight down (a plan); 0 looks at the horizon, which sits at height `cy` of
 * the picture, so uprights stay upright as in an architect's perspective.
 */
export class Eye {
  private sy: number;
  private cyaw: number;
  private sp: number;
  private cp: number;
  constructor(
    readonly pen: Pen,
    readonly focal: number,
    private cx: number,
    private cy: number,
    readonly at: P3,
    yaw = 0,
    pitch = 0,
    readonly near = 0.35
  ) {
    this.sy = Math.sin(yaw);
    this.cyaw = Math.cos(yaw);
    this.sp = Math.sin(pitch);
    this.cp = Math.cos(pitch);
  }
  /** Seen from the viewer: right, up, ahead. */
  see([x, y, z]: P3): [number, number, number] {
    const X = x - this.at[0], Y = y - this.at[1], Z = z - this.at[2];
    const x1 = X * this.cyaw - Z * this.sy, z1 = X * this.sy + Z * this.cyaw;
    return [x1, Y * this.cp - z1 * this.sp, Y * this.sp + z1 * this.cp];
  }
  flat([x, y, z]: P3): P2 {
    return [this.cx + (x / z) * this.focal, this.cy - (y / z) * this.focal];
  }
  /** On the picture, or null if it is behind the viewer. */
  spot(p: P3): (readonly [number, number, number]) | null {
    const v = this.see(p);
    if (v[2] < this.near) return null;
    const [x, y] = this.flat(v);
    return [x, y, v[2]];
  }
  line(a: P3, b: P3, width: number, ink: Ink, alpha = 1) {
    let u = this.see(a), v = this.see(b);
    if (u[2] < this.near && v[2] < this.near) return;
    const cut = (p: P3, q: P3): [number, number, number] => {
      const t = (this.near - p[2]) / (q[2] - p[2]);
      return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), this.near];
    };
    if (u[2] < this.near) u = cut(u, v);
    else if (v[2] < this.near) v = cut(v, u);
    const p = this.flat(u), q = this.flat(v);
    this.pen.line(p[0], p[1], q[0], q[1], width, ink, alpha);
  }
  path(points: readonly P3[], width: number, ink: Ink, alpha = 1) {
    for (let i = 1; i < points.length; i++) this.line(points[i - 1]!, points[i]!, width, ink, alpha);
  }
  /** A path up to a share of its length. */
  drawn(points: readonly P3[], to: number, width: number, ink: Ink, alpha = 1) {
    if (to <= 0) return;
    const l = points.slice(1).map((q, i) => Math.hypot(q[0] - points[i]![0], q[1] - points[i]![1], q[2] - points[i]![2]));
    let left = l.reduce((a, b) => a + b, 0) * Math.min(1, to);
    for (let i = 0; i < l.length && left > 0; i++) {
      const a = points[i]!, b = points[i + 1]!, t = Math.min(1, left / (l[i]! || 1));
      this.line(a, [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], width, ink, alpha);
      left -= l[i]!;
    }
  }
  face(points: readonly P3[], ink: Ink, alpha = 1) {
    if (alpha <= 0) return;
    const seen = points.map((p) => this.see(p)), kept: P2[] = [];
    seen.forEach((a, i) => {
      const b = seen[(i + 1) % seen.length]!;
      if (a[2] >= this.near) kept.push(this.flat(a));
      if (a[2] >= this.near !== b[2] >= this.near) {
        const t = (this.near - a[2]) / (b[2] - a[2]);
        kept.push(this.flat([lerp(a[0], b[0], t), lerp(a[1], b[1], t), this.near]));
      }
    });
    for (let i = 1; i + 1 < kept.length; i += 2) {
      const a = kept[0]!, b = kept[i]!, c = kept[i + 1]!, d = kept[i + 2] ?? c;
      this.pen.quad(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], ink, alpha);
    }
  }
  /** Is the front of this face (its corners anticlockwise from outside) towards the viewer? */
  facing(a: P3, b: P3, c: P3): boolean {
    const p = this.see(a), q = this.see(b), r = this.see(c);
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const, v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]] as const;
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
    return n[0] * p[0] + n[1] * p[1] + n[2] * p[2] > 0;
  }
}

const EDGE = 2.2;

/** A solid box, its near faces filled with the page so it hides what is behind it. */
export function block(eye: Eye, x: number, y: number, z: number, w: number, h: number, d: number, alpha = 1, ink: Ink = 'accent', width = EDGE) {
  const p = (a: number, b: number, c: number): P3 => [x + (a * w) / 2, y + b * h, z + (c * d) / 2];
  const faces: P3[][] = [
    [p(-1, 0, 1), p(-1, 1, 1), p(1, 1, 1), p(1, 0, 1)],
    [p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)],
    [p(-1, 0, 1), p(1, 0, 1), p(1, 0, -1), p(-1, 0, -1)],
    [p(-1, 0, 1), p(-1, 0, -1), p(-1, 1, -1), p(-1, 1, 1)],
    [p(1, 0, -1), p(1, 0, 1), p(1, 1, 1), p(1, 1, -1)],
    [p(-1, 0, -1), p(1, 0, -1), p(1, 1, -1), p(-1, 1, -1)],
  ];
  for (const f of faces) {
    if (!eye.facing(f[0]!, f[1]!, f[2]!)) continue;
    eye.face(f, 'surface', alpha);
    for (let i = 0; i < 4; i++) eye.line(f[i]!, f[(i + 1) % 4]!, width, ink, alpha);
  }
}

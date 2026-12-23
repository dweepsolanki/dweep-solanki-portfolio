import { PERSPECTIVE, type Form, type Segment, type Vec3 } from './forms';
import { lerp, range, smooth } from '../motion';

/**
 * The three hero drawings. Each fills the screen and has an action that the
 * scroll plays, forwards and back:
 *  - software: you stand between the floors of a system and ride down with a
 *    request, from the interface to the services to the data
 *  - security: a lock in section. The key slides in, the pins drop to the
 *    shear line one by one, the plug turns and the bolt is thrown
 *  - AI: RBI HaRBInger. A spoken complaint branches into many possible
 *    readings and resolves into one answer
 *
 * A form is cut into numbered parts. `pose(act)` says where every part is
 * when the action is at `act` (0–1); the shader, the still SVG and the points
 * in front of the name all read the same pose.
 */
export const PARTS = 24;

export interface Pose {
  /** Per part: move x, move y, stretch y, turn about the x axis (radians). */
  parts: Float32Array;
  /** Per part: strength 0–1. */
  alpha: Float32Array;
  /** Where the viewer has moved to. */
  cam: Vec3;
  /** Nothing right of this x is drawn yet. */
  reveal: number;
  /** How much of the bold line is drawn. */
  trace: number;
}

export interface HeroForm extends Form {
  /** The bold line that carries the action. */
  trace: Segment[];
  /** Paths for the few points that pass in front of the name. */
  front: { part: number; path: Vec3[] }[];
  /** cover: fills its box, cropped. contain: all of it. stretch: exactly its box. */
  fit: 'cover' | 'contain' | 'stretch';
  /** Strength by depth: base and fall-off. */
  depth: readonly [number, number];
  pose(act: number): Pose;
  /** The moment shown as a still drawing. */
  still: number;
}

export function blank(): Pose {
  const parts = new Float32Array(PARTS * 4);
  for (let i = 0; i < PARTS; i++) parts[i * 4 + 2] = 1;
  return { parts, alpha: new Float32Array(PARTS).fill(1), cam: [0, 0, 0], reveal: 99, trace: 0 };
}

const NEAR = -PERSPECTIVE + 0.3;

/** One point of a form, moved with its part and turned to the viewer; not yet projected. */
export function turned(p: Vec3, part: number, pose: Pose, ry: number, rx: number): Vec3 {
  const o = part * 4, m = pose.parts;
  const x = p[0] + m[o]! - pose.cam[0], y0 = p[1] * m[o + 2]! + m[o + 1]!, a = m[o + 3]!;
  const y = y0 * Math.cos(a) - p[2] * Math.sin(a) - pose.cam[1], z = y0 * Math.sin(a) + p[2] * Math.cos(a) - pose.cam[2];
  const c = Math.cos(ry), s = Math.sin(ry), C = Math.cos(rx), S = Math.sin(rx);
  const X = x * c + z * s, Z = z * c - x * s;
  return [X, y * C - Z * S, y * S + Z * C];
}
export const flatten = ([x, y, z]: Vec3): [number, number] => {
  const k = PERSPECTIVE / (PERSPECTIVE + z);
  return [x * k, y * k];
};

/** Every visible segment of a form at `act`, as 2D lines. */
export function still(form: HeroForm, act: number) {
  const pose = form.pose(act), { ry, rx } = form.view;
  const out: { a: [number, number]; b: [number, number]; width: number; alpha: number; part: number }[] = [];
  const add = (segments: Segment[], bold: boolean) => {
    for (const [p, q, part = 0, width = 1, strength = 1] of segments) {
      if ((p[0] + q[0]) / 2 > pose.reveal) continue;
      let a = turned(p, part, pose, ry, rx), b = turned(q, part, pose, ry, rx);
      if (a[2] < NEAR && b[2] < NEAR) continue;
      const cut = (u: Vec3, v: Vec3): Vec3 => {
        const t = (NEAR - u[2]) / (v[2] - u[2]);
        return [lerp(u[0], v[0], t), lerp(u[1], v[1], t), NEAR];
      };
      if (a[2] < NEAR) a = cut(a, b);
      if (b[2] < NEAR) b = cut(b, a);
      const z = (a[2] + b[2]) / 2;
      out.push({ a: flatten(a), b: flatten(b), part, width, alpha: strength * pose.alpha[part]! * (bold ? 1 : depthAlpha(form, z)) });
    }
  };
  add(form.segments, false);
  if (pose.trace > 0) add(form.trace.slice(0, Math.ceil(form.trace.length * pose.trace)), true);
  return out;
}
export const depthAlpha = ({ depth }: HeroForm, z: number) => Math.min(1, Math.max(0.1, depth[0] - z * depth[1]));

// ---------- helpers ----------
export const poly = (points: Vec3[], part = 0, width = 1, alpha = 1): Segment[] =>
  points.slice(1).map((q, i) => [points[i]!, q, part, width, alpha] as Segment);
/** A long line in pieces, so depth and the pointer can act along it. */
export const long = (a: Vec3, b: Vec3, n: number, part = 0, width = 1, alpha = 1): Segment[] =>
  poly(Array.from({ length: n + 1 }, (_, i): Vec3 => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), lerp(a[2], b[2], i / n)]), part, width, alpha);
export const steps = (n: number, at: (u: number) => Vec3) => Array.from({ length: n + 1 }, (_, i) => at(i / n));
export const hash = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};
export const TAU = Math.PI * 2;

// ---------- software ----------
const software: HeroForm = (() => {
  // Four long floors that run off both sides of the screen: interface,
  // services, data, and the ground they stand on.
  const FLOORS = [-0.72, 0.2, 1.12, 1.72] as const, [top, mid, low] = FLOORS;
  const THICK = 0.1, REACH = 6.6, NEARZ = -1.25, FARZ = 1.55;
  const segments: Segment[] = [];
  FLOORS.forEach((y, f) => {
    const p = Math.min(3, f + 1);
    for (const z of [NEARZ, FARZ]) for (const d of [0, THICK]) segments.push(...long([-REACH, y + d, z], [REACH, y + d, z], 26, p, z === NEARZ ? 2 : 1.3, z === NEARZ ? 1 : 0.8));
    for (const z of [-0.55, 0.15, 0.85]) segments.push(...long([-REACH, y, z], [REACH, y, z], 26, p, 1, 0.32));
    for (let i = -11; i <= 11; i++) {
      segments.push(...long([i * 0.6, y, NEARZ], [i * 0.6, y, FARZ], 4, p, 1, 0.32));
      }
    // The cut edge of each floor is hatched, as in the lock's section.
    for (let x = -REACH; x < REACH; x += 0.1) segments.push([[x, y + THICK, NEARZ], [x + 0.08, y, NEARZ], p, 1, 0.45]);
  });

  const windowAt = (x: number, z: number, w: number, h: number, seed: number) => {
    const X = x - w / 2, Y = top - h - 0.03;
    segments.push(...poly([[X, Y, z], [X + w, Y, z], [X + w, Y + h, z], [X, Y + h, z], [X, Y, z]], 1, 2));
    segments.push(...poly([[X, Y + 0.1, z], [X + w, Y + 0.1, z]], 1, 1.4));
    for (let i = 0; i < 3; i++) {
      const c = X + 0.065 + i * 0.07;
      segments.push(...poly(steps(8, (u) => [c + Math.cos(u * TAU) * 0.02, Y + 0.05 + Math.sin(u * TAU) * 0.02, z]), 1, 1.4));
    }
    // Lines of code, indented like code.
    [0, 1, 2, 2, 1, 2, 1, 0].slice(0, Math.floor((h - 0.18) / 0.07)).forEach((n, i) => {
      const a = X + 0.08 + n * 0.08, len = w * (0.22 + hash(seed + i * 3.1) * 0.42);
      segments.push([[a, Y + 0.185 + i * 0.07, z], [Math.min(X + w - 0.07, a + len), Y + 0.185 + i * 0.07, z], 1, 2, 0.9]);
    });
  };
  const serviceAt = (x: number, z: number, w: number, h: number) => {
    const c: [number, number][] = [[-w, -w], [w, -w], [w, w], [-w, w], [-w, -w]];
    for (const t of [mid, mid - h]) segments.push(...poly(c.map(([a, b]): Vec3 => [x + a, t, z + b]), 2, 1.7));
    for (const [a, b] of c.slice(1)) segments.push([[x + a, mid, z + b], [x + a, mid - h, z + b], 2, 1.7, 1]);
  };
  const databaseAt = (x: number, z: number, r: number, h: number) => {
    for (const t of [0, 1 / 3, 2 / 3, 1]) segments.push(...poly(steps(26, (u) => [x + Math.cos(u * TAU) * r, low - h * t, z + Math.sin(u * TAU) * r]), 3, 1.7));
    for (const a of [0.02, 0.52]) segments.push([[x + Math.cos(a * TAU) * r, low, z + Math.sin(a * TAU) * r], [x + Math.cos(a * TAU) * r, low - h, z + Math.sin(a * TAU) * r], 3, 1.7, 1]);
  };

  for (let i = -5; i <= 4; i++) {
    const x = i * 1.2 + 0.5;
    windowAt(x, 0.15 + (i & 1) * 0.75, 0.96, 0.62, i * 11);
    if (i % 2 === 0) windowAt(x + 0.42, -0.75, 0.6, 0.4, i * 5 + 2);
    for (const [k, z] of [-0.7, 0.35, 1.15].entries()) {
      const h = hash(i * 7.3 + k * 3.7 + 40), sx = x + (k - 1) * 0.28;
      serviceAt(sx, z, 0.15 + h * 0.05, 0.2 + h * 0.2);
      // each service talks to its neighbour, its window and its data
      segments.push(...long([sx + 0.22, mid - 0.02, z], [sx + 0.98, mid - 0.02, z], 3, 2, 1.4, 0.9));
      if (k !== 2) segments.push(...long([sx, top + THICK, z], [sx, mid - 0.2 - h * 0.2, z], 3, 0, 1.2, 0.8));
      if (k !== 0) segments.push(...long([sx, mid + THICK, z], [sx, low - 0.46, z], 3, 0, 1.2, 0.8));
    }
    databaseAt(x, 0.35, 0.25, 0.46);
    if (i % 2) databaseAt(x + 0.5, -0.65, 0.2, 0.34);
  }

  // The request: out of a window, through two services, down to the data.
  const ax = 0.5 - 0.28, bx = ax + 1.2, z0 = -0.7, z1 = 0.35;
  const route: Vec3[] = [[ax, top, z0], [ax, mid - 0.02, z0], [bx, mid - 0.02, z0], [bx, mid - 0.02, z1], [1.7, mid - 0.02, z1], [1.7, low - 0.46, z1], [1.7, low, z1]];
  return {
    segments,
    trace: route.slice(1).flatMap((q, i) => long(route[i]!, q, 12, 0, 3.5)),
    front: [
      { part: 1, path: [[-1.7, top, NEARZ], [1.5, top, NEARZ]] },
      { part: 2, path: [[-1.7, mid, NEARZ], [1.5, mid, NEARZ]] },
      { part: 0, path: [[-0.75, top - 0.4, NEARZ], [-0.75, mid, NEARZ], [-0.75, low, NEARZ]] },
    ],
    fit: 'cover',
    depth: [0.72, 0.15],
    view: { ry: 0.46, rx: -0.2, box: [-1.6, -1, 1.6, 1] },
    still: 0,
    pose(act) {
      const p = blank(), e = smooth(act);
      // One floor down, and further in.
      p.cam = [lerp(0.25, 0.55, e), lerp(0.08, 0.98, e), lerp(-1.1, -0.4, e)];
      p.trace = range(act, 0.04, 0.9);
      return p;
    },
  };
})();

// ---------- security ----------
function buildLock(pins: number): HeroForm {
  const PITCH = 1.15, FIRST = 5.35, SHEAR = -0.85, TOP = -3.25, REST = 0.2, LIFT = -0.56;
  const pinX = (i: number) => FIRST + i * PITCH;
  const END = pinX(pins - 1) + 0.95; // end of the cylinder
  const LONG = END + 4.1, U = 5; // design units per form unit
  const mid = LONG / 2;
  const V = (x: number, y: number, z = 0): Vec3 => [(x - mid) / U, y / U, z / U];
  const cuts = [0.52, 0.3, 0.66, 0.42, 0.72, 0.36].slice(0, pins); // key pin lengths
  const cutY = (i: number) => SHEAR + cuts[i]!;
  const KEY = 1, PLUG = 2, PIN = 3, DRIVER = PIN + pins, SPRING = DRIVER + pins, BOLT = SPRING + pins;
  const s: Segment[] = [];
  const line = (pts: [number, number][], part: number, width = 1.4, z = 0, alpha = 1) => s.push(...poly(pts.map(([x, y]) => V(x, y, z)), part, width, alpha));

  // Key: bow with its hole, shoulder, and a blade cut to these pins.
  const TIP = pinX(pins - 1) + 0.75;
  const blade: [number, number][] = [[3.55, -0.62], [3.9, -0.62], [3.9, -0.56]];
  for (let i = 0; i < pins; i++) blade.push([pinX(i) - 0.16 - (cutY(i) + 0.56), -0.56], [pinX(i) - 0.16, cutY(i)], [pinX(i) + 0.16, cutY(i)], [pinX(i) + 0.16 + (cutY(i) + 0.56), -0.56]);
  blade.push([TIP - 0.45, -0.56], [TIP, 0.1], [TIP - 0.3, 0.56], [3.9, 0.56], [3.9, 0.62], [3.55, 0.62]);
  const a0 = Math.asin(0.62 / 1.62);
  const bow = steps(44, (u) => {
    const a = a0 + u * (TAU - 2 * a0);
    return [2.05 + Math.cos(a) * 1.62, Math.sin(a) * 1.62 * 0.94, 0] as Vec3;
  }).map(([x, y]): [number, number] => [x, y]);
  for (const z of [-0.1, 0.1]) {
    line([...bow, ...blade], KEY, 2, z);
    line([...blade.slice(-1), bow[0]!], KEY, 2, z);
    line(steps(22, (u) => [1.2 + Math.cos(u * TAU) * 0.46, Math.sin(u * TAU) * 0.46, 0]).map(([x, y]): [number, number] => [x, y]), KEY, 1.6, z);
  }
  line(steps(40, (u) => [2.05 + Math.cos(u * TAU) * 1.34, Math.sin(u * TAU) * 1.26, 0]).map(([x, y]): [number, number] => [x, y]), KEY, 1, -0.1, 0.6);
  line([[3.95, 0.2], [TIP - 0.35, 0.2]], KEY, 1.2, -0.1);
  line([[3.95, 0.32], [TIP - 0.4, 0.32]], KEY, 1.2, -0.1);

  // Plug: the part that turns.
  const px0 = 4.5, px1 = END;
  for (const z of [-0.45, 0.45]) {
    line([[px0, -0.72], [px1, -0.72]], PLUG, 1, z, 0.35);
    line([[px0, 0.72], [px1, 0.72]], PLUG, 1, z, 0.35);
  }
  line([[px0, 0.85], [px1, 0.85]], PLUG, 1.6);
  for (let i = 0; i <= pins; i++) line([[i ? pinX(i - 1) + 0.25 : px0, SHEAR], [i < pins ? pinX(i) - 0.25 : px1, SHEAR]], PLUG, 1.6);
  for (const [x, r] of [[px0, 1.1], [px0 - 0.28, 1.1], [px0, 0.85], [px1, 0.85], [px1 + 0.25, 0.6]] as const)
    s.push(...poly(steps(30, (u) => V(x, Math.cos(u * TAU) * r, Math.sin(u * TAU) * r)), PLUG, 1.4));
  // Cam on the back of the plug, which drives the bolt.
  line([[px1 + 0.25, -0.3], [px1 + 0.95, -0.3], [px1 + 0.95, 0.3], [px1 + 0.25, 0.3]], PLUG, 1.6);

  // Housing, in section: solid metal is hatched, as on a workshop drawing.
  const hx0 = 4.75, hx1 = END - 0.1, roof = -3.5, sole = 1.5;
  line([[hx0, SHEAR - 0.1], [hx0, roof], [hx1, roof], [hx1, SHEAR - 0.1]], 0, 1.8);
  line([[hx0, 0.95], [hx0, sole], [hx1, sole], [hx1, 0.95], [hx0, 0.95]], 0, 1.8);
  const hatch = (x0: number, y0: number, x1: number, y1: number) => {
    for (let c = x0 + y0; c < x1 + y1; c += 0.24) {
      // x + y = c, clipped to the rectangle
      const xa = Math.max(x0, c - y1), xb = Math.min(x1, c - y0);
      if (xb - xa > 0.03) line([[xa, c - xa], [xb, c - xb]], 0, 1, 0, 0.34);
    }
  };
  for (let i = 0; i <= pins; i++) hatch(i ? pinX(i - 1) + 0.25 : hx0, roof, i < pins ? pinX(i) - 0.25 : hx1, SHEAR - 0.1);
  hatch(hx0, 0.95, hx1, sole);

  for (let i = 0; i < pins; i++) {
    const x = pinX(i), w = 0.2, y = cutY(i);
    for (const e of [-0.25, 0.25]) line([[x + e, SHEAR - 0.1], [x + e, TOP]], 0, 1.4);
    line([[x - 0.25, TOP], [x + 0.25, TOP]], 0, 1.4);
    // key pin: pointed, sits in the cut
    line([[x - w, SHEAR], [x + w, SHEAR], [x + w, y - 0.16], [x + 0.07, y], [x - 0.07, y], [x - w, y - 0.16], [x - w, SHEAR]], PIN + i, 2);
    line([[x - w, SHEAR + 0.12], [x + w, SHEAR + 0.12]], PIN + i, 1);
    // driver pin
    line([[x - w, SHEAR], [x - w, SHEAR - 0.8], [x + w, SHEAR - 0.8], [x + w, SHEAR], [x - w, SHEAR]], DRIVER + i, 2);
    line([[x - w, SHEAR - 0.1], [x + w, SHEAR - 0.1]], DRIVER + i, 1);
    // spring
    const bottom = SHEAR - 0.8, coils = 9;
    line(Array.from({ length: coils + 1 }, (_, k): [number, number] => [x + (k % 2 ? 0.17 : -0.17), lerp(TOP, bottom, k / coils)]), SPRING + i, 1.4);
  }

  // Bolt and the plate it is thrown into.
  const b0 = END + 1.2;
  line([[b0, -0.62], [b0 + 1.7, -0.62], [b0 + 1.7, 0.62], [b0, 0.62], [b0, -0.62]], BOLT, 2);
  line([[b0, 0], [b0 + 1.7, 0]], BOLT, 1, 0, 0.5);
  line([[b0 + 1.45, -0.62], [b0 + 1.45, 0.62]], BOLT, 1.2);
  line([[b0 - 0.05, -0.75], [b0 + 1.55, -0.75]], 0, 1.4);
  line([[b0 - 0.05, 0.75], [b0 + 1.55, 0.75]], 0, 1.4);
  const plate = b0 + 2.05;
  for (const [y0, y1] of [[-3.5, -0.7], [0.7, 1.5]] as const) {
    line([[plate, y0], [plate + 0.7, y0], [plate + 0.7, y1], [plate, y1], [plate, y0]], 0, 1.8);
    hatch(plate, y0, plate + 0.7, y1);
  }
  // The door the lock sits in: what makes it one long body.
  for (const y of [roof, sole]) line([[hx1, y], [b0 + 0.4, y], [plate - 0.15, y]], 0, 1.4, 0, 0.7);
  line([[plate - 0.15, roof], [plate - 0.15, -0.75]], 0, 1.4, 0, 0.7);
  line([[plate - 0.15, 0.75], [plate - 0.15, sole]], 0, 1.4, 0, 0.7);
  // Centre line, dash and dot, all the way across.
  for (let x = -2; x < LONG + 2; x += 0.62) {
    line([[x, 0], [x + 0.4, 0]], 0, 1, 0, 0.4);
    line([[x + 0.48, 0], [x + 0.53, 0]], 0, 1, 0, 0.4);
  }

  const OUT = pins > 4 ? 5.4 : 3.7;
  return {
    segments: s,
    trace: long(V(px0, SHEAR, -0.02), V(px1, SHEAR, -0.02), 60, 0, 3),
    front: [
      { part: KEY, path: bow.map(([x, y]) => V(x, y, -0.1)) },
      { part: KEY, path: blade.slice(2, -4).map(([x, y]) => V(x, y, -0.1)) },
    ],
    fit: 'contain',
    depth: [0.92, 0.5],
    view: { ry: 0.16, rx: -0.1, box: [(-mid * 0.98) / U, -3.75 / U, (mid * 1.1) / U, 1.7 / U] },
    still: 1,
    pose(act) {
      const p = blank();
      const set = (i: number, dx: number, dy: number, sy = 1, rot = 0) => p.parts.set([dx / U, dy / U, sy, rot], i * 4);
      const dx = -OUT * (1 - smooth(range(act, 0, 0.42)));
      const turn = smooth(range(act, 0.82, 1));
      const rot = -0.86 * turn;
      set(KEY, dx, 0, 1, rot);
      set(PLUG, 0, 0, 1, rot);
      for (let i = 0; i < pins; i++) {
        // Lifted by the tip, ride the blade, then drop into their own cut.
        const up = smooth(range(TIP + dx, pinX(i) - 0.4, pinX(i) + 0.3));
        const start = 0.42 + (i / pins) * 0.34;
        const home = smooth(range(act, start, start + 0.07));
        const ride = Math.sin((dx + i) * 5) * 0.05 * up * (1 - home);
        const dy = lerp(lerp(REST, LIFT, up) + ride, cutY(i), home) - cutY(i);
        set(PIN + i, 0, dy, 1, rot);
        set(DRIVER + i, 0, dy);
        const span = SHEAR - 0.8 - TOP, sy = (span + dy) / span;
        set(SPRING + i, 0, TOP * (1 - sy), sy);
      }
      set(BOLT, 1.05 * turn, 0);
      p.trace = range(act, 0.42, 0.8);
      return p;
    },
  };
}
const lock = buildLock(6);
/** Shorter cylinder for a phone, so the bow, the pins and the bolt all fit. */
export const lockNarrow = buildLock(4);

// ---------- AI ----------
function buildVoice(BARS: number, END: number): HeroForm {
  const V = (x: number, y: number, z = 0): Vec3 => [(x - 0.5) * 3.2, y, z];
  const s: Segment[] = [];
  const WAVE = 1, PRUNE = 9, GROUPS = 8;
  // Speech: a few syllables, loud and quiet, not a sine.
  const syllables = [[0.03, 0.03, 0.5], [0.085, 0.022, 0.95], [0.135, 0.02, 0.6], [0.19, 0.03, 1], [0.25, 0.018, 0.55], [0.295, 0.02, 0.78]] as const;
  const loud = (x: number) => syllables.reduce((m, [c, w, a]) => Math.max(m, a * Math.exp(-(((x - c) / w) ** 2))), 0.05);
  const WEND = 0.335, half = 0.073 / BARS;
  for (let i = 0; i < BARS; i++) {
    const x = -0.01 + (i / (BARS - 1)) * WEND, h = Math.max(0.025, loud(x) * (0.62 + hash(i + 5) * 0.38)) * 0.86, w = half;
    s.push(...poly([V(x - w, -h), V(x + w, -h), V(x + w, 0), V(x + w, h), V(x - w, h), V(x - w, 0), V(x - w, -h)], WAVE + (i % 8), 1.6));
  }
  s.push(...long(V(0.327, 0), V(0.345, 0), 2, PRUNE + GROUPS - 1, 1.6));
  // Readings: one line splits in three, three times over.
  const X = [0.345, 0.46, 0.575, 0.69], JOIN = 0.87;
  const ease = (u: number) => u * u * (3 - 2 * u);
  const link = (x0: number, y0: number, x1: number, y1: number, n: number, part: number, width = 1.3, alpha = 1) =>
    s.push(...poly(steps(n, (u) => V(lerp(x0, x1, u), lerp(y0, y1, ease(u)))), part, width, alpha));
  const PICK = [2, 0, 1]; // the reading that turns out right
  const chosen: [number, number][] = [[X[0]!, 0]];
  const ends: { y: number; n: number; right: boolean }[] = [];
  const grow = (level: number, y: number, spread: number, seed: number, right: boolean) => {
    if (level === 3) {
      ends.push({ y, n: seed, right });
      return;
    }
    for (let k = 0; k < 3; k++) {
      const n = seed * 3 + k, ny = y + (k - 1) * spread + (hash(n + level * 31) - 0.5) * spread * 0.4;
      const on = right && PICK[level] === k;
      if (on) chosen.push([X[level + 1]!, ny]);
      const part = PRUNE + (on ? GROUPS - 1 : Math.floor(hash(n * 1.7 + level) * (GROUPS - 1)));
      link(X[level]!, y, X[level + 1]!, ny, 16, part);
      grow(level + 1, ny, spread / 2.75, n, on);
    }
  };
  grow(0, 0, 0.6, 1, true);
  ends.forEach(({ y, n, right }) => {
    const part = PRUNE + (right ? GROUPS - 1 : Math.floor(hash(n * 2.3) * (GROUPS - 1)));
    if (right || hash(n * 5.1) > 0.45) link(X[3]!, y, JOIN, 0, 24, part);
    else {
      // A reading that goes nowhere stops, with a short bar across its end.
      const x = X[3]! + 0.02 + hash(n) * 0.09;
      link(X[3]!, y, x, y, 4, part);
      s.push([V(x, y - 0.022), V(x, y + 0.022), part, 1.6, 1]);
    }
  });
  s.push(...long(V(JOIN, 0), V(END, 0), 10, PRUNE + GROUPS - 1, 1.3));
  chosen.push([JOIN, 0]);

  const bold: Vec3[] = [V(0.327, 0), V(X[0]!, 0)];
  chosen.slice(1).forEach(([x, y], i) => {
    const [px, py] = chosen[i]!;
    bold.push(...steps(24, (u) => V(lerp(px, x, u), lerp(py, y, ease(u)), -0.01)).slice(1));
  });
  bold.push(...steps(14, (u) => V(lerp(JOIN, END, u), 0, -0.01)).slice(1));

  return {
    segments: s,
    trace: poly(bold, 0, 4),
    front: [
      { part: 0, path: steps(30, (u) => V(u * 0.36, -loud(u * 0.34) * 0.7)) },
      { part: 0, path: steps(30, (u) => V(u * 0.36, loud(u * 0.34) * 0.7)) },
      { part: 0, path: bold },
    ],
    fit: 'stretch',
    depth: [0.8, 0.4],
    view: { ry: 0, rx: 0, box: [-1.6, -1, 1.6, 1] },
    still: 1,
    pose(act) {
      const p = blank(), enter = smooth(range(act, 0, 0.3));
      for (let i = 0; i < 8; i++) {
        // The voice speaks while you scroll and settles as it is understood.
        const talk = Math.sin(act * 26 + i * 2.4) * 0.32 * (1 - range(act, 0.45, 0.75));
        p.parts.set([-0.22 * (1 - enter), 0, 0.78 + talk + 0.22 * range(act, 0.45, 0.75), 0], (WAVE + i) * 4);
      }
      p.reveal = (lerp(0.5, 1.06, smooth(range(act, 0, 0.5))) - 0.5) * 3.2;
      for (let g = 0; g < GROUPS - 1; g++) p.alpha[PRUNE + g] = 1 - 0.74 * smooth(range(act, 0.46 + g * 0.05, 0.56 + g * 0.05));
      p.trace = range(act, 0.42, 0.95);
      return p;
    },
  };
}
/** Ends short of the edge: from there the line goes on down the page (trail.ts). */
const voice = buildVoice(54, 0.945);
export const voiceNarrow = buildVoice(23, 1.02);

export const heroFormsFor = (narrow: boolean): HeroForm[] => (narrow ? [software, lockNarrow, voiceNarrow] : [software, lock, voice]);

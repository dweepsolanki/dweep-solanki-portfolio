import { progressAlong, type Segment, type Vec3 } from './forms';
import { blank, hash, lockNarrow, long, poly, steps, TAU, voiceNarrow, type HeroForm } from './heroForms';
import { lerp, range, smooth } from '../motion';

/**
 * The drawings the line makes on its way from the hero to Work: one in About,
 * then the hero's three again, small, in Build. The line comes in at `entry`,
 * draws the form and goes on from `exit` (see trail.ts).
 */
interface TrailForm {
  form: HeroForm;
  entry: { part: number; at: Vec3 };
  exit: { part: number; at: Vec3 };
  /** How much of the hairlines is drawn when the scene is at q (0–1). */
  drawn(q: number): number;
  /** Where the form's own action is at q. */
  act(q: number): number;
}

/**
 * About: "Understand the problem. Build the system. Make it useful." A gap,
 * measured; a bridge over it; and something that gets across. Made by one
 * line, which arrives from the right, falls into the gap, climbs out, and
 * comes back over the bridge.
 */
export const APPROACH_AT = [0.06, 0.36, 0.72] as const;
const LAND = 0, SPAN = 1, CART = 2, MEASURE = 3;

const bridge: HeroForm = (() => {
  const G = 0.12, L = -0.92, R = 0.92, RIGHT = 1.6;
  const V = (x: number, y: number): Vec3 => [x, y, 0];
  const cliff = [V(RIGHT, G), V(1.25, G), V(R, G), V(0.86, 0.3), V(0.93, 0.46), V(0.8, 0.66), V(0.83, 0.86)];
  const bed = steps(26, (u) => V(lerp(0.83, -0.8, u), 0.86 + Math.sin(u * Math.PI) * 0.07));
  const far = [V(-0.8, 0.86), V(-0.84, 0.62), V(-0.95, 0.44), V(-0.87, 0.28), V(L, G), V(-1.6, G)];
  const ground: Vec3[] = [...cliff, ...bed.slice(1), ...far.slice(1)];

  const land: Segment[] = [];
  // Earth is hatched along its edge, as in a site section.
  const earth = (points: Vec3[], dx: number, dy: number, gap: number) => {
    for (const [a, b] of poly(points)) {
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap));
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u);
        land.push([V(x, y), V(x + dx, y + dy), LAND, 1.2, 0.5]);
      }
    }
  };
  earth(cliff.slice(0, 3), 0.05, 0.075, 0.055);
  earth(cliff.slice(2), 0.085, 0.05, 0.055);
  // Water, still.
  for (const [y, a, b] of [[0.66, -0.7, 0.68], [0.74, -0.42, 0.3], [0.81, -0.62, -0.1], [0.8, 0.2, 0.6]] as const)
    land.push(...poly(steps(18, (u) => V(lerp(a, b, u), y + Math.sin(u * 22) * 0.008)), LAND, 1.2, 0.7));
  earth(far.slice(0, 5).reverse(), -0.085, 0.05, 0.055);
  earth(far.slice(4), -0.05, 0.075, 0.055);

  // The gap, measured: extension lines and a dimension line with arrows.
  const D = -0.2;
  const measure: Segment[] = [
    ...poly([V(R, G - 0.05), V(R, D - 0.06)], MEASURE, 1.2),
    ...poly([V(L, G - 0.05), V(L, D - 0.06)], MEASURE, 1.2),
    ...long(V(R, D), V(L, D), 12, MEASURE, 1.2),
    ...poly([V(R - 0.07, D - 0.025), V(R, D), V(R - 0.07, D + 0.025)], MEASURE, 1.6),
    ...poly([V(L + 0.07, D - 0.025), V(L, D), V(L + 0.07, D + 0.025)], MEASURE, 1.6),
  ];

  // An arch above the deck, hung bay by bay from the left.
  const BAYS = 10, arch = (u: number) => G - Math.sin(u * Math.PI) * 0.62;
  const x = (u: number) => lerp(L, R, u);
  const span: Segment[] = [];
  for (let i = 0; i < BAYS; i++) {
    const u = i / BAYS, v = (i + 1) / BAYS;
    span.push(...poly(steps(4, (w) => V(x(lerp(u, v, w)), arch(lerp(u, v, w)))), SPAN, 2.4));
    span.push(...poly(steps(4, (w) => V(x(lerp(u, v, w)), arch(lerp(u, v, w)) + 0.07 * Math.sin(lerp(u, v, w) * Math.PI))), SPAN, 1.4));
    if (i < BAYS - 1) span.push([V(x(v), arch(v)), V(x(v), G), SPAN, 1.6, 1]);
    if (i > 0 && i < BAYS - 1) span.push([V(x(u), i < BAYS / 2 ? G : arch(u)), V(x(v), i < BAYS / 2 ? arch(v) : G), SPAN, 1.2, 0.7]);
    span.push([V(x(u), G + 0.07), V(x(v), G + 0.07), SPAN, 1.8, 1]);
    for (const w of [0.25, 0.75]) span.push([V(x(lerp(u, v, w)), G), V(x(lerp(u, v, w)), G + 0.07), SPAN, 1, 0.6]);
  }

  // What crosses: a small cart with a load.
  const wheel = (c: number) => poly(steps(14, (u) => V(c + Math.cos(u * TAU) * 0.045, G - 0.055 + Math.sin(u * TAU) * 0.045)), CART, 2);
  const cart: Segment[] = [
    ...wheel(-0.1), ...wheel(0.1),
    ...poly([V(-0.18, G - 0.11), V(0.18, G - 0.11), V(0.18, G - 0.15), V(-0.18, G - 0.15), V(-0.18, G - 0.11)], CART, 2),
    ...poly([V(-0.14, G - 0.15), V(-0.14, G - 0.32), V(0.06, G - 0.32), V(0.06, G - 0.15)], CART, 2),
    ...poly([V(-0.04, G - 0.32), V(-0.04, G - 0.15)], CART, 1.4),
    ...poly([V(0.18, G - 0.15), V(0.24, G - 0.3)], CART, 2),
  ];

  const deck = long(V(L, G), V(1.25, G), 24, 0, 3.4);
  const line = [...poly(ground, 0, 3.4), ...deck];
  const turn = progressAlong(line)[line.length - deck.length]!;
  return {
    segments: [...land, ...measure, ...span, ...cart],
    trace: line,
    front: [],
    fit: 'contain',
    depth: [1, 0],
    view: { ry: 0, rx: 0, box: [-1.6, -0.62, 1.6, 1] },
    still: 1,
    pose(q) {
      const p = blank();
      p.trace = q < 0.36 ? turn * range(q, 0, 0.32) : lerp(turn, 1, range(q, 0.38, 0.6));
      const go = smooth(range(q, 0.74, 1));
      p.parts[CART * 4] = lerp(-1.28, 0.62, go);
      p.alpha[CART] = range(q, 0.69, 0.74);
      p.alpha[MEASURE] = range(q, 0.16, 0.26) * (1 - 0.75 * range(q, 0.44, 0.56));
      return p;
    },
  };
})();
const bridgeShare = (() => {
  const along = progressAlong(bridge.segments);
  const end = (part: number) => along[bridge.segments.findLastIndex((s) => (s[2] ?? 0) === part) + 1]!;
  return [end(MEASURE), end(SPAN)] as const;
})();

/** Software, small: three floors that come apart, and a request that runs down through them. */
const layers: HeroForm = (() => {
  const FLOORS = [-0.62, 0.1, 0.82] as const, W = 1.12, D = 0.66, T = 0.07;
  const s: Segment[] = [];
  const box = (x: number, z: number, w: number, d: number, base: number, h: number, part: number) => {
    const c = ([[-w, -d], [w, -d], [w, d], [-w, d], [-w, -d]] as const).map(([a, b]) => [x + a, z + b] as const);
    for (const y of [base - h, base]) s.push(...poly(c.map(([a, b]): Vec3 => [a, y, b]), part, 1.7));
    for (const [a, b] of c.slice(1)) s.push([[a, base, b], [a, base - h, b], part, 1.7, 1]);
  };
  FLOORS.forEach((y, f) => {
    const part = f + 1;
    // What stands on the floor.
    if (f === 0)
      for (const [x, z, w, h, seed] of [[-0.56, 0.2, 0.8, 0.52, 3], [0.5, 0.05, 0.88, 0.58, 11]] as const) {
        const X = x - w / 2, Y = y - h;
        s.push(...poly([[X, Y, z], [X + w, Y, z], [X + w, y, z], [X, y, z], [X, Y, z]], part, 2), [[X, Y + 0.1, z], [X + w, Y + 0.1, z], part, 1.4, 1]);
        for (let i = 0; i < 3; i++) s.push(...poly(steps(8, (u) => [X + 0.06 + i * 0.07 + Math.cos(u * TAU) * 0.02, Y + 0.05 + Math.sin(u * TAU) * 0.02, z]), part, 1.2));
        for (let i = 0; i < 5; i++) s.push([[X + 0.08 + (i % 3) * 0.06, Y + 0.18 + i * 0.07, z], [X + 0.2 + (i % 3) * 0.06 + hash(seed + i) * w * 0.4, Y + 0.18 + i * 0.07, z], part, 1.8, 0.9]);
      }
    if (f === 1) for (const [x, z, h] of [[-0.68, 0.1, 0.3], [0.02, -0.2, 0.22], [0.02, 0.36, 0.34], [0.7, 0.1, 0.26]] as const) box(x, z, 0.17, 0.15, y, h, part);
    if (f === 2)
      for (const [x, z, r, h] of [[-0.56, 0, 0.26, 0.42], [0.34, 0.05, 0.22, 0.3]] as const) {
        for (const k of [1, 2 / 3, 1 / 3, 0]) s.push(...poly(steps(24, (u) => [x + Math.cos(u * TAU) * r, y - h * k, z + Math.sin(u * TAU) * r]), part, 1.7));
        for (const a of [0.04, 0.54]) s.push([[x + Math.cos(a * TAU) * r, y - h, z + Math.sin(a * TAU) * r], [x + Math.cos(a * TAU) * r, y, z + Math.sin(a * TAU) * r], part, 1.7, 1]);
      }
    // The floor, its cut edge hatched.
    for (const d of [0, T]) s.push(...poly([[-W, y + d, -D], [W, y + d, -D], [W, y + d, D], [-W, y + d, D], [-W, y + d, -D]], part, d ? 1.4 : 2));
    for (const [x, z] of [[-W, -D], [W, -D], [W, D], [-W, D]] as const) s.push([[x, y, z], [x, y + T, z], part, 1.6, 1]);
    for (let x = -W; x < W - 0.05; x += 0.09) s.push([[x, y + T, -D], [x + 0.07, y, -D], part, 1, 0.55]);
    for (let z = -D; z < D - 0.05; z += 0.09) s.push([[W, y + T, z], [W, y, z + 0.07], part, 1, 0.55]);
  });
  const [a, b, c] = FLOORS;
  for (const [x, z, y0, y1] of [[-0.68, 0.1, a, b - 0.3], [0.7, 0.1, a, b - 0.26], [0.02, 0.36, b, c - 0.02]] as const) s.push(...long([x, y0, z], [x, y1, z], 4, 0, 1.2, 0.8));
  const route: Vec3[] = [[0.5, a - 1, -0.2], [0.5, a, -0.2], [0.5, b, -0.2], [0.02, b, -0.2], [-0.56, b, -0.2], [-0.56, b, 0], [-0.56, c - 0.42, 0], [-0.56, c, 0], [-0.56, c + 0.95, 0]];
  return {
    segments: s,
    trace: route.slice(1).flatMap((q, i) => long(route[i]!, q, 8, 0, 3.4)),
    front: [],
    fit: 'contain',
    depth: [0.85, 0.22],
    view: { ry: 0.52, rx: 0.36, box: [-1.3, -1.24, 1.3, 1.5] },
    still: 1,
    pose(act) {
      const p = blank(), shut = 1 - smooth(range(act, 0, 0.5));
      p.parts[1 * 4 + 1] = 0.46 * shut;
      p.parts[3 * 4 + 1] = -0.46 * shut;
      p.alpha[0] = 1 - shut;
      p.trace = range(act, 0.1, 1);
      return p;
    },
  };
})();

const lockBox = lockNarrow.view.box, bolt = 3 + 4 * 3;

export const trailForms: TrailForm[] = [
  {
    form: bridge,
    entry: { part: 0, at: [1.6, 0.12, 0] },
    exit: { part: 0, at: [1.25, 0.12, 0] },
    drawn: (q) => (q < 0.36 ? bridgeShare[0] * range(q, 0.02, 0.3) : q < 0.69 ? lerp(bridgeShare[0], bridgeShare[1], range(q, 0.36, 0.68)) : 1),
    act: (q) => q,
  },
  {
    form: layers,
    entry: { part: 0, at: [0.5, -1.62, -0.2] },
    exit: { part: 0, at: [-0.56, 1.77, 0] },
    drawn: (q) => range(q, 0, 0.5),
    act: (q) => range(q, 0.05, 1),
  },
  {
    form: lockNarrow,
    // The line runs into the key and pushes it home; it leaves by the bolt.
    entry: { part: 1, at: [lockBox[0] + 0.045, 0, 0] },
    exit: { part: bolt, at: [lockBox[2] - 0.42, 0, 0] },
    drawn: (q) => range(q, 0, 0.35),
    act: (q) => range(q, 0.1, 1),
  },
  {
    form: voiceNarrow,
    entry: { part: 0, at: [-1.62, 0, 0] },
    exit: { part: 0, at: [1.6, 0, 0] },
    drawn: (q) => range(q, 0, 0.35),
    act: (q) => range(q, 0, 1),
  },
];

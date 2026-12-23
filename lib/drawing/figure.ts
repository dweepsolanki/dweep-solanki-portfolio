import { lerp } from '../motion';
import type { Ink, P2, Pen } from './pen';

/**
 * The people of the page, drafted. A skeleton with clothes on: a head without
 * a face, hair, a top, trousers and shoes, seen from the front, the back or
 * the side. A figure is one unit tall with its feet at 0, 0; x is to the right
 * and y is up. From the side it looks to the right.
 *
 * `ME` is the one in gold: short hair, an open jacket over a shirt, trousers.
 * `CAST` is everyone else. The crowd in Proof is the same people in a shader
 * (crowd.ts), so the measures below are used there too.
 */
export const HEAD = { y: 0.928, rx: 0.047, ry: 0.062 } as const;
export const SHOULDER = { x: 0.098, y: 0.793 } as const;
export const HIP = { x: 0.045, y: 0.485 } as const;
const UPPER = 0.165, FORE = 0.14, THIGH = 0.23, SHIN = 0.215, ANKLE = HIP.y - THIGH - SHIN;

export interface Person {
  hair: 'short' | 'crop' | 'bob' | 'long' | 'bun';
  /** Across the shoulders and the hips, against ME. */
  shoulders: number;
  hips: number;
  top: 'jacket' | 'shirt' | 'tee';
  legs: 'trousers' | 'skirt';
}
const ME: Person = { hair: 'short', shoulders: 1, hips: 1, top: 'jacket', legs: 'trousers' };
export const CAST: readonly Person[] = [
  { hair: 'crop', shoulders: 1, hips: 1, top: 'tee', legs: 'trousers' },
  { hair: 'long', shoulders: 0.84, hips: 0.98, top: 'shirt', legs: 'trousers' },
  { hair: 'short', shoulders: 0.98, hips: 1, top: 'shirt', legs: 'trousers' },
  { hair: 'bob', shoulders: 0.82, hips: 1, top: 'jacket', legs: 'trousers' },
  { hair: 'short', shoulders: 1.05, hips: 1.05, top: 'jacket', legs: 'trousers' },
  { hair: 'bun', shoulders: 0.82, hips: 0.98, top: 'tee', legs: 'trousers' },
  { hair: 'long', shoulders: 0.82, hips: 1, top: 'shirt', legs: 'skirt' },
];

/** Angles in radians from hanging straight down, positive to the right. The feet always find the ground. */
export interface Body {
  view: 'front' | 'back' | 'side';
  /** Upper arm and forearm. From the side the first is the far one. */
  arms: readonly [P2, P2];
  /** Where a hand is instead, if it is on something; the elbow follows. */
  hands?: readonly [P2 | null, P2 | null];
  /** Seen from the front, the arms are over the body. */
  over?: boolean;
  /** Thigh and shin. */
  legs: readonly [P2, P2];
  /** Toes up or down. */
  feet?: P2;
  /** From the hips up. */
  lean?: number;
  /** The head, tipped back (positive) or forward. */
  nod?: number;
  /** How far each foot is off the ground, walking towards or away from the viewer. */
  raise?: P2;
  /** Forearms that come towards the viewer or go away look shorter. */
  reach?: P2;
  /** The hand with a finger out. */
  point?: 0 | 1;
}

// ---------- poses ----------
export const STAND: Body = { view: 'front', arms: [[-0.16, 0.02], [0.16, -0.02]], legs: [[-0.05, -0.035], [0.05, 0.035]] };
/** How I stand: weight on one leg, a hand in a pocket. */
export const EASY: Body = { view: 'front', arms: [[-0.2, 0.06], [0.44, -0.52]], legs: [[-0.02, -0.015], [0.17, 0.1]], lean: -0.02 };
export const BACK: Body = { ...STAND, view: 'back' };
export const CHEER: Body = { view: 'front', arms: [[-2.25, -2.95], [2.25, 2.95]], legs: [[-0.08, -0.05], [0.08, 0.05]] };
/** On a moving floor, seen from behind: knees soft, hands ahead on a rail. */
export const RIDE: Body = { view: 'back', arms: [[-0.36, 0.7], [0.36, -0.7]], legs: [[-0.19, -0.02], [0.19, 0.02]], reach: [0.7, 0.7] };
/** On a seat at knee height, back straight. */
export const SIT: Body = { view: 'side', arms: [[0.45, 1.25], [0.35, 1.1]], legs: [[1.5, 0.06], [1.42, -0.12]], lean: 0.03 };
/** Sitting forward, hands together over the knees, head up: all ears. */
export const LISTEN: Body = { view: 'side', arms: [[0.5, 1.2], [0.5, 1.2]], hands: [[0.262, 0.318], [0.25, 0.33]], legs: [[1.5, 0.12], [1.42, -0.16]], lean: 0.42, nod: 0.3 };
/** Listening on one's feet: a hand at the chin, the other arm across. */
export const ATTEND: Body = { view: 'side', arms: [[0.3, 1.5], [0.6, 2.6]], hands: [null, [0.078, 0.838]], legs: [[0.14, 0.02], [-0.1, -0.14]], lean: 0.05, nod: -0.1 };
export const POINT: Body = { view: 'side', arms: [[-0.12, 0.1], [1.62, 1.72]], legs: [[0.2, 0.06], [-0.16, -0.24]], lean: 0.02, point: 1 };
/** Pointing up at something high. */
export const POINT_UP: Body = { ...POINT, arms: [[-0.12, 0.12], [2.2, 2.35]], nod: 0.3 };
/** Head back, weight on the back foot, arms hanging. */
export const LOOK_UP: Body = { view: 'side', arms: [[-0.2, 0.05], [-0.14, 0.12]], legs: [[0.16, 0.04], [-0.1, -0.16]], lean: -0.09, nod: 0.5 };
/** Both hands on something in front. */
export const WORK: Body = { view: 'side', arms: [[0.7, 1.6], [0.55, 1.75]], legs: [[0.2, 0.02], [-0.16, -0.24]], lean: 0.08, nod: -0.12 };
/** Facing the room, one hand held out to a side: look at this. `up`: how high (radians). */
export const showing = (side: -1 | 1, up: number): Body => {
  const out: P2 = [side * (1.2 + up), side * (1.45 + up)], rest: P2 = [-side * 0.2, side * 0.06];
  return { ...EASY, arms: side < 0 ? [out, rest] : [rest, out], lean: side * 0.02 };
};
/** Speaking to a room, hands together in front. */
export const SPEAK: Body = { ...EASY, hands: [[-0.028, 0.612], [0.032, 0.6]], over: true };
/** Reaching up to something with both hands. */
export const LIFT: Body = { view: 'side', arms: [[2.25, 2.6], [2.1, 2.7]], legs: [[0.16, 0.04], [-0.1, -0.16]], lean: -0.02, nod: 0.32 };

const mix2 = (a: P2, b: P2, t: number): P2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const NONE: P2 = [0, 0], FULL: P2 = [1, 1];
/** From one pose to another; seen from another side, it changes half-way. */
export function blend(a: Body, b: Body, t: number): Body {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const p = stance(a, ME), q = stance(b, ME);
  return {
    view: t < 0.5 ? a.view : b.view,
    arms: [mix2(p.arm(0), q.arm(0), t), mix2(p.arm(1), q.arm(1), t)],
    legs: [mix2(a.legs[0], b.legs[0], t), mix2(a.legs[1], b.legs[1], t)],
    feet: mix2(a.feet ?? NONE, b.feet ?? NONE, t),
    lean: lerp(a.lean ?? 0, b.lean ?? 0, t),
    nod: lerp(a.nod ?? 0, b.nod ?? 0, t),
    raise: mix2(a.raise ?? NONE, b.raise ?? NONE, t),
    reach: mix2(a.reach ?? FULL, b.reach ?? FULL, t),
    point: t > 0.6 ? b.point : a.point,
    over: a.over || b.over,
  };
}

/** One leg through a stride. `q` 0: heel down in front; half a turn: toes leaving the ground behind. */
function striding(q: number): { leg: P2; foot: number } {
  const s = Math.cos(q), swing = Math.max(0, -Math.sin(q));
  const thigh = s * 0.44 + swing * 0.3;
  return { leg: [thigh, thigh - (0.08 + swing * 0.95 + Math.max(0, -s) * 0.22)], foot: (s > 0 ? s * 0.28 : s * 0.62) - swing * 0.2 };
}
/** Walking, from the side. Half a turn of `p` is one step. */
export function walking(p: number): Body {
  const a = striding(p), b = striding(p + Math.PI), arm = (q: number): P2 => [-Math.cos(q) * 0.42, -Math.cos(q) * 0.42 + 0.22 + Math.max(0, -Math.cos(q)) * 0.2];
  return { view: 'side', arms: [arm(p), arm(p + Math.PI)], legs: [a.leg, b.leg], feet: [a.foot, b.foot], lean: 0.05 };
}
/** Walking towards or away from the viewer: one foot up, and then the other. */
export function stepping(p: number, back = false): Body {
  const s = Math.sin(p);
  return { view: back ? 'back' : 'front', arms: [[-0.17 - s * 0.05, 0.02 + s * 0.12], [0.17 - s * 0.05, -0.02 + s * 0.12]], legs: STAND.legs, raise: [Math.max(0, s) * 0.08, Math.max(0, -s) * 0.08], reach: [1 - Math.max(0, -s) * 0.14, 1 - Math.max(0, s) * 0.14], lean: s * 0.02 };
}
/** Going up steps to the right, one knee high and then the other. */
export function climbing(p: number): Body {
  const leg = (q: number): { leg: P2; foot: number } => {
    const lift = Math.max(0, Math.sin(q)), push = Math.max(0, -Math.sin(q));
    return { leg: [lift * 1.15 - push * 0.12, lift * 1.15 - push * 0.12 - 0.1 - lift * 1.2], foot: -push * 0.35 };
  };
  const a = leg(p), b = leg(p + Math.PI), s = Math.sin(p);
  return { view: 'side', arms: [[-s * 0.55 + 0.1, -s * 0.55 + 0.7], [s * 0.55 + 0.1, s * 0.55 + 0.7]], legs: [a.leg, b.leg], feet: [a.foot, b.foot], lean: 0.14, nod: 0.1 };
}

// ---------- the drawing ----------
type Shape = P2[];
/** Shapes that share one outline, what they are made of, and lines drawn on them. */
interface Part { shapes: Shape[]; of: 'cloth' | 'shirt' | 'skin' | 'hair' | 'trousers' | 'shoe'; seams?: Shape[] }
const TAU = Math.PI * 2;

/** A smooth line through points; `open` keeps its ends, otherwise it closes. */
function smoothed(p: readonly P2[], n = 4, open = false): Shape {
  const out: Shape = [], N = p.length, at = (i: number) => (open ? p[Math.max(0, Math.min(N - 1, i))]! : p[(i + N) % N]!);
  for (let i = 0; i < (open ? N - 1 : N); i++) {
    const o = at(i - 1), a = at(i), b = at(i + 1), c = at(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (j: 0 | 1) => 0.5 * (2 * a[j] + (b[j] - o[j]) * t + (2 * o[j] - 5 * a[j] + 4 * b[j] - c[j]) * t * t + (3 * a[j] - o[j] - 3 * b[j] + c[j]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  if (open) out.push(p[N - 1]!);
  return out;
}
const mirrored = (half: readonly P2[]): Shape => [...half, ...[...half].reverse().map(([x, y]): P2 => [-x, y])];
/** A sleeve or a trouser leg: two bones, round where it starts and at the joint, cut straight at the end. */
function sleeve(a: P2, b: P2, c: P2, ra: number, rb: number, rc: number): Shape {
  const u = Math.atan2(b[1] - a[1], b[0] - a[0]), v = Math.atan2(c[1] - b[1], c[0] - b[0]);
  const off = ([x, y]: P2, t: number, r: number): P2 => [x + Math.cos(t) * r, y + Math.sin(t) * r];
  let turn = v - u;
  while (turn > Math.PI) turn -= TAU;
  while (turn < -Math.PI) turn += TAU;
  const out: Shape = [];
  for (let i = 0; i <= 6; i++) out.push(off(a, u + Math.PI / 2 + (i / 6) * Math.PI, ra));
  // The outside of the bend is round, the inside is a crease.
  const side = (s: 1 | -1): Shape => {
    if (turn * s < 0) return Array.from({ length: 5 }, (_, i) => off(b, u + (s * Math.PI) / 2 + turn * (i / 4), rb));
    return [off(b, u + turn / 2 + (s * Math.PI) / 2, rb / Math.max(0.55, Math.cos(turn / 2)))];
  };
  out.push(...side(-1), off(c, v - Math.PI / 2, rc), off(c, v + Math.PI / 2, rc), ...side(1).reverse());
  return out;
}
const disc = ([x, y]: P2, rx: number, ry: number, a = 0, n = 12): Shape =>
  Array.from({ length: n }, (_, i): P2 => {
    const u = Math.cos((i / n) * TAU) * rx, v = Math.sin((i / n) * TAU) * ry;
    return [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
  });

const go = ([x, y]: P2, a: number, l: number): P2 => [x + Math.sin(a) * l, y - Math.cos(a) * l];
/** Where the bones are: how high the hips, which way the arms. */
function stance(b: Body, who: Person) {
  const side = b.view === 'side', lean = b.lean ?? 0, w = who.shoulders, hw = who.hips;

  // The feet first: how high the hips are follows from them.
  const hipAt = (i: 0 | 1): P2 => [side ? (i ? -0.004 : 0.004) : (i ? 1 : -1) * HIP.x * hw, 0];
  const legs = ([0, 1] as const).map((i) => {
    const [t, s] = b.legs[i], up = (b.raise?.[i] ?? 0) / 2, knee = go(hipAt(i), t, THIGH - up), foot = go(knee, s, SHIN - up);
    return { knee, foot, low: foot[1] - ANKLE - (side ? Math.max(0, -(b.feet?.[i] ?? 0)) * 0.07 : 0) + (b.raise?.[i] ?? 0) };
  });
  const hip = -Math.min(...legs.map(({ low, foot }, i) => ((b.raise?.[i] ?? 0) > 0 ? foot[1] - ANKLE : low)));
  const tip = ([x, y]: P2): P2 => {
    const dy = y - HIP.y;
    return [x * Math.cos(lean) + dy * Math.sin(lean), hip + dy * Math.cos(lean) - x * Math.sin(lean)];
  };
  const shoulder = (i: 0 | 1): P2 => tip([side ? (i ? -0.006 : 0.006) : (i ? 1 : -1) * (SHOULDER.x * w - 0.004), SHOULDER.y]);
  const arm = (i: 0 | 1): P2 => {
    const to = b.hands?.[i];
    if (!to) return b.arms[i];
    const from = shoulder(i), fore = FORE + 0.018, dx = to[0] - from[0], dy = to[1] - from[1], d = Math.min(Math.hypot(dx, dy), (UPPER + fore) * 0.998);
    const way = Math.atan2(dx, -dy), open = Math.acos(Math.max(-1, Math.min(1, (UPPER ** 2 + d * d - fore ** 2) / (2 * UPPER * d))));
    // Elbows bend back, or out from in front of the body.
    const u = way + (side ? -1 : (i ? 1 : -1) * (b.view === 'front' ? 1 : -1)) * open, elbow = go(from, u, UPPER);
    return [u - lean, Math.atan2(to[0] - elbow[0], elbow[1] - to[1]) - lean];
  };
  return { hip, hipAt, legs, tip, shoulder, arm };
}

/** The parts of a figure, back to front. */
export function parts(b: Body, who: Person = ME): Part[] {
  const side = b.view === 'side', back = b.view === 'back', lean = b.lean ?? 0, nod = b.nod ?? 0;
  const w = who.shoulders, hw = who.hips, bare = who.legs === 'skirt';
  const { hip, hipAt, legs, tip, shoulder, arm: angles } = stance(b, who);
  const tipped = (s: readonly P2[]) => s.map(tip);

  const leg = (i: 0 | 1): Part[] => {
    const lift = ([x, y]: P2): P2 => [x, y + hip], h = lift(hipAt(i)), k = lift(legs[i]!.knee), f = lift(legs[i]!.foot), out = i ? 1 : -1;
    // A shoe, with its sole; from the front it points a little outwards.
    const a = side ? (b.feet?.[i] ?? 0) : 0, turned = ([x, y]: P2): P2 => {
      const X = side ? x : x * out, Y = y - 0.012;
      return [f[0] + X * Math.cos(a) - Y * Math.sin(a), f[1] + X * Math.sin(a) + Y * Math.cos(a)];
    };
    const flat = -ANKLE + 0.012;
    const shoe = side
      ? [...smoothed([[-0.034, 0.022], [-0.04, -0.006], [-0.037, flat]], 3, true), ...smoothed([[0.098, flat], [0.102, -0.012], [0.082, 0.002], [0.044, 0.012], [0.026, 0.024]], 3, true)]
      : back ? smoothed([[-0.022, 0.02], [-0.027, -0.01], [-0.024, flat], [0.03, flat], [0.032, -0.008], [0.024, 0.02]], 2)
      : smoothed([[-0.022, 0.018], [-0.026, -0.006], [-0.026, flat], [0.012, flat - 0.004], [0.041, flat], [0.041, -0.006], [0.026, 0.02]], 2);
    const sole: Shape = side ? [[-0.038, flat + 0.012], [0.101, flat + 0.012]] : [[-0.026, flat + 0.011], [0.04, flat + 0.011]];
    const foot: Part = { shapes: [shoe.map(turned)], of: 'shoe', seams: [sole.map(turned)] };
    if (bare) return [{ shapes: [sleeve(h, k, f, 0.034, 0.026, 0.017)], of: 'skin' }, foot];
    const crease: Shape = [mix2(h, k, 0.55), k, mix2(k, f, 0.86)];
    return [foot, { shapes: [sleeve(h, k, go(f, b.legs[i][1], 0.012), side ? 0.056 : 0.05 * hw, side ? 0.039 : 0.037, side ? 0.031 : 0.029)], of: 'trousers', seams: side ? undefined : [crease] }];
  };
  const arm = (i: 0 | 1): Part[] => {
    const [u, f] = angles(i), r = b.reach?.[i] ?? 1, from = shoulder(i);
    const elbow = go(from, u + lean, UPPER), wrist = go(elbow, f + lean, FORE * r), palm = go(wrist, f + lean, 0.018), t = f + lean;
    const short = who.top === 'tee', thick = lerp(0.88, 1, (w - 0.8) / 0.2);
    const hand: Part = { shapes: [disc(palm, 0.019, 0.028, t)], of: 'skin' };
    if (b.point === i) hand.shapes.push(sleeve(go(palm, t, 0.008), go(palm, t, 0.024), go(palm, t, 0.05), 0.007, 0.0065, 0.005));
    if (!short) return [hand, { shapes: [sleeve(from, elbow, wrist, 0.036 * thick, 0.03 * thick, 0.023)], of: 'cloth' }];
    return [hand, { shapes: [sleeve(from, elbow, wrist, 0.026, 0.022, 0.016)], of: 'skin' }, { shapes: [sleeve(from, go(from, u + lean, 0.06), go(from, u + lean, 0.1), 0.036 * thick, 0.034 * thick, 0.034 * thick)], of: 'cloth' }];
  };

  // ---- the head
  const neckTop: P2 = [side ? 0.006 : 0, 0.868];
  const turnHead = ([x, y]: P2): P2 => {
    const a = side ? nod : 0, dx = x - neckTop[0], dy = (y - neckTop[1]) * (side ? 1 : 1 - Math.abs(nod) * 0.12) + (side ? 0 : nod * 0.012);
    return tip([neckTop[0] + dx * Math.cos(a) - dy * Math.sin(a), neckTop[1] + dx * Math.sin(a) + dy * Math.cos(a)]);
  };
  const on = (s: readonly P2[]) => s.map(turnHead);
  const long = who.hair === 'long' || who.hair === 'bob', female = long || who.hair === 'bun', drop = who.hair === 'long' ? 0.775 : 0.845;
  const face: Shape = side
    ? smoothed([[-0.03, 0.88], [-0.044, 0.93], [-0.034, 0.972], [0.004, 0.988], [0.038, 0.972], [0.046, 0.945], [0.0545, 0.925], [0.047, 0.916], [0.047, 0.9], [0.039, 0.876], [0.014, 0.868], [-0.004, 0.882]], 3)
    : smoothed(mirrored([[0.012, 0.864], [0.034, 0.878], [0.045, 0.908], [0.0475, 0.942], [0.036, 0.976], [0.012, 0.988]]), 2);
  const locks: Shape[] = [];
  let hairline: Shape;
  if (side) {
    const cap: P2[] = [[0.047, 0.96], [0.043, 0.986], [0.012, 1.002], [-0.028, 0.994], [-0.052, 0.962], [-0.053, 0.922]];
    if (long) hairline = [...cap, [-0.062, 0.88], [-0.06, drop], [-0.018, drop - 0.004], [-0.004, 0.89], [0.004, 0.93], [0.022, 0.964]];
    else hairline = [...cap, [-0.047, 0.9], [-0.036, 0.888], [-0.024, 0.905], [-0.018, 0.938], [-0.002, 0.936], [0.004, 0.924], [0.01, 0.944], [0.026, 0.965]];
    if (who.hair === 'bun') locks.push(disc([-0.056, 0.985], 0.022, 0.022));
  } else if (back) {
    hairline = long ? mirrored([[0, drop - 0.012], [0.04, drop - 0.006], [0.058, 0.87], [0.056, 0.94], [0.044, 0.984], [0.014, 1.001]]) : mirrored([[0.0, 0.874], [0.022, 0.876], [0.038, 0.9], [0.051, 0.93], [0.05, 0.97], [0.034, 0.994], [0.01, 1.002]]);
  } else if (female) hairline = [[0.052, 0.93], [0.054, 0.964], [0.038, 0.992], [0.006, 1.002], [-0.034, 0.994], [-0.053, 0.966], [-0.052, 0.93], [-0.042, 0.95], [-0.018, 0.972], [0.012, 0.978], [0.036, 0.96]];
  // Swept to one side, higher on the right.
  else hairline = who.hair === 'crop' ? [[0.05, 0.94], [0.049, 0.972], [0.03, 0.993], [-0.004, 0.999], [-0.032, 0.992], [-0.049, 0.97], [-0.05, 0.94], [-0.041, 0.962], [0, 0.968], [0.041, 0.962]] : [[0.05, 0.932], [0.054, 0.968], [0.042, 0.996], [0.008, 1.006], [-0.03, 0.996], [-0.051, 0.972], [-0.05, 0.932], [-0.044, 0.952], [-0.034, 0.968], [0.004, 0.963], [0.03, 0.972], [0.042, 0.956]];
  const cap: Part = { shapes: [on(smoothed(hairline, 3)), ...locks.map(on)], of: 'hair' };
  const ears: Shape[] = side || long ? [] : ([-1, 1] as const).map((s) => on(disc([s * 0.048, 0.922], 0.009, 0.015, 0, 8)));
  const ear: Shape[] = side && !long ? [on(disc([-0.01, 0.919], 0.0075, 0.013, 0.15, 8))] : [];
  const neck: Part = { shapes: [tipped(side ? [[-0.028, 0.83], [-0.026, 0.9], [0.024, 0.885], [0.024, 0.83]] : [[-0.026 * lerp(w, 1, 0.5), 0.82], [-0.025 * lerp(w, 1, 0.5), 0.89], [0.025 * lerp(w, 1, 0.5), 0.89], [0.026 * lerp(w, 1, 0.5), 0.82]])], of: 'skin' };
  const behind: Part[] = !side && !back && long ? [{ shapes: [on(smoothed(mirrored([[0, drop], [0.044, drop], [0.058, 0.87], [0.056, 0.94], [0.03, 0.985]]), 2))], of: 'hair' }] : [];
  const bun: Part[] = !side && who.hair === 'bun' ? [{ shapes: [on(disc([0, 1.004], 0.024, 0.02))], of: 'hair' }] : [];
  const skull: Part = { shapes: [on(face), ...ears], of: 'skin' };
  const head: Part[] = back ? [...(long ? [neck] : [neck, { shapes: ears, of: 'skin' } as Part]), ...bun, cap] : [...bun, skull, cap, ...(ear.length ? [{ shapes: ear, of: 'skin' } as Part] : [])];

  // ---- the top
  const open = who.top === 'jacket', hem = open ? 0.452 : 0.468;
  let torso: Shape, seams: Shape[], shirt: Part[] = [];
  if (side) {
    const front: P2[] = [[0.02, 0.846], [0.046, 0.812], [0.062, 0.745], [0.054, 0.64], [0.056, 0.55], [0.062, hem]], rear: P2[] = [[-0.06, hem], [-0.05, 0.56], [-0.044, 0.63], [-0.062, 0.74], [-0.058, 0.81], [-0.024, 0.856]];
    torso = [...smoothed(front, 3, true), ...smoothed(rear, 3, true)];
    // The edge of an open jacket, and the shirt at the neck.
    seams = open ? [smoothed([[0.034, 0.772], [0.032, 0.64], [0.036, hem]], 4, true)] : [];
    if (open) shirt = [{ shapes: [tipped([[0.012, 0.85], [0.022, 0.846], [0.046, 0.812], [0.056, 0.778], [0.034, 0.772]])], of: 'shirt' }];
  } else {
    const flare = who.top === 'shirt' || who.top === 'tee' ? 0.088 : 0.096;
    torso = [...smoothed([[0.026, 0.856], [0.05, 0.842], [0.09 * w, 0.826], [0.121 * w, 0.795], [0.112 * w, 0.72], [lerp(0.086, 0.094 * w, 0.7), 0.615], [flare * hw, hem]], 3, true)];
    torso = mirrored(torso);
    // Its collar and front, or its yoke and back seam.
    seams = back ? [smoothed([[-0.1 * w, 0.785], [0, 0.772], [0.1 * w, 0.785]], 4, true), ...(open ? [[[0, 0.772], [0, hem]] as Shape] : [])]
      : who.top === 'shirt' ? [[[0, 0.818], [0, hem]], [[-0.028, 0.85], [0, 0.818], [0.028, 0.85]]] : who.top === 'tee' ? [smoothed([[-0.03, 0.852], [0, 0.828], [0.03, 0.852]], 4, true)] : [];
    if (open && !back) {
      const edge: P2[] = [[0.024, 0.855], [0.03, 0.8], [0.023, 0.7], [0.026, 0.6], [0.036, hem + 0.018]];
      shirt = [{ shapes: [tipped(mirrored(smoothed(edge, 3, true)))], of: 'shirt' }];
      // Lapels.
      seams = ([-1, 1] as const).map((s): Shape => [[s * 0.03, 0.852], [s * 0.056, 0.79], [s * 0.044, 0.775], [s * 0.023, 0.7]]);
      seams.push([[-0.082, 0.55], [-0.05, 0.545]], [[0.05, 0.545], [0.082, 0.55]]);
    }
  }
  const trunk: Part = { shapes: [tipped(torso)], of: 'cloth', seams: seams.map(tipped) };
  const skirt: Part[] = bare ? [{ shapes: [tipped(side ? [[0.058, 0.5], [0.075, 0.29], [-0.072, 0.29], [-0.058, 0.5]] : mirrored([[0.086, 0.5], [0.108, 0.29], [0, 0.284]]))], of: 'trousers' }] : [];
  if (side) return [...arm(0), ...leg(0), ...leg(1), ...skirt, neck, trunk, ...shirt, ...head, ...arm(1)];
  const limbs = ([0, 1] as const).flatMap(arm);
  return back ? [...leg(0), ...leg(1), ...skirt, ...limbs, trunk, ...head] : [...behind, ...leg(0), ...leg(1), ...skirt, ...(b.over ? [] : limbs), neck, trunk, ...shirt, ...(b.over ? limbs : []), ...head];
}

/** Cuts a shape without holes into triangles. */
function triangles(s: Shape): [P2, P2, P2][] {
  const p = s.filter((a, i) => Math.hypot(a[0] - s[(i + 1) % s.length]![0], a[1] - s[(i + 1) % s.length]![1]) > 1e-6), out: [P2, P2, P2][] = [];
  const cross = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let area = 0;
  p.forEach((a, i) => (area += a[0] * p[(i + 1) % p.length]![1] - p[(i + 1) % p.length]![0] * a[1]));
  if (area < 0) p.reverse();
  for (let guard = p.length * p.length; p.length > 3 && guard > 0; guard--) {
    let cut = false;
    for (let i = 0; i < p.length; i++) {
      const a = p[(i + p.length - 1) % p.length]!, b = p[i]!, c = p[(i + 1) % p.length]!;
      if (cross(a, b, c) < -1e-9) continue;
      if (p.some((q) => q !== a && q !== b && q !== c && cross(a, b, q) > 0 && cross(b, c, q) > 0 && cross(c, a, q) > 0)) continue;
      out.push([a, b, c]);
      p.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (p.length === 3) out.push([p[0]!, p[1]!, p[2]!]);
  return out;
}

export interface Look {
  fill: Ink;
  line: Ink;
  /** What shows inside an open jacket. */
  shirt: Ink;
  /** Laid over `fill`: which tone, and how much of it on hair, trousers and shoes. */
  tone?: readonly [Ink, number, number, number];
  /** In the dark: how much of the tone is over all of it. */
  dim?: number;
  /** Width of the outline (px). */
  width: number;
}
/** Me: solid, with the drawing's own lines cut into it. */
export const GOLD = (h: number): Look => ({ fill: 'signal', line: 'paper', shirt: 'paper', tone: ['shade', 0.55, 0.3, 0.55], width: Math.max(0.9, h * 0.0085) });
export const OUTLINED = (h: number, line: Ink = 'accent'): Look => ({ fill: 'surface', line, shirt: 'surface', tone: [line, 0.4, 0, 0], width: Math.max(1, Math.min(2.2, h * 0.012)) });

interface Cut { part: Part; faces: [P2, P2, P2][][] }
const cuts = new WeakMap<Body, Map<Person, Cut[]>>();
/** Several people often share a pose, and a pose often lasts. */
function cutOut(body: Body, who: Person): Cut[] {
  let of = cuts.get(body);
  if (!of) cuts.set(body, (of = new Map()));
  let c = of.get(who);
  if (!c) of.set(who, (c = parts(body, who).map((part) => ({ part, faces: part.shapes.map(triangles) }))));
  return c;
}

interface Shown {
  who?: Person;
  /** −1 looks left. */
  face?: 1 | -1;
  alpha?: number;
}
/** Draws a figure standing on x, y (px), h tall. */
export function figure(pen: Pen, x: number, y: number, h: number, body: Body, look: Look, { who = ME, face = 1, alpha = 1 }: Shown = {}) {
  if (alpha <= 0 || h < 1) return;
  if (pen.person && pen.person(x, y, h, body, who, look, alpha)) return;
  const { fill, line, width } = look, at = ([a, b]: P2): P2 => [x + a * h * face, y - b * h], close = h > 58;
  for (const { part, faces } of cutOut(body, who)) {
    const deep = look.tone?.[part.of === 'hair' ? 1 : part.of === 'trousers' ? 2 : part.of === 'shoe' ? 3 : 0], over = 1 - (1 - (typeof deep === 'number' ? deep : 0)) * (1 - (look.dim ?? 0));
    for (const s of part.shapes)
      s.forEach((p, i) => {
        const a = at(p), b = at(s[(i + 1) % s.length]!), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = ((b[0] - a[0]) / l) * width * 0.4, ey = ((b[1] - a[1]) / l) * width * 0.4;
        pen.line(a[0] - ex, a[1] - ey, b[0] + ex, b[1] + ey, width * 2, line, alpha);
      });
    for (const f of faces)
      for (const [a, b, c] of f) {
        const p = at(a), q = at(b), r = at(c);
        pen.quad(p[0], p[1], q[0], q[1], r[0], r[1], r[0], r[1], part.of === 'shirt' ? look.shirt : fill, alpha);
        if (over) pen.quad(p[0], p[1], q[0], q[1], r[0], r[1], r[0], r[1], look.tone![0], over * alpha);
      }
    if (close) for (const s of part.seams ?? []) for (let i = 1; i < s.length; i++) pen.line(...at(s[i - 1]!), ...at(s[i]!), width * 0.8, line, alpha * 0.8);
  }
}

/** The same people with less detail, for when there are many of them and they are not what one looks at. */
const plain = new Map<Person, { of: Part['of']; shape: Shape; faces: [P2, P2, P2][] }[]>();
export function bystander(pen: Pen, x: number, y: number, h: number, who: Person, line: Ink, alpha: number) {
  if (alpha <= 0.02) return;
  if (pen.person && pen.person(x, y, h, STAND, who, { ...OUTLINED(h, line), fill: 'paper' }, alpha)) return;
  let of = plain.get(who);
  if (!of) {
    of = parts(STAND, who).filter((p) => p.of !== 'shoe').flatMap((p) => p.shapes.filter((s) => s.length > 8).map((s) => {
      const step = Math.max(1, Math.round(s.length / 11)), shape = s.filter((_, i) => i % step === 0);
      return { of: p.of, shape, faces: triangles(shape) };
    }));
    plain.set(who, of);
  }
  const at = ([a, b]: P2): P2 => [x + a * h, y - b * h], width = Math.max(0.8, h * 0.011);
  for (const { of: made, shape, faces } of of) {
    for (const [a, b, c] of faces) {
      const p = at(a), q = at(b), r = at(c);
      pen.quad(p[0], p[1], q[0], q[1], r[0], r[1], r[0], r[1], 'paper', 1);
      if (made === 'hair') pen.quad(p[0], p[1], q[0], q[1], r[0], r[1], r[0], r[1], line, alpha * 0.4);
    }
    shape.forEach((p, i) => pen.line(...at(p), ...at(shape[(i + 1) % shape.length]!), width, line, alpha));
  }
}

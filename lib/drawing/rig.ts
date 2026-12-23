import { lerp, range, smooth } from '../motion';
import { blend, EASY, figure, GOLD, LOOK_UP, showing, SPEAK, walking, type Body } from './figure';
import { mobile, restPlan, type Plan } from './mobile';
import { square, stroke, type P2, type Pen, type Stage } from './pen';
import { spotlight } from './stand';
import type { Box } from './trail';

/**
 * Currently. The house lights go down, the mobile's rods straighten into a
 * lighting rig, and I walk to the middle of the stage. Four lamps come on, one
 * for each thing that is true right now; then all four turn to me, and where
 * the drawing stood is the photo of me on a stage.
 *
 * The photo is a real image, placed by the page. The drawing stands exactly
 * where it will be: the screen, the platform, and me with my feet where they
 * are in it. Only the set is drawn after it, never the person.
 */
export const rigRun = (narrow: boolean) => (narrow ? 1.8 : 1.45);
export const RIG_REST = 1.15;
const LAMPS = [0.4, 0.49, 0.58, 0.67] as const;

/** Phones have room for the four or for the photo, so there is time to read them first. */
export function rigAt(y: number, narrow: boolean) {
  const last = narrow ? 0.34 : 0;
  return {
    y,
    /** The house lights go down: this scene is dark in both themes. */
    dark: smooth(range(y, 0, 0.26)),
    rods: smooth(range(y, 0.02, 0.24)),
    words: range(y, 0.24, 0.32),
    set: narrow ? range(y, 0.01, 0.26) : range(y, 0.08, 0.32),
    walk: narrow ? range(y, 0.06, 0.36) : range(y, 0.12, 0.38),
    lamps: LAMPS.map((at) => range(y, at, at + 0.035)),
    turn: smooth(range(y - last, 0.76, 0.88)),
    photo: smooth(range(y - last, 0.84, 1)),
  };
}
type RigState = ReturnType<typeof rigAt>;

/** Where the page has put the photo, and then the four things the lamps are for. */
export const rig = { places: [] as Box[] };
/** In the photo, as shares of it: my feet and height, the screen behind me, and the platform. */
const FEET: P2 = [0.575, 0.772], HEIGHT = 0.545;
const SCREEN: P2[] = [[0.034, 0.222], [0.824, 0.078], [0.826, 0.61], [0.02, 0.58]];
const FLOOR: P2[] = [[0, 0.645], [0.81, 0.71], [0.603, 0.918], [0, 0.81]];

/**
 * After the end the light closes on me again, down to a circle this large
 * (px, against the stage's height): the sun or the moon of the next scene.
 */
export const DISC = (h: number, narrow: boolean) => h * (narrow ? 0.09 : 0.125);
export const closing = (past: number) => smooth(range(past, 0, 0.14));
/** Where on the photo the light opens, and where it closes. */
export const OPENS = [0.575, 0.5] as const, CLOSES = [0.56, 0.31] as const;
/** Where on the stage it has closed. */
export const discAt = (): P2 | null => { const p = rig.places[0]; return p ? [p.x + p.w * CLOSES[0], p.y + p.h * CLOSES[1]] : null; };

/** Pieces of the rig's truss: what each of the mobile's rods becomes, as shares of its length and depth. */
const CHORDS = [[0, 0, 1, 0], [0, 1, 0.5, 1], [0, 0, 0, 1], [0.5, 1, 1, 1], [1, 0, 1, 1]] as const;

function rodsOf(p: Plan): { a: P2; b: P2; bow: number }[] {
  const out: { a: P2; b: P2; bow: number }[] = [], go = (t: Plan['root']) => {
    const r = t.rod;
    if (r) {
      out.push({ a: [r.x - Math.cos(r.a) * r.left, r.y - Math.sin(r.a) * r.left], b: [r.x + Math.cos(r.a) * r.right, r.y + Math.sin(r.a) * r.right], bow: (r.left + r.right) * 0.045 });
      r.ends.forEach(go);
    }
    if (t.next) go(t.next);
  };
  go(p.root);
  return out;
}

/** What I do up there: show each of the four as its lamp comes on, then speak. */
const ACT: readonly [at: number, pose: Body][] = [[0.4, showing(-1, 0.12)], [0.49, showing(-1, -0.4)], [0.58, showing(1, 0.12)], [0.67, showing(1, -0.4)]];
function acting(s: RigState): Body {
  let body = EASY;
  for (const [at, pose] of ACT) if (s.y > at - 0.03) body = blend(body, pose, smooth(range(s.y, at - 0.03, at + 0.02)));
  return blend(body, SPEAK, s.turn);
}

export function drawRig(pen: Pen, st: Stage, y: number, [photo, ...items]: Box[], shapes: readonly number[]) {
  const { narrow } = st, s = rigAt(y, narrow), { x: ox, y: oy, w, h } = st;
  if (!photo) return;
  pen.quad(ox, oy, ox + w, oy, ox + w, oy + h, ox, oy + h, 'paper', 1);
  const at = ([u, v]: P2): P2 => [ox + photo.x + photo.w * u, oy + photo.y + photo.h * v];
  const gone = 1 - range(s.photo, 0.7, 1);

  // ---- the ground I looked up from sinks away
  const p = (mobile.plan ??= restPlan(w, h, narrow, shapes)), sink = smooth(range(y, 0, 0.2)) * h * 0.45, tall = narrow ? h * 0.15 : h * 0.2;
  if (y < 0.2) {
    const ground = oy + (narrow ? h : h * 0.9) + sink;
    pen.line(ox, ground, ox + w, ground, 3, 'accent', 1);
    figure(pen, ox + w * 0.5, ground, tall, LOOK_UP, GOLD(tall));
  }

  // ---- the set, drafted
  if (s.set > 0 && gone > 0) {
    const scr = SCREEN.map(at), flo = FLOOR.map(at), face = (q: P2[], alpha: number) => pen.quad(...q[0]!, ...q[1]!, ...q[2]!, ...q[3]!, 'accent', alpha * gone);
    const lit = s.lamps.reduce((a, b) => a + b, 0) / 4;
    face(scr, 0.05 + 0.05 * lit);
    stroke(pen, [...scr, scr[0]!], 2.4, 'accent', gone * (0.45 + 0.3 * lit), 0, range(s.set, 0, 0.7));
    face(flo, 0.07 + 0.07 * lit);
    const drop = photo.h * 0.085;
    stroke(pen, [flo[0]!, flo[1]!, flo[2]!, flo[3]!], 2.4, 'accent', gone * (0.5 + 0.3 * lit), 0, range(s.set, 0.3, 1));
    // The front of the platform.
    const under = ([a, b]: P2): P2 => [a, b + drop];
    stroke(pen, [under(flo[3]!), under(flo[2]!), under([lerp(flo[2]![0], flo[1]![0], 0.99), flo[1]![1]])], 2, 'accent', gone * 0.5, 0, range(s.set, 0.5, 1));
    pen.line(...flo[2]!, ...under(flo[2]!), 2, 'accent', gone * 0.5 * range(s.set, 0.8, 1));
  }

  // ---- the rig
  const X0 = ox + w * (narrow ? 0.05 : 0.04), X1 = ox + w * (narrow ? 0.95 : 0.96), Y = oy + (narrow ? 70 : Math.max(82, h * 0.1)), deep = narrow ? 14 : 24, T = s.rods;
  rodsOf(p).slice(0, narrow ? 6 : 5).forEach(({ a, b, bow }, i) => {
    const [u0, v0, u1, v1] = CHORDS[i % 5]!, q0: P2 = [lerp(ox + a[0], lerp(X0, X1, u0), T), lerp(oy + a[1], Y + v0 * deep, T)], q1: P2 = [lerp(ox + b[0], lerp(X0, X1, u1), T), lerp(oy + b[1], Y + v1 * deep, T)];
    stroke(pen, Array.from({ length: 13 }, (_, k): P2 => { const u = k / 12; return [lerp(q0[0], q1[0], u), lerp(q0[1], q1[1], u) - Math.sin(u * Math.PI) * bow * (1 - T)]; }), 3, 'accent');
    for (const q of [q0, q1]) square(pen, q[0], q[1], 7, 'signal', 1 - T);
  });
  const web = range(T, 0.75, 1), n = narrow ? 14 : 30;
  if (web > 0) for (let i = 0; i < n * web; i++) pen.line(lerp(X0, X1, i / n), Y + (i % 2 ? 0 : deep), lerp(X0, X1, (i + 1) / n), Y + (i % 2 ? deep : 0), 1.4, 'accent', 0.7 * web);

  // ---- four lamps, each with its own beam
  const feet = at(FEET), me = photo.h * HEIGHT;
  const places = narrow ? [0.14, 0.38, 0.62, 0.86] : [0.12, 0.3, 0.7, 0.88];
  const order = narrow ? [0, 1, 2, 3] : [0, 1, 3, 2]; // which lamp is for which item
  const ready = range(y, 0.2, 0.32);
  const beams = items.map((b, i) => {
    const lamp: P2 = [lerp(X0, X1, places[order[i]!]!), Y + deep + (narrow ? 12 : 20)];
    // First on its own words, then on me.
    const own: P2 = narrow ? [feet[0], feet[1]] : [ox + b.x + b.w / 2, oy + b.y + b.h + 14], aim: P2 = [lerp(own[0], feet[0], s.turn), lerp(own[1], feet[1], s.turn)];
    return { lamp, aim, on: s.lamps[i]!, wide: lerp(narrow ? me * 0.34 : b.w * 0.62, me * 0.36, s.turn) };
  });
  beams.forEach(({ lamp, aim, on, wide }) => spotlight(pen, lamp, aim, wide, on * lerp(narrow ? 0.4 : 0.55, 0.42, s.turn) * (0.35 + 0.65 * gone)));

  // ---- me
  if (s.walk > 0 && gone > 0) {
    const t = s.walk, x = lerp(ox - me * 0.4, feet[0], t), dim = 0.45 * (1 - Math.max(...s.lamps));
    const body = t < 1 ? walking((x - feet[0]) / (me * 0.2)) : acting(s);
    figure(pen, x, feet[1], me, body, { ...GOLD(me), dim }, { alpha: gone });
  }

  beams.forEach(({ lamp: [lx, ly], aim, on }) => {
    if (ready <= 0) return;
    const a = Math.atan2(aim[0] - lx, aim[1] - ly), k = narrow ? 0.55 : 1, C = Math.cos(a), S = Math.sin(a), q = (u: number, v: number): P2 => [lx + (u * C + v * S) * k, ly + (v * C - u * S) * k];
    pen.line(lx, Y + deep, lx, ly, 3, 'accent', ready);
    const body = [q(-9, -14), q(9, -14), q(15, 14), q(-15, 14)] as const;
    pen.quad(...body[0], ...body[1], ...body[2], ...body[3], 'surface', ready);
    for (let i = 0; i < 4; i++) pen.line(...body[i]!, ...body[(i + 1) % 4]!, 2.2, 'accent', ready);
    pen.line(...q(-15, 15), ...q(15, 15), 6 * k, on > 0 ? 'signal' : 'accent', ready * lerp(0.4, 1, on));
  });
}

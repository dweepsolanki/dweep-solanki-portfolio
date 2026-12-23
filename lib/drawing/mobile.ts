import { lerp, range, settle, smooth } from '../motion';
import { figure, GOLD, LOOK_UP, POINT_UP, walking } from './figure';
import { drawHouse, houseAt, HOUSE_RUN, page } from './house';
import { Eye, square, stroke, type P2, type Pen, type Stage } from './pen';
import type { Box } from './trail';

/**
 * Thinking. One of the pages that left the building carries us outside, to a
 * mobile as large as the screen: my six photos on fine rods, in balance, and
 * me on the ground looking up at it.
 *
 * The rods are drawn; the photos are real images, placed by the page
 * (components/sections/Thinking.tsx) in the same frame. Both read `mobile`,
 * which has weight: scrolling sets it swinging, a photo that is dragged pulls
 * everything it hangs from, and it settles by itself.
 */
export const mobileRun = (narrow: boolean) => (narrow ? 2.5 : 1.7);
export const MOBILE_REST = 0.72;

export function mobileAt(y: number, narrow: boolean) {
  return {
    y,
    /** Away from the building, along with the page. */
    out: smooth(range(y, 0, 0.32)),
    /** Laptop: it is let down from above. Phone: it is standing there. */
    drop: narrow ? 1 : settle(range(y, 0.13, 0.48)),
    words: range(y, 0.28, 0.4),
    /** Phones: down along it, to the ground. */
    pan: narrow ? range(y, 0.62, 2.4) : 0,
  };
}
type MobileState = ReturnType<typeof mobileAt>;

/** A thread, and what hangs on it: a rod with two more threads, a photo, or a weight. */
interface Thread { len: number; a: number; v: number; kick: number; x: number; y: number; rod?: Rod; photo?: number; weight?: boolean; next?: Thread }
interface Rod { left: number; right: number; a: number; v: number; kick: number; x: number; y: number; ends: [Thread, Thread] }

const thread = (len: number, rest: Partial<Thread>, kick = 1): Thread => ({ len, a: 0, v: 0, kick, x: 0, y: 0, ...rest });

export interface Plan { size: string; root: Thread; rootX: number; rootY: number; sizes: [number, number][]; height: number; ground: number }
const sizeOf = (w: number, h: number, narrow: boolean) => `${w} ${h} ${narrow}`;
/** `shapes`: each photo's height for a width of 1. Everything in pixels. */
function planMobile(w: number, h: number, narrow: boolean, shapes: readonly number[]): Plan {
  const rod = (x: number, y: number, from: number, l: number, r: number, left: (x: number, y: number) => Thread, right: (x: number, y: number) => Thread, kick: number): Thread =>
    thread(y - from, { rod: { left: x - l, right: r - x, a: 0, v: 0, kick, x: 0, y: 0, ends: [left(l, y), right(r, y)] } }, kick);
  if (narrow) {
    // One long thread, a photo to one side and a weight to the other, turn about.
    const sizes = shapes.map((s) => { const pw = Math.min(w * 0.62, (h * 0.31) / s); return [pw, pw * s] as [number, number]; });
    const top = h * 0.5, cx = w / 2;
    let y = top + 22;
    const tops = sizes.map(([, ph]) => { const at = y; y += ph + 84; return at; });
    let below: Thread | undefined;
    for (let i = 5; i >= 0; i--) {
      const s = i % 2 ? 1 : -1, px = s < 0 ? 24 + sizes[i]![0] / 2 : w - 24 - sizes[i]![0] / 2, wx = cx - s * w * (0.27 + (i % 3) * 0.03);
      const photo = thread(22, { photo: i }, s), weight = thread(26 + i * 5, { weight: true }, -s), at = tops[i]! - 22;
      const l = Math.min(px, wx), r = Math.max(px, wx);
      below = thread(at - (i ? tops[i - 1]! - 22 : top - h * 0.12), { rod: { left: cx - l, right: r - cx, a: 0, v: 0, kick: s, x: 0, y: 0, ends: s < 0 ? [photo, weight] : [weight, photo] }, next: below }, s);
    }
    return { size: sizeOf(w, h, narrow), root: below!, rootX: cx, rootY: top - h * 0.12, sizes, height: y + h * 0.2, ground: y + h * 0.2 };
  }
  // (Titles do not shrink with a short window, so the photos do a little more.)
  const base = Math.min(w * 0.137, h * 0.25, (h - 250) * 0.36), ground = h * 0.9;
  const sizes = shapes.map((s) => { const pw = base * Math.min(1.12, Math.max(0.86, 1 / Math.sqrt(s) + 0.02)); return [pw, pw * s] as [number, number]; });
  const hang = (i: number, top: number, kick: number) => (_x: number, from: number) => thread(h * top - from, { photo: i }, kick);
  const X = (v: number) => w * v, Y = (v: number) => h * v;
  // Each half: one photo on a long arm against two on a short one, so it balances.
  const root = rod(X(0.5), Y(0.125), -h * 0.2, X(0.255), X(0.745),
    (x, from) => rod(x, Y(0.182), from, X(0.1), X(0.3325), hang(0, 0.24, 1),
      (x2, f2) => rod(x2, Y(0.222), f2, X(0.255), X(0.41), hang(1, 0.405, -0.7), hang(2, 0.262, 0.9), -1), 1.2),
    (x, from) => rod(x, Y(0.17), from, X(0.6675), X(0.9),
      (x2, f2) => rod(x2, Y(0.212), f2, X(0.59), X(0.745), hang(3, 0.385, -0.9), hang(4, 0.25, 0.8), 0.9), hang(5, 0.325, -0.6), -0.7), 0.5);
  return { size: sizeOf(w, h, narrow), root, rootX: X(0.5), rootY: -h * 0.2, sizes, height: h, ground };
}

/** Everything on a thread, from the top. */
function each(t: Thread, fn: (t: Thread) => void) {
  fn(t);
  t.rod?.ends.forEach((e) => each(e, fn));
  if (t.next) each(t.next, fn);
}
/** Works out where everything is, from the angles. */
function place(t: Thread, x: number, y: number) {
  t.x = x + Math.sin(t.a) * t.len;
  t.y = y + Math.cos(t.a) * t.len;
  const r = t.rod;
  if (r) {
    r.x = t.x;
    r.y = t.y;
    place(r.ends[0], r.x - Math.cos(r.a) * r.left, r.y - Math.sin(r.a) * r.left);
    place(r.ends[1], r.x + Math.cos(r.a) * r.right, r.y + Math.sin(r.a) * r.right);
  }
  if (t.next) place(t.next, t.x, t.y);
}

export const mobile = {
  plan: null as Plan | null,
  /** A photo being dragged, and where its middle is wanted. */
  held: null as { photo: number; x: number; y: number } | null,
  /** The photo the visitor is on: I point at it. */
  hot: -1,
  /** Told once a frame, when everything has moved. */
  placed: null as ((places: Box[]) => void) | null,
  y: 0,
  life: 0,
};

/** One frame of swinging. `push`: how fast the scroll is going, in screens a second. */
function swing(p: Plan, dt: number, push: number, dx: number, dy: number) {
  const { held } = mobile;
  const steps = 2, d = dt / steps;
  for (let n = 0; n < steps; n++) {
    place(p.root, p.rootX + dx, p.rootY + dy);
    const pull = (t: Thread): { fx: number; fy: number } | null => {
      if (!held) return null;
      if (t.photo === held.photo) return { fx: held.x - t.x, fy: held.y - (t.y + p.sizes[held.photo]![1] / 2) };
      for (const [i, e] of (t.rod?.ends ?? []).entries()) {
        const f = pull(e);
        if (!f) continue;
        const r = t.rod!, arm = i ? r.right : -r.left, jx = -Math.sin(r.a) * arm, jy = Math.cos(r.a) * arm;
        r.v += ((jx * f.fx + jy * f.fy) / (arm * arm)) * 46 * d;
        return tug(t, f);
      }
      const f = t.next ? pull(t.next) : null;
      return f && tug(t, f);
    };
    const tug = (t: Thread, f: { fx: number; fy: number }) => {
      t.v += ((Math.cos(t.a) * f.fx - Math.sin(t.a) * f.fy) / Math.max(120, t.len)) * 46 * d;
      return f;
    };
    each(p.root, (t) => {
      const mine = held && t.photo === held.photo;
      if (mine) tug(t, { fx: held.x - t.x, fy: held.y - (t.y + p.sizes[held.photo]![1] / 2) });
      // Long threads swing slowly. The air is never quite still.
      t.v += (-t.a * (900 / Math.max(90, t.len) + 2) - t.v * (held ? 5 : 1.1) - push * 1.5 * t.kick + Math.sin(mobile.life * 0.7 + t.len) * 0.03) * d;
      t.a += t.v * d;
      if (Math.abs(t.a) > 0.75) [t.a, t.v] = [Math.sign(t.a) * 0.75, 0]; // as far as it goes
      const r = t.rod;
      if (!r) return;
      r.v += (-r.a * 7 - r.v * (held ? 5 : 0.9) + push * 0.8 * r.kick + Math.sin(mobile.life * 0.5 + r.left) * 0.045) * d;
      r.a += r.v * d;
      if (Math.abs(r.a) > 0.5) [r.a, r.v] = [Math.sign(r.a) * 0.5, 0];
    });
    if (held) pull(p.root);
  }
  place(p.root, p.rootX + dx, p.rootY + dy);
}

/** Where every photo is now, from the top left of the scene. */
export function placesOf(p: Plan): Box[] {
  const out: Box[] = [];
  each(p.root, (t) => {
    if (t.photo === undefined) return;
    const [w, h] = p.sizes[t.photo]!;
    out[t.photo] = { x: t.x - w / 2, y: t.y, w, h };
  });
  return out;
}
/** The mobile for a screen of this size, at rest. */
export function restPlan(w: number, h: number, narrow: boolean, shapes: readonly number[]): Plan {
  const p = planMobile(w, h, narrow, shapes);
  place(p.root, p.rootX, p.rootY);
  return p;
}

/** How far it has all moved: let down from above, or panned past. */
const moved = (s: MobileState, p: Plan, { w, h, narrow }: Pick<Stage, 'w' | 'h' | 'narrow'>): P2 => [narrow ? (s.out - 1) * w * 1.25 : 0, -(1 - s.drop) * h * 1.05 - s.pan * (p.height - h)];
/** Places the photos where the scene ends, for when it is not being drawn any more. */
export function leaveMobile(st: Pick<Stage, 'w' | 'h' | 'narrow'>) {
  const p = mobile.plan;
  if (!p) return;
  const [dx, dy] = moved(mobileAt(mobileRun(st.narrow), st.narrow), p, st);
  place(p.root, p.rootX + dx, p.rootY + dy);
  mobile.placed?.(placesOf(p));
}

/** How much a rod is bent, against its length. */
const BOW = 0.045;
/** Rods, threads and joints. `ox`, `oy`: the scene's corner on the canvas. */
export function drawRods(pen: Pen, p: Plan, ox: number, oy: number) {
  const joint = (x: number, y: number) => {
    square(pen, ox + x, oy + y, 11, 'paper');
    square(pen, ox + x, oy + y, 7, 'signal');
  };
  const go = (t: Thread, x: number, y: number) => {
    const r = t.rod, up = r ? Math.sin((r.left / (r.left + r.right)) * Math.PI) * (r.left + r.right) * BOW : 0;
    pen.line(ox + x, oy + y, ox + t.x, oy + t.y - up, r ? 2 : 1.6, 'ink', 0.75);
    if (r) {
      const ends = r.ends.map((_, i): P2 => { const l = i ? r.right : -r.left; return [r.x + Math.cos(r.a) * l, r.y + Math.sin(r.a) * l]; }) as [P2, P2];
      r.ends.forEach((e, i) => go(e, ends[i]![0], ends[i]![1]));
      // A rod is bent a little, its ends down.
      const bow = (r.left + r.right) * BOW, line = Array.from({ length: 17 }, (_, k): P2 => { const u = k / 16; return [ox + lerp(ends[0][0], ends[1][0], u), oy + lerp(ends[0][1], ends[1][1], u) - Math.sin(u * Math.PI) * bow]; });
      stroke(pen, line, 3.2, 'accent');
      joint(r.x, r.y - up);
      ends.forEach(([a, b]) => joint(a, b));
    }
    if (t.weight) { square(pen, ox + t.x, oy + t.y + 11, 22, 'signal'); }
    if (t.photo !== undefined) square(pen, ox + t.x, oy + t.y - 1, 7, 'signal');
    if (t.next) go(t.next, t.x, t.y - up);
  };
  go(p.root, p.root.x - Math.sin(p.root.a) * p.root.len, p.root.y - Math.cos(p.root.a) * p.root.len);
}

/** Me on the ground: I come out of the building, look up, and point at the photo you are on. */
function drawMe(pen: Pen, p: Plan, { x: ox, y: oy, w, h, narrow }: Stage, s: MobileState, dy: number) {
  const tall = narrow ? h * 0.15 : h * 0.2, stand = w * 0.5, ground = oy + p.ground + (narrow ? dy : 0);
  const t = narrow ? 1 : range(s.y, 0.06, 0.42), x = lerp(w * 1.08, stand, t);
  if (t < 1) return figure(pen, ox + x, ground, tall, walking(x / (tall * 0.2)), GOLD(tall), { face: -1 });
  const place = mobile.hot >= 0 ? placesOf(p)[mobile.hot] : null;
  if (!place) return figure(pen, ox + x, ground, tall, LOOK_UP, GOLD(tall));
  const face = place.x + place.w / 2 < x ? -1 : 1, up = ground - oy - tall * 0.8 - (place.y + place.h / 2), a = Math.atan2(up, Math.abs(place.x + place.w / 2 - x));
  figure(pen, ox + x, ground, tall, { ...POINT_UP, hands: [null, [Math.cos(a) * 0.3, 0.793 + Math.sin(a) * 0.3]] }, GOLD(tall), { face });
}

/** `dt`: seconds since the last frame; 0 draws it at rest. */
export function drawMobile(pen: Pen, st: Stage, y: number, dt: number, shapes: readonly number[]) {
  const s = mobileAt(y, st.narrow), { x: ox, y: oy, w, h, narrow } = st;
  let p = mobile.plan;
  if (!p || p.size !== sizeOf(w, h, narrow)) p = mobile.plan = restPlan(w, h, narrow, shapes);
  const push = dt > 0 ? Math.max(-1.6, Math.min(1.6, (y - mobile.y) / dt)) : 0;
  mobile.y = y;
  mobile.life += dt;
  const [dx, dy] = moved(s, p, st);
  if (dt > 0) swing(p, dt, y > 0.2 ? push : 0, dx, dy);
  else place(p.root, p.rootX + dx, p.rootY + dy);
  mobile.placed?.(placesOf(p));

  // The building stays behind, on the right.
  if (s.out < 1) drawHouse(pen, { ...st, x: ox + s.out * w * 1.25 }, houseAt(HOUSE_RUN), mobile.life);
  const ground = oy + p.ground + dy;
  if (ground < oy + h + 4 || !narrow) pen.line(ox, narrow ? ground : oy + h * 0.9, ox + w, narrow ? ground : oy + h * 0.9, 3, 'accent', range(s.out, 0.3, 1));
  if (s.drop > 0 && s.out > 0) drawRods(pen, p, ox, oy);
  if (!narrow || ground < oy + h * 1.2) drawMe(pen, p, st, s, dy);

  // The page: across in front of us, and up to where the mobile hangs from.
  const f = range(y, 0, 0.42);
  if (f < 1) {
    const at = (u: number): P2 => [lerp(lerp(narrow ? 0.2 : 0.4, narrow ? 0.42 : 0.44, u), lerp(0.44, 0.5, u), u) * w, lerp(lerp(0.3, 0.52, u), lerp(0.52, -0.2, u), u) * h];
    const [px, py] = at(smooth(f)), size = lerp(0.05, 0.3, Math.sin(Math.min(1, f * 1.15) * Math.PI)) * h;
    page(new Eye(pen, 1000, ox + px, oy + py, [0, 0, -1000 / Math.max(20, size)]), [0, 0, 0], f * 7, 1, 1);
  }
}

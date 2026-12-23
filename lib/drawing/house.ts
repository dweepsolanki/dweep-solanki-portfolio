import { clamp01, lerp, range, smooth } from '../motion';
import { ATTEND, BACK, blend, CAST, climbing, figure, GOLD, LIFT, LISTEN, LOOK_UP, OUTLINED, POINT, SIT, stepping, walking, WORK, type Body, type Look, type Person } from './figure';
import { hash } from './heroForms';
import { block, Eye, lengthOf, pointAt, square, stroke, type Ink, type P2, type P3, type Pen, type Stage } from './pen';

/**
 * Exploration. The road ends at my badge, which is a door. I pull it open and
 * squares pour out and stack into a building, floor by floor; its front wall
 * slides off, and what is left is an architect's section with six rooms. In
 * each of them loose squares become the thing that room is about while I do
 * the work. At the end the whole building stands there with all six going on.
 *
 * Everything is a function of `y`, how far into the scene the scroll is, in
 * screens. World units are metres: x across, y up, z into the building, whose
 * front is at z 0. The viewer always looks straight at it, so a wall that faces
 * the front stays a true rectangle.
 */
export const HOUSE_RUN = 4.45;
/** When the viewer reaches each room; it is left 0.24 later. */
const AT = [1.4, 1.84, 2.28, 2.72, 3.16, 3.6] as const;
const STAY = 0.24, GO = 0.2;
/** Scroll position at which each room is finished and still. */
export const ROOM_REST = AT.map((at) => at + 0.15);
export const HOUSE_REST = 4.3;

const TALL = 1.74;
const RW = 6, H = 3.1, F = 3.4, WALL = 0.24, D = 3.4, CORE = 2.5;
const DOOR = { w: 2.2, h: 3.05 } as const;

interface Plan { rooms: { x: number; y: number }[]; core: number; left: number; right: number; floors: number; top: number }
/** Laptop: two rooms a floor with the stairs between them. Phone: a tower, one room a floor, stairs at its side. */
function planFor(narrow: boolean): Plan {
  const side = CORE / 2 + WALL + RW / 2;
  if (narrow) return { rooms: AT.map((_, i) => ({ x: 0, y: i * F })), core: side, left: -RW / 2 - WALL, right: side + CORE / 2 + WALL, floors: 6, top: 6 * F };
  return { rooms: [[-1, 0], [1, 0], [1, 1], [-1, 1], [-1, 2], [1, 2]].map(([x, y]) => ({ x: x! * side, y: y! * F })), core: 0, left: -side - RW / 2 - WALL, right: side + RW / 2 + WALL, floors: 3, top: 3 * F };
}
const PLANS = { wide: planFor(false), tall: planFor(true) };

export function houseAt(y: number) {
  const back = range(y, AT[5]! + STAY, AT[5]! + STAY + 0.24);
  return {
    y,
    title: Math.max(1 - range(y, 0.3, 0.4), range(y, 4, 4.1)),
    open: range(y, 0.08, 0.46),
    pour: range(y, 0.2, 0.98),
    sharp: range(y, 0.94, 1.1),
    wall: range(y, 1.12, 1.38),
    back,
    /** Which view: 0 at the badge, 1 the whole front, 2–7 the rooms, 8 the whole section. */
    view: smooth(range(y, 0.26, 0.8)) + smooth(range(y, 1.14, AT[0]!)) + AT.slice(1).reduce((n, at) => n + smooth(range(y, at - GO, at)), 0) + smooth(back),
    /** Loose squares becoming each room's object, and what then happens there. */
    build: AT.map((at) => range(y, at - 0.22, at + 0.03)),
    act: AT.map((at) => range(y, at - 0.06, at + 0.11)),
    words: AT.map((at, i) => range(y, at - 0.07, at + 0.01) * (1 - range(y, at + STAY - (i === 5 ? 0 : 0.02), at + STAY + 0.05))),
  };
}
type HouseState = ReturnType<typeof houseAt>;

/** Where the viewer looks (metres), how large a metre is, and where on the screen that is. */
interface View { x: number; y: number; s: number; sx: number; sy: number }
function viewsOf(w: number, h: number, narrow: boolean): View[] {
  const p = PLANS[narrow ? 'tall' : 'wide'];
  if (narrow) {
    const s = (w * 0.985) / (RW + WALL * 2), all = Math.min((h * 0.66) / (p.top + 1), (w * 0.86) / (p.right - p.left)), mid = (p.left + p.right) / 2;
    return [
      { x: 0, y: 1.5, s: Math.min((w * 0.56) / DOOR.w, (h * 0.46) / DOOR.h), sx: 0.56, sy: 0.72 },
      { x: mid, y: 2.4, s: all, sx: 0.5, sy: 0.9 },
      ...p.rooms.map((r) => ({ x: r.x, y: r.y + 1.55, s, sx: 0.5, sy: 0.63 })),
      { x: mid, y: p.top / 2 + 1, s: all, sx: 0.5, sy: 0.6 },
    ];
  }
  const s = Math.min(w * 0.098, h * 0.163), all = Math.min((h * 0.74) / p.top, (w * 0.585) / (p.right - p.left)), half = ((p.right - p.left) / 2) * all;
  const sx = 1 - (half + w * 0.024) / w;
  return [
    { x: 0, y: 1.6, s: (h * 0.7) / DOOR.h, sx: 0.72, sy: 0.53 },
    { x: 0, y: 1.6, s: all, sx, sy: 0.9 - (1.6 * all) / h },
    ...p.rooms.map((r) => ({ x: r.x, y: r.y + 1.6, s, sx: r.x < 0 ? 0.665 : 0.335, sy: 0.53 })),
    { x: 0, y: 6, s: all, sx, sy: 0.9 - (6 * all) / h },
  ];
}
function eyeFor(pen: Pen, st: Stage, view: number): Eye {
  const views = viewsOf(st.w, st.h, st.narrow), i = Math.min(views.length - 2, Math.floor(view)), f = view - i, a = views[i]!, b = views[i + 1]!;
  const mix = (k: 'x' | 'y' | 'sx' | 'sy') => lerp(a[k], b[k], f);
  // A step back on the way from one room to the next.
  const s = Math.exp(lerp(Math.log(a.s), Math.log(b.s), f)) * (i > 1 && i < 7 ? 1 - Math.sin(f * Math.PI) * 0.14 : 1);
  const focal = st.narrow ? st.w * 2.4 : Math.max(st.w, st.h) * 0.92;
  return new Eye(pen, focal, st.x + st.w * mix('sx'), st.y + st.h * mix('sy'), [mix('x'), mix('y'), -focal / s]);
}

// ---------- squares ----------
/** The same scene on another pen. */
const onto = (eye: Eye, pen: Pen): Eye => Object.assign(Object.create(Eye.prototype) as Eye, eye, { pen });
const silent = () => {};

/**
 * Loose squares that become a drawing: they leave where they lie, take their
 * place along its lines, and then the lines themselves are there.
 */
export function gather(eye: Eye, t: number, count: number, size: number, loose: (i: number) => P2 | null, draw: (eye: Eye) => void, ink: Ink = 'accent') {
  if (t >= 1) return draw(eye);
  const show = range(t, 0.74, 1), dots = 1 - range(t, 0.86, 1);
  if (show > 0) draw(onto(eye, { line: (a, b, c, d, w, i, al) => eye.pen.line(a, b, c, d, w, i, al * show), quad: (a, b, c, d, e, f, g, h, i, al) => eye.pen.quad(a, b, c, d, e, f, g, h, i, al * show) }));
  const lines: number[] = [], inks: Ink[] = [];
  let total = 0;
  if (t > 0) draw(onto(eye, { quad: silent, line: (ax, ay, bx, by, _w, i) => { total += Math.hypot(bx - ax, by - ay); lines.push(ax, ay, bx, by, total); inks.push(i); } }));
  for (let i = 0, k = 0; i < count; i++) {
    const from = loose(i);
    if (!from) continue;
    const go = smooth(range(t * 1.3 - hash(i + 2) * 0.42, 0, 0.62));
    let [x, y] = from, tone = ink;
    if (go > 0 && total > 0) {
      const at = ((i + 0.5) / count) * total;
      while (k < inks.length - 1 && lines[k * 5 + 4]! < at) k++;
      const o = k * 5, l = Math.hypot(lines[o + 2]! - lines[o]!, lines[o + 3]! - lines[o + 1]!) || 1, u = 1 - (lines[o + 4]! - at) / l;
      x = lerp(x, lerp(lines[o]!, lines[o + 2]!, u), go);
      y = lerp(y, lerp(lines[o + 1]!, lines[o + 3]!, u), go) - Math.sin(go * Math.PI) * size * (4 + hash(i) * 14);
      if (go > 0.5) tone = inks[k] === 'signal' ? 'signal' : ink;
    }
    square(eye.pen, x, y, size * lerp(1, 0.62, go) * (0.8 + hash(i + 9) * 0.5), tone, dots * (0.55 + hash(i + 4) * 0.45));
  }
}

// ---------- the building ----------
const BRICK = 0.24;
interface Brick { x: number; y: number; at: number; h: number; k: number }
const bricks = new Map<Plan, Brick[]>();
/** Is this place on the front an opening? */
function opening(p: Plan, x: number, y: number): boolean {
  if (Math.abs(x) < DOOR.w / 2 && y < DOOR.h) return true;
  const floor = Math.floor(y / F), up = y - floor * F;
  if (up < 0.8 || up > 2.55) return false;
  return panes(p, floor).some((u) => Math.abs(x - u) < PANE);
}
const PANE = 0.64;
/** Where the windows of a floor are: three to a room, one to the stairs, none where the door is. */
const panes = (p: Plan, floor: number) => [...p.rooms.filter((r) => r.y === floor * F).flatMap((r) => [-1.95, 0, 1.95].map((u) => r.x + u)), p.core].filter((u) => floor > 0 || Math.abs(u) > DOOR.w / 2 + PANE);
/** Every brick of the front, in the order they land: floor by floor, a little uneven. */
function bricksOf(p: Plan): Brick[] {
  let out = bricks.get(p);
  if (out) return out;
  const nx = Math.round((p.right - p.left) / BRICK), ny = Math.round((p.top + 0.35) / BRICK), all: Omit<Brick, 'at'>[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = p.left + (i + 0.5) * BRICK, y = (j + 0.5) * BRICK, n = j * nx + i;
    if (!opening(p, x, y)) all.push({ x, y, h: hash(n + 1), k: hash(n * 1.7 + 5) });
  }
  all.sort((a, b) => a.y + a.h * 1.1 - b.y - b.h * 1.1);
  bricks.set(p, (out = all.map((b, i) => ({ ...b, at: i / all.length }))));
  return out;
}
const AIR = 0.2;
/** Squares pouring out of the door and falling into place. */
function drawBricks(eye: Eye, p: Plan, pour: number, sharp: number) {
  if (pour <= 0) return;
  const scale = eye.focal / -eye.at[2];
  for (const { x, y, at, h, k } of bricksOf(p)) {
    const t = (pour - at * (1 - AIR)) / AIR;
    if (t <= 0) continue;
    // The wall is drawn floor by floor too.
    const left = 1 - range(sharp * (1 + 0.5) - (y / p.top) * 0.5, 0, 1);
    if (left <= 0) continue;
    const tone = 0.42 + k * 0.5;
    if (t >= 1) {
      const q = eye.spot([x, y, 0])!, glint = pour < 1 ? Math.exp(-(t - 1) * 5) : 0;
      square(eye.pen, q[0], q[1], BRICK * 0.86 * scale, 'accent', left * lerp(tone, 1, glint));
      continue;
    }
    // Out of the door towards the viewer, up over its place, and down onto it.
    const out = Math.sin(t * Math.PI), u = smooth(Math.min(1, t * 1.15)), sx = (h - 0.5) * DOOR.w * 0.9, sy = 0.2 + k * 2.6;
    const arc = out * (1.2 + h * 2.4) + Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.6;
    const q = eye.spot([lerp(sx, x, u) + out * (k - 0.5) * 3.5, lerp(sy, y, t * t * (3 - 2 * t)) + arc, -out * (1.5 + h * 3.5)]);
    if (q) square(eye.pen, q[0], q[1], (BRICK * (0.7 + 0.2 * t) * eye.focal) / q[2], k > 0.93 ? 'signal' : 'accent', (0.5 + k * 0.5) * range(t, 0, 0.08));
  }
}

/** The front wall, with its windows, moved `off` to the side. */
function drawFront(eye: Eye, p: Plan, sharp: number, off: number) {
  const face = (x0: number, x1: number, y0: number, y1: number, ink: Ink, a: number) => eye.face([[x0 + off, y0, 0], [x1 + off, y0, 0], [x1 + off, y1, 0], [x0 + off, y1, 0]], ink, a);
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, a = 1) => eye.line([x0 + off, y0, 0], [x1 + off, y1, 0], w, 'accent', a * sharp);
  const box = (x0: number, x1: number, y0: number, y1: number, w: number, a = 1) => { line(x0, y0, x1, y0, w, a); line(x1, y0, x1, y1, w, a); line(x1, y1, x0, y1, w, a); line(x0, y1, x0, y0, w, a); };
  const holes = (floor: number) => [
    ...panes(p, floor).map((u) => ({ a: u - PANE, b: u + PANE, lo: floor * F + 0.8, hi: floor * F + 2.55 })),
    ...(floor ? [] : [{ a: -DOOR.w / 2, b: DOOR.w / 2, lo: 0, hi: DOOR.h }]),
  ].sort((a, b) => a.a - b.a);
  for (let f = 0; f < p.floors; f++) {
    const y0 = f * F, y1 = y0 + F;
    let from = p.left;
    for (const w of [...holes(f), { a: p.right, b: p.right, lo: 0, hi: 0 }]) {
      face(from, w.a, y0, y1, 'surface', 1);
      if (w.b > w.a) {
        face(w.a, w.b, y0, w.lo, 'surface', 1);
        face(w.a, w.b, w.hi, y1, 'surface', 1);
        // Until the wall is drawn there is nothing to be seen through it.
        if (w.lo > y0) face(w.a, w.b, w.lo, w.hi, 'paper', lerp(1, 0.25, sharp));
      }
      from = w.b;
    }
    for (const w of holes(f)) {
      box(w.a, w.b, w.lo, w.hi, 2.4);
      if (w.lo === y0) continue;
      line((w.a + w.b) / 2, w.lo, (w.a + w.b) / 2, w.hi, 1.4);
      line(w.a, w.lo + 1.15, w.b, w.lo + 1.15, 1.4);
      line(w.a - 0.1, w.lo - 0.07, w.b + 0.1, w.lo - 0.07, 3);
    }
    if (f) line(p.left, y0 - 0.15, p.right, y0 - 0.15, 1.4, 0.7);
  }
  face(p.left - 0.12, p.right + 0.12, p.top, p.top + 0.35, 'surface', 1);
  box(p.left - 0.12, p.right + 0.12, p.top, p.top + 0.35, 2.4);
  box(p.left, p.right, 0, p.top, 2.8);
}

/** The badge: my door. Its corners on the screen are what the words on it are fitted to. */
export function badgeCorners(st: Stage, s: HouseState): P2[] | null {
  const eye = eyeFor({ line: silent, quad: silent }, st, s.view), at = badge(s.open), c = [at(0, 1), at(1, 1), at(1, 0), at(0, 0)].map((p) => eye.spot(p));
  return s.open > 0.62 || c.some((q) => !q) ? null : c.map((q) => [q![0], q![1]]);
}
const swing = (open: number) => (range(open, 0, 0.3) * 0.3 + smooth(range(open, 0.3, 1)) * 1.75);
/** The CSS that lays a w by h box over four corners on the screen, from its top left clockwise. */
export function fitted([a, b, c, d]: P2[], w: number, h: number): string {
  const [x0, y0] = a!, [x1, y1] = b!, [x2, y2] = c!, [x3, y3] = d!;
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, i = (dx1 * sy - sx * dy1) / den;
  return `matrix3d(${[(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + i * x3) / h, (y3 - y0 + i * y3) / h, 0, i / h, 0, 0, 1, 0, x0, y0, 0, 1].map((n) => n.toFixed(7)).join()})`;
}
/** On the badge: across from its free edge (0) to its hinge (1), and up. */
const badge = (open: number) => {
  const a = swing(open), W = DOOR.w;
  return (u: number, v: number, out = 0): P3 => [W / 2 - (1 - u) * W * Math.cos(a) - out * Math.sin(a), v * DOOR.h, -(1 - u) * W * Math.sin(a) - out * Math.cos(a)];
};
function drawBadge(eye: Eye, s: HouseState, off: number, narrow: boolean) {
  const on0 = badge(s.open), on = (u: number, v: number): P3 => { const [x, y, z] = on0(u, v); return [x + off, y, z - 0.01]; }, k = eye.focal / -eye.at[2] / 220;
  const w = (n: number) => Math.max(1, n * Math.min(1.2, k));
  const rect = (a: number, b: number, c: number, d: number, width: number, ink: Ink = 'accent') => eye.path([on(a, b), on(c, b), on(c, d), on(a, d), on(a, b)], w(width), ink);
  const fill = (a: number, b: number, c: number, d: number, ink: Ink, alpha: number) => eye.face([on(a, b), on(c, b), on(c, d), on(a, d)], ink, alpha);
  const hang = 1 - range(s.open, 0.1, 0.5);
  // The strap it hangs from, up and out of the picture.
  if (hang > 0) {
    // On a phone the title is up there, so it fades before it.
    const n = 12, top = narrow ? 1.42 : 1.9;
    for (let i = 0; i < n; i++) {
      const a = lerp(1.03, top, i / n), b = lerp(1.03, top, (i + 1) / n), fade = hang * (narrow ? 1 - i / n : 1), wide = (v: number) => 0.06 + (v - 1.03) * 0.028;
      for (const side of [-1, 1]) eye.line(on(0.5 + side * wide(a), a), on(0.5 + side * wide(b), b), w(3), 'accent', fade);
      eye.face([on(0.5 - wide(a), a), on(0.5 + wide(a), a), on(0.5 + wide(b), b), on(0.5 - wide(b), b)], 'accent', 0.16 * fade);
    }
    rect(0.43, 0.965, 0.57, 1.035, 3);
  }
  fill(0, 0, 1, 1, 'surface', 1);
  rect(0, 0, 1, 1, 4);
  rect(0.03, 0.022, 0.97, 0.978, 1.4);
  if (swing(s.open) > 1.5) return;
  fill(0.03, 0.8, 0.97, 0.978, 'accent', 0.16);
  eye.line(on(0.03, 0.8), on(0.97, 0.8), w(1.8), 'accent');
  fill(0.41, 0.915, 0.59, 0.94, 'paper', 1);
  rect(0.41, 0.915, 0.59, 0.94, 2);
  // The photo: a head and shoulders, in gold.
  const oval = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: 25 }, (_, i): P3 => on(cx + Math.cos(a0 + ((a1 - a0) * i) / 24) * rx, cy + Math.sin(a0 + ((a1 - a0) * i) / 24) * ry));
  fill(0.29, 0.44, 0.71, 0.74, 'paper', 1);
  eye.face([...oval(0.5, 0.445, 0.17, 0.115, 0, Math.PI)], 'signal', 1);
  eye.face([on(0.465, 0.53), on(0.535, 0.53), on(0.535, 0.6), on(0.465, 0.6)], 'signal', 1);
  eye.face(oval(0.5, 0.632, 0.078, 0.062), 'signal', 1);
  eye.face([...oval(0.5, 0.648, 0.084, 0.056, 0.15, Math.PI - 0.15)], 'shade', 0.45);
  rect(0.29, 0.44, 0.71, 0.74, 2.2);
  for (let i = 0; i < 26; i++) if (hash(i * 3.3) > 0.32) eye.line(on(0.2 + i * 0.024, 0.055), on(0.2 + i * 0.024, 0.105), w(1 + hash(i) * 4), 'accent', 0.9);
}

// ---------- the rooms ----------
type At = (u: number, v: number, d: number) => P3;
interface Room { eye: Eye; at: At; act: number; life: number; build: number; dot: (i: number) => P2 | null; count: number; size: number; /** How large the drawing is, against a laptop's. */ px: number }
/** Someone in a room, and where a point of the room is for their hands. */
function person(eye: Eye, p: P3, body: Body | ((to: (q: P3) => P2) => Body), { who, face = 1, look = GOLD, alpha = 1, tall = TALL }: { who?: Person; face?: 1 | -1; look?: (h: number) => Look; alpha?: number; tall?: number } = {}) {
  const feet = eye.spot(p);
  if (!feet) return;
  const h = (tall * eye.focal) / feet[2];
  const to = (q: P3): P2 => { const s = eye.spot(q)!; return [((s[0] - feet[0]) / h) * face, (feet[1] - s[1]) / h]; };
  figure(eye.pen, feet[0], feet[1], h, typeof body === 'function' ? body(to) : body, look(h), { who, face, alpha });
}
const ring = (at: (a: number, b: number) => P3, rx: number, ry = rx, n = 28, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n + 1 }, (_, i) => at(Math.cos(a0 + ((a1 - a0) * i) / n) * rx, Math.sin(a0 + ((a1 - a0) * i) / n) * ry));
const loop = (eye: Eye, q: P3[], w: number, ink: Ink = 'accent', a = 1) => eye.path([...q, q[0]!], w, ink, a);
const table = (eye: Eye, at: At, u: number, d: number, w: number, h: number, deep: number) => {
  for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) eye.line(at(u + (a * w) / 2 - a * 0.08, 0, d + (b * deep) / 2 - b * 0.06), at(u + (a * w) / 2 - a * 0.08, h, d + (b * deep) / 2 - b * 0.06), 2, 'accent', b > 0 ? 0.6 : 1);
  const [x, y, z] = at(u, h - 0.07, d);
  block(eye, x, y, z, w, 0.07, deep, 1, 'accent', 1.8);
};

/** A lamp on a cord. It is on once there is somebody to work by it. */
const lamp = (r: Room, u: number, d: number, long: number) => {
  const { eye, at } = r, y = H - long, on = range(r.build, 0.6, 1), p = (a: number, b: number) => at(u + a, y + b, d);
  eye.face([p(-0.34, 0), p(0.34, 0), p(1.15, -y), p(-1.15, -y)], 'signal', 0.09 * on);
  eye.line(at(u, H, d), p(0, 0.24), 1.6, 'accent');
  const shade = [p(-0.09, 0.24), p(0.09, 0.24), p(0.36, 0), p(-0.36, 0)];
  eye.face(shade, 'surface', 1);
  if (on > 0) eye.face(shade, 'signal', on);
  loop(eye, shade, 2, on > 0.5 ? 'signal' : 'accent');
};

/** Where I stand in each room, which way I look, and what I do there. */
interface Spot { u: number; d: number; face: 1 | -1; body: (r: Room, to: (q: P3) => P2) => Body }
const DRONE = { u: 1.25, d: 1.3 }, BENCH = 0.92;
const drone = (r: Room): [number, number] => { const fly = smooth(range(r.act, 0.62, 1)); return [BENCH + 0.2 + fly * (0.62 + Math.sin(r.life * 1.7) * 0.05), fly]; };
const TASK = [-1.72, -0.72, 0.72, 2.1] as const;
const task = (act: number): readonly [number, number, number] => {
  const t = clamp01(act * 1.12 - 0.06) * 3, i = Math.min(2, Math.floor(t)), f = smooth(range(t - i, 0.2, 1));
  return [lerp(TASK[i]!, TASK[i + 1]!, f), (i === 2 ? lerp(1.12, 0.78, f) : 1.12) + Math.sin(f * Math.PI) * 0.42, i + f];
};
const GAP = { u: -1.0, v: 1.62 };
/** The drawing on the board: a house, its sun and a tree, in one go. */
const SKETCH: P2[][] = [
  [[0.98, 0.28], [0.98, 0.66], [0.74, 0.9], [0.5, 0.66], [0.98, 0.66]], [[0.5, 0.66], [0.5, 0.28], [0.98, 0.28]], [[0.8, 0.28], [0.8, 0.48], [0.68, 0.48], [0.68, 0.28]],
  Array.from({ length: 15 }, (_, i): P2 => [0.3 + Math.cos((i / 14) * 6.283 + 1.57) * 0.1, 0.62 + Math.sin((i / 14) * 6.283 + 1.57) * 0.16]), [[0.3, 0.46], [0.3, 0.28]],
  Array.from({ length: 13 }, (_, i): P2 => [0.12 + Math.cos((i / 12) * 6.283) * 0.055, 0.84 + Math.sin((i / 12) * 6.283) * 0.1]),
];
const BOARD = { u0: -2.35, u1: 0.35, v0: 0.95, v1: 2.6 };
const onBoard = (at: At, [a, b]: P2): P3 => at(lerp(BOARD.u0, BOARD.u1, a), lerp(BOARD.v0, BOARD.v1, b), D - 0.03);
const sketchTo = (act: number): P2 => {
  const all = SKETCH.reduce((n, l) => n + lengthOf(l), 0);
  let left = clamp01(act / 0.8) * all;
  for (const l of SKETCH) { const n = lengthOf(l); if (left <= n) return pointAt(l, left / n); left -= n; }
  return SKETCH[SKETCH.length - 1]![0]!;
};

const SPOTS: Spot[] = [
  { u: 0.28, d: 1.3, face: 1, body: (r, to) => ({ ...WORK, hands: r.act < 0.6 ? [to(r.at(DRONE.u - 0.22, BENCH + 0.3, DRONE.d)), to(r.at(DRONE.u - 0.12, BENCH + 0.34 + Math.sin(r.act * 40) * 0.02, DRONE.d))] : undefined, ...(r.act >= 0.6 ? { arms: [[0.6, 1.2], [lerp(0.8, 2.3, range(r.act, 0.6, 0.85)), lerp(1.6, 2.6, range(r.act, 0.6, 0.85))]] as [P2, P2], nod: 0.3 * range(r.act, 0.6, 0.85) } : {}) }) },
  { u: -2.25, d: 1.1, face: 1, body: (r, to) => (r.act < 0.24 ? { ...WORK, hands: [to(r.at(TASK[0] - 0.14, 1.1, 1.1)), to(r.at(TASK[0] - 0.12, 1.16, 1.1))] } : blend(WORK, ATTEND, range(r.act, 0.24, 0.42))) },
  { u: -1.62, d: 1.5, face: 1, body: (r, to) => { const [u, v] = seal(r.act); return { ...LIFT, nod: 0.12, hands: [to(r.at(u - 0.2, v + 0.08, 1.9)), to(r.at(u - 0.2, v + 0.16, 1.9))] }; } },
  { u: 0.98, d: 2.5, face: -1, body: (r, to) => { const p = sketchTo(r.act), q = onBoard(r.at, p); return { ...POINT, hands: [null, to(r.act < 0.8 ? q : r.at(0.42, 1.75, D - 0.1))], point: 1 }; } },
  { u: -1.35, d: 1.2, face: -1, body: (r) => ({ ...LIFT, arms: [[1.5 + Math.sin(r.life * 1.3) * 0.05, 1.9], [2.05, 2.35]], nod: 0.2 }) },
  { u: -1.5, d: 1.2, face: 1, body: () => LISTEN },
];
/** The missing brick, on its way into the gap. */
const seal = (act: number): P2 => { const t = smooth(range(act, 0.35, 0.72)); return [lerp(GAP.u - 0.42, GAP.u, t), lerp(GAP.v - 0.32, GAP.v, t)]; };

type Furnish = (r: Room, me: () => void) => void;
const ROOMS: Furnish[] = [
  // HACKATHONS. A countdown, and a prototype that flies before it reaches zero.
  (r, me) => {
    const { eye, at, act } = r, C = { u: -1.6, v: 1.6 }, on = (a: number, b: number) => at(C.u + a, C.v + b, D - 0.05), left = lerp(0.72, 0.045, act);
    gather(eye, r.build, r.count, r.size, r.dot, (e) => {
      e.face(ring(on, 1.16).slice(0, 28), 'paper', 1);
      e.path(ring(on, 1.16), 3.4, 'accent');
      e.path(ring(on, 1.02), 1.3, 'accent');
      for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, k = i % 5 ? 0.95 : 0.86; e.line(on(Math.sin(a) * k, Math.cos(a) * k), on(Math.sin(a), Math.cos(a)), i % 5 ? 1.1 : 2.4, 'accent', i % 5 ? 0.6 : 1); }
      // What is left of the time, running out towards the top.
      const n = Math.max(2, Math.ceil(left * 40)), arc = Array.from({ length: n + 1 }, (_, i) => -left * Math.PI * 2 * (1 - i / n));
      for (let i = 1; i <= n; i++) e.face([on(0, 0), on(Math.sin(arc[i - 1]!) * 0.8, Math.cos(arc[i - 1]!) * 0.8), on(Math.sin(arc[i]!) * 0.8, Math.cos(arc[i]!) * 0.8)], act > 0.6 ? 'signal' : 'accent', act > 0.6 ? 0.9 : 0.3);
      e.line(on(0, 0), on(-Math.sin(left * Math.PI * 2) * 0.86, Math.cos(left * Math.PI * 2) * 0.86), 4, 'ink');
      e.face(ring(on, 0.07, 0.07, 10).slice(0, 10), 'ink', 1);
      table(e, at, DRONE.u + 0.35, DRONE.d, 2.5, BENCH, 1);
      // Tools and offcuts.
      const [bx, by, bz] = at(2.25, BENCH, 1.45);
      block(e, bx, by, bz, 0.34, 0.24, 0.3, 1, 'accent', 1.6);
      e.line(at(1.95, BENCH + 0.01, 0.95), at(2.35, BENCH + 0.01, 1.05), 3, 'accent');
    });
    if (r.build > 0.8) {
      const [v, fly] = drone(r), on1 = range(r.build, 0.8, 1), parts = 0.4 + act;
      const p = (a: number, b: number, c: number) => at(DRONE.u + a, v + b, DRONE.d + c), done = range(act, 0.5, 0.62), ink: Ink = done >= 1 ? 'signal' : 'accent';
      [[0.62, 0.3], [-0.62, 0.3], [0.62, -0.3], [-0.62, -0.3]].forEach(([a, c], i) => {
        const u = range(parts, 0.42 + i * 0.12, 0.52 + i * 0.12), k = (1 - u) * 0.5;
        if (u <= 0) return;
        eye.line(p(a! * 0.25, 0.1, c! * 0.3), p(a!, 0.12 + k, c!), 3, ink, u * on1);
        const disc = ring((x, z) => p(a! + x, 0.2 + k, c! + z), 0.32, 0.2, 18);
        eye.face(disc.slice(0, 18), ink, (0.1 + fly * 0.18) * u);
        eye.path(disc, 1.6, ink, u * on1);
        const spin = fly > 0 ? r.life * 31 + act * 60 : i;
        eye.line(p(a! - Math.cos(spin) * 0.3, 0.2 + k, c! - Math.sin(spin) * 0.18), p(a! + Math.cos(spin) * 0.3, 0.2 + k, c! + Math.sin(spin) * 0.18), 2, ink, u);
      });
      const [bx, by, bz] = p(0, 0, 0);
      block(eye, bx, by, bz, 0.46, 0.19, 0.34, on1, ink, 2);
      eye.face(ring((x, y) => p(x, 0.1 + y, -0.18), 0.055, 0.055, 10).slice(0, 10), ink, on1);
      for (const a of [-0.17, 0.17]) { eye.line(p(a, 0, -0.1), p(a * 1.5, -0.18, -0.1), 2, ink, on1); eye.line(p(a * 1.5 - 0.09, -0.18, -0.1), p(a * 1.5 + 0.09, -0.18, -0.1), 2, ink, on1); }
    }
    me();
  },
  // AI EXPERIMENTS. I hand over a task; three small machines pass it on until it is done.
  (r, me) => {
    const { eye, at, act } = r, [tu, tv, step] = task(act);
    for (const u of [-1.4, 1.1]) lamp(r, u, 1.8, 0.62);
    gather(eye, r.build, r.count, r.size, r.dot, (e) => {
      // The tray at the end, with what they have already finished.
      table(e, at, 2.42, 1.1, 0.9, 0.66, 0.8);
      for (let i = 0; i < 2; i++) { const [x, y, z] = at(2.42, 0.66 + i * 0.07, 1.1); block(e, x, y, z, 0.42, 0.06, 0.4, 1, 'accent', 1.5); }
      [-1.02, 0.28, 1.5].forEach((u, i) => {
        const near = Math.max(0, 1 - Math.abs(step - (i + 0.25)) * 1.1), bob = Math.sin(r.life * 2 + i * 2) * 0.012, X = (a: number, b: number, c = 0) => at(u + a, b + bob, 1.1 + c);
        for (const w of [-0.17, 0.17]) { const wheel = ring((a, b) => at(u + w + a, 0.13 + b, 0.9), 0.13, 0.13, 14); e.face(wheel.slice(0, 14), 'surface', 1); e.path(wheel, 2, 'accent'); }
        const [x, y, z] = X(0, 0.24), [hx, hy, hz] = X(near * 0.03, 0.86);
        block(e, x, y, z, 0.54, 0.56, 0.42, 1, 'accent', 2.2);
        e.line(X(0, 0.8), X(0, 0.88), 5, 'accent');
        block(e, hx, hy, hz, 0.46, 0.32, 0.36, 1, 'accent', 2.2);
        e.line(X(0, 1.18), X(0, 1.3), 1.8, 'accent');
        e.face(ring((a, b) => X(a, 1.33 + b), 0.035, 0.035, 8).slice(0, 8), near > 0.4 ? 'signal' : 'accent', 1);
        for (const a of [-0.1, 0.1]) e.face([X(a - 0.035, 0.98, -0.2), X(a + 0.035, 0.98, -0.2), X(a + 0.035, 1.06, -0.2), X(a - 0.035, 1.06, -0.2)], 'ink', 1);
        // An arm that takes it and an arm that gives it.
        const reach: P3 = near > 0.12 ? at(lerp(u, tu, 0.9), tv - 0.1, 0.86) : X(0.42, 0.62, -0.22), rest: P3 = X(-0.4, 0.5, -0.22);
        e.path([X(0.27, 0.66, -0.2), X(0.4 * Math.sign(tu - u || 1), 0.56, -0.24), reach], 3, 'accent');
        e.path([X(-0.27, 0.66, -0.2), X(-0.42, 0.62, -0.22), rest], 3, 'accent');
      });
    });
    me();
    if (r.build > 0.7) {
      const a = range(r.build, 0.7, 0.95), e = 0.17, c = (x: number, y: number) => at(tu + x, tv + y, 0.82), done = range(act, 0.86, 1);
      eye.face([c(-e, -e), c(e, -e), c(e, e), c(-e, e)], 'signal', a);
      loop(eye, [c(-e, -e), c(e, -e), c(e, e), c(-e, e)], 1.6, 'paper', a);
      eye.drawn([c(-0.09, 0), c(-0.02, -0.07), c(0.1, 0.09)], done, 3.4, 'paper');
      if (done < 1) for (const y of [0.06, -0.01, -0.08]) eye.line(c(-0.1, y), c(y ? 0.1 : 0.04, y), 1.8, 'paper', a * (1 - done));
    }
  },
  // CYBERSECURITY. The way an intruder came is traced along the wall to the gap, and I close it.
  (r, me) => {
    const { eye, at, act } = r, Z = 2.1, u0 = -2.75, u1 = 2.75, C = 0.32, B = 0.55, rows = 8, [su, sv] = seal(act);
    gather(eye, r.build, r.count, r.size, r.dot, (e) => {
      e.face([at(u0, 0, Z), at(u1, 0, Z), at(u1, rows * C, Z), at(u0, rows * C, Z)], 'paper', 1);
      for (let j = 0; j < rows; j++) {
        e.line(at(u0, j * C, Z), at(u1, j * C, Z), 1.3, 'accent', 0.75);
        for (let i = 0; i < 11; i++) { const x = u0 + (i + (j % 2 ? 0.5 : 0)) * B; if (x > u0 + 0.05 && x < u1 - 0.05) e.line(at(x, j * C, Z), at(x, (j + 1) * C, Z), 1.3, 'accent', 0.75); }
      }
      loop(e, [at(u0, 0, Z), at(u1, 0, Z), at(u1, rows * C, Z), at(u0, rows * C, Z)], 3);
      // The gap.
      const g = [at(GAP.u - 0.27, GAP.v - 0.16, Z), at(GAP.u + 0.27, GAP.v - 0.16, Z), at(GAP.u + 0.27, GAP.v + 0.16, Z), at(GAP.u - 0.27, GAP.v + 0.16, Z)];
      e.face(g, 'shade', 0.85);
      loop(e, g, 2.6);
    });
    if (r.build >= 1) {
      const path: P3[] = ([[2.6, 0.32], [2.03, 0.32], [2.03, 1.28], [1.2, 1.28], [1.2, 0.64], [0.38, 0.64], [0.38, 2.08], [-0.45, 2.08], [-0.45, 1.62], [GAP.u + 0.3, 1.62]] as P2[]).map(([a, b]) => at(a, b, Z - 0.02));
      const q = path.map((p) => { const s = eye.spot(p)!; return [s[0], s[1]] as P2; }), n = range(act, 0, 0.45), tip = pointAt(q, n), k = r.px;
      stroke(eye.pen, q, 3.4 * k, 'ink', 1, 0, n, [9 * k, 6 * k]);
      square(eye.pen, q[0]![0], q[0]![1], 9 * k, 'ink');
      const shut = range(act, 0.7, 0.8);
      if (shut <= 0) square(eye.pen, tip[0], tip[1], 13 * k, 'ink');
      else { const [x, y] = tip, e = 9 * k; eye.pen.line(x + 6 * k - e, y - e, x + 6 * k + e, y + e, 4 * k, 'ink', shut); eye.pen.line(x + 6 * k - e, y + e, x + 6 * k + e, y - e, 4 * k, 'ink', shut); }
    }
    const lid = () => {
      if (r.build < 0.6) return;
      const [x, y, z] = at(su, sv - 0.16, lerp(1.85, Z + 0.1, range(act, 0.6, 0.72))), a = range(r.build, 0.6, 0.9);
      block(eye, x, y, z, 0.54, 0.32, 0.22, a, 'signal', 2.4);
      eye.face([[x - 0.27, y, z - 0.11], [x + 0.27, y, z - 0.11], [x + 0.27, y + 0.32, z - 0.11], [x - 0.27, y + 0.32, z - 0.11]], 'signal', a);
      const lock = range(act, 0.74, 0.86);
      eye.face(ring((p, q) => [x + p, y + 0.19 + q, z - 0.12], 0.05 * lock, 0.05 * lock, 10).slice(0, 10), 'paper', lock);
      eye.line([x, y + 0.19, z - 0.12], [x, y + 0.19 - 0.12 * lock, z - 0.12], 3 * r.px, 'paper', lock);
    };
    lid();
    me();
  },
  // EDUCATION. Small chairs, a bell, and a drawing on the board.
  (r, me) => {
    const { eye, at, act } = r;
    gather(eye, r.build, r.count, r.size, r.dot, (e) => {
      const b = [at(BOARD.u0 - 0.1, BOARD.v0 - 0.1, D - 0.02), at(BOARD.u1 + 0.1, BOARD.v0 - 0.1, D - 0.02), at(BOARD.u1 + 0.1, BOARD.v1 + 0.1, D - 0.02), at(BOARD.u0 - 0.1, BOARD.v1 + 0.1, D - 0.02)];
      e.face(b, 'paper', 1);
      loop(e, b, 4);
      loop(e, [onBoard(at, [0, 0]), onBoard(at, [1, 0]), onBoard(at, [1, 1]), onBoard(at, [0, 1])], 1.3);
      e.line(at(BOARD.u0, BOARD.v0 - 0.16, D - 0.12), at(BOARD.u1, BOARD.v0 - 0.16, D - 0.12), 3.4, 'accent');
      // The bell, on its bracket, with its cord.
      const a = Math.sin(act * 26 + r.life * 5) * 0.34 * (act > 0 && act < 1 ? 1 : 0.35), B = { u: 2.15, v: 2.62 }, on = (x: number, y: number) => at(B.u + x * Math.cos(a) - y * Math.sin(a), B.v + x * Math.sin(a) + y * Math.cos(a), D - 0.3);
      e.path([at(2.95, 2.75, D - 0.3), at(2.15, 2.75, D - 0.3), at(2.15, 2.62, D - 0.3)], 3, 'accent');
      e.line(at(2.95, 2.4, D - 0.3), at(2.6, 2.75, D - 0.3), 2, 'accent');
      const bell = [on(-0.06, 0), on(-0.13, -0.06), on(-0.15, -0.26), on(-0.24, -0.4), on(0.24, -0.4), on(0.15, -0.26), on(0.13, -0.06), on(0.06, 0)];
      e.face(bell, 'signal', 1);
      loop(e, bell, 1.8, 'signal');
      e.face(ring((x, y) => on(x, -0.45 + y), 0.055, 0.055, 10).slice(0, 10), 'signal', 1);
      e.line(on(0, -0.5), at(2.15 + a * 0.2, 1.3, D - 0.3), 1.6, 'accent');
    });
    if (r.build >= 1) {
      const all = SKETCH.reduce((n, l) => n + lengthOf(l), 0);
      let left = clamp01(act / 0.8) * all;
      SKETCH.forEach((l, i) => { if (left > 0) eye.drawn(l.map((p) => onBoard(at, p)), left / lengthOf(l), 3.2 * r.px, i === 5 ? 'signal' : 'ink'); left -= lengthOf(l); });
    }
    me();
    gather(eye, r.build, Math.round(r.count * 0.5), r.size, (i) => r.dot(i + 400), (e) => {
      // Small chairs, their backs to us, and one low table.
      for (const u of [-2.3, -1.35, -0.4]) {
        const p = (a: number, b: number, c: number) => at(u + a, b, 0.95 + c);
        for (const [a, c] of [[-0.19, 0.3], [0.19, 0.3], [-0.19, -0.05], [0.19, -0.05]] as const) e.line(p(a, 0, c), p(a, c < 0 ? 0.74 : 0.36, c), 2.4, 'accent');
        const seat = [p(-0.21, 0.36, -0.06), p(0.21, 0.36, -0.06), p(0.21, 0.36, 0.33), p(-0.21, 0.36, 0.33)], rest = [p(-0.21, 0.5, -0.06), p(0.21, 0.5, -0.06), p(0.21, 0.74, -0.06), p(-0.21, 0.74, -0.06)];
        for (const f of [seat, rest]) { e.face(f, 'surface', 1); loop(e, f, 2); }
      }
    });
  },
  // BUILD IN PUBLIC. An open notebook; its pages go out of the window.
  (r, me) => {
    const { eye, at, act } = r;
    gather(eye, r.build, r.count, r.size, r.dot, (e) => {
      table(e, at, 1.05, 1.4, 2.7, 0.8, 1.2);
      const p = (a: number, b: number, c: number) => at(1.05 + a, 0.8 + b, 1.4 + c);
      // Two thick halves, each bowed, tilted towards us.
      for (const s of [-1, 1]) {
        const bow = Array.from({ length: 9 }, (_, i): P2 => [s * (i / 8) * 1.12, 0.12 + Math.sin((i / 8) * Math.PI) * 0.09 + (1 - i / 8) * 0.02]);
        const lo = bow.map(([a, b]) => p(a, b, -0.46)), hi = bow.map(([a, b]) => p(a, b + 0.62, 0.42));
        for (let i = 1; i < 9; i++) e.face([lo[i - 1]!, lo[i]!, hi[i]!, hi[i - 1]!], 'paper', 1);
        for (let k = 0; k < 4; k++) e.path(bow.map(([a, b]) => p(a, b - k * 0.03, -0.46)), 1.4, 'accent');
        e.path([lo[8]!, hi[8]!], 2.4, 'accent');
        e.path(hi, 2.4, 'accent');
        for (let k = 1; k < 7; k++) { const t = k / 8, q = bow.slice(1, k % 3 === 0 ? 6 : 8).map(([a, b]) => p(a, b + 0.62 * t, -0.46 + 0.88 * t)); e.path(q, k === 6 ? 2.6 : 1.5, k === 6 ? 'ink' : 'accent', 0.85); }
      }
      e.line(p(0, 0.14, -0.46), p(0, 0.76, 0.42), 2.4, 'accent');
      // The window's casement, swung out.
      const w = [at(-3.24, 0.98, 0.1), at(-3.24, 2.42, 0.1), at(-3.86, 2.42, 0.55), at(-3.86, 0.98, 0.55)];
      loop(e, w, 2.4);
      e.line(at(-3.24, 1.7, 0.1), at(-3.86, 1.7, 0.55), 1.4, 'accent');
    });
    me();
    for (let i = 0; i < PAGES; i++) {
      const s = clamp01(act * 1.5 - i * 0.1);
      if (s > 0) page(eye, flight(at, (i / PAGES + act * 0.55 + r.life * 0.045) % 1), r.life * 1.4 + i * 2 + act * 5, 0.42, range(s, 0, 0.2));
    }
  },
  // PRODUCT THINKING. First I listen. Only then does something take shape between us.
  (r, me) => {
    const { eye, at, act } = r, say = range(act, 0, 0.55), made = range(act, 0.42, 0.95);
    lamp(r, 0, 1.7, 0.6);
    gather(eye, r.build, r.count, r.size, r.dot, (e) => {
      for (const [u, s] of [[-1.62, 1], [1.62, -1]] as const) {
        const p = (a: number, b: number, c: number) => at(u + a * s, b, 1.2 + c);
        for (const [a, c] of [[-0.22, 0.24], [0.2, 0.24], [-0.22, -0.2], [0.2, -0.2]] as const) e.line(p(a, 0, c), p(a, 0.42, c), 2.4, 'accent', c > 0 ? 0.6 : 1);
        const seat = [p(-0.24, 0.43, -0.22), p(0.24, 0.43, -0.22), p(0.24, 0.43, 0.26), p(-0.24, 0.43, 0.26)], back = [p(-0.24, 0.43, -0.22), p(-0.3, 1.0, -0.22), p(-0.3, 1.0, 0.26), p(-0.24, 0.43, 0.26)];
        for (const f of [back, seat]) { e.face(f, 'surface', 1); loop(e, f, 2.2); }
      }
      table(e, at, 0, 1.25, 1.5, 0.74, 0.8);
    });
    const other = range(r.build, 0.5, 0.95);
    if (other > 0) person(eye, at(1.5, 0, 1.2), { ...SIT, arms: [[0.4, 1.2], [0.75 + Math.sin(act * 14 + r.life * 1.6) * 0.16, 1.85 + Math.sin(act * 14 + r.life * 1.6) * 0.22]] }, { who: CAST[1], face: -1, look: (h) => OUTLINED(h, 'ink'), alpha: other, tall: 1.68 });
    // What they say, one square after another, gathers over the table and becomes it.
    const mouth = eye.spot(at(1.18, 1.17, 1.2))!, k = r.size;
    const screen = (e: Eye) => {
      const p = (a: number, b: number) => at(a, 0.86 + b, 1.15), card = (a: number, b: number, c: number, d: number, w: number, ink: Ink = 'signal') => loop(e, [p(a, b), p(c, b), p(c, d), p(a, d)], w, ink);
      e.path([p(-0.24, -0.1), p(0.24, -0.1)], 4, 'signal');
      e.line(p(0, -0.1), p(0, 0.05), 4, 'signal');
      e.face([p(-0.66, 0.04), p(0.66, 0.04), p(0.66, 1.02), p(-0.66, 1.02)], 'surface', 1);
      card(-0.66, 0.04, 0.66, 1.02, 3.2);
      e.line(p(-0.66, 0.87), p(0.66, 0.87), 2, 'signal');
      e.face([p(-0.54, 0.4), p(0.06, 0.4), p(0.06, 0.76), p(-0.54, 0.76)], 'signal', 0.35);
      card(-0.54, 0.4, 0.06, 0.76, 2);
      for (const b of [0.72, 0.6, 0.48]) e.line(p(0.18, b), p(b === 0.6 ? 0.4 : 0.54, b), 2.4, 'signal');
      e.face([p(-0.54, 0.15), p(-0.1, 0.15), p(-0.1, 0.28), p(-0.54, 0.28)], 'signal', 1);
    };
    if (say > 0 && r.build >= 1) gather(eye, made, 130, k * 0.95, (i) => {
      const u = range(say * 1.2 - (i / 130) * 0.9, 0, 0.3);
      if (u <= 0) return null;
      const c = eye.spot(at((hash(i) - 0.5) * 1.1, 1.05 + hash(i + 50) * 0.9, 1.15))!, s = smooth(u);
      return [lerp(mouth[0], c[0], s), lerp(mouth[1], c[1], s) - Math.sin(u * Math.PI) * k * 9];
    }, screen, 'signal');
    me();
  },
];

const PAGES = 7;
/** Out of the notebook, past my hand, through the window and away. `t` 0–1. */
function flight(at: At, t: number): P3 {
  const path: P3[] = [at(0.7, 1.5, 1.4), at(-0.6, 2.1, 1.2), at(-1.9, 2.05, 1), at(-3.1, 1.9, 0.4), at(-3.95, 3.1, -0.2), at(-4.5, 5.6, -0.8)];
  const f = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), n = f - i, q = (k: number) => path[Math.max(0, Math.min(path.length - 1, k))]!;
  return [0, 1, 2].map((j) => { const [a, b, c, d] = [q(i - 1)[j]!, q(i)[j]!, q(i + 1)[j]!, q(i + 2)[j]!]; return 0.5 * (2 * b + (c - a) * n + (2 * a - 5 * b + 4 * c - d) * n * n + (3 * b - a - 3 * c + d) * n * n * n); }) as unknown as P3;
}
/** A sheet of paper in the air, with something written on it. */
export function page(eye: Eye, [x, y, z]: P3, turn: number, size: number, alpha: number) {
  const a = Math.sin(turn) * 0.5, b = Math.cos(turn * 0.7) * 0.8, C = Math.cos(a), S = Math.sin(a);
  const on = (u: number, v: number): P3 => { const X = u * size * Math.cos(b), Y = v * size * 1.3, bend = Math.sin((u + 0.5) * Math.PI) * 0.09 * size; return [x + X * C - Y * S, y + X * S + Y * C + bend, z + u * size * Math.sin(b)]; };
  const n = 6, across = (v: number, from = -0.5, to = 0.5) => Array.from({ length: n + 1 }, (_, i) => on(lerp(from, to, i / n), v)), lo = across(-0.5), hi = across(0.5);
  for (let i = 0; i < n; i++) eye.face([lo[i]!, lo[i + 1]!, hi[i + 1]!, hi[i]!], 'surface', alpha);
  loop(eye, [...lo, ...hi.reverse()], 2, 'accent', alpha);
  for (const v of [0.32, 0.16, 0.04, -0.08, -0.2, -0.32]) eye.path(across(v, -0.34, v > 0.3 ? 0.06 : v < -0.3 ? 0.12 : 0.34), v > 0.3 ? 2.6 : 1.4, v > 0.3 ? 'ink' : 'accent', alpha * 0.8);
}

/** One room as a box we look into. Its inside covers whatever the rooms around it spill. */
function shell(eye: Eye, x0: number, x1: number, y0: number) {
  const y1 = y0 + H, [ex, ey] = eye.at, f = (p: P3[], ink: Ink, a: number) => { eye.face(p, 'surface', 1); if (a) eye.face(p, ink, a); };
  const c = (x: number, y: number, z: number): P3 => [x, y, z];
  f([c(x0, y0, D), c(x1, y0, D), c(x1, y1, D), c(x0, y1, D)], 'accent', 0);
  if (ey > y0) f([c(x0, y0, 0), c(x1, y0, 0), c(x1, y0, D), c(x0, y0, D)], 'accent', 0.13);
  if (ey < y1) f([c(x0, y1, 0), c(x1, y1, 0), c(x1, y1, D), c(x0, y1, D)], 'accent', 0.05);
  if (ex > x0) f([c(x0, y0, 0), c(x0, y1, 0), c(x0, y1, D), c(x0, y0, D)], 'accent', 0.08);
  if (ex < x1) f([c(x1, y0, 0), c(x1, y1, 0), c(x1, y1, D), c(x1, y0, D)], 'accent', 0.08);
  loop(eye, [c(x0, y0, D), c(x1, y0, D), c(x1, y1, D), c(x0, y1, D)], 1.3, 'accent', 0.6);
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]] as const) if ((y === y0 ? ey > y0 : ey < y1) || (x === x0 ? ex > x0 : ex < x1)) eye.line([x, y, 0], [x, y, D], 1.3, 'accent', 0.6);
}
const UP = { out: 0.95, near: 1.45, far: 2.6 } as const;
/** One floor of stairs: out to the landing half-way up, and back. */
function stairs(eye: Eye, x: number, y: number) {
  const N = 8, half = F / 2;
  const flight = (z: number, y0: number, dir: 1 | -1) => {
    const w = 0.42, step = (UP.out * 2) / N, at = (i: number) => x + dir * (-UP.out + i * step), top: P3[] = [];
    for (let i = 0; i < N; i++) {
      const a = y0 + ((i + 1) * half) / N;
      eye.face([[at(i), a, z - w], [at(i + 1), a, z - w], [at(i + 1), a - half / N - 0.12, z - w], [at(i), a - half / N - 0.12, z - w]], 'surface', 1);
      top.push([at(i), a - half / N, z - w], [at(i), a, z - w]);
    }
    top.push([at(N), y0 + half, z - w]);
    eye.path(top, 2, 'accent');
    eye.line([at(0), y0 - 0.12, z - w], [at(N), y0 + half - 0.12 - half / N, z - w], 1.4, 'accent', 0.8);
    eye.line([at(0) + dir * 0.1, y0 + 0.95, z - w], [at(N), y0 + half + 0.9, z - w], 2, 'accent', 0.9);
    for (let i = 1; i <= N; i += 2) eye.line([at(i), y0 + (i * half) / N, z - w], [at(i), y0 + (i * half) / N + 0.92, z - w], 1, 'accent', 0.7);
  };
  flight(UP.far, y + half, -1);
  block(eye, x + UP.out + 0.15, y + half - 0.12, (UP.near + UP.far) / 2, 0.3, 0.12, 2, 1, 'accent', 1.6);
  flight(UP.near, y, 1);
}

/** What the cut goes through is solid. */
function cut(eye: Eye, p: Plan, window: number, alpha: number) {
  const f = (x0: number, x1: number, y0: number, y1: number) => eye.face([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], 'accent', alpha);
  f(p.left - 0.3, p.right + 0.3, -0.3, 0);
  for (let i = 1; i < p.floors; i++) f(p.left + WALL, p.right - WALL, i * F - (F - H), i * F);
  f(p.left, p.right, p.top - (F - H), p.top);
  for (const x of [p.left, p.right - WALL]) {
    // The open window of the fifth room.
    if (x === p.left) { f(x, x + WALL, 0, window + 0.98); f(x, x + WALL, window + 2.42, p.top + 0.35); } else f(x, x + WALL, 0, p.top + 0.35);
  }
  for (const x of p.core ? [p.core - CORE / 2 - WALL] : [-CORE / 2 - WALL, CORE / 2]) for (let i = 0; i < p.floors; i++) f(x, x + WALL, i * F + 2.35, i * F + H);
}

// ---------- me ----------
interface Me { p: P3; body: Body; face: 1 | -1 }
/** Outside: I pull the badge open, step back to watch, and go in. */
function outside(s: HouseState, eye: Eye, narrow: boolean): Me {
  const { y } = s, off = narrow ? -2.6 : -4.2, edge = -DOOR.w / 2;
  if (y < 0.2) {
    // One hand on its edge, leaning back as it comes.
    const p: P3 = [edge - 0.42 - range(y, 0.08, 0.2) * 0.1, 0, -0.75 - range(y, 0.08, 0.2) * 0.35], feet = eye.spot(p)!, h = (TALL * eye.focal) / feet[2], q = eye.spot(badge(s.open)(0, 0.4))!;
    return { p, face: 1, body: { ...BACK, legs: [[-0.12, -0.08], [0.1, 0.06]], lean: -0.06 * range(y, 0.08, 0.2), hands: [null, [(q[0] - feet[0]) / h + 0.015, (feet[1] - q[1]) / h]] } };
  }
  if (y < 0.92) {
    const t = range(y, 0.2, 0.38), x = lerp(edge - 0.52, edge + off + 0.6, t);
    return { p: [x, 0, lerp(-1.1, -1.4, t)], face: t < 1 ? -1 : 1, body: t < 1 ? walking(x * 3.7) : blend(ATTEND, LOOK_UP, range(y, 0.38, 0.5)) };
  }
  const t = range(y, 0.92, 1.08), x = lerp(edge + off + 0.6, 0, t), into = range(y, 1.08, 1.2);
  return { p: [x, 0, lerp(-1.4, 0.8, into)], face: 1, body: t < 1 ? walking(x * 3.7) : stepping(y * 70, true) };
}
function indoors(p: Plan, s: HouseState, spots: (i: number) => { p: P3; face: 1 | -1 }): Me & { from: number; t: number } {
  const i = AT.reduce((n, at, k) => (s.y > at - GO ? k : n), 0);
  const t = range(s.y, i ? AT[i]! - GO : 1.2, AT[i]!), b = spots(i);
  const still = { p: b.p, body: WORK, face: b.face, from: i, t: 1 };
  if (t >= 1) return still;
  const a: P3 = i ? spots(i - 1).p : [0, 0, 0.8], up = i > 0 && p.rooms[i]!.y !== p.rooms[i - 1]!.y;
  const path: { q: P3; climb?: boolean }[] = [{ q: a }];
  if (up) {
    const y = p.rooms[i - 1]!.y, x = p.core;
    path.push({ q: [x - UP.out, y, UP.near - 0.5] }, { q: [x + UP.out, y + F / 2, UP.near - 0.5], climb: true }, { q: [x + UP.out, y + F / 2, UP.far - 0.5] }, { q: [x - UP.out, y + F, UP.far - 0.5], climb: true });
  }
  path.push({ q: b.p });
  const l = path.slice(1).map(({ q }, k) => Math.hypot(q[0] - path[k]!.q[0], q[1] - path[k]!.q[1], (q[2] - path[k]!.q[2]) * 0.5));
  let left = l.reduce((m, n) => m + n, 0) * t, k = 0;
  while (k < l.length - 1 && left > l[k]!) left -= l[k++]!;
  const u = path[k]!.q, v = path[k + 1]!, f = left / (l[k]! || 1), at: P3 = [lerp(u[0], v.q[0], f), lerp(u[1], v.q[1], f), lerp(u[2], v.q[2], f)];
  const face = v.q[0] < u[0] ? -1 : 1;
  return { p: at, face, body: v.climb ? climbing(left * 3.2) : walking(left * 3.7), from: i, t };
}

/**
 * The scene. `life` is time in seconds, for what goes on moving by itself in a
 * finished room; 0 where nothing may move.
 */
export function drawHouse(pen: Pen, st: Stage, s: HouseState, life: number) {
  const p = PLANS[st.narrow ? 'tall' : 'wide'], eye = eyeFor(pen, st, s.view), { x: ox, y: oy, w, h, narrow } = st;
  const m = eye.focal / -eye.at[2], ground = 1 - range(s.back, 0, 0.6);

  // ---- the ground, and the last of the road
  const horizon = eye.spot([0, eye.at[1], 1e4])![1], far = range(s.wall, 1, 0.3);
  if (far > 0 && horizon < oy + h) pen.line(ox, horizon, ox + w, horizon, 1, 'accent', 0.4 * far);
  if (ground > 0) {
    for (let i = 0; i < (narrow ? 90 : 240); i++) {
      const z = -14 + hash(i * 3.7) * 60, q = eye.spot([(hash(i * 9.1) - 0.5) * (30 + Math.max(0, z) * 2), 0, z]);
      if (q && (z < 0 || far > 0)) square(pen, q[0], q[1], Math.max(1.2, Math.min(4.5, 40 / q[2])), 'accent', 0.6 * ground * (z < 0 ? 1 : far) * range(q[2], 1, 4));
    }
  }
  for (const x of [-1.15, 1.15]) eye.line([x, 0, -60], [x, 0, 0], 3, 'accent', 1);
  for (let z = -30; z < -1; z += 2) eye.face([[-0.05, 0, z], [0.05, 0, z], [0.05, 0, z + 1.1], [-0.05, 0, z + 1.1]], 'signal', 1);

  // ---- inside
  const inside = s.sharp > 0;
  const room = (i: number): Room => {
    const { x, y } = p.rooms[i]!, at: At = (u, v, d) => [x + u, y + v, d];
    // Lying about until they are needed: a drift of squares on the floor.
    const dot = (n: number): P2 | null => {
      const q = eye.spot(at((hash(n * 1.3 + i * 31) - 0.5) * 5.6, 0.04 + hash(n * 2.9 + i) ** 3 * 0.55, 0.4 + hash(n * 4.1 + i * 7) * 2.7));
      return q && [q[0], q[1]];
    };
    const build = s.build[i]!;
    return { eye, at, act: s.act[i]!, life: s.act[i]! > 0 ? life : 0, build, dot, size: Math.max(1.4, m * 0.052), px: m / 140, count: build > 0 && build < 1 ? (narrow ? 180 : 400) : narrow ? 60 : 130 };
  };
  const place = (i: number, r = room(i)) => ({ p: r.at(SPOTS[i]!.u, 0, SPOTS[i]!.d), face: SPOTS[i]!.face });
  if (inside) {
    const me = s.y >= 1.2 ? indoors(p, s, (i) => place(i)) : null;
    const cells = [
      ...p.rooms.map((r, i) => ({ x: r.x, y: r.y, i })),
      ...Array.from({ length: p.floors }, (_, f) => ({ x: p.core, y: f * F, i: -1 - f })),
    ].sort((a, b) => Math.hypot(b.x - eye.at[0], (b.y + H / 2 - eye.at[1]) * 3) - Math.hypot(a.x - eye.at[0], (a.y + H / 2 - eye.at[1]) * 3));
    for (const c of cells) {
      const half = c.i < 0 ? CORE / 2 : RW / 2, a = eye.spot([c.x - half, c.y, 0])!, b = eye.spot([c.x + half, c.y + H, 0])!;
      if (b[0] < ox - 20 || a[0] > ox + w + 20 || a[1] < oy - 20 || b[1] > oy + h + 20) continue;
      shell(eye, c.x - half, c.x + half, c.y);
      if (c.i < 0) {
        if (-c.i < p.floors) stairs(eye, c.x, c.y);
        continue;
      }
      const r = room(c.i), spot = SPOTS[c.i]!, act = () => person(eye, place(c.i, r).p, (to) => spot.body(r, to), { face: spot.face });
      ROOMS[c.i]!(r, () => {
        if (!me) return;
        if (me.t >= 1 && me.from === c.i) act();
        // Where I have been, somebody goes on with it; in the end every one of them is me.
        else if (s.act[c.i]! >= 1) {
          const gold = range(s.back * 1.6 - c.i * 0.12, 0, 0.25);
          if (gold < 1) person(eye, place(c.i, r).p, (to) => spot.body(r, to), { face: spot.face, look: (n) => OUTLINED(n) });
          if (gold > 0) person(eye, place(c.i, r).p, (to) => spot.body(r, to), { face: spot.face, alpha: gold });
        }
      });
    }
    if (me && me.t < 1) person(eye, me.p, me.body, { face: me.face });
    cut(eye, p, p.rooms[4]!.y, 1);
  }

  // ---- the front
  if (s.wall < 1) {
    const off = smooth(s.wall) * (p.right - p.left) * (narrow ? 1.6 : 1.5);
    const mine = outside(s, eye, narrow), gone = s.y >= 1.2;
    if (s.sharp > 0) {
      if (!gone && s.y >= 1.08) person(eye, mine.p, mine.body, { face: mine.face });
      drawFront(eye, p, s.sharp, off);
    }
    if (s.open > 0 && s.sharp < 1) {
      // Behind the badge: squares, packed tight.
      const frame: P3[] = [[-DOOR.w / 2, 0, 0], [DOOR.w / 2, 0, 0], [DOOR.w / 2, DOOR.h, 0], [-DOOR.w / 2, DOOR.h, 0]], full = 1 - range(s.pour, 0.75, 1);
      if (full > 0) {
        eye.face(frame, 'accent', 0.22 * full);
        for (let i = 0; i < 9; i++) for (let j = 0; j < 12; j++) { const n = i * 12 + j, q = eye.spot([(i - 4) * 0.243, 0.13 + j * 0.254, 0.05])!; square(pen, q[0], q[1], 0.215 * m * (0.9 + 0.1 * Math.sin(n + s.y * 90)), hash(n * 7.7) > 0.93 ? 'signal' : 'accent', full * (0.45 + hash(n + Math.floor(s.pour * 24)) * 0.55)); }
      }
      loop(eye, frame, 3);
    }
    drawBricks(eye, p, s.pour, s.sharp);
    drawBadge(eye, s, off, narrow);
    if (s.y < 1.08) person(eye, mine.p, mine.body, { face: mine.face });
  }
}

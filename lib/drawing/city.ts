import { lerp, range, settle, smooth } from '../motion';
import { blend, CAST, EASY, figure, GOLD, OUTLINED, POINT_UP, showing, STAND } from './figure';
import { GROWTH } from './forms';
import { hash } from './heroForms';
import { gather } from './house';
import { block, Eye, square, stroke, type Ink, type P2, type P3, type Pen, type Stage } from './pen';
import { DISC, discAt } from './rig';
import { landmark } from './road';
import { drawStand } from './stand';

/**
 * Contact. Everything on the way here, as one city: the layered system, the
 * lock and the bridge from the opening, a tower for each project, the podiums,
 * the landmarks of the road and the building with six rooms. In the light
 * theme it is morning, in the dark one night, with the windows lit. In front
 * is one plot with nothing on it yet, and me beside it. Building starts when
 * the visitor is on one of the links.
 *
 * World units are metres: x across, y up, z ahead; the viewer is at z 0.
 */
export const CITY_RUN = 1.04;
export const CITY_REST = 0.9;

export function cityAt(y: number) {
  return {
    y,
    /** Out of the dark theatre: only seen in the light theme. */
    dark: 1 - smooth(range(y, 0.14, 0.42)),
    /** How far the whole city has risen; every building has its own share of it. */
    rise: range(y, 0.22, 0.78),
    /** The circle of light on me, going up to be the sun or the moon. */
    sun: smooth(range(y, 0.14, 0.36)),
    lights: range(y, 0.46, 0.88),
    /** The two banks, drawn outwards from the middle. */
    water: smooth(range(y, 0.2, 0.4)),
    words: range(y, 0.36, 0.46),
    plot: range(y, 0.6, 0.78),
  };
}
type CityState = ReturnType<typeof cityAt>;

/** What the visitor is doing: on a link, the plot starts to build. */
export const plot = { wanted: false, t: 0 };
const buildFor = (dt: number) => (plot.t = Math.max(0, Math.min(1, plot.t + (plot.wanted ? dt / 1.3 : -dt / 0.8))));

interface Site { x: number; z: number; s: number; h: number; draw: Draw }
type Draw = (e: Eye, c: { night: boolean; lit: number; life: number }) => void;

// ---------- parts of buildings ----------
/** A box standing at x with its front at z, the side we see a little darker. */
function solid(e: Eye, x: number, y: number, z: number, w: number, h: number, d: number, width = 2) {
  block(e, x, y, z + d / 2, w, h, d, 1, 'accent', width);
  const s = e.at[0] > x ? 1 : -1, X = x + (s * w) / 2;
  if (Math.abs(e.at[0] - x) > w / 2) e.face([[X, y, z], [X, y, z + d], [X, y + h, z + d], [X, y + h, z]], 'accent', 0.16);
  e.face([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], 'accent', 0.04);
}
/** Rows of windows; at night most of them are lit, coming on one by one. */
function windows(e: Eye, { night, lit, life }: { night: boolean; lit: number; life: number }, x0: number, x1: number, y0: number, y1: number, z: number, nx: number, ny: number, seed: number) {
  const w = (x1 - x0) / nx, h = (y1 - y0) / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const n = hash(seed + i * 7.3 + j * 3.1), on = night && n < 0.62 && hash(n * 97 + seed) < lit && hash(n * 31 + Math.floor(life / 5 + n * 9)) > 0.06;
    const x = x0 + (i + 0.5) * w, y = y0 + (j + 0.5) * h, a = w * 0.29, b = h * 0.3;
    e.face([[x - a, y - b, z], [x + a, y - b, z], [x + a, y + b, z], [x - a, y + b, z]], on ? 'signal' : 'accent', on ? 0.6 + n * 0.6 : night ? 0.16 : 0.3);
  }
}
const arc = (x: number, y: number, r: number, a0: number, a1: number, z: number, n = 24): P3[] => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; });
function dashed(e: Eye, points: P3[], width: number, ink: Ink, alpha: number, on = 0.55, off = 0.4) {
  points.slice(1).forEach((b, i) => {
    const a = points[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), at = (d: number): P3 => [lerp(a[0], b[0], d / l), lerp(a[1], b[1], d / l), lerp(a[2], b[2], d / l)];
    for (let d = 0; d < l; d += on + off) e.line(at(d), at(Math.min(l, d + on)), width, ink, alpha);
  });
}

// ---------- the opening: software, security, and the bridge in About ----------
const layers: Draw = (e, c) => {
  for (let i = 0; i < 6; i++) {
    const w = 10 - i * 0.55, y = i * 4.3;
    if (i) for (const x of [-w / 2 + 0.8, 0, w / 2 - 0.8]) for (const z of [3.4, 0.7]) e.line([x, y - 2.3, z], [x, y, z], 2.4, 'accent', z > 1 ? 0.6 : 1);
    solid(e, 0, y, 0, w, 2, 4.4, 2.2);
    windows(e, c, -w / 2 + 0.4, w / 2 - 0.4, y + 0.35, y + 1.65, 0, 9, 1, i * 11 + 3);
  }
  // One thing goes through all of it.
  e.path([[0, 27, 0.7], [0, 23.4, 0.7]], 3, 'signal');
  e.path(arc(0, 27.6, 0.5, 0, 1, 0.7, 12), 2.6, 'signal');
};
const lock: Draw = (e, c) => {
  const Y = 7.6, R = 3, r = 1.95, top = Y + 2;
  for (const z of [2.8, 1.4]) {
    const out: P3[] = [[R, Y, z], ...arc(0, top, R, 0, 0.5, z), [-R, Y, z]], inn: P3[] = [[r, Y, z], ...arc(0, top, r, 0, 0.5, z), [-r, Y, z]];
    out.slice(1).forEach((q, i) => e.face([out[i]!, q, inn[i + 1]!, inn[i]!], 'surface', 1));
    if (z < 2) out.slice(1).forEach((q, i) => e.face([out[i]!, q, inn[i + 1]!, inn[i]!], 'accent', 0.1));
    e.path(out, 2.4, 'accent');
    e.path(inn, 2.4, 'accent');
  }
  solid(e, 0, 0, 0, 9, Y, 4.2, 2.4);
  for (const s of [-1, 1]) windows(e, c, s < 0 ? -4 : 2, s < 0 ? -2 : 4, 0.8, 6.8, 0, 2, 5, s * 5 + 40);
  const hole = arc(0, 4.5, 0.95, 0, 1, -0.02, 20);
  e.face(hole.slice(0, 20), 'signal', 1);
  e.face([[-0.42, 4, -0.02], [0.42, 4, -0.02], [0.75, 1.7, -0.02], [-0.75, 1.7, -0.02]], 'signal', 1);
};
const bridge: Draw = (e, { night, lit }) => {
  const L = 62, T = [-17, 17], H = 21, deck = 6;
  for (const z of [3, 0]) {
    const cable = (x: number) => { const near = Math.abs(x) < 17 ? (x / 17) ** 2 : Math.max(0, 1 - (Math.abs(x) - 17) / 20) ** 2; return deck + 1 + near * (H - deck - 1.6); };
    for (const y of [deck, deck - 0.9]) e.line([-L, y, z], [L * 0.7, y, z], 2, 'accent', 1);
    e.path(Array.from({ length: 75 }, (_, i): P3 => { const x = -37 + i; return [x, cable(x), z]; }), 2.4, 'accent', 1);
    for (let x = -35; x <= 35; x += 2) e.line([x, deck, z], [x, cable(x), z], 1, 'accent', 0.7);
    if (night) for (let x = -35; x <= 35; x += 4) if (hash(x) < lit) { const q = e.spot([x, cable(x), z]); if (q) square(e.pen, q[0], q[1], 3.4, 'signal', 1); }
  }
  for (const x of T) for (const dx of [-0.8, 0.8]) solid(e, x + dx * 1.4, 0, 0.6, 0.9, H, 1.4, 2);
  for (const x of T) for (const y of [11, 16, H - 0.8]) e.line([x - 1.6, y, 0.6], [x + 1.6, y, 0.6], 3, 'accent', 1);
};

// ---------- the six projects ----------
/** Pension Pathfinder: savings that grow. */
const growth: Draw = (e, c) => {
  const top = Math.max(...GROWTH), bars = [2, 6, 9, 12, 14, 16, 18].map((k, i) => 3 + (GROWTH[k]! / top) * 21 + i * 0.4);
  bars.forEach((h, i) => { solid(e, i * 2.3 - 7, 0, 0, 1.9, h, 3); windows(e, c, i * 2.3 - 7.7, i * 2.3 - 6.3, 0.6, h - 0.6, 0, 2, Math.round(h / 1.3), i * 5 + 70); });
  e.path(bars.map((h, i): P3 => [i * 2.3 - 7, h + 1.4, 0]), 3.4, 'signal');
};
/** RBI HaRBInger: a voice, and what it says. */
const voice: Draw = (e) => {
  const W = 8, H = 22;
  solid(e, 0, 0, 0, W, H, 4);
  const cap = [...arc(0, H, W / 2, 0, 0.5, 0)];
  e.face(cap, 'surface', 1);
  e.path(cap, 2, 'accent');
  for (let i = 1; i < 5; i++) { const y = H + i * 0.8, x = Math.sqrt(Math.max(0, 16 - (i * 0.8) ** 2)); e.line([-x, y, 0], [x, y, 0], 1.3, 'accent', 0.8); }
  for (let i = 0; i < 26; i++) { const l = (0.25 + 0.75 * Math.abs(Math.sin(i * 0.9) * Math.sin(i * 0.23 + 0.4))) * 3.1; e.line([-l, 1.4 + i * 0.76, 0], [l, 1.4 + i * 0.76, 0], 3, i % 9 === 4 ? 'signal' : 'accent', 0.9); }
};
/** YellowSense: confidential, so it is blacked out. */
const redacted: Draw = (e) => {
  solid(e, 0, 0, 0, 8.4, 25, 4);
  for (let i = 0; i < 13; i++) { const a = 0.2 + hash(i + 3) * 0.6, y = 1.2 + i * 1.8; for (const [l, r] of [[-3.6, lerp(-3.6, 3.6, a) - 0.2], [lerp(-3.6, 3.6, a) + 0.2, 3.6]] as const) e.face([[l, y, 0], [r, y, 0], [r, y + 1.05, 0], [l, y + 1.05, 0]], 'accent', 0.85); }
};
/** GTM Signal: a mast that hears three signals. */
const mast: Draw = (e, { life }) => {
  const H = 24, half = (y: number) => lerp(2.6, 0.25, y / H), rows = 9;
  for (const s of [-1, 1]) e.line([s * half(0), 0, 0], [s * half(H), H, 0], 2.4, 'accent');
  for (let i = 0; i < rows; i++) { const a = (i / rows) * H, b = ((i + 1) / rows) * H; e.line([-half(a), a, 0], [half(b), b, 0], 1.3, 'accent', 0.9); e.line([half(a), a, 0], [-half(b), b, 0], 1.3, 'accent', 0.9); e.line([-half(b), b, 0], [half(b), b, 0], 1.6, 'accent'); }
  for (let i = 0; i < 3; i++) for (const s of [0, 0.5]) e.path(arc(0, H, 1.7 + i * 1.5, s - 0.09, s + 0.09, 0, 8), 2.8, 'signal', life ? 0.35 + 0.65 * Math.max(0, Math.sin(life * 2 - i * 0.9)) : 1);
};
/** SecureShareVault. */
const vault: Draw = (e, c) => {
  solid(e, 0, 0, 0, 11, 13, 5, 2.2);
  windows(e, c, -5, 5, 11.2, 12.5, 0, 9, 1, 88);
  for (const [r, w] of [[4.3, 2.8], [3.7, 1.4], [1.3, 2.4]] as const) e.path(arc(0, 5.6, r, 0, 1, 0, 36), w, 'accent');
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; e.line([Math.cos(a) * 3.7, 5.6 + Math.sin(a) * 3.7, 0], [Math.cos(a) * 4.3, 5.6 + Math.sin(a) * 4.3, 0], 2, 'accent'); }
  for (let i = 0; i < 3; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; e.line([-Math.cos(a) * 2.4, 5.6 - Math.sin(a) * 2.4, 0], [Math.cos(a) * 2.4, 5.6 + Math.sin(a) * 2.4, 0], 3.2, 'signal'); }
};
/** Project Mactus: in development, so dashed. */
const drafted: Draw = (e) => {
  const w = 3.4, H = 17;
  e.face([[-w, 0, 0], [w, 0, 0], [w, H, 0], [-w, H, 0]], 'surface', 1);
  dashed(e, [[-w, 0, 0], [-w, H, 0], [w, H, 0], [w, 0, 0]], 2.4, 'accent', 1, 0.9, 0.6);
  for (const y of [5.6, 11.2]) dashed(e, [[-w, y, 0], [w, y, 0]], 1.8, 'accent', 0.9, 0.7, 0.5);
  for (const y of [2.8, 8.4, 14]) dashed(e, arc(0, y, 1.5, 0, 1, 0, 20), 1.8, 'accent', 0.9, 0.5, 0.35);
};

// ---------- what I have done, and the building with six rooms ----------
const podium: Draw = (e) => drawStand(e, 0, 1);
const road = (k: number): Draw => (e) => landmark(e, k);
const rooms: Draw = (e, { night, lit }) => {
  const RW = 5.6, F = 3.4, CORE = 2, W = RW * 2 + CORE;
  block(e, 0, 0, 2, W + 0.7, F * 3 + 0.5, 4, 1, 'accent', 2.6);
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, f = i >> 1, x = s * (CORE / 2 + RW / 2), y = f * F + 0.3, h = F - 0.45, z = -0.02, on = night && lit > 0.2 + i * 0.1;
    const box: P3[] = [[x - RW / 2 + 0.15, y, z], [x + RW / 2 - 0.15, y, z], [x + RW / 2 - 0.15, y + h, z], [x - RW / 2 + 0.15, y + h, z]];
    e.face(box, 'paper', 1);
    e.face(box, on ? 'signal' : 'accent', on ? 0.42 : 0.08);
    e.path([...box, box[0]!], 1.8, 'accent');
    const at = (u: number, v: number): P3 => [x + u, y + v, z], line = (p: [number, number][], w = 2, ink: Ink = 'accent') => e.path(p.map(([u, v]) => at(u, v)), w, ink);
    if (i === 0) { e.path(arc(x - 1.2, y + 1.7, 0.85, 0, 1, z), 2.2, 'accent'); line([[-1.2, 1.7], [-1.2, 2.3]], 2, 'ink'); line([[-1.2, 1.7], [-0.8, 1.5]], 2, 'ink'); line([[0.7, 0.9], [2.3, 0.9]], 2.4); line([[0.9, 0], [0.9, 0.9]]); line([[2.1, 0], [2.1, 0.9]]); }
    if (i === 1) for (const u of [-1.7, -0.3, 1.1]) { line([[u - 0.4, 0.25], [u + 0.4, 0.25], [u + 0.4, 1.1], [u - 0.4, 1.1], [u - 0.4, 0.25]]); line([[u - 0.3, 1.25], [u + 0.3, 1.25], [u + 0.3, 1.75], [u - 0.3, 1.75], [u - 0.3, 1.25]]); }
    if (i === 2) { for (let k = 1; k < 5; k++) line([[-2.5, k * 0.56], [1, k * 0.56]], 1.1); line([[-2.4, 0.4], [-1.6, 1.4], [-0.9, 0.8], [0, 2]], 3, 'signal'); }
    if (i === 3) { line([[-2.2, 0.95], [0.6, 0.95], [0.6, 2.5], [-2.2, 2.5], [-2.2, 0.95]], 2.4); line([[-1.8, 1.3], [-1.2, 2.1], [-0.6, 1.5], [0.1, 2.2]], 1.8, 'ink'); for (const u of [-1.6, -0.4]) line([[u - 0.25, 0], [u - 0.25, 0.7], [u - 0.25, 0.4], [u + 0.25, 0.4], [u + 0.25, 0]], 1.6); }
    if (i === 4) { line([[-1.4, 0.8], [-0.2, 1], [1, 0.8], [1, 1.9], [-0.2, 2.1], [-1.4, 1.9], [-1.4, 0.8]], 2.2); line([[-0.2, 1], [-0.2, 2.1]]); }
    if (i === 5) { line([[-0.5, 0.9], [0.5, 0.9], [0.5, 1.9], [-0.5, 1.9], [-0.5, 0.9]], 3, 'signal'); }
    (i === 5 ? [-1.5, 1.5] : [i === 1 ? 2.1 : 1.8]).forEach((u, k) => { const q = e.spot(at(u, 0)); if (q) { const tall = (1.7 * e.focal) / q[2]; figure(e.pen, q[0], q[1], tall, STAND, OUTLINED(tall), { who: CAST[(i + k) % 7]! }); } });
  }
  for (let f = 0; f < 3; f++) e.path(Array.from({ length: 13 }, (_, k): P3 => [-0.8 + Math.ceil(k / 2) * 0.26, f * F + 0.3 + Math.floor(k / 2) * 0.48, -0.02]), 1.6, 'accent');
};
/** Low houses far away, so the city does not just stop. */
const houses = (seed: number): Draw => (e, c) => {
  for (let i = 0; i < 7; i++) { const h = 2 + hash(seed + i) * 5, x = (i - 3) * 3.6; solid(e, x, 0, hash(seed + i * 3) * 3, 3.2, h, 3, 1.4); windows(e, c, x - 1.3, x + 1.3, 0.5, h - 0.4, hash(seed + i * 3) * 3, 3, Math.max(1, Math.round(h / 1.6)), seed + i); }
};

/** The far bank and the near one, the plot, and where everything stands. */
interface City { up: number; horizon: number; focal: number; bank: number; quay: number; plot: { x: number; z: number; w: number; d: number }; me: P2; sites: Site[] }
const site = (draw: Draw, x: number, z: number, s = 1, h = 28): Site => ({ draw, x, z, s, h: h * s });

const WIDE: City = {
  up: 5, horizon: 0.44, focal: 0.8, bank: 44, quay: 21, plot: { x: 0, z: 14, w: 8, d: 4.8 }, me: [-5.2, 14.5],
  sites: [
    site(bridge, 0, 104, 1.12, 22), site(houses(1), -34, 112, 1, 8), site(houses(9), 38, 110, 1, 8), site(houses(15), 2, 124, 1, 8), site(houses(5), 72, 100, 1.1, 8), site(houses(22), -74, 100, 1.1, 8),
    site(voice, -46, 62, 1, 27), site(growth, 50, 66, 1.1, 26), site(mast, 19.8, 66, 0.62, 26), site(drafted, -19.6, 60, 0.9, 17.5),
    site(layers, -31, 54, 0.98, 29), site(redacted, 39.5, 57, 0.98, 25),
    site(road(0), -41.5, 47, 1.35, 5.2), site(lock, -21, 49, 0.92, 13), site(vault, -10.6, 51, 0.76, 13.5), site(podium, -4.6, 46, 1.1, 3), site(road(1), 3.4, 46, 0.95, 4.6),
    site(road(3), 12.2, 47, 1.05, 5), site(rooms, 24.6, 49, 1, 11), site(road(2), 36.8, 47, 1.45, 5.2),
  ],
};
/** Phones: a smaller town, closer by. */
const TALL: City = {
  up: 5, horizon: 0.5, focal: 0.45, bank: 44, quay: 15.4, plot: { x: 0.5, z: 10, w: 5, d: 3.6 }, me: [-3.1, 10.4],
  sites: [
    site(bridge, 0, 100, 0.9, 22), site(houses(1), -34, 112, 1, 8), site(houses(9), 36, 110, 1, 8),
    site(layers, -20.6, 54, 0.95, 29), site(redacted, 23, 60, 0.95, 25), site(lock, -12.4, 48, 0.8, 13),
    site(podium, -5.4, 46, 1.1, 3), site(rooms, 12.4, 48, 0.94, 11), site(road(1), 2.2, 46, 0.8, 4.6),
  ],
};

/** The same pen further away: thinner, fainter lines, on fills that still cover. */
const faint = (pen: Pen, a: number, w: number, map: (y: number) => number = (y) => y, solidFill = true): Pen => ({
  line: (ax, ay, bx, by, width, ink, al) => pen.line(ax, map(ay), bx, map(by), Math.max(0.8, width * w), ink, al * a),
  quad: (ax, ay, bx, by, cx, cy, dx, dy, ink, al) => pen.quad(ax, map(ay), bx, map(by), cx, map(cy), dx, map(dy), ink, solidFill && (ink === 'surface' || ink === 'paper') ? al : al * a),
});

const planOf = (st: Stage) => (st.narrow ? TALL : WIDE);
/** The viewer, for something that stands at x, y, z and is k times its size. */
function eyeAt(pen: Pen, st: Stage, x = 0, y = 0, z = 0, k = 1): Eye {
  const p = planOf(st);
  return new Eye(pen, st.h * p.focal * (st.narrow ? Math.min(1, st.h / 844) : 1), st.x + st.w / 2, st.y + st.h * p.horizon, [-x / k, (p.up - y) / k, -z / k]);
}
/** Only what starts to stand on the plot, for a still page. */
export const drawStart = (pen: Pen, st: Stage) => frame(eyeAt(pen, st), planOf(st).plot, 1, 0);

/**
 * `night`: the dark theme. `life`: seconds, for what moves by itself, and `dt`
 * the last of them; both 0 on a still page, which leaves out the reflection.
 */
export function drawCity(pen: Pen, st: Stage, s: CityState, night: boolean, life: number, dt = 0) {
  const { x: ox, y: oy, w, h } = st, plan = planOf(st), cx = ox + w / 2, hy = oy + h * plan.horizon, at = (pen: Pen, x = 0, y = 0, z = 0, k = 1) => eyeAt(pen, st, x, y, z, k);
  buildFor(dt);
  const eye = at(pen), low = (z: number) => eye.spot([0, 0, z])?.[1] ?? oy + h;
  pen.quad(ox, oy, ox + w, oy, ox + w, oy + h, ox, oy + h, 'paper', 1);

  // ---- the sky: the sun, or the moon and stars, coming up between the towers of the bridge
  const big = DISC(h, st.narrow), R = big * lerp(1, night ? 0.62 : 1, s.sun), from = discAt() ?? [w / 2, h * 0.6];
  const sx = lerp(ox + from[0], cx, s.sun), sy = lerp(oy + from[1], hy - R * (night ? 0.7 : 0.12), s.sun), ring = (r: number) => Array.from({ length: 49 }, (_, i): P2 => [sx + Math.cos((i / 48) * Math.PI * 2) * r, sy + Math.sin((i / 48) * Math.PI * 2) * r]);
  const disc = (r: number, ink: Ink, a: number) => { const q = ring(r); for (let i = 0; i < 48; i += 2) pen.quad(sx, sy, ...q[i]!, ...q[i + 1]!, ...q[i + 2]!, ink, a); };
  if (night) for (let i = 0; i < (st.narrow ? 50 : 120); i++) {
    const a = (0.25 + hash(i * 3.3) * 0.6) * range(s.sun, hash(i) * 0.6, hash(i) * 0.6 + 0.3), x = hash(i * 5.1), y = hash(i * 9.7) ** 1.4 * 0.42;
    // Beside a letter a star would be read as a full stop.
    if (y < (st.narrow ? 0.29 : 0.28) && Math.abs(x - 0.5) < (st.narrow ? 0.46 : 0.23)) continue;
    square(pen, ox + x * w, oy + y * h, 1 + hash(i * 2.1) * 2, 'ink', life ? a * (0.7 + 0.3 * Math.sin(life * (0.5 + hash(i)) + i)) : a);
  }
  if (s.y > 0.1) for (let i = 3; i > 0; i--) disc(R * (1 + i * 0.45 * s.sun), night ? 'accent' : 'signal', night ? 0.035 : 0.05);
  const shown = range(s.y, 0.1, 0.14);
  disc(R, night ? 'ink' : 'signal', shown * (night ? 0.85 : lerp(0.9, 0.28, s.sun)));
  stroke(pen, ring(R), 2, night ? 'ink' : 'signal', 0.8 * shown);
  const cover = (y: number) => pen.quad(ox, y, ox + w, y, ox + w, oy + h, ox, oy + h, 'paper', 1);
  // The horizon comes up with it.
  cover(lerp(oy + Math.max(from[1] + big, h * plan.horizon), hy, s.sun));

  // ---- the city, the furthest first, each coming up out of the ground
  const c = { night, lit: s.lights, life }, far = [...plan.sites].sort((a, b) => b.z - a.z);
  const up = (t: Site) => { const d = Math.min(1, Math.abs(t.x) / 60) * 0.35 + hash(t.x + t.z) * 0.12; return settle(range(s.rise, d, d + 0.52)); };
  if (s.rise > 0) for (const t of far) {
    const u = up(t), fade = lerp(1, 0.42, range(t.z, 34, 110));
    if (u > 0) t.draw(at(faint(pen, fade, lerp(1, 0.5, range(t.z, 26, 90))), t.x, -(1 - u) * (t.h + 1), t.z, t.s), c);
    cover(low(t.z) + 1);
  }
  if (s.water > 0) {
    const y0 = low(plan.bank), y1 = low(plan.quay), wide = (s.water * w) / 2;
    pen.quad(ox, y0, ox + w, y0, ox + w, oy + h, ox, oy + h, 'accent', 0.08 * s.water);
    if (life && s.rise > 0) for (const t of far) if (t.z < 64) t.draw(at(faint(pen, 0.3 * up(t), 0.6, (y) => Math.min(y1, y0 + (y0 - y) * 0.55 + (low(t.z) - y0) * 0.4), false), t.x, 0, t.z, t.s), c);
    if (s.water >= 1) for (let i = 0; i < 26; i++) { const v = i / 26, y = lerp(y0, y1, v ** 1.3) + Math.sin(life * 0.8 + i) * 1.2; for (let k = 0; k < 9; k++) { const x = ox + hash(i * 3 + k * 7) * w; pen.line(x, y, x + (40 + hash(k + i) * 120) * (0.4 + v), y, 1.4 + v * 3, 'paper', 0.6); } }
    // The light on the water.
    for (let i = 0; i < 9; i++) { const v = (i + 0.5) / 9, l = R * (1.1 - v * 0.55) * (0.75 + 0.25 * Math.sin(life * 1.1 + i * 2)) * s.water; pen.line(cx - l, lerp(y0, y1, v), cx + l, lerp(y0, y1, v), 2 + v * 2, night ? 'ink' : 'signal', 0.5); }
    pen.line(cx - wide, y0, cx + wide, y0, 3, 'accent', 1);
    cover(y1);
    pen.line(cx - wide, y1, cx + wide, y1, 3, 'accent', 1);
  }

  drawPlot(eye, plan, s, life);
}

/** The empty plot, me beside it, and what starts to stand there. */
function drawPlot(eye: Eye, { plot: p, me }: City, s: CityState, life: number) {
  if (s.plot <= 0) return;
  const a = p.w / 2, z0 = p.z, z1 = p.z + p.d, t = plot.t, ring: P3[] = [[p.x - a, 0, z0], [p.x + a, 0, z0], [p.x + a, 0, z1], [p.x - a, 0, z1], [p.x - a, 0, z0]];
  eye.face(ring.slice(0, 4), 'signal', 0.07 * s.plot);
  dashed(eye, ring, 3.2, 'signal', s.plot, 0.42, 0.3);
  for (const [x, , z] of ring.slice(0, 4)) { eye.line([x, 0, z], [x, 0.6, z], 3.4, 'signal', s.plot); }
  const loose = (i: number): P2 | null => { const q = eye.spot([p.x + (hash(i * 1.7) - 0.5) * p.w * 0.5, hash(i * 2.3) ** 3 * 0.7, z0 + 1 + hash(i * 4.1) * (p.d - 2)]); return q && [q[0], q[1]]; };
  if (t > 0) gather(eye, t, 420, 7, loose, (e) => frame(e, p, t, life));
  const feet = eye.spot([me[0], 0, me[1]])!, tall = (1.74 * eye.focal) / feet[2];
  figure(eye.pen, feet[0], feet[1], tall, blend(blend(EASY, showing(1, -0.1), smooth(range(s.plot, 0.5, 1))), POINT_UP, smooth(range(t, 0.05, 0.4))), GOLD(tall), { alpha: s.plot });
}
/** The start of a building: foundations, columns, two floors, and a crane with the next piece. */
function frame(e: Eye, p: City['plot'], t: number, life: number) {
  const W = p.w * 0.82, D = p.d * 0.74, F = p.w * 0.2, z = p.z + 0.6;
  for (let f = 0; f < 2; f++) {
    block(e, p.x, f * F, z + D / 2, W, 0.16, D, 1, 'accent', 2.4);
    for (const c of [D, 0]) for (let i = 0; i < 4; i++) { const x = p.x - W / 2 + 0.2 + (i * (W - 0.4)) / 3; e.line([x, f * F + 0.16, z + c], [x, (f + 1) * F, z + c], c ? 1.8 : 3.2, 'accent', c ? 0.6 : 1); }
  }
  block(e, p.x - W * 0.17, 2 * F, z + D / 2, W * 0.66, 0.16, D, 1, 'accent', 2.4);
  const x = p.x + W / 2 + 0.1, H = p.w * 0.86, J = p.w * 0.68, B = p.w * 0.08, by = F * 2 + 1, hook = Math.sin(life * 0.9) * 0.12 * range(t, 0.9, 1);
  for (const s of [-0.18, 0.18]) e.line([x + s, 0, z + 1], [x + s, H, z + 1], 2.2, 'accent');
  for (let i = 0; i < 12; i++) e.line([x + (i % 2 ? -0.18 : 0.18), (i * H) / 12, z + 1], [x + (i % 2 ? 0.18 : -0.18), ((i + 1) * H) / 12, z + 1], 1.4, 'accent');
  e.line([x + J * 0.26, H, z + 1], [x - J, H, z + 1], 3, 'accent');
  e.line([x, H + 0.9, z + 1], [x - J * 0.9, H, z + 1], 1.4, 'accent');
  e.line([x, H + 0.9, z + 1], [x + J * 0.24, H, z + 1], 1.4, 'accent');
  e.line([x, H, z + 1], [x, H + 0.9, z + 1], 2.4, 'accent');
  const bx = x - J * 0.62 + hook;
  e.line([x - J * 0.62, H, z + 1], [bx, by + B, z + 1], 1.6, 'ink');
  e.face([[bx - B, by, z + 1], [bx + B, by, z + 1], [bx + B, by + B, z + 1], [bx - B, by + B, z + 1]], 'signal', 1);
}

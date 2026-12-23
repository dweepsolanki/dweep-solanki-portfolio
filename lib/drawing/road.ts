import { lerp, range, settle, smooth } from '../motion';
import { hash } from './heroForms';
import { CAST, figure, GOLD, OUTLINED, RIDE, STAND } from './figure';
import { block, Eye, square, type P2, type P3, type Pen, type Stage } from './pen';

/**
 * Journey. The line that leaves Proof is a road seen from very high up. The
 * viewer comes down onto it and travels it, and at each stop something builds
 * itself beside it: a system put together from modules, a screen that catches
 * an alert, a structure rising from its foundations, and a loop that joins
 * customers and product. The road goes on past the last stop, and stops being
 * finished.
 *
 * Everything is a function of `y`, how far into the scene the scroll is, in
 * screens. World units are about a metre: x across, y up, z ahead.
 */
export const JOURNEY_RUN = 3.12;
/** When the viewer reaches each stop, and when it moves on. */
const STOPS = [[0.84, 1.16], [1.46, 1.78], [2.08, 2.4], [2.72, 9]] as const;
/** Scroll position at which each stop is finished and still. */
export const JOURNEY_REST = STOPS.map(([at]) => at + 0.14);

export function journeyAt(y: number) {
  return {
    title: 1 - range(y, 0.2, 0.34),
    dive: range(y, 0.1, 0.68),
    /** Position between stops: −1 is where the road is reached, 0 the first stop. */
    along: STOPS.reduce((n, [at], i) => n + smooth(range(y, i ? STOPS[i - 1]![1] : 0.44, at)), -1),
    // Under way before the last stop is left, so there is always something ahead.
    build: STOPS.map(([at]) => range(y, at - 0.4, at + 0.06)),
    words: STOPS.map(([at, off]) => range(y, at - 0.12, at) * (1 - range(y, off, off + 0.09))),
  };
}
type JourneyState = ReturnType<typeof journeyAt>;

const GAP = 20, FIRST = 26;
const stopZ = (i: number) => FIRST + i * GAP;
/** Which side of the road each landmark is on; the last one stands over it. */
const SIDES = [1, -1, 1, 0] as const;
/** The finished road ends here. */
const END = stopZ(3) + 2;
const HALF = 1.15;
/** The road bends towards each landmark's far side. `bend` 0: dead straight, as it arrives. */
const bendAt = (z: number, bend: number) => bend * -1.5 * Math.sin(((z - FIRST) / GAP) * Math.PI) * range(z, 8, FIRST) * (1 - range(z, stopZ(2) + 8, stopZ(3)));


export function drawJourney(pen: Pen, { x: ox, y: oy, w, h, narrow }: Stage, s: JourneyState, roadAt: number, arrived: number) {
  const dive = smooth(s.dive), bend = smooth(range(s.dive, 0.25, 1));
  const place = Math.max(0, s.along + 1); // 0 = where the dive lands
  const i = Math.min(3, Math.floor(place)), f = place - i;
  // Where the viewer is at the start and at each stop: along the road, beside it, and the way it looks.
  const back = narrow ? 9.2 : 9, last = narrow ? 13 : 10.4;
  const keys = [
    { z: 2, x: 0, yaw: 0, up: 1.9 },
    ...SIDES.map((side, k) => ({ z: stopZ(k) - (k === 3 ? last : back), up: k === 3 ? 3.3 : 1.9, x: k === 3 ? -bendAt(stopZ(3) - last, 1) : -side * (narrow ? 1.3 : 1.9), yaw: narrow ? side * 0.35 : side * 0.17 + (k === 3 ? -0.12 : 0) })),
  ];
  const a = keys[i]!, b = keys[Math.min(4, i + 1)]!;
  const z = lerp(a.z, b.z, f), side = lerp(a.x, b.x, f), yaw = lerp(a.yaw, b.yaw, f), up = lerp(a.up, b.up, f);
  const height = Math.exp(lerp(Math.log(900), Math.log(up), dive));
  const focal = narrow ? Math.min(w * 1.18, h * 0.58) : Math.min(w * 0.64, h * 1.05);
  const horizon = narrow ? 0.67 : lerp(0.57, 0.5, range(place, 3, 4));
  const at: P3 = [bendAt(z, bend) + side * bend, height, z];
  const eye = new Eye(pen, focal, ox + w * lerp(roadAt, 0.5, smooth(range(s.dive, 0.1, 0.75))), oy + h * lerp(0.5, horizon, dive), at, yaw * bend, (-Math.PI / 2) * (1 - smooth(range(s.dive, 0.42, 1))));
  const road = (rz: number, across = 0): P3 => [bendAt(rz, bend) + across, 0, rz];
  const ground = range(s.dive, 0.36, 0.7);

  // The line, before it is a road: straight across the screen, drawn as the section arrives.
  const line = 1 - range(s.dive, 0.36, 0.5);
  if (line > 0) {
    const lx = ox + w * lerp(roadAt, 0.5, smooth(range(s.dive, 0.1, 0.75)));
    const top = eye.spot([bendAt(z + 60, 0), 0, z + 2000])?.[1] ?? oy;
    pen.line(lx, Math.max(oy, Math.min(top, oy + h)), lx, oy + h * arrived, 3.4, 'accent', line);
  }

  if (ground > 0) {
    // The horizon, and the ground: points that pass by.
    if (s.dive >= 1) pen.line(ox, oy + h * horizon, ox + w, oy + h * horizon, 1, 'accent', 0.4);
    const first = Math.floor(z);
    for (let n = s.dive < 1 ? -24 : 0; n < 46; n++) {
      const rz = first + n;
      for (let k = 0; k < (narrow ? 7 : 14); k++) {
        const u = hash(rz * 9.1 + k * 3.3), v = hash(rz * 4.7 + k * 7.9 + 1), px = (u - 0.5) * (16 + Math.abs(n) * 1.7), pz = rz + v;
        if (Math.abs(px) < HALF + 0.5) continue;
        const q = eye.spot([bendAt(pz, bend) + px, 0, pz]);
        if (q) square(pen, q[0], q[1], Math.max(1.2, Math.min(5, 26 / q[2])), 'accent', ground * 0.75 * (1 - Math.abs(n) / 46) * range(q[2], 0.5, 2));
      }
    }
  }

  // The road itself.
  const seenRoad = range(s.dive, 0.3, 0.5);
  if (seenRoad > 0) {
    const from = Math.max(-40, Math.floor(z) - (dive < 0.9 ? 60 : 1)), edge = (d: number) => Math.max(1.3, Math.min(5, 26 / d));
    for (let rz = from; rz < END; rz += 1) {
      const d = Math.max(0.5, Math.hypot(rz - z, height - up)), fade = seenRoad * lerp(1, 0.28, range(d, 10, 70));
      const near = rz + 1 > END ? END : rz + 1;
      for (const k of [-HALF, HALF]) eye.line(road(rz, k), road(near, k), edge(d), 'accent', fade);
      if (rz % 2 === 0) {
        const c = [road(rz + 0.1, -0.05), road(rz + 0.1, 0.05), road(rz + 1.1, 0.05), road(rz + 1.1, -0.05)];
        eye.face(c, 'signal', fade);
      }
    }
    // Past the last stop it is still being laid: slabs come down one by one, further and further
    // apart, then only the outline of where it will go, pegged out.
    eye.line(road(END, -HALF), road(END, HALF), 2.6, 'accent', seenRoad);
    let z0 = END + 0.25;
    for (let k = 0; k < 4; k++) {
      const down = smooth(range(s.build[3]!, 0.3 + k * 0.13, 0.58 + k * 0.13)), lift = (1 - down) * 2.4 + (k === 3 ? 0.5 : 0), skew = k * k * 0.035;
      const c: P3[] = [[-HALF + skew, lift, z0], [HALF + skew, lift, z0 + skew], [HALF + skew, lift, z0 + 2.6 + skew], [-HALF + skew, lift, z0 + 2.6]];
      eye.face(c, 'accent', 0.22 * down * seenRoad);
      for (let e = 0; e < 4; e++) eye.line(c[e]!, c[(e + 1) % 4]!, 2.6, 'accent', down * seenRoad);
      z0 += 3 + k * 1.1;
    }
    const pegs = range(s.build[3]!, 0.1, 0.5) * seenRoad;
    for (let k = 0; k < 34; k++) {
      const pz = END + 0.4 + k * 1.1, fade = pegs * (1 - k / 34);
      for (const x of [-HALF - 0.25, HALF + 0.25]) {
        eye.line([x, 0, pz], [x, 0, pz + 0.55], 1.5, 'accent', fade * 0.9);
        if (k % 4 === 0) eye.line([x, 0, pz], [x, 0.5, pz], 2.2, 'signal', fade);
      }
    }
  }

  // Landmarks, the furthest first. Me, on the road between them.
  const mine = lerp(z + (narrow ? 5.8 : 6.2), END - 1.1, smooth(range(s.along, 2.35, 3)));
  const me = () => {
    if (ground <= 0) return;
    const slope = (bendAt(mine + 0.2, bend) - bendAt(mine - 0.2, bend)) / 0.4;
    drawCart(pen, eye, road(mine), Math.atan(slope), mine, ground);
  };
  let shown = false;
  for (let k = 3; k >= 0; k--) {
    if (!shown && mine > stopZ(k)) {
      me();
      shown = true;
    }
    const d = stopZ(k) - z;
    if (d < -3 || d > 40 || s.build[k]! <= 0 || ground <= 0) continue;
    const c = road(stopZ(k)), side = SIDES[k]!, off = side * (narrow ? 4.1 : 4.5);
    landmarks[k]!(eye, [c[0] + off, 0, c[2]], s.build[k]!, side);
  }
  if (!shown) me();
}

// ---------- me, on the way ----------
const TALL = 1.5, WHEEL = 0.31;
/**
 * The cart that crossed the bridge in About, and me on it. `far`: how far it
 * has come, which is what turns its wheels.
 */
function drawCart(pen: Pen, eye: Eye, [x, , z]: P3, heading: number, far: number, alpha: number) {
  const C = Math.cos(heading), S = Math.sin(heading);
  /** On the cart: to its right, up, ahead. */
  const on = (a: number, b: number, c: number): P3 => [x + a * C + c * S, b, z + c * C - a * S];
  const box = (a: number, w: number, y0: number, y1: number, c0: number, c1: number, width: number) => {
    const p = (i: number, y: number, c: number) => on(a + (i * w) / 2, y, c);
    const faces: P3[][] = [
      [p(-1, y1, c0), p(1, y1, c0), p(1, y1, c1), p(-1, y1, c1)],
      [p(-1, y0, c1), p(-1, y0, c0), p(-1, y1, c0), p(-1, y1, c1)],
      [p(1, y0, c0), p(1, y0, c1), p(1, y1, c1), p(1, y1, c0)],
      [p(-1, y0, c0), p(1, y0, c0), p(1, y1, c0), p(-1, y1, c0)],
    ];
    for (const f of faces) {
      if (!eye.facing(f[0]!, f[1]!, f[2]!)) continue;
      eye.face(f, 'surface', alpha);
      for (let i = 0; i < 4; i++) eye.line(f[i]!, f[(i + 1) % 4]!, width, 'accent', alpha);
    }
  };
  const wheel = (a: number, c: number) => {
    const out = a > 0 ? 0.03 : -0.03, N = 22;
    const ring = (r: number, off: number) => Array.from({ length: N + 1 }, (_, i) => on(a + off, WHEEL + Math.sin((i / N) * Math.PI * 2) * r, c + Math.cos((i / N) * Math.PI * 2) * r));
    eye.path(ring(WHEEL, -out), 1.6, 'accent', alpha);
    eye.face(ring(WHEEL, out).slice(0, N), 'surface', alpha);
    eye.path(ring(WHEEL, out), 3, 'accent', alpha);
    eye.path(ring(WHEEL * 0.78, out), 1.3, 'accent', alpha);
    eye.path(ring(WHEEL * 0.2, out), 1.8, 'accent', alpha);
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * Math.PI * 2 - far / WHEEL, at = (r: number) => on(a + out, WHEEL + Math.sin(t) * r, c + Math.cos(t) * r);
      eye.line(at(WHEEL * 0.2), at(WHEEL * 0.78), 1.8, i ? 'accent' : 'signal', alpha);
    }
  };
  const W = 0.86, BED = 0.5, half = W / 2 + 0.1;
  const near = eye.see(on(half, 0, 0))[2] < eye.see(on(-half, 0, 0))[2] ? 1 : -1;
  // Its shadow.
  eye.face([on(-half - 0.1, 0, -0.8), on(half + 0.1, 0, -0.8), on(half + 0.1, 0, 0.8), on(-half - 0.1, 0, 0.8)], 'accent', 0.12 * alpha);
  for (const c of [0.5, -0.5]) wheel(-near * half, c);
  // A rail at the front to hold on to, the load, the bed, and the wheels on this side.
  box(0, W, BED - 0.1, BED, -0.78, 0.78, 2.2);
  box(0, W * 0.74, BED, BED + 0.52, 0.12, 0.66, 2);
  eye.line(on(0, BED + 0.52, 0.12), on(0, BED, 0.12), 1.4, 'accent', alpha);
  for (const a of [-1, 1]) eye.line(on((a * W) / 2, BED, 0.74), on((a * W) / 2, BED + 0.86, 0.9), 2.4, 'accent', alpha);
  eye.line(on(-W / 2, BED + 0.86, 0.9), on(W / 2, BED + 0.86, 0.9), 2.8, 'accent', alpha);
  for (const c of [0.5, -0.5]) wheel(near * half, c);
  const feet = eye.spot(on(0, BED, -0.3));
  if (!feet) return;
  const h = (TALL * eye.focal) / feet[2], sway = Math.sin(far * 1.4) * 0.018;
  // A hand on the rail, on the side where the load does not hide it.
  const rail = [-1, 1].map((a) => eye.spot(on((a * W) / 2, BED + 0.86, 0.9))!), hold = (side: -1 | 1): P2 | null => {
    const u = side * 0.34, [l, r] = rail.map((q) => [(q[0] - feet[0]) / h, (feet[1] - q[1]) / h] as const) as [P2, P2], t = (u - l[0]) / (r[0] - l[0]);
    return t > -0.02 && t < 1.02 ? [u, lerp(l[1], r[1], t)] : null;
  };
  figure(pen, feet[0], feet[1], h, { ...RIDE, hands: [hold(-1), hold(1)], lean: sway - heading * 0.12 }, GOLD(h), { alpha });
}

// ---------- landmarks ----------
type Landmark = (eye: Eye, at: P3, t: number, side: number) => void;

/** Accenture, Developer Intern. A system: modules arrive from all sides and lock together. */
const system: Landmark = (eye, [x, , z], t) => {
  // across, up, wide, high; what is on its face
  const MODULES = [
    [-1.35, 0, 1.5, 1.15, 0], [0.25, 0, 1.55, 1.15, 1], [1.62, 0, 1.05, 1.15, 2],
    [-1.55, 1.25, 1.1, 1.3, 2], [0.02, 1.25, 1.9, 1.3, 0], [1.62, 1.25, 1.05, 1.3, 1],
    [-1.15, 2.65, 1.9, 1.15, 1], [0.95, 2.65, 2.15, 1.15, 0],
    [0, 3.9, 2.3, 1.05, 0],
  ] as const;
  // The ones furthest from the viewer first, so the nearer sides are never drawn over.
  const away = (i: number) => Math.abs(x + MODULES[i]![0] - eye.at[0]) + Math.abs(MODULES[i]![1] + MODULES[i]![3] / 2 - eye.at[1]) * 3;
  MODULES.map((m, i) => [m, i] as const).sort((a, b) => away(b[1]) - away(a[1])).forEach(([[mx, my, w, h, face], i]) => {
    const u = settle(range(t, i * 0.075, 0.3 + i * 0.075));
    if (u <= 0) return;
    const from = [(hash(i + 5) - 0.5) * 9, 2 + hash(i * 3) * 5, -1.5 - hash(i * 7) * 3] as const, k = 1 - u;
    const X = x + mx + from[0] * k, Y = my + from[1] * k, Z = z + from[2] * k, front = Z - 0.75;
    block(eye, X, Y, Z, w, h, 1.5, Math.min(1, u * 1.6));
    const on = range(t, 0.5 + i * 0.04, 0.6 + i * 0.04);
    if (on <= 0) return;
    if (face === 0)
      for (let r = 0; r < 4; r++) {
        // Lines of code, indented.
        const inset = 0.16 + (r % 3 ? 0.18 : 0), l = (w - 0.32 - inset) * (0.45 + hash(i * 5 + r) * 0.55);
        eye.line([X - w / 2 + inset, Y + h - 0.24 - r * 0.21, front], [X - w / 2 + inset + l * on, Y + h - 0.24 - r * 0.21, front], 2.4, 'ink', 0.9);
      }
    if (face === 1) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const px = X - w * 0.3 + c * w * 0.3, py = Y + 0.28 + r * 0.3, e = 0.075 * on;
      eye.path([[px - e, py - e, front], [px + e, py - e, front], [px + e, py + e, front], [px - e, py + e, front], [px - e, py - e, front]], 1.8, 'accent');
    }
    if (face === 2) for (let r = 0; r < 4; r++) eye.line([X - w * 0.32, Y + 0.24 + r * 0.23, front], [X - w * 0.32 + w * 0.64 * on, Y + 0.24 + r * 0.23, front], 1.6, 'accent', 0.8);
  });
  // One connection through all of it, once it stands.
  eye.drawn([[x - 2.4, 0.55, z - 0.8], [x - 0.56, 0.55, z - 0.8], [x - 0.56, 1.9, z - 0.8], [x + 1.04, 1.9, z - 0.8], [x + 1.04, 3.2, z - 0.8], [x, 3.2, z - 0.8], [x, 4.4, z - 0.8]], range(t, 0.76, 1), 3.4, 'signal');
};

/** Tata Group, SOC Analyst Intern. A monitoring screen; the trace runs, and one spike is caught. */
const monitor: Landmark = (eye, [x, , z], t, side) => {
  const W = 5.1, H = 3.1, UP = 1.35, turn = side * 0.3, C = Math.cos(turn), S = Math.sin(turn);
  /** On the screen's glass: across 0–1, up 0–1. */
  const on = (u: number, v: number, out = 0): P3 => [x + (u - 0.5) * W * C + out * S, UP + v * H, z + (u - 0.5) * W * S - out * C];
  const post = settle(range(t, 0, 0.2)), frame = range(t, 0.12, 0.4), run = range(t, 0.36, 0.8), caught = range(t, 0.78, 0.9);
  for (const u of [0.2, 0.8]) {
    const [px, , pz] = on(u, 0);
    block(eye, px, 0, pz + 0.12, 0.2, (UP + 0.1) * post, 0.2, post);
    eye.line([px - 0.5 * post, 0, pz + 0.1], [px + 0.5 * post, 0, pz + 0.1], 2.6, 'accent', post);
  }
  if (frame <= 0) return;
  const ring = (a: number): P3[] => [on(-a, -a * 1.6), on(1 + a, -a * 1.6), on(1 + a, 1 + a * 1.6), on(-a, 1 + a * 1.6), on(-a, -a * 1.6)];
  // Its depth, then the glass.
  const rim = ring(0.03), behind = rim.map(([a, b, c]): P3 => [a + 0.22 * -S, b, c + 0.22 * C]);
  for (let i = 0; i < 4; i++) if (frame >= 1) eye.line(rim[i]!, behind[i]!, 1.4, 'accent', 0.7);
  eye.drawn(behind, frame, 1.4, 'accent', 0.7);
  eye.face(rim.slice(0, 4), 'surface', frame);
  eye.drawn(rim, frame, 3, 'accent');
  eye.drawn(ring(0), frame, 1.4, 'accent', 0.8);

  const glass = range(t, 0.3, 0.46);
  if (glass <= 0) return;
  for (let i = 1; i < 10; i++) eye.line(on(0.03 + i * 0.064, 0.3), on(0.03 + i * 0.064, 0.95), 1, 'accent', 0.28 * glass);
  for (let i = 0; i < 6; i++) eye.line(on(0.03, 0.3 + i * 0.13), on(0.67, 0.3 + i * 0.13), 1, 'accent', 0.28 * glass);
  // The trace. Quiet, until it isn't.
  const HIT = 0.49, level = (u: number) => 0.46 + 0.035 * Math.sin(u * 61) + 0.03 * Math.sin(u * 23 + 1) + 0.4 * Math.exp(-(((u - HIT) / 0.013) ** 2));
  const N = 90, upTo = 0.03 + 0.64 * run;
  let prev: P3 | null = null;
  for (let i = 0; i <= N; i++) {
    const u = 0.03 + (0.64 * i) / N;
    if (u > upTo) break;
    const q = on(u, level(u), 0.02), hot = Math.abs(u - HIT) < 0.035 && caught > 0;
    if (prev) eye.line(prev, q, hot ? 4 : 2.6, hot ? 'signal' : 'accent', 1);
    prev = q;
  }
  if (run > 0 && run < 1) eye.line(on(upTo, 0.28), on(upTo, 0.97), 2, 'ink', 0.9);
  // Events, as they come in; the caught one is marked.
  for (let r = 0; r < 7; r++) {
    const v = 0.9 - r * 0.093, shown = range(run, r / 8, r / 8 + 0.1), mark = r === 4 && caught > 0;
    if (shown <= 0) continue;
    if (mark) eye.face([on(0.7, v - 0.04, 0.01), on(0.97, v - 0.04, 0.01), on(0.97, v + 0.04, 0.01), on(0.7, v + 0.04, 0.01)], 'signal', caught);
    eye.line(on(0.72, v, 0.02), on(0.735, v, 0.02), 4, mark ? 'paper' : 'accent', shown);
    eye.line(on(0.755, v, 0.02), on(0.755 + (0.1 + hash(r + 3) * 0.09) * shown, v, 0.02), 2.4, mark ? 'paper' : 'accent', mark ? 1 : 0.85);
  }
  for (let i = 0; i < 26; i++) {
    const v = 0.05 + hash(i * 3.1) * 0.13, u = 0.04 + i * 0.0245;
    if (u < upTo) eye.line(on(u, 0.05), on(u, 0.05 + v), 2.6, Math.abs(u - HIT) < 0.02 && caught > 0 ? 'signal' : 'accent', 0.75);
  }
  eye.line(on(0.69, 0.06), on(0.69, 0.95), 1.2, 'accent', 0.6 * glass);
  if (caught > 0) {
    const k = lerp(2.4, 1, settle(caught)), cu = HIT, cv = 0.68, a = 0.055 * k, b = 0.25 * k;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const c = on(cu + sx * a, cv + sy * b, 0.05);
      eye.line(c, on(cu + sx * a * 0.45, cv + sy * b, 0.05), 3.4, 'signal', caught);
      eye.line(c, on(cu + sx * a, cv + sy * b * 0.6, 0.05), 3.4, 'signal', caught);
    }
  }
};

/** YellowSense Technologies, founding team. From the foundations up, floor by floor. */
const structure: Landmark = (eye, [x, , z], t) => {
  const W = 4.2, D = 2.6, F = 1.12, FLOORS = 4;
  const xs = [-W / 2, -W / 6, W / 6, W / 2], zs = [D / 2, 0, -D / 2];
  // Below the ground: what the rest stands on, drawn first and kept visible.
  const dig = range(t, 0, 0.26), DEEP = 0.46;
  for (const zz of [D / 2, -D / 2]) {
    eye.drawn([[x - W / 2 - 0.4, 0, z + zz * 1.2], [x + W / 2 + 0.4, 0, z + zz * 1.2]], dig, 2.6, 'accent');
    for (let i = 0; i < 22; i++) {
      const u = x - W / 2 - 0.4 + (i / 22) * (W + 0.8);
      if (i / 22 < dig && zz < 0) eye.line([u, 0, z + zz * 1.2], [u - 0.14, -0.17, z + zz * 1.2], 1.4, 'accent', 0.8);
    }
  }
  for (const [i, px] of xs.entries()) {
    const u = settle(range(t, 0.06 + i * 0.03, 0.24 + i * 0.03)), pz = z - D / 2;
    if (u <= 0) continue;
    const deep = -DEEP * u, foot = 0.34;
    eye.path([[x + px - 0.1, 0, pz], [x + px - 0.1, deep, pz], [x + px - foot, deep, pz], [x + px - foot, deep - 0.18 * u, pz], [x + px + foot, deep - 0.18 * u, pz], [x + px + foot, deep, pz], [x + px + 0.1, deep, pz], [x + px + 0.1, 0, pz]], 2.6, 'signal', 1);
  }
  for (let f = 0; f < FLOORS; f++) {
    const a = 0.24 + f * 0.17, rise = settle(range(t, a, a + 0.16)), slab = range(t, a + 0.1, a + 0.22), y0 = f * F, y1 = y0 + F * rise;
    if (rise <= 0) break;
    for (const zz of zs) for (const px of xs) eye.line([x + px, y0, z + zz], [x + px, y1, z + zz], zz < 0 ? 3 : 1.8, 'accent', zz < 0 ? 1 : 0.6);
    // Bracing in one bay, zigzagging up.
    if (rise > 0.99) {
      const [l, r] = f % 2 ? [xs[2]!, xs[1]!] : [xs[1]!, xs[2]!];
      eye.drawn([[x + l, y0, z - D / 2], [x + r, y0 + F, z - D / 2]], slab, 2, 'accent', 0.9);
    }
    if (slab > 0) {
      const top = y0 + F, w = (W / 2 + 0.16), d = D / 2 + 0.16, s = lerp(0.4, 1, settle(slab)), lift = (1 - settle(slab)) * 0.7;
      block(eye, x, top - 0.07 + lift, z, w * 2 * s, 0.14, d * 2, slab, 'accent', 2.2);
    }
  }
  // The next columns are already waiting on the roof.
  const next = range(t, 0.9, 1);
  if (next > 0) for (const px of xs) eye.line([x + px, FLOORS * F + 0.07, z - D / 2], [x + px, FLOORS * F + 0.07 + 0.45 * next, z - D / 2], 2.2, 'accent', 1);
};

/** Elevatoz Loyalty, customer success. Customers on one side, the product on the other, one loop through both. */
const loop: Landmark = (eye, [x, , z], t) => {
  const RX = 3.55, RY = 2.35, CY = 1.95;
  const at = (a: number, r = 1): P3 => [x + Math.cos(a) * RX * r, CY + Math.sin(a) * RY * r, z];
  const N = 72, go = range(t, 0.3, 0.86);
  // It starts at the customers (left), goes over the road to the product, and comes back under it.
  for (let i = 0; i < N; i++) {
    const u = i / N;
    if (u >= go) break;
    const a0 = Math.PI - u * Math.PI * 2, a1 = Math.PI - Math.min(go, (i + 1) / N) * Math.PI * 2;
    const p = at(a0), under = p[1] < 0;
    if (under && i % 2) continue; // hidden below the road: dashed
    for (const r of [1, 0.93]) eye.line(at(a0, r), at(a1, r), r === 1 ? 3.6 : 1.6, 'signal', under ? 0.7 : 1);
  }
  for (const u of [0.25, 0.86]) {
    const s = range(go, u, u + 0.04);
    if (s <= 0) continue;
    const a = Math.PI - u * Math.PI * 2, c = at(a, 0.965), e = 0.26 * s, way = Math.sin(a) > 0 ? 1 : -1;
    eye.path([[c[0] - way * e, c[1] + e, z], [c[0] + way * e * 0.6, c[1], z], [c[0] - way * e, c[1] - e, z]], 3.6, 'signal', s);
  }
  // Customers.
  [[-4.55, 0.7, 1], [-3.0, 0.75, 0.92], [-4.15, -0.55, 1.05], [-3.2, -0.7, 0.96]].forEach(([dx, dz, k], i) => {
    const u = settle(range(t, i * 0.05, 0.22 + i * 0.05)), px = x + dx!, pz = z + dz!, s = k! * u;
    if (u <= 0) return;
    const feet = eye.spot([px, 0, pz]);
    if (!feet) return;
    const tall = (1.62 * s * eye.focal) / feet[2];
    figure(eye.pen, feet[0], feet[1], tall, STAND, OUTLINED(tall), { who: CAST[[3, 0, 1, 4][i]!]! });
  });
  // The product: a screen with its parts, on a stand.
  const p = settle(range(t, 0.08, 0.34)), px = x + 3.6;
  if (p > 0) {
    block(eye, px, 0, z, 1.9 * p, 0.3, 1.5, p);
    block(eye, px, 0.3, z, 1.55, 2.3 * p, 0.5, p);
    const f = (a: number, b: number): P3 => [px + a, 0.3 + b * p, z - 0.26], ui = range(t, 0.3, 0.5);
    const rect = (a: number, b: number, c: number, d: number, w: number) => eye.drawn([f(a, b), f(c, b), f(c, d), f(a, d), f(a, b)], ui, w, 'accent');
    if (ui > 0) {
      eye.drawn([f(-0.62, 1.98), f(0.62, 1.98)], ui, 1.8, 'accent');
      rect(-0.58, 1.18, 0.58, 1.8, 2);
      rect(-0.58, 0.68, -0.06, 1.04, 2);
      rect(0.06, 0.68, 0.58, 1.04, 2);
      for (const b of [0.5, 0.34]) eye.drawn([f(-0.58, b), f(0.4, b)], ui, 2.4, 'ink', 0.85);
    }
  }
  // What goes round between them.
  if (go > 0.2) for (let k = 0; k < 5; k++) {
    const u = (k / 5 + t * 0.35) % 1;
    if (u > go) continue;
    const c = at(Math.PI - u * Math.PI * 2, 0.965);
    if (c[1] < 0 || Math.abs(c[0] - x) > RX * 0.72) continue; // out of sight behind them
    const e = 0.1;
    eye.face([[c[0] - e, c[1] - e, z - 0.02], [c[0] + e, c[1] - e, z - 0.02], [c[0] + e, c[1] + e, z - 0.02], [c[0] - e, c[1] + e, z - 0.02]], 'ink', 1);
  }
};
const landmarks: Landmark[] = [system, monitor, structure, loop];

/** Landmark k, finished, where this viewer has it at 0, 0, 0. */
export const landmark = (eye: Eye, k: number) => landmarks[k]!(eye, [0, 0, 0], 1, 0);

/** One landmark on its own, finished, for pages without the live drawing. */
export function drawLandmark(pen: Pen, k: number, w: number, h: number) {
  const focal = w * 0.86, eye = new Eye(pen, focal, w / 2, h * 0.58, [k === 3 ? 0 : -SIDES[k]! * 1.6, 1.7, -(k === 3 ? 9.6 : 7.4)], k === 3 ? 0 : SIDES[k]! * 0.2);
  const ground = h * 0.58 + (1.7 / (k === 3 ? 9.6 : 7.4)) * focal;
  pen.line(0, ground, w, ground, 1.2, 'accent', 0.5);
  landmarks[k]!(eye, [0, 0, 0], 1, SIDES[k]!);
}

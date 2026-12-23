import { lerp, range, settle, smooth } from '../motion';
import { GROWTH } from './forms';
import { hash } from './heroForms';
import { crowdData, onFloor, parted, rowOf, shareOf, type Audience, type Hall, type Shot } from './crowd';
import { BACK, blend, bystander, CAST, EASY, figure, GOLD, OUTLINED, STAND, stepping } from './figure';
import { curved, Eye, lengthOf, pointAt, square, stroke, type P2, type P3, type Pen, type Stage } from './pen';
import { climb, drawStand, FOOT, LEFT, RIGHT, SECOND, spotlight, STAIRS, TOP, winnerAt } from './stand';
import type { Box } from './trail';

/**
 * Proof is one large sheet, and the screen moves over it: a hall with a crowd
 * and two podiums, then down to the Top 20, then right along one ground line
 * through the security grid and the box. My line, in gold, is never lifted: it
 * starts at my feet, draws both projects, and is the road the last box leaves
 * on.
 *
 * Everything is a function of `y`, how far into the scene the scroll is, in
 * screens. The words (components/sections/Proof.tsx) and the drawing
 * (engine.ts) read the same times.
 */
export const PROOF_RUN = 7.26;
/** Where each part of the sheet is, in screens across and down. */
export const PANELS: readonly P2[] = [[0, 0], [0, 1], [1, 1], [2, 1]];

export function proofAt(y: number) {
  const late = y - 0.51; // the podiums stand still, like a poster, before the lines and before the sheet moves
  const pans = [range(late, 3.62, 3.98), range(late, 4.66, 4.98), range(late, 5.78, 6.1)].map(smooth) as [number, number, number];
  /** The second hackathon goes the way of the first, this much later. */
  const both = (a: number, b: number) => [range(y, a, b), range(y, a + 0.62, b + 0.62)] as const;
  return {
    intro: 1 - range(y, 0.2, 0.34),
    // The number stays until the crowd is visibly in two.
    count: range(y, 0.36, 0.48) * (1 - range(y, 1, 1.16)),
    split: range(y, 0.8, 1.3),
    stand: both(1.12, 1.62),
    turn: both(1.36, 1.44),
    walk: both(1.44, 1.86),
    climb: both(1.86, 2.1),
    light: both(2.1, 2.2),
    word: both(2.1, 2.22),
    wave: both(2.1, 2.62),
    // Once the second one has landed the viewer moves in on us, and then it is still.
    push: smooth(range(y, 2.86, 3.16)),
    line: range(y, 3.38, 3.86),
    names: [range(y, 3.53, 3.61), range(y, 3.78, 3.86)] as const,
    camera: [pans[1] + pans[2], pans[0]] as const,
    toFormation: range(late, 3.55, 4.1),
    rise: range(late, 3.84, 4.36),
    toCell: range(late, 4.6, 5.24),
    scan: range(late, 4.86, 5.5),
    toBox: range(late, 5.5, 6.05),
    fold: range(late, 5.98, 6.5),
    toRoad: range(late, 6.1, 6.55),
    leave: range(late, 6.66, 7.4),
  };
}
export type ProofState = ReturnType<typeof proofAt>;

// ---------- the hall ----------
/** One podium on the picture. */
interface Place {
  /** Looks at the podium in its own units, x = 0 in the middle of the second step. */
  eye: Eye;
  /** Distance to its front. */
  z: number;
  /** One person on it, and its left and right edge, the ground, the top of the winner's head and the foot of the stairs (px). */
  unit: number;
  left: number;
  right: number;
  ground: number;
  top: number;
  foot: number;
  /** Where its light hangs. */
  lamp: number;
  /** Where I start: in the crowd, beside the path (px, and how tall). */
  seat: readonly [number, number, number];
}
export interface HallPlan {
  together: { shot: Shot; hall: Hall; half: number };
  audiences: [Audience, Audience];
  places: [Place, Place];
  /** Whose places are empty: me and the winner, in each audience. */
  gone: [number, number, number, number];
  /** How many people stand behind the podiums. */
  behind: number;
}
const LIFT = 4.5;

/**
 * The hall, fitted to the screen. `boxes`: where the page leaves room for each
 * podium. On a laptop both audiences are halves of one picture; on a phone
 * each has a picture of its own, one above the other. `gone`: from the last
 * plan of the same size, so nobody has to be looked up again.
 */
export function hallPlan(pen: Pen, stage: Box, boxes: readonly Box[], narrow: boolean, seats: Float32Array, push = 0, known?: HallPlan['gone']): HallPlan {
  const people = seats.length / 4, mid = (boxes[1]!.x + boxes[0]!.x + boxes[0]!.w) / 2;
  const audiences: Audience[] = [], places: Place[] = [], gone: number[] = [];
  let behind = 0;
  const skyline = narrow ? 0.12 : 0.09, floorline = narrow ? 0.735 : 0.74;
  // Both podiums the same size, with Pension Pathfinder's projection beside the first and a loop round the second.
  const unit = Math.min(...boxes.map((b, g) => Math.min((b.h * floorline - 6) / (TOP + 0.2), b.w / (RIGHT - LEFT + (g ? 1.1 : 2.75)))));
  boxes.forEach((b, g) => {
    const horizon = b.y + b.h * skyline, ground = b.y + b.h * floorline;
    const focal = narrow ? b.h * 2.1 : Math.max(stage.w * 0.7, stage.h * 0.62), size = (ground - horizon) / LIFT;
    const cx = b.x + (0.5 - LEFT) * unit, floor = narrow ? b.y + b.h * 1.25 : stage.y + stage.h;
    const shot: Shot = { cx, horizon, lift: LIFT, focal }, hall: Hall = { near: (focal * (LIFT - 0.9)) / (floor - horizon), far: focal / (narrow ? 5.4 : 13) };
    const pz = focal / size, scale = unit / size, clear = RIGHT + 0.3;
    const sides = narrow ? [stage.x, stage.x + stage.w] : g ? [mid + 12, stage.x + stage.w] : [stage.x, mid - 12];
    const most = narrow ? Math.min(1.1, (stage.x + stage.w - 30 - cx) / ((RIGHT + 2.05) * unit)) : 1.14, near = lerp(1, Math.max(1, most), push), z = focal / unit / near, big = unit * near;
    // Moving in: everything comes nearer by the same distance, and the view tips to keep us between the words.
    const level = lerp(ground, Math.max(b.y + 4 + (TOP + (narrow ? 0.3 : 0)) * big, ground - b.h * 0.03), push), sky = level - (ground - horizon) * near;
    const eye = new Eye(pen, focal, cx, sky, [0, (ground - horizon) / unit, 0]), foot = eye.spot([0, 0, z + FOOT])!;
    const a: Audience = {
      shot: { ...shot, horizon: sky },
      push: pz * (1 - 1 / near),
      from: ((sides[0]! - cx) / focal) * 1.03,
      to: ((sides[1]! - cx) / focal) * 1.03,
      podium: { x: ((LEFT + clear) / 2) * scale, z: pz, half: ((clear - LEFT) / 2 + 0.3) * scale, front: pz - (focal * (LIFT - 1.02)) / (ground - horizon) },
      aisle: (narrow ? 0.62 : 0.95) * scale,
      hall,
      fade: narrow ? [b.y + b.h * 0.9, b.y + b.h * 1.12] : [stage.y + stage.h * 0.84, stage.y + stage.h * 1.08],
    };
    audiences.push(a);
    if (!g) behind = Math.round(shareOf(hall, pz) * people);
    // Me: someone beside the path, near enough to be seen. The winner: whoever the podium hides.
    const pick = (x: number, far: number) => {
      let best = g, least = Infinity;
      for (let i = g; i < people; i += 2) {
        const pzz = rowOf(hall, seats[i * 4 + 1]!), d = Math.abs(parted(a, seats[i * 4]!, pzz) - x) + Math.abs(pzz - far) * 0.6;
        if (d < least) [best, least] = [i, d];
      }
      return best;
    };
    const mine = known?.[g * 2] ?? pick(a.aisle, focal / (unit * 1.3)), row = rowOf(hall, seats[mine * 4 + 1]!);
    const [sx, sy, tall] = onFloor(a.shot, parted(a, seats[mine * 4]!, row), row - a.push);
    gone.push(mine, known?.[g * 2 + 1] ?? pick(a.podium.x * 0.6, pz * 1.02));
    places.push({ eye, z, unit: big, left: cx + LEFT * big, right: cx + RIGHT * big, ground: level, top: level - TOP * big, foot: foot[1], lamp: narrow ? b.y - (g ? 0 : b.h * 0.05) : stage.y, seat: [sx, sy, tall * (0.9 + seats[mine * 4 + 2]! * 0.18)] });
  });
  const focal = narrow ? stage.h * 0.62 : audiences[0]!.shot.focal, horizon = narrow ? stage.y + stage.h * 0.36 : audiences[0]!.shot.horizon;
  return {
    together: {
      shot: { cx: stage.x + stage.w / 2, horizon, lift: LIFT, focal },
      hall: { near: (focal * (LIFT - 0.9)) / (stage.y + stage.h - horizon), far: focal / (narrow ? 8 : 13) },
      half: (stage.w / 2 / focal) * 1.04,
    },
    audiences: audiences as [Audience, Audience],
    places: places as [Place, Place],
    gone: gone as [number, number, number, number],
    behind,
  };
}

/** Where my feet are, and how tall I am: beside the path, up it, up the stairs, on the step. */
function mine(p: Place, walk: number, up: number): readonly [number, number, number] {
  const on = ([a, b, c]: P3): readonly [number, number, number] => {
    const q = p.eye.spot([a, b, p.z + c])!;
    return [q[0], q[1], p.eye.focal / q[2]];
  };
  if (up > 0) return on(climb(up));
  const to = on(climb(0)), [x, y, h] = p.seat;
  return [lerp(x, to[0], smooth(range(walk, 0, 0.35))), lerp(y, to[1], walk), lerp(h, to[2], walk)];
}

/** The podiums and who has won, between the people behind them and the people in front. */
export function drawStands(pen: Pen, places: readonly Place[], s: ProofState) {
  places.forEach((p, i) => {
    const g = i as 0 | 1, t = s.stand[g];
    if (t <= 0) return;
    const [x, y] = mine(p, 1, 1), lamp: P2 = [x, p.lamp];
    spotlight(pen, lamp, [x, y], p.unit * 0.66, s.light[g]);
    drawStand(p.eye, p.z, t);
    const w = p.eye.spot([winnerAt[0], winnerAt[1] * (1 - (1 - range(t, 0, 0.5)) ** 3), p.z + winnerAt[2]])!, h = p.eye.focal / w[2];
    figure(pen, w[0], w[1], h, STAND, OUTLINED(h, 'ink'), { who: CAST[g ? 3 : 0]!, alpha: range(t, 0.1, 0.4) });
    spotlight(pen, lamp, [x, y], p.unit * 0.66, s.light[g] * 0.6);
  });
}
/** Me, in front of everyone. */
function drawMe(pen: Pen, places: readonly Place[], s: ProofState) {
  places.forEach((p, i) => {
    const g = i as 0 | 1, turn = s.turn[g], up = s.climb[g], walk = s.walk[g];
    if (turn <= 0) return;
    const [x, y, h] = mine(p, walk, up);
    const moving = up >= 0.98 ? 0 : 1, stride = moving ? blend(BACK, stepping(walk * Math.PI * 9 + up * Math.PI * STAIRS, up < 0.9), smooth(range(walk, 0, 0.06))) : EASY;
    if (turn < 1) figure(pen, x, y, h, BACK, OUTLINED(h));
    figure(pen, x, y, h, stride, GOLD(h), { alpha: turn });
  });
}

/** Pension Pathfinder's projection, year by year, standing beside the podium: its corners, from the ground up. */
function risingSteps({ right, ground, unit }: Place) {
  const x0 = right + 0.35 * unit, wide = 1.7 * unit, tall = SECOND * 1.25 * unit;
  const last = GROWTH[GROWTH.length - 1]!, up = (i: number) => ground - (GROWTH[i]! / last) * tall;
  const corners: P2[] = [[x0, up(0)]];
  for (let i = 0; i < 18; i++) corners.push([x0 + ((i + 1) / 18) * wide, up(i)], [x0 + ((i + 1) / 18) * wide, up(i + 1)]);
  return { x0, x1: x0 + wide, corners };
}

/** RBI HaRBInger's closed loop, right round the podium, and the corner the line goes on from. */
function loopRound(p: Place, narrow: boolean): { loop: P2[]; corner: P2 } {
  const c = p.unit, x0 = p.left - 0.36 * c, x1 = p.right + 0.36 * c, top = p.top - 0.2 * c, base = p.foot + 0.16 * c;
  const around: P2[] = narrow ? [[x0, base], [x0, top], [x1, top], [x1, base]] : [[x1, base], [x1, top], [x0, top], [x0, base]];
  const start: P2 = [(x0 + x1) / 2, base]; // on a straight, so every corner is rounded
  return { loop: curved([start, ...around, start], 0.3 * c), corner: [x1, base] };
}
/** From my feet, down beside the podium, and along its foot to Pension Pathfinder's first year. */
function wayDown(p: Place, steps: ReturnType<typeof risingSteps>): P2[] {
  const [x, y] = mine(p, 1, 1), c = p.unit, low = p.foot + 0.16 * c;
  return curved([[x, y], [p.left - 0.3 * c, y], [p.left - 0.3 * c, low], [steps.x0, low], steps.corners[0]!], 0.2 * c);
}
/** The line from my feet through both projects: the way there, the steps, the way on, the loop. */
function goldPath(right: number, narrow: boolean, [a, b]: readonly [Place, Place]) {
  const steps = risingSteps(a), { loop, corner } = loopRound(b, narrow), c = a.unit, end = steps.corners[steps.corners.length - 1]!;
  const on = narrow ? curved([end, [right, end[1]], [right, corner[1]], loop[0]!], 0.2 * c) : curved([end, [steps.x1, loop[0]![1]], loop[0]!], 0.2 * c);
  return { path: [...wayDown(a, steps), ...steps.corners, ...on, ...loop], steps, loop, corner };
}
const margin = (w: number, narrow: boolean) => (narrow ? 12 : Math.max(16, w * 0.02));

/** The ground line under the last three, as a height in the panel. */
const groundOf = (h: number, narrow: boolean) => h * (narrow ? 0.555 : 0.86);
/** Where the line leaves Proof and Journey's road begins, across the screen. */
export const roadAt = (narrow: boolean) => (narrow ? 0.87 : 0.82);

/** The box each of the last three drawings is made in, in its own panel. */
function region(panel: 1 | 2 | 3, w: number, h: number, narrow: boolean): Box {
  const floor = groundOf(h, narrow);
  if (narrow) return { x: w * 0.07, y: h * 0.13, w: w * 0.86, h: floor - h * 0.13 };
  const x = panel === 2 ? 0.05 : 0.42, wide = 0.53;
  return { x: w * x, y: h * 0.16, w: w * wide, h: floor - h * 0.16 };
}

// ---------- Top 20 ----------
const COLS = 5, ROWS = 4;
/**
 * Twenty people step forward out of a crowd and stand in formation. Seen as an
 * architect draws a building, without perspective, so all of them are exactly
 * the same size wherever they stand; and they walk in step and arrive
 * together, because a top 20 says nothing about who was where in it.
 */
function drawTopTwenty(pen: Pen, r: Box, p: number, deep: number) {
  // Floor to picture: a runs to the right and a little down, b down and to the left. The two are not
  // alike, so nobody stands exactly behind anybody and all twenty can be counted.
  const unit = Math.min(r.w / 7, r.h / 5.5), tall = unit * 1.4;
  const flat = (a: number, b: number): P2 => [(a * 1.02 - b * 0.6) * unit, (a * 0.3 + b * 0.68) * unit];
  const left = flat(-0.5, ROWS - 0.5), right = flat(COLS - 0.5, -0.5), low = flat(COLS - 0.5, ROWS - 0.5);
  const cx = r.x + (r.w - left[0] - right[0]) / 2, cy = r.y + r.h - low[1] - 14;
  const at = (a: number, b: number): P2 => [cx + flat(a, b)[0], cy + flat(a, b)[1]];
  const line = (a: P2, b: P2, w: number, ink: 'accent' | 'ink' | 'signal', alpha: number) => pen.line(...at(...a), ...at(...b), w, ink, alpha);
  const walk = smooth(range(p, 0.12, 0.8)), there = settle(range(p, 0.8, 1)), FROM = 4;

  // The floor they step out on to, marked out.
  const floor = range(p, 0, 0.2);
  for (let i = 0; i <= COLS; i++) line([i - 0.5, -0.5], [i - 0.5, lerp(-0.5, ROWS - 0.5, floor)], 1.1, 'accent', 0.42);
  for (let i = 0; i <= ROWS; i++) line([-0.5, i - 0.5], [lerp(-0.5, COLS - 0.5, floor), i - 0.5], 1.1, 'accent', 0.42);

  // The crowd they are in, behind the line; it thins into the dark.
  const pose = walk > 0 && walk < 1 ? blend(STAND, stepping(walk * Math.PI * 7), Math.min(1, walk * 12, (1 - walk) * 12)) : STAND;
  const people: { a: number; b: number; one: boolean; who: number }[] = [];
  for (let k = 0; k < deep; k++)
    for (let c = -2; c < COLS + 4; c++) {
      const a = c * 0.72 + (k % 2) * 0.36 + (hash(k * 9 + c) - 0.5) * 0.2, b = -1.05 - k * 0.52 + (hash(k * 5 + c * 3) - 0.5) * 0.16;
      people.push({ a: a + 0.3, b, one: false, who: Math.floor(hash(k * 3 + c * 7) * CAST.length) });
    }
  for (let i = 0; i < COLS * ROWS; i++) people.push({ a: i % COLS, b: lerp(Math.floor(i / COLS) - FROM, Math.floor(i / COLS), walk), one: true, who: (i * 3 + Math.floor(i / COLS)) % CAST.length });
  people.sort((u, v) => flat(u.a, u.b)[1] - flat(v.a, v.b)[1]);
  for (const { a, b, one, who: n } of people) {
    const [x, y] = at(a, b), who = CAST[n]!;
    if (!one) {
      bystander(pen, x, y, tall * 0.96, who, 'accent', lerp(0.62, 0.34, walk) * range(y - tall, r.y - tall * 0.2, r.y + tall * 0.8) * range(b, -1.05 - deep * 0.52, -1.6));
      continue;
    }
    const out = smooth(range(p, 0.04, 0.22));
    if (there > 0) {
      // Their place on the floor lights up, the same for everyone.
      const s = 0.42 * there, q = [at(a - s, b - s), at(a + s, b - s), at(a + s, b + s), at(a - s, b + s)] as const;
      pen.quad(...q[0], ...q[1], ...q[2], ...q[3], 'accent', 0.34 * there);
    }
    if (out < 1) bystander(pen, x, y, tall, who, 'accent', 0.62);
    figure(pen, x, y, tall, pose, { fill: 'ink', line: 'paper', shirt: 'ink', width: Math.max(0.8, tall * 0.008) }, { who, alpha: out });
  }
}

// ---------- CySecK ----------
/**
 * A scan passes over a wall of locked cells. One is verified, comes forward
 * and opens: there is a way through behind its doors.
 */
function drawScan(pen: Pen, r: Box, p: number) {
  const { cols, rows, put } = wall(r);
  const pass = lerp(-0.6, cols + 0.6, range(p, 0, 0.62));
  const [tc, tr] = target(cols);
  const found = range(p, 0.02 + (0.62 * (tc + 1.2)) / (cols + 1.2), 0.02 + (0.62 * (tc + 1.2)) / (cols + 1.2) + 0.1);
  const line = (a: P2, b: P2, width: number, ink: 'accent' | 'signal' | 'ink', alpha: number) => {
    const u = put(a[0], a[1]), v = put(b[0], b[1]);
    pen.line(u[0], u[1], v[0], v[1], width, ink, alpha);
  };
  for (let c = 0; c < cols; c++)
    for (let q = 0; q < rows; q++) {
      const lit = Math.max(0, 1 - Math.abs(pass - c - 0.5) / 1.5), done = pass > c + 0.5;
      const a = (done ? 0.42 : 0.62) + lit * 0.5, m = 0.09;
      const x0 = c + m, x1 = c + 1 - m, y0 = q + m, y1 = q + 1 - m, w = lit > 0.4 ? 2.4 : 1.3;
      line([x0, y0], [x1, y0], w, 'accent', a);
      line([x1, y0], [x1, y1], w, 'accent', a);
      line([x1, y1], [x0, y1], w, 'accent', a);
      line([x0, y1], [x0, y0], w, 'accent', a);
      // Its lock: a shackle and a body.
      const lx = c + 0.5, ly = q + 0.47;
      const shut = [[lx - 0.11, ly], [lx - 0.11, ly - 0.13], [lx - 0.05, ly - 0.2], [lx + 0.05, ly - 0.2], [lx + 0.11, ly - 0.13], [lx + 0.11, ly]] as const;
      for (let k = 1; k < shut.length; k++) line(shut[k - 1]!, shut[k]!, w, 'accent', a);
      for (let k = 0; k < 4; k++) line([lx - 0.17, ly + 0.03 + k * 0.07], [lx + 0.17, ly + 0.03 + k * 0.07], 1.6, 'accent', a);
    }
  // The scan: a bright edge and the light it trails.
  if (p > 0 && pass < cols + 0.6) {
    for (let k = 0; k < 9; k++) {
      const a = put(pass - k * 0.13, -0.25), b = put(pass - (k + 1) * 0.13, -0.25), c = put(pass - (k + 1) * 0.13, rows + 0.25), d = put(pass - k * 0.13, rows + 0.25);
      pen.quad(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], 'accent', 0.26 * (1 - k / 9) ** 2);
    }
    line([pass, -0.35], [pass, rows + 0.35], 3.4, 'ink', 1);
  }
  if (found <= 0) return;

  // Verified: it comes out of the wall, three times its size, and its doors draw apart.
  const out = smooth(range(p, 0.5, 0.74)), open = smooth(range(p, 0.74, 1)), tick = range(p, 0.52, 0.66);
  const s = lerp(0.41, CELL, out), mx = tc + 0.5, my = tr + 0.5;
  const at = (x: number, y: number, z = 0) => put(mx + x * s, my + y * s, z + out * 0.55);
  const face = (x0: number, y0: number, x1: number, y1: number, z: number, ink: 'paper' | 'signal' | 'surface', alpha: number) => {
    const a = at(x0, y0, z), b = at(x1, y0, z), c = at(x1, y1, z), d = at(x0, y1, z);
    pen.quad(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], ink, alpha);
  };
  const edge = (ax: number, ay: number, bx: number, by: number, w: number, alpha = 1, az = 0, bz = az) => {
    const u = at(ax, ay, az), v = at(bx, by, bz);
    pen.line(u[0], u[1], v[0], v[1], w, 'signal', alpha);
  };
  const frame = (x0: number, y0: number, x1: number, y1: number, z: number, w: number, alpha: number) => {
    edge(x0, y0, x1, y0, w, alpha, z);
    edge(x1, y0, x1, y1, w, alpha, z);
    edge(x1, y1, x0, y1, w, alpha, z);
    edge(x0, y1, x0, y0, w, alpha, z);
  };
  const mark = (z: number, k: number): P2[] => [at(-0.42 * k, 0.04 * k, z), at(-0.1 * k, 0.36 * k, z), at(0.46 * k, -0.34 * k, z)];
  face(-1, -1, 1, 1, 0, 'paper', found);
  if (open > 0) {
    // Behind them, a way through, and the tick again at the end of it.
    const DEEP = 1.5;
    face(-1, -1, 1, 1, -DEEP, 'signal', open);
    for (let k = 1; k < 4; k++) frame(-1, -1, 1, 1, (-k / 4) * DEEP, 1.4, 0.75 * open);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) edge(x, y, x, y, 1.6, open, 0, -DEEP);
    stroke(pen, mark(-DEEP, 1), 9, 'paper', open);
  }
  for (const side of [-1, 1] as const) {
    const inner = side * lerp(0, 0.86, open);
    face(side, -1, inner, 1, 0, 'surface', found);
    frame(Math.min(side, inner), -1, Math.max(side, inner), 1, 0, 2.6, found);
  }
  if (tick > 0 && open < 0.25) stroke(pen, mark(0, 1), 6, 'signal', 1 - open / 0.25, 0, tick);
  // What was found, marked at its corners.
  const k = lerp(1.7, 1.2, settle(found));
  for (const sx of [-1, 1] as const)
    for (const sy of [-1, 1] as const) {
      edge(sx * k, sy * k, sx * (k - 0.3), sy * k, 2.4, found);
      edge(sx * k, sy * k, sx * k, sy * (k - 0.3), 2.4, found);
    }
}
/** The verified cell once it is out of the wall: half its size, in cells. */
const CELL = 1.25;
const target = (cols: number): P2 => (cols > 8 ? [6, 2] : [4, 1]);
/** The wall of cells, turned a little away from the viewer. put(across, down, towards the viewer). */
function wall(r: Box) {
  const wide = r.w > r.h * 1.05 && r.w > 420, cols = wide ? 10 : 7, rows = 5;
  const turn = 0.42, D = 13, C = Math.cos(turn), S = Math.sin(turn);
  const f = Math.min((r.w * 0.98 * D) / (cols * C), (r.h * 0.86 * D) / rows);
  const cx = r.x + r.w * 0.54, cy = r.y + r.h * 0.47; // its near end takes more room than its far one
  const put = (u: number, v: number, z = 0): P2 => {
    const x = u - cols / 2, y = v - rows / 2, X = x * C - z * S, Z = D + x * S - z * C;
    return [cx + (X / Z) * f, cy + (y / Z) * f];
  };
  return { cols, rows, put };
}
/** Where the line goes into the verified cell, and where it comes out. */
function cellPorts(r: Box): { bottom: P2; right: P2 } {
  const { cols, put } = wall(r), [c, q] = target(cols);
  return { bottom: put(c + 0.5, q + 0.5 + CELL, 0.55), right: put(c + 0.5 + CELL, q + 0.5, 0.55) };
}

// ---------- FedEx × IIT Madras ----------
/**
 * A flat blueprint folds into a box. The sheet is seen straight on, with its
 * fold lines and sizes; the viewer comes round as its sides stand up, the lid
 * closes, and it is a thing that can be sent. `x`, `ground`: where it stands.
 */
function drawFold(pen: Pen, r: Box, p: number, x: number, ground: number, gone: P2 = [0, 0], unit = 1) {
  const W = 1.5, D = 1.15, H = 1.05, FLAP = 0.26;
  const come = smooth(range(p, 0.1, 0.62));
  const pitch = lerp(Math.PI / 2, 0.42, come), yaw = lerp(0, 0.62, come);
  const flatScale = Math.min(r.h / (D * 2 + H * 2 + FLAP + 0.5), r.w / (W + 2 * H + 0.6)), boxScale = Math.min(r.h * 0.4, r.w * 0.33) * unit;
  const k = lerp(flatScale, boxScale, come);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const view = ([a, b, c]: P3): [number, number, number] => {
    const X = a * cy + c * sy, Z = c * cy - a * sy;
    return [X, b * cp + Z * sp, Z * cp - b * sp];
  };
  // Seen from above, its middle is in the middle; folded, its lowest corner is on the ground.
  const low = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => view([(a! * W) / 2, 0, (b! * D) / 2])[1]));
  const ox = lerp(r.x + r.w / 2, x, come) + gone[0];
  const oy = lerp(r.y + r.h / 2 + ((D + FLAP) / 2) * k, ground - 5 + low * k, come) + gone[1];
  const put = (q: P3): P2 => {
    const v = view(q);
    return [ox + v[0] * k, oy - v[1] * k];
  };

  const right = Math.PI / 2, up = (a: number, b: number) => smooth(range(p, a, b)) * right;
  const ends = up(0.26, 0.56), sides = up(0.34, 0.66), lid = up(0.44, 0.8), flap = up(0.74, 0.92);
  const w = W / 2, d = D / 2;
  type Face = { at: P3[]; fold: number };
  const far = (l: number, a: number, base: P2 = [d, 0]): P2 => [base[0] + Math.cos(a) * l, base[1] + Math.sin(a) * l]; // z, y
  const back = far(H, sides), over = far(D, sides + lid, back), tuck = far(FLAP, sides + lid + flap, over);
  const front = far(H, sides);
  const side = (s: 1 | -1): P3[] => [[s * w, 0, -d], [s * w, 0, d], [s * (w + Math.cos(ends) * H), Math.sin(ends) * H, d], [s * (w + Math.cos(ends) * H), Math.sin(ends) * H, -d]];
  const across = (a: P2, b: P2): P3[] => [[-w, a[1], a[0]], [w, a[1], a[0]], [w, b[1], b[0]], [-w, b[1], b[0]]];
  const faces: Face[] = [
    { at: [[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d]], fold: 0 },
    { at: side(-1), fold: ends },
    { at: side(1), fold: ends },
    { at: across([d, 0], back), fold: sides },
    { at: across([-d, 0], [-front[0], front[1]]), fold: sides },
    { at: across(back, over), fold: lid },
    { at: across(over, tuck), fold: flap },
  ];
  const plan = 1 - range(p, 0.1, 0.34);
  // The sheet it is drawn on.
  if (plan > 0) {
    const x0 = r.x + r.w / 2 - (w + H + 0.24) * k, x1 = r.x + r.w / 2 + (w + H + 0.24) * k, y0 = r.y, y1 = r.y + r.h;
    for (const [a, b, c2, d2] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) {
      pen.line(a, b, a + c2 * 22, b, 1.6, 'accent', plan);
      pen.line(a, b, a, b + d2 * 22, 1.6, 'accent', plan);
    }
  }
  const depth = (f: Face) => f.at.reduce((n, q) => n + view(q)[2], 0) / 4;
  for (const f of [...faces].sort((a, b) => depth(b) - depth(a))) {
    const q = f.at.map(put);
    pen.quad(q[0]![0], q[0]![1], q[1]![0], q[1]![1], q[2]![0], q[2]![1], q[3]![0], q[3]![1], 'surface', 0.97);
    for (let i = 0; i < 4; i++) {
      const a = q[i]!, b = q[(i + 1) % 4]!;
      // Along a fold the blueprint is dashed until the fold is made.
      const crease = i === 0 && f !== faces[0] && f.fold < right * 0.5;
      stroke(pen, [a, b], crease ? 1.6 : 2.4, 'ink', crease ? 0.8 : 1, 0, 1, crease ? [8, 6] : undefined);
    }
  }
  if (plan > 0) {
    const dim = (a: P3, b: P3, off: P2) => {
      const u = put(a), v = put(b), p0: P2 = [u[0] + off[0], u[1] + off[1]], p1: P2 = [v[0] + off[0], v[1] + off[1]];
      const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, ux = ((p1[0] - p0[0]) / l) * 8, uy = ((p1[1] - p0[1]) / l) * 8;
      pen.line(p0[0], p0[1], p1[0], p1[1], 1.2, 'accent', plan);
      for (const [q, s] of [[p0, 1], [p1, -1]] as const) {
        pen.line(q[0], q[1], q[0] + s * ux - uy * 0.5, q[1] + s * uy + ux * 0.5, 1.2, 'accent', plan);
        pen.line(q[0], q[1], q[0] + s * ux + uy * 0.5, q[1] + s * uy - ux * 0.5, 1.2, 'accent', plan);
        pen.line(q[0] - uy * 1.2, q[1] + ux * 1.2, q[0] + uy * 1.2, q[1] - ux * 1.2, 1.2, 'accent', plan);
      }
    };
    dim([-w, 0, -d - H], [w, 0, -d - H], [0, 13]);
    dim([w + H, 0, -d], [w + H, 0, d], [13, 0]);
  }
  // Taped, and an address on the front.
  const shut = range(p, 0.9, 1);
  if (shut > 0) {
    stroke(pen, [put([0, H, d]), put([0, H, -d]), put([0, H * 0.72, -d])], 7, 'signal', 1, 0, shut);
    for (const [i, l] of [0.42, 0.3, 0.36].entries()) stroke(pen, [put([-w * 0.8, H * (0.44 - i * 0.12), -d]), put([-w * 0.8 + l, H * (0.44 - i * 0.12), -d])], 2.4, 'accent', 1, 0, shut);
  }
}

// ---------- the whole sheet ----------
/** Each year of the projection stands under the line that has reached it. */
function drawYears(pen: Pen, { x0, x1, corners }: ReturnType<typeof risingSteps>, { ground }: Place, t: number) {
  // The people behind it step out of the light.
  const top = corners[corners.length - 1]![1];
  for (let i = 0; i < 6; i++) pen.quad(x0 - 24 + i * 6, top - 24 + i * 6, x1 + 24 - i * 6, top - 24 + i * 6, x1 + 24 - i * 6, ground + 24 - i * 4, x0 - 24 + i * 6, ground + 24 - i * 4, 'paper', 0.24 * range(t, 0, 0.2));
  for (let i = 0; i < corners.length; i += 2) {
    const [x, y] = corners[i]!, up = range(t, i / corners.length, i / corners.length + 0.08);
    pen.line(x, ground, x, lerp(ground, y, up), 1.6, 'signal', 0.8 * up);
  }
  pen.line(corners[0]![0], ground, lerp(corners[0]![0], corners[corners.length - 1]![0], t), ground, 1.6, 'signal', 0.8);
}
/** The loop's six steps. */
function drawStops(pen: Pen, loop: readonly P2[], t: number) {
  for (let k = 0; k < 6; k++) {
    const [x, y] = pointAt(loop, (k + 0.5) / 6), s = settle(range(t, (k + 0.4) / 6, (k + 1) / 6));
    if (s <= 0) continue;
    square(pen, x, y, 15 * s, 'signal');
    square(pen, x, y, 9 * s, 'paper');
  }
}

const FEW = 640;
const fewSeats = crowdData(FEW);
const stillPlan = (pen: Pen, w: number, h: number) => {
  const box: Box = { x: 0, y: 0, w, h };
  return hallPlan(pen, box, [{ ...box, h: h * 0.95 }, { ...box, h: h * 0.95 }], true, fewSeats);
};
/** The whole crowd, for the same pages. */
export function stillHall(w: number, h: number, people: number): number[][] {
  const seats = crowdData(people), lift = 4.5, focal = w * 0.5, horizon = h * 0.02, hall: Hall = { near: (focal * (lift - 0.9)) / (h - horizon), far: focal / 17 }, half = (w / 2 / focal) * 1.04;
  return Array.from({ length: people }, (_, i) => {
    const z = rowOf(hall, seats[i * 4 + 1]!), [x, y, tall] = onFloor({ cx: w / 2, horizon, lift, focal }, ((i & 1) + seats[i * 4]! - 1) * half * z, z);
    return [x, y, tall * (0.9 + seats[i * 4 + 2]! * 0.18), 0, range(z, hall.far * 1.25, hall.near * 1.5)];
  }).filter(([, y]) => y! < h);
}
/** Where people stand round a finished podium: x, y, how tall, arms up, how well lit. */
export function stillAudience(which: 0 | 1, w: number, h: number): { behind: number[][]; front: number[][] } {
  const none = { line() {}, quad() {} }, { audiences, gone, behind } = stillPlan(none, w, h), a = audiences[which], all: number[][] = [];
  for (let i = which; i < FEW; i += 2) {
    if (gone.includes(i)) continue;
    const z = rowOf(a.hall, fewSeats[i * 4 + 1]!), [x, y, tall] = onFloor(a.shot, parted(a, fewSeats[i * 4]!, z), z - a.push);
    // Nobody stands below the picture, where the words are.
    if (x > -tall * 0.3 && x < w + tall * 0.3 && y < h) all.push([x, y, tall * (0.9 + fewSeats[i * 4 + 2]! * 0.18), fewSeats[i * 4 + 3]! < 0.4 ? 1 : 0, range(z, a.hall.far * 1.3, a.hall.near), i]);
  }
  return { behind: all.filter((p) => p[5]! < behind), front: all.filter((p) => p[5]! >= behind) };
}
/** A podium and its project, finished, for pages without the live drawing. The people round it are drawn by CrowdStill. */
export function drawPodiumStill(pen: Pen, which: 0 | 1, w: number, h: number) {
  const place = stillPlan(pen, w, h).places[which], poster = proofAt(3.2);
  drawStands(pen, [place], poster);
  drawMe(pen, [place], poster);
  if (which === 0) {
    const steps = risingSteps(place);
    drawYears(pen, steps, place, 1);
    stroke(pen, [...wayDown(place, steps), ...steps.corners], 3.4, 'signal');
  } else {
    const { loop } = loopRound(place, false);
    stroke(pen, loop, 3.4, 'signal');
    drawStops(pen, loop, 1);
  }
}
/** One of the last three drawings, finished, filling its box. */
export function drawRecognitionStill(pen: Pen, panel: 1 | 2 | 3, w: number, h: number) {
  const r: Box = { x: 0, y: 0, w, h };
  if (panel === 1) drawTopTwenty(pen, r, 1, 4);
  if (panel === 2) drawScan(pen, r, 1);
  if (panel === 3) {
    pen.line(0, h - 4, w, h - 4, 3.4, 'signal', 1);
    drawFold(pen, r, 1, w * 0.5, h - 4);
  }
}


/** Everything on the sheet that is drawn with the pen, over the crowd. */
export function drawSheet(pen: Pen, stage: Stage, s: ProofState, plan: HallPlan) {
  const { w, h, narrow } = stage, [camX, camY] = s.camera;
  const at = (panel: number): P2 => [stage.x + (PANELS[panel]![0] - camX) * w, stage.y + (PANELS[panel]![1] - camY) * h];
  const on = (panel: number) => {
    const [px, py] = at(panel);
    return Math.abs(px - stage.x) < w && Math.abs(py - stage.y) < h;
  };
  const floor = groundOf(h, narrow), M = margin(w, narrow), bend = narrow ? 18 : 44, over = Math.max(h * 0.115, narrow ? 80 : 96);
  const inPanel = (panel: number, path: readonly P2[]): P2[] => {
    const [px, py] = at(panel);
    return path.map(([a, b]) => [a + px, b + py]);
  };
  const LINE = 3.4;

  const where = plan.places;
  if (on(0)) drawMe(pen, where, s);
  const gold = goldPath(at(0)[0] + w - M, narrow, where);
  if (on(0) && s.line > 0) {
    const all = lengthOf(gold.path), loopFrom = 1 - lengthOf(gold.loop) / all, first = lengthOf(wayDown(where[0], gold.steps)) / all, last = first + lengthOf(gold.steps.corners) / all;
    drawYears(pen, gold.steps, where[0], range(s.line, first, last));
    stroke(pen, gold.path, LINE, 'signal', 1, 0, s.line);
    drawStops(pen, gold.loop, range(s.line, loopFrom, 1));
  }
  if (on(1)) {
    const r = region(1, w, h, narrow), [px, py] = at(1);
    drawTopTwenty(pen, { ...r, x: r.x + px, y: r.y + py }, s.rise, narrow ? 4 : 7);
  }
  // Down to the Top 20, round its words, and along the ground.
  if (s.toFormation > 0 && (on(0) || on(1))) {
    const [ax, ay] = at(1), R = w - M;
    const path = curved([gold.corner, [ax + R, gold.corner[1]], [ax + R, ay + over], [ax + M, ay + over], [ax + M, ay + floor], [ax + w, ay + floor]], bend);
    stroke(pen, path, LINE, 'signal', 1, 0, s.toFormation);
  }
  if (on(2)) {
    const r = region(2, w, h, narrow), ports = cellPorts(r), out = r.x + r.w + (narrow ? -4 : w * 0.012);
    const [px, py] = at(2);
    drawScan(pen, { ...r, x: r.x + px, y: r.y + py }, s.scan);
    stroke(pen, inPanel(2, curved([[0, floor], [ports.bottom[0], floor], ports.bottom], bend)), LINE, 'signal', 1, 0, s.toCell);
    stroke(pen, inPanel(2, curved([ports.right, [out, ports.right[1]], [out, floor], [w, floor]], bend)), LINE, 'signal', 1, 0, range(s.toBox, 0, 0.55));
  }
  if (on(3)) {
    const r = region(3, w, h, narrow), stand = r.x + r.w * (narrow ? 0.4 : 0.42), road = w * roadAt(narrow);
    const way = curved([[0, floor], [road, floor], [road, h]], bend), total = stand / lengthOf(way);
    stroke(pen, inPanel(3, way), LINE, 'signal', 1, 0, Math.max(range(s.toBox, 0.55, 1) * total, lerp(total, 1, s.toRoad) * (s.toRoad > 0 ? 1 : 0)));
    const go = s.leave ** 1.7 * (narrow ? 2.2 : 1.25), start: P2 = [stand, floor], to = go >= 1 ? null : pointAt(way, lerp(total, 1, go));
    const gone: P2 = to ? [to[0] - start[0], to[1] - start[1]] : [road - stand, h - floor + (go - 1) * h * 1.4];
    const [px, py] = at(3);
    drawFold(pen, { ...r, x: r.x + px, y: r.y + py, h: r.h - 14 }, s.fold, px + stand, py + floor, gone, narrow ? 1.05 * lerp(1, 0.17, smooth(range(s.leave, 0.05, 0.6))) : lerp(1, 0.3, smooth(range(s.leave, 0.1, 0.8))));
  }
}

import { lerp, range, settle, smooth } from '../motion';
import { block, Eye, type P2, type P3, type Pen } from './pen';

/**
 * A winners' podium, drafted, with a flight of stairs up the front of its
 * second step. Sizes are in people. Its front stands at z; the stairs come
 * further towards the viewer. x = 0 is the middle of the second step, where
 * the path up to it runs, so the first step is to the right.
 */
const STEP = 1.36, FIRST = 2.1, THIRD = 0.86, TREAD = 0.27, DEEP = 1.25;
export const SECOND = 1.4, STAIRS = 5;
/** The second step stands this much nearer than the others: it is the one that matters here. */
const JUT = 0.5;
/** Its left and right edge, and how high the winner's head is. */
export const LEFT = -STEP / 2, RIGHT = STEP * 2.5, TOP = FIRST + 1;

/** Where the winner's feet are. */
export const winnerAt: P3 = [STEP, FIRST, DEEP * 0.42];
/** Mine: up the stairs one at a time, then to the middle of the step. x, y, z from the podium's front. */
export function climb(t: number): P3 {
  const u = range(t, 0, 0.82) * STAIRS, i = Math.min(STAIRS - 1, Math.floor(u)), rise = SECOND / STAIRS;
  const y = t >= 0.82 ? SECOND : Math.min(STAIRS, i + smooth(range(u - i, 0, 0.7))) * rise;
  return [0, y, -JUT + lerp(-(STAIRS + 0.4) * TREAD, -0.4 * TREAD, range(t, 0, 0.82)) + smooth(range(t, 0.82, 1)) * (DEEP * 0.42 + 0.4 * TREAD)];
}

/** Where the stairs start, from the podium's front. */
export const FOOT = -JUT - STAIRS * TREAD;

export function drawStand(eye: Eye, z: number, t: number) {
  if (t <= 0) return;
  const grow = (a: number, b: number) => settle(range(t, a, b));
  const steps = [
    { x: 2 * STEP, h: THIRD, u: grow(0.2, 0.66) },
    { x: STEP, h: FIRST, u: grow(0, 0.5) },
    { x: 0, h: SECOND, u: grow(0.12, 0.6) },
  ];
  for (const { x, h, u } of steps) {
    if (u <= 0) continue;
    const top = h * u, l = x - STEP / 2 + 0.1, r = x + STEP / 2 - 0.1;
    block(eye, x, 0, z + DEEP / 2 - (x ? 0 : JUT / 2), STEP, top, DEEP + (x ? 0 : JUT), 1, 'accent', 2);
    if (x === 0) continue; // behind the stairs
    // Its face: a panel, hatched as a draughtsman shades.
    eye.path([[l, 0.1, z], [l, top - 0.1, z], [r, top - 0.1, z], [r, 0.1, z], [l, 0.1, z]], 1.1, 'accent', 0.6 * u);
    for (let i = 1; i < 14; i++) eye.line([lerp(l, r, i / 14), 0.1, z], [lerp(l, r, i / 14), lerp(0.1, top - 0.1, u), z], 1, 'accent', 0.22 * u);
  }
  // The stairs, from the podium out.
  for (let i = STAIRS - 1; i >= 0; i--) {
    const u = grow(0.4 + (STAIRS - i) * 0.07, 0.65 + (STAIRS - i) * 0.07);
    if (u > 0) block(eye, 0, 0, z - JUT - (STAIRS - i - 0.5) * TREAD, STEP * 0.72, ((SECOND * (i + 1)) / STAIRS) * u, TREAD, 1, 'accent', 1.5);
  }
}

/** Light from a lamp above, falling on whoever stands there. */
export function spotlight(pen: Pen, lamp: P2, foot: P2, half: number, t: number) {
  if (t <= 0) return;
  for (let i = 0; i < 8; i++) {
    const w = half * (1 - i / 8);
    pen.quad(lamp[0] - w * 0.12, lamp[1], lamp[0] + w * 0.12, lamp[1], foot[0] + w, foot[1], foot[0] - w, foot[1], 'signal', 0.045 * t);
  }
  for (let i = 0; i < 4; i++) {
    const a = half * (1 - i * 0.18), at = (k: number): P2 => [foot[0] + Math.cos((k / 24) * Math.PI * 2) * a, foot[1] + Math.sin((k / 24) * Math.PI * 2) * a * 0.17];
    for (let k = 1; k < 23; k += 2) pen.quad(...at(0), ...at(k), ...at(k + 1), ...at(Math.min(24, k + 2)), 'signal', 0.14 * t);
  }
}

import { range } from '../motion';

/**
 * Where the drawing is right now. Scroll scenes write it (ScrollTrigger), the
 * engine reads it once per frame. A plain object on purpose: it changes every
 * frame, so it must never go through React state.
 */
export const score = {
  /** Hero form: 0 software, 1 security, 2 AI, and everything between. */
  hero: 0,
  /** How far the action inside each hero form has got, 0–1. */
  act: [0, 0, 0] as [number, number, number],
  /** How much of each project's drawing has arrived, 0–1, in page order. */
  work: [0, 0, 0, 0, 0, 0] as number[],
};

/**
 * How far a scene held for `run` screens has been scrolled, in screens. Goes on
 * counting while it leaves. Measured by the scene, not the window: a phone's
 * window grows when its toolbar folds away, and the scene does not.
 */
export const screensInto = (scene: Element, run: number) => {
  const r = scene.getBoundingClientRect();
  return (-r.top / r.height) * (1 + run);
};

/** The share of a morph each point is in flight for (see POINT_VERT). */
export const FLIGHT = 0.42;

/** How far the drawn line has got when a morph is at p. Labels land on this. */
export const lineFront = (p: number) => Math.min(1, Math.max(0, (p - FLIGHT) / (1 - FLIGHT)));
/** The other way round: the morph that has drawn this much of the line. */
export const withFront = (drawn: number) => FLIGHT + (1 - FLIGHT) * drawn;

/**
 * Work, in beats. A project is held for HOLD; during the first SWAP of it the
 * one before is still leaving. BEAT is a beat in screen heights of scroll.
 */
export const BEAT = 0.72;
export const HOLD = 1.7, SWAP = 0.8;
/** Where the first project's drawing starts, before its scene is held, in screens. */
export const WORK_LEAD = 0.25;
/** Into a held scene, in beats: everything has landed. In-page links stop here. */
export const WORK_REST = 1.3;

/**
 * The hero's scroll: ride down, morph, unlock, morph, resolve. Each action
 * starts as the morph before it lands, so something is always happening but
 * never two large things at full speed.
 */
export const heroForm = (p: number) => range(p, 0.24, 0.37) + range(p, 0.65, 0.77);
export const heroActs = (p: number): [number, number, number] => [range(p, 0, 0.25), range(p, 0.35, 0.63), range(p, 0.74, 0.96)];
/** Scroll progress a click on each discipline goes to: its action complete. */
export const HERO_REST = [0, 0.64, 0.97] as const;

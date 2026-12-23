/**
 * The site's one motion language. Every eased or timed move uses these
 * values; the ones CSS needs live in app/globals.css (--ease-settle,
 * --t-press, --t-ui).
 */

/** Lines drawing and points morphing between forms. */
export const EASE_DRAW = 'power2.inOut';
/** Image opening and closing. No overshoot; can be turned round mid-flight. */
export const SPRING_MOVE = { type: 'spring', bounce: 0, duration: 0.45 } as const;

/** Gliding from one project to the next (seconds). */
export const GLIDE = 1.2;

/** Wheel smoothing. The only smoothing on scroll scenes: scrubs add none. */
export const SCROLL_LERP = 0.1;

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Where x sits between a and b, clamped to 0–1. */
export const range = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => t * t * (3 - 2 * t);
/** Fast, then coming to rest: how things land. */
export const settle = (t: number) => 1 - (1 - t) ** 3;

import type Lenis from 'lenis';
import { SCROLL_LERP } from '@/lib/motion';

/**
 * The one clock. GSAP's ticker is the only requestAnimationFrame loop for
 * scroll scenes, and each tick runs in a fixed order: Lenis moves the page,
 * ScrollTrigger updates the scenes from that position, then the drawing
 * renders. Nothing can be a frame behind anything else.
 *
 * Loaded after hydration, so none of it is in the way of the first paint.
 * Resolves to null for visitors who ask for reduced motion, and in browsers
 * without WebGL: no smoothing, no scroll scenes, and the page shows its
 * finished still state.
 */
export interface Clock {
  gsap: typeof import('gsap').gsap;
  ScrollTrigger: typeof import('gsap/ScrollTrigger').ScrollTrigger;
  lenis: Lenis | null;
}

let clock: Promise<Clock | null> | null = null;
let lenis: Lenis | null = null;
let paused = false;

/** Mouse or trackpad. Touch screens keep the browser's own scrolling. */
export const hasFinePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** The laptop version of the scroll scenes. Must match the pin: variant in tailwind.config.ts. */
export const isPinned = () => document.documentElement.dataset.motion === 'on' && hasFinePointer() && window.matchMedia('(min-width: 1024px)').matches;

/** The browser knows WebGL but can't give us any (blocked, or no GPU): fall back to the still page. */
function canDraw(): boolean {
  const ok = !!document.createElement('canvas').getContext('webgl2');
  if (!ok) delete document.documentElement.dataset.motion;
  return ok;
}

/** The drawing has failed: the same page again, still this time, for the rest of the visit (see app/layout.tsx). */
export function startStill() {
  try {
    if (sessionStorage.getItem('still')) return;
    sessionStorage.setItem('still', '1');
    window.location.reload();
  } catch {
    // Without storage it would fail again, and again.
  }
}

export function startClock(): Promise<Clock | null> {
  clock ??= (async () => {
    if (document.documentElement.dataset.motion !== 'on' || !canDraw()) return null;
    const [{ gsap }, { ScrollTrigger }, { default: LenisClass }] = await Promise.all([
      import('gsap'),
      import('gsap/ScrollTrigger'),
      import('lenis'),
    ]);
    gsap.registerPlugin(ScrollTrigger);
    gsap.ticker.lagSmoothing(0);

    if (hasFinePointer()) {
      // Native smooth scrolling would fight Lenis over #links.
      document.documentElement.removeAttribute('data-smooth-scroll');
      lenis = new LenisClass({ lerp: SCROLL_LERP, anchors: true, smoothKeyboard: true, autoRaf: false });
      lenis.on('scroll', ScrollTrigger.update);
      if (paused) lenis.stop();
      gsap.ticker.add((time) => lenis?.raf(time * 1000));
    }
    return { gsap, ScrollTrigger, lenis };
  })();
  return clock;
}

/** Page scrolling while a dialog is open (see useLockBodyScroll). */
export function pausePageScroll(pause: boolean) {
  paused = pause; // it may not be there yet
  if (pause) lenis?.stop();
  else lenis?.start();
}

/** Straight to a place on the page. Past Lenis, which would go on to where it was heading. */
export function jumpTo(top: number) {
  if (lenis) {
    lenis.resize(); // or it stops at the end of the page as it was
    lenis.scrollTo(top, { immediate: true, force: true });
  } else window.scrollTo({ top, behavior: 'instant' });
}

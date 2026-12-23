'use client';

import { useEffect, type RefObject } from 'react';
import { startClock, type Clock } from '@/lib/clock';

/**
 * Sets up a scroll scene once the clock is running, and removes everything it
 * created on unmount. `setup` never runs under reduced motion, so a scene's
 * markup must be complete and readable without it.
 */
export function useScrollScene(root: RefObject<HTMLElement>, setup: (clock: Clock, root: HTMLElement) => void | (() => void)) {
  useEffect(() => {
    let cancelled = false;
    let revert: (() => void) | undefined;
    startClock().then((clock) => {
      if (!clock || cancelled || !root.current) return;
      const el = root.current;
      const context = clock.gsap.context(() => setup(clock, el), el);
      revert = () => context.revert();
    });
    return () => {
      cancelled = true;
      revert?.();
    };
    // Scenes are set up once; they read live values through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

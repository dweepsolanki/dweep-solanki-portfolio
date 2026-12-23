'use client';

import { useEffect, useRef } from 'react';
import { hasFinePointer, startClock, startStill } from '@/lib/clock';

/**
 * Mounts the WebGL drawing behind the page. The engine is a separate chunk,
 * fetched once the browser is idle. Without WebGL the page is the still one
 * from the start (lib/clock.ts). If the drawing fails later, or the GPU takes
 * it away and does not give it back, the page starts again as the still one.
 */
export function DrawingCanvas() {
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The canvas is made here, not in JSX: on touch screens the engine moves
    // it between scenes, which React must not have an opinion about.
    let cancelled = false;
    let stop = () => {};

    async function start() {
      const clock = await startClock();
      if (!clock || cancelled) return;
      const { createDrawing } = await import('@/lib/drawing/engine');
      if (cancelled || !holder.current) return;
      const touch = !hasFinePointer();
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.className = touch
        ? 'pointer-events-none absolute inset-0 h-full w-full'
        : 'pointer-events-none fixed inset-0 -z-10 h-full w-full';
      holder.current.append(canvas);

      const create = () => createDrawing(canvas, touch).catch(() => null);
      let drawing = await create();
      if (!drawing || cancelled) {
        drawing?.destroy();
        canvas.remove();
        if (!cancelled) startStill();
        return;
      }
      let giveUp = 0;
      // A page in the background gets its context back when it is seen again.
      const wait = () => {
        window.clearTimeout(giveUp);
        giveUp = window.setTimeout(() => (document.hidden ? wait() : startStill()), 4000);
      };
      const tick = (_time: number, delta: number) => drawing?.frame(delta);
      const layout = () => drawing?.layout();
      const lost = (e: Event) => {
        e.preventDefault(); // allows the browser to restore it
        drawing?.destroy();
        drawing = null;
        wait();
      };
      const restored = async () => {
        window.clearTimeout(giveUp);
        const next = await create();
        if (cancelled) next?.destroy();
        else if (next) drawing = next;
        else if (!canvas.getContext('webgl2')?.isContextLost()) startStill(); // else it was lost again, and is waited for
      };
      // Added after Lenis and ScrollTrigger, so it runs last in every tick.
      clock.gsap.ticker.add(tick);
      clock.ScrollTrigger.addEventListener('refresh', layout);
      const sizes = new ResizeObserver(layout);
      sizes.observe(document.body);
      sizes.observe(canvas);
      canvas.addEventListener('webglcontextlost', lost);
      canvas.addEventListener('webglcontextrestored', restored);
      stop = () => {
        clock.gsap.ticker.remove(tick);
        clock.ScrollTrigger.removeEventListener('refresh', layout);
        sizes.disconnect();
        window.clearTimeout(giveUp);
        drawing?.destroy();
        canvas.remove();
      };
    }

    const idle = window.requestIdleCallback ?? ((fn: () => void) => window.setTimeout(fn, 200));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(() => void start(), { timeout: 1500 });
    return () => {
      cancelled = true;
      cancel(id);
      stop();
    };
  }, []);

  return <div ref={holder} aria-hidden="true" />;
}

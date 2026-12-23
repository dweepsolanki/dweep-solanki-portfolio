'use client';

import { useEffect, useRef, useState } from 'react';
import { isPinned, startClock } from '@/lib/clock';
import { fitForm, placed, rounded, trailRoutes, type Box } from '@/lib/drawing/trail';
import { trailForms } from '@/lib/drawing/trailForms';
import { projects } from '@/data/projects';
import { projectForms } from '@/lib/drawing/projectForms';
import { heroFormsFor } from '@/lib/drawing/heroForms';
import { lerp, range, smooth } from '@/lib/motion';

const LINES = 5;
/** Drawing happens at this height of the screen. */
const PEN = 0.74;

/**
 * The line from the hero to Work, and the four drawings on it, for phones and
 * for anyone without the live drawing. On a phone it is drawn by the scroll;
 * under reduced motion it is simply there. On laptops the WebGL drawing does
 * this instead (lib/drawing/engine.ts) and all of it is hidden.
 *
 * It is one SVG laid over the page once the layout is known, scrolling with
 * the page natively, so it can't trail behind the text.
 */
export function Trail() {
  const svg = useRef<SVGSVGElement>(null);
  const [shape, setShape] = useState<{ width: number; height: number; paths: string[] } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let stop = () => {};
    const slots = trailForms.map((_, i) => document.querySelector<HTMLElement>(`[data-draw="trail-${i}"]`));
    let ends: [number, number][] = [];
    let scrubbed = false;

    /** The drawings and lines as they are at this scroll position. */
    function draw() {
      if (!scrubbed || !svg.current) return;
      const vh = window.innerHeight, pen = window.scrollY + vh * PEN;
      svg.current.querySelectorAll('path').forEach((path, i) => {
        const [a, b] = ends[i] ?? [0, 0];
        path.style.strokeDashoffset = String(1 - range(pen, a, Math.max(b, a + 90)));
      });
      slots.forEach((slot, i) => {
        const art = slot?.firstElementChild as SVGSVGElement | null;
        if (!slot || !art) return;
        const r = slot.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return;
        const q = range(r.top + r.height * 0.5, vh * 0.86, vh * 0.42);
        const hidden = 100 * (1 - range(q, 0, i ? 0.5 : 0.45));
        // About is drawn from the right, where the line comes in; the rest from the left.
        art.style.clipPath = hidden > 0 ? `inset(-20% ${i ? hidden : -5}% -20% ${i ? -5 : hidden}%)` : '';
        const part = (n: number) => art.querySelector<SVGGElement>(`[data-part="${n}"]`);
        if (i === 0) {
          const span = part(1), cart = part(2);
          if (span) span.style.opacity = String(range(q, 0.42, 0.66));
          if (cart) {
            cart.style.opacity = String(range(q, 0.66, 0.72));
            cart.setAttribute('transform', `translate(${lerp(-1900, 0, smooth(range(q, 0.7, 1)))} 0)`);
          }
        }
        if (i === 2) part(1)?.setAttribute('transform', `translate(${-740 * (1 - smooth(range(q, 0.15, 0.85)))} 0)`);
      });
    }

    function measure() {
      if (cancelled) return;
      if (isPinned() || slots.some((s) => !s)) return setShape(null);
      const main = svg.current?.parentElement;
      const first = [...document.querySelectorAll<HTMLElement>(`[data-draw="work-${projects[0]!.id}"], [data-draw="work-${projects[0]!.id}-tall"]`)].find((el) => el.offsetWidth > 0);
      const voice = document.querySelector<HTMLElement>('[data-draw="hero-2"]');
      const stage = voice?.closest<HTMLElement>('[data-draw-host]'), hero = voice?.closest('[data-scene]');
      if (!main || !first || !hero || !voice || !stage) return;
      const o = main.getBoundingClientRect();
      const box = (el: Element): Box => {
        const r = el.getBoundingClientRect();
        return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
      };
      const moving = document.documentElement.dataset.motion === 'on'; // else the hero never gets to its answer
      const narrow = window.innerWidth < 1024, tall = first.dataset.draw!.endsWith('tall');
      const forms = trailForms.map(({ form, entry, exit }, i) => {
        const pose = form.pose(form.still), xf = fitForm(form, box(slots[i]!), form.fit), rot = [form.view.ry, form.view.rx] as const;
        return { entry: placed(entry.at, entry.part, pose, rot, xf), exit: placed(exit.at, exit.part, pose, rot, xf) };
      });
      // The hero's answer, where it is as the hero lets go of the screen.
      const h = box(hero), s = box(stage), v = box(voice), ai = heroFormsFor(window.innerWidth < 768)[2]!;
      const answer = ai.trace[ai.trace.length - 1]![1];
      const margin = narrow ? 12 : Math.max(16, o.width * 0.02);
      const said = placed(answer, 0, ai.pose(1), [ai.view.ry, ai.view.rx], fitForm(ai, { ...v, y: h.y + h.h - s.h + v.y - s.y }, ai.fit));
      const to = box(first), view = projectForms[projects[0]!.id]![tall ? 'tall' : 'wide'].view.box;
      const routes = trailRoutes({
        width: o.width,
        narrow,
        from: moving ? [Math.min(said[0], o.width - margin), said[1]] : [o.width - margin, h.y + h.h],
        forms,
        gaps: [...document.querySelectorAll('[data-trail-gap]')].map((el) => box(el).y),
        to: [to.x, to.y + ((1.35 - view[1]) / (view[3] - view[1])) * to.h],
      });
      ends = routes.map((p) => [o.top + window.scrollY + p[0]![1], o.top + window.scrollY + p[p.length - 1]![1]]);
      // Not before the hero has said it.
      ends[0]![0] = Math.max(ends[0]![0], o.top + window.scrollY + h.y + h.h - window.innerHeight * (1 - PEN));
      setShape({
        width: o.width,
        height: Math.ceil(to.y + to.h),
        paths: routes.map((p) => rounded(p, narrow ? 18 : 44).map(([x, y], i) => `${i ? 'L' : 'M'}${x!.toFixed(1)} ${y!.toFixed(1)}`).join('')),
      });
      requestAnimationFrame(draw);
    }

    const sizes = new ResizeObserver(measure);
    sizes.observe(document.body);
    void startClock().then((clock) => {
      if (cancelled) return;
      measure();
      if (!clock) return;
      scrubbed = !isPinned();
      const onRefresh = () => {
        scrubbed = !isPinned();
        measure();
      };
      let at = -1;
      const onTick = () => {
        if (window.scrollY === at) return;
        at = window.scrollY;
        draw();
      };
      clock.gsap.ticker.add(onTick);
      clock.ScrollTrigger.addEventListener('refresh', onRefresh);
      stop = () => {
        clock.gsap.ticker.remove(onTick);
        clock.ScrollTrigger.removeEventListener('refresh', onRefresh);
      };
    });
    return () => {
      cancelled = true;
      sizes.disconnect();
      stop();
    };
  }, []);

  return (
    <svg ref={svg} data-trail-svg aria-hidden="true" width={shape?.width ?? 0} height={shape?.height ?? 0} className="pointer-events-none absolute left-0 top-0 -z-10 text-accent" fill="none" stroke="currentColor">
      {Array.from({ length: LINES }, (_, i) => (
        <path key={i} d={shape?.paths[i] ?? ''} pathLength="1" strokeWidth="2.5" strokeDasharray="1 2" />
      ))}
    </svg>
  );
}

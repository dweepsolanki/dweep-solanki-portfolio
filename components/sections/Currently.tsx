'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { ChapterMarker } from '@/components/chapter/ChapterMarker';
import { SceneStill } from '@/components/drawing/SceneStill';
import { SkipScene } from '@/components/motion/SkipScene';
import { useScrollScene } from '@/components/motion/useScrollScene';
import { closing, CLOSES, DISC, drawRig, OPENS, rig, rigAt, rigRun, RIG_REST } from '@/lib/drawing/rig';
import { screensInto } from '@/lib/drawing/score';
import { handover } from '@/lib/handover';
import { lerp, range } from '@/lib/motion';

const NOW = [
  { label: 'STATUS', value: 'Customer Success Manager at Elevatoz Loyalty' },
  { label: 'FOCUS', value: 'Bridging customers, product and engineering to turn feedback into shipped value' },
  { label: 'BUILDING', value: 'Software Engineering · Cybersecurity · Product · AI' },
  { label: 'INTERESTED IN', value: 'Meaningful engineering and product challenges' },
];
/** Two to each side of the stage. */
const SEATS = ['lg:left-[4%] lg:top-[41%]', 'lg:left-[4%] lg:top-[63%]', 'lg:left-[77%] lg:top-[41%]', 'lg:left-[77%] lg:top-[63%]'];
/** The same places on a page without motion, on a sheet of 1440 × 900. */
const STILL = [{ x: 410, y: 158, w: 619, h: 641 }, ...[[58, 369], [58, 567], [1109, 369], [1109, 567]].map(([x, y]) => ({ x: x!, y: y!, w: 274, h: 110 }))];

/**
 * Currently. A theatre: the mobile's rods become the lights, I walk to the
 * middle of the stage, and four lamps come on over what is true right now.
 * Then all four turn to me, and the drawing opens into the photo of me on a
 * stage, which is shown whole and exactly as it was taken.
 *
 * The drawing is lib/drawing/rig.ts. It stands where the photo will be, so it
 * is told where the page has put the photo and the words.
 */
export function Currently() {
  const scene = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLElement>(null);
  const skip = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLDivElement | null)[]>([]);

  useScrollScene(scene, ({ ScrollTrigger }, trigger) => {
    const stage = trigger.firstElementChild as HTMLElement;
    const measure = () => {
      const s = stage.getBoundingClientRect();
      rig.places = [photo.current!, ...items.current].map((el) => {
        const r = el!.getBoundingClientRect();
        return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
      });
    };
    const update = () => {
      const narrow = window.innerWidth < 1024, run = rigRun(narrow), y = screensInto(trigger, run), s = rigAt(y, narrow);
      handover(stage, y, run, [0.12, 0.17]);
      // At the end everything goes dark but the light on me.
      const shut = closing(y - run), rest = 1 - range(y - run, 0, 0.08);
      // Once the lights are down there is dark paper behind the drawing.
      trigger.parentElement!.style.backgroundColor = s.dark < 1 || y > run ? '' : 'rgb(var(--paper))';
      if (words.current) words.current.style.opacity = String(s.words * rest);
      if (skip.current) skip.current.style.opacity = String(s.words * rest);
      items.current.forEach((el, i) => {
        // Phones: the photo's name takes their place.
        if (el) el.style.opacity = String(s.lamps[i]! * (narrow ? 1 - range(s.turn, 0, 0.5) : rest));
      });
      // The light opens on the photo from where I stand.
      if (photo.current) {
        const { offsetWidth: w, offsetHeight: h } = photo.current, whole = Math.hypot(w, h) * 0.6, at = (i: 0 | 1) => (lerp(OPENS[i], CLOSES[i], shut) * 100).toFixed(2);
        photo.current.style.clipPath = `circle(${(shut > 0 ? lerp(whole, DISC(stage.offsetHeight, narrow), shut) : s.photo * whole).toFixed(1)}px at ${at(0)}% ${at(1)}%)`;
      }
      if (name.current) name.current.style.opacity = String(range(s.photo, 0.75, 1) * rest);
    };
    measure();
    ScrollTrigger.create({ trigger, start: 'top bottom', end: 'bottom top', onUpdate: update, onRefresh: () => { measure(); update(); } });
  });

  return (
    <section id="right-now" className="dark pointer-events-none relative bg-paper text-ink moving:[scroll-margin-top:-36svh] moving:-mt-[100svh] moving:bg-transparent">
      <div data-header="dark" className="absolute inset-x-0 bottom-0 top-0 moving:top-[12svh]" />
      <div data-nav className="absolute inset-x-0 bottom-0 top-0 moving:top-[65svh]" />
      <div
        ref={scene}
        data-scene
        style={{ '--run': `${(1 + rigRun(false)) * 100}svh`, '--run-tall': `${(1 + rigRun(true)) * 100}svh` } as React.CSSProperties}
        className="relative moving:h-[var(--run-tall)] moving:lg:h-[var(--run)]"
      >
        <div
          data-draw-host
          data-rig-stage
          className="pointer-events-auto relative px-6 py-24 md:px-[4vw] lg:h-[62.5vw] lg:p-0 moving:sticky moving:z-[2] moving:top-0 moving:h-[100svh] moving:min-h-[34rem] moving:overflow-hidden moving:p-0 moving:opacity-0 moving:lg:h-[100svh]"
        >
          <SceneStill width={1440} height={900} className="absolute inset-0 hidden lg:block" draw={(pen) => drawRig(pen, { x: 0, y: 0, w: 1440, h: 900, narrow: false }, RIG_REST, STILL, [1, 1, 1, 1, 1, 1])} />

          <div ref={words} className="relative z-10 lg:absolute lg:left-[4%] lg:top-[21%] moving:absolute moving:left-6 moving:top-[7.4rem] moving:opacity-0 moving:lg:left-[4%] moving:lg:top-[max(21%,9.75rem)]">
            <ChapterMarker label="07B / CURRENTLY" className="mb-2 block lg:mb-4" />
            <h2 className="font-display text-3xl font-bold text-ink lg:text-row">Right now</h2>
          </div>

          <figure className="relative mx-auto mt-10 max-w-md lg:absolute lg:left-1/2 lg:top-[17.5%] lg:mt-0 lg:w-[43vw] lg:max-w-none lg:-translate-x-1/2 moving:absolute moving:left-1/2 moving:top-[12.25rem] moving:mt-0 moving:w-max moving:-translate-x-1/2 moving:lg:top-[max(17.5%,9rem)] moving:lg:w-[min(43vw,67svh,calc(100svh-15rem))]">
            {/* 1320 × 1366, whole and untouched. */}
            <div ref={photo} className="relative aspect-[1320/1366] w-full moving:h-[min(40svh,calc(100svh-28.5rem))] moving:w-auto moving:lg:h-auto moving:lg:w-full moving:[clip-path:circle(0%)]">
              <Image src="/images/personal/dweep-solanki.png" alt="Dweep Solanki" fill sizes="(min-width: 1024px) 43vw, (min-width: 640px) 448px, 90vw" className="object-cover" />
            </div>
            <figcaption ref={name} className="mt-4 text-center moving:opacity-0">
              <p className="font-display text-xl font-semibold text-ink">Dweep Solanki</p>
              <p className="label mt-1 text-ink-muted">The person behind the work.</p>
            </figcaption>
          </figure>

          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:static lg:mt-0 lg:block moving:absolute moving:inset-x-6 moving:top-[calc(13rem+min(40svh,100svh-28.5rem))] moving:mt-0 moving:grid-cols-2 moving:gap-x-5 moving:gap-y-4 moving:[@media(max-height:700px)]:gap-y-2.5 moving:lg:static">
            {NOW.map((item, i) => (
              <div key={item.label} ref={(el) => { items.current[i] = el; }} className={`relative z-10 lg:absolute lg:w-[19%] moving:opacity-0 ${SEATS[i]}`}>
                <p className="label text-signal">{item.label}</p>
                <p className="mt-2 text-base text-ink lg:text-xl moving:text-sm moving:max-lg:[@media(max-height:700px)]:mt-1 moving:max-lg:[@media(max-height:700px)]:leading-snug moving:lg:text-xl">{item.value}</p>
              </div>
            ))}
          </div>
          <div ref={skip}>
            <SkipScene href="#contact" to="Contact" />
          </div>
        </div>
      </div>
    </section>
  );
}

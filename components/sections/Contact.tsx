'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { Linkedin, Github, Mail } from 'lucide-react';
import { ChapterMarker } from '@/components/chapter/ChapterMarker';
import { SceneStill } from '@/components/drawing/SceneStill';
import { useScrollScene } from '@/components/motion/useScrollScene';
import { jumpTo, startClock } from '@/lib/clock';
import { cityAt, CITY_REST, CITY_RUN, drawCity, drawStart, plot } from '@/lib/drawing/city';
import { screensInto } from '@/lib/drawing/score';
import { handover } from '@/lib/handover';
import { range } from '@/lib/motion';

const LINKS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/dweep-solanki/', icon: Linkedin },
  { label: 'GitHub', href: 'https://github.com/dweepsolanki', icon: Github },
  { label: 'Email', href: 'mailto:shwetdweep@gmail.com', icon: Mail },
];
const REST = cityAt(CITY_REST);
const LARGE = 'absolute inset-0 hidden h-full lg:block';
/** Phones: the still drawings lie on top of each other, over a space kept for them. */
const SMALL = 'absolute bottom-[14.5rem] left-0 !overflow-hidden lg:hidden';

/** The finished city, by day and by night. Large, so being on a link must not draw it again. */
const StillCity = memo(function StillCity() {
  return [false, true].map((night) => (
    <div key={String(night)} className={night ? 'hidden dark:block' : 'dark:hidden'}>
      <SceneStill width={1440} height={900} className={LARGE} draw={(pen) => drawCity(pen, { x: 0, y: 0, w: 1440, h: 900, narrow: false }, REST, night, 0)} />
      <SceneStill width={390} height={390} className={SMALL} draw={(pen) => drawCity(pen, { x: 0, y: -240, w: 390, h: 844, narrow: true }, REST, night, 0)} />
    </div>
  ));
});
/** What starts to stand on the plot. */
const StillStart = memo(function StillStart() {
  return (
    <>
      <SceneStill width={1440} height={900} className={LARGE} draw={(pen) => drawStart(pen, { x: 0, y: 0, w: 1440, h: 900, narrow: false })} />
      <SceneStill width={390} height={390} className={SMALL} draw={(pen) => drawStart(pen, { x: 0, y: -240, w: 390, h: 844, narrow: true })} />
    </>
  );
});

/**
 * Contact. The whole way here as one city across the water, by day or by
 * night, and one empty plot on this side of it. Being on a link starts the
 * building.
 *
 * The drawing is lib/drawing/city.ts. The page ends on this frame, so the
 * footer is part of it.
 */
export function Contact({ buildYear }: { buildYear: number }) {
  const scene = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLDivElement>(null);

  // Starts at the build year so the client's first render matches the
  // static HTML, then moves to the current year (the static page is only
  // rebuilt on deploy, so a hard-coded or build-time year would go stale).
  const [year, setYear] = useState(buildYear);
  useEffect(() => setYear(new Date().getFullYear()), []);

  // The still city is a large drawing, so it is made only where it is shown.
  const [still, setStill] = useState(false);
  useEffect(() => void startClock().then((clock) => setStill(!clock)), []);
  const [building, setBuilding] = useState(false);
  const build = (on: boolean) => {
    plot.wanted = on;
    setBuilding(on);
  };

  useScrollScene(scene, ({ ScrollTrigger }, trigger) => {
    const update = () => {
      const y = screensInto(trigger, CITY_RUN), s = cityAt(y);
      handover(trigger.firstElementChild as HTMLElement, Math.min(y, CITY_RUN), CITY_RUN); // the last one: never over
      if (words.current) words.current.style.opacity = String(s.words);
      // The links are there from the start.
      if (ground.current) ground.current.style.opacity = String(range(y, 0.18, 0.26));
    };
    ScrollTrigger.create({ trigger, start: 'top bottom', end: 'bottom top', onUpdate: update, onRefresh: update });
    return () => (plot.wanted = false);
  });

  /** A link reached with the keyboard: show the city it belongs to. */
  async function onFocus() {
    build(true);
    const clock = await startClock(), el = scene.current;
    if (!clock || !el || screensInto(el, CITY_RUN) > 0.6) return;
    jumpTo(el.getBoundingClientRect().top + window.scrollY + window.innerHeight * CITY_REST);
  }

  return (
    <section id="contact" className="pointer-events-none relative moving:-mt-[100svh] moving:[scroll-margin-top:-90svh]">
      <div data-header="page" className="absolute inset-x-0 bottom-0 top-0 moving:top-[26svh]" />
      <div data-nav className="absolute inset-x-0 bottom-0 top-0 moving:top-[70svh]" />
      <div ref={scene} data-scene style={{ '--run': `${(1 + CITY_RUN) * 100}svh` } as React.CSSProperties} className="relative moving:h-[var(--run)]">
        <div
          data-draw-host
          data-city-stage
          className="pointer-events-auto relative overflow-hidden pt-24 lg:h-[max(62.5vw,46rem)] moving:sticky moving:top-0 moving:h-[100svh] moving:min-h-[34rem] moving:p-0 moving:opacity-0 moving:lg:h-[100svh]"
        >
          <div ref={words} className="relative z-10 px-6 text-center lg:absolute lg:inset-x-0 lg:top-[10.5%] moving:absolute moving:inset-x-0 moving:top-[5.25rem] moving:opacity-0 moving:lg:top-[10.5%]">
            <ChapterMarker label="08 / CONTACT" className="mb-2 block lg:mb-4 moving:lg:[@media(max-height:700px)]:mb-2" />
            <h2 className="font-display text-thought font-bold text-ink moving:lg:[@media(max-height:700px)]:text-3xl">
              Have a hard problem? <span className="block text-accent">Let&apos;s build something.</span>
            </h2>
            <p className="mx-auto mt-3 max-w-md text-base text-ink-muted lg:hidden moving:[@media(max-height:760px)]:text-sm">
              Interested in ambitious problems across software, cybersecurity, AI and product.
            </p>
          </div>

          <div className="lg:hidden moving:hidden" style={{ height: 'calc(100vw + 1.5rem)' }} />
          {still && <StillCity />}
          {still && (
            <div className={`transition-opacity duration-150 ${building ? '' : 'opacity-0'}`}>
              <StillStart />
            </div>
          )}

          <div ref={ground} className="relative z-10 px-6 pb-6 pt-8 lg:absolute lg:inset-x-0 lg:bottom-0 lg:px-[4vw] lg:pb-5 lg:[@media(max-height:780px)]:pb-3 moving:absolute moving:inset-x-0 moving:bottom-0 moving:pt-0 moving:opacity-0">
            <p className="hidden text-center text-xl text-ink-muted lg:block lg:[@media(max-height:780px)]:text-base">Interested in ambitious problems across software, cybersecurity, AI and product.</p>
            <ul className="grid grid-cols-3 gap-2 sm:mx-auto sm:max-w-xl lg:mt-5 lg:max-w-[46rem] lg:gap-4 lg:[@media(max-height:780px)]:mt-3">
              {LINKS.map((link) => {
                const away = link.href.startsWith('http');
                return (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      target={away ? '_blank' : undefined}
                      rel={away ? 'noopener noreferrer' : undefined}
                      title={link.label === 'Email' ? 'Email shwetdweep@gmail.com' : undefined}
                      onPointerEnter={() => build(true)}
                      onPointerLeave={(e) => {
                        // A tap has no way of leaving: what it started stays.
                        if (e.pointerType === 'mouse') build(false);
                      }}
                      onFocus={() => void onFocus()}
                      onBlur={() => build(false)}
                      className="press flex min-h-14 items-center justify-center gap-2 rounded border border-line-strong bg-surface font-display text-base font-semibold text-ink hover:border-accent hover:text-accent lg:min-h-[4.25rem] lg:gap-3 lg:text-2xl lg:[@media(max-height:780px)]:min-h-12 lg:[@media(max-height:780px)]:text-xl"
                    >
                      <link.icon aria-hidden="true" className="h-[1.1em] w-[1.1em]" />
                      {link.label}
                      {away && <span className="sr-only"> (opens in a new tab)</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
            <footer className="mt-5 grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1 border-t border-line pt-4 text-sm text-ink-muted lg:mt-6 lg:flex lg:justify-between lg:[@media(max-height:780px)]:mt-3 lg:[@media(max-height:780px)]:pt-2.5">
              <p className="font-display text-base font-semibold text-ink">Dweep Solanki</p>
              <p className="label whitespace-nowrap text-right">SOFTWARE × SECURITY × AI</p>
              <p>Built with curiosity.</p>
              <p className="text-right">© {year}</p>
            </footer>
          </div>
        </div>
      </div>
    </section>
  );
}

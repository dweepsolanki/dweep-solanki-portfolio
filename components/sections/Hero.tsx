'use client';

import { useEffect, useRef, useState } from 'react';
import { HeroStill } from '@/components/drawing/HeroStill';
import { ChapterMarker } from '@/components/chapter/ChapterMarker';
import { TitleBlock } from '@/components/hero/TitleBlock';
import { useScrollScene } from '@/components/motion/useScrollScene';
import { useReducedMotionSafe } from '@/components/motion/useReducedMotionSafe';
import { startClock } from '@/lib/clock';
import { heroFormsFor } from '@/lib/drawing/heroForms';
import { HERO_REST, heroActs, heroForm, score } from '@/lib/drawing/score';
import { EASE_DRAW } from '@/lib/motion';

const KEYWORDS = ['ENGINEER', 'BUILDER', 'SECURITY', 'AI', 'PRODUCT', 'STARTUPS', 'SYSTEMS'];
const DISCIPLINES = ['Software', 'Security', 'AI'];
/** The box each drawing is fitted into; the still and the live drawing both
    use it. All run the full width, behind the name. */
const SLOTS = [
  'inset-0',
  '-inset-x-[7vw] top-[12rem] bottom-[16rem] lg:-inset-x-[3vw] lg:bottom-auto lg:top-[8svh] lg:h-[62svh]',
  'inset-x-0 top-[4.5rem] bottom-[18rem] lg:bottom-auto lg:top-[9svh] lg:h-[62svh]',
];

/**
 * The opening scene. The name is real text in the server HTML and never
 * animates (it is the page's LCP element). Behind it one drawing fills the
 * screen: a system you ride down through, a lock that opens, a voice that is
 * understood. The scroll plays each one and turns it into the next; pointing
 * at a discipline does the same.
 */
export function Hero() {
  const scene = useRef<HTMLElement>(null);
  /** Form position and actions from the scroll, and how far a hovered
      discipline pulls the position away and plays its own action. */
  const pos = useRef({ scroll: 0, pull: 0, play0: 0, play1: 0, play2: 0, acts: [0, 0, 0] });
  const [form, setForm] = useState(0);
  const [stillForm, setStillForm] = useState(0);
  const reduceMotion = useReducedMotionSafe();
  const [narrow, setNarrow] = useState(false); // which lock the still shows
  useEffect(() => setNarrow(window.innerWidth < 768), []);

  const publish = () => {
    const { scroll, pull, play0, play1, play2, acts } = pos.current;
    score.hero = Math.min(2, Math.max(0, scroll + pull));
    score.act = [Math.max(acts[0]!, play0), Math.max(acts[1]!, play1), Math.max(acts[2]!, play2)];
    show(Math.round(score.hero));
  };
  const show = (i: number) => {
    setForm(i);
    // The still is hidden while the live drawing runs: don't redraw it mid-scroll.
    if (document.documentElement.dataset.gl !== 'on') setStillForm(i);
  };

  useScrollScene(scene, ({ ScrollTrigger }, trigger) => {
    ScrollTrigger.create({
      trigger,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: ({ progress }) => {
        pos.current.scroll = heroForm(progress);
        pos.current.acts = heroActs(progress);
        publish();
      },
      onRefresh: ({ progress }) => {
        pos.current.scroll = heroForm(progress);
        pos.current.acts = heroActs(progress);
        publish();
      },
    });
  });

  useEffect(
    () => () => {
      score.hero = 0;
      score.act = [0, 0, 0];
    },
    []
  );

  /** Pull the drawing to a form, or let it go back to where the scroll has it. */
  async function pull(target: number | null) {
    const clock = await startClock();
    if (!clock) {
      if (target !== null) show(target);
      return;
    }
    clock.gsap.to(pos.current, {
      pull: target === null ? 0 : target - pos.current.scroll,
      duration: 0.9,
      ease: EASE_DRAW,
      overwrite: true, // starts again from wherever the drawing is now
      onUpdate: publish,
    });
    clock.gsap.to(pos.current, {
      play0: target === 0 ? 1 : 0,
      play1: target === 1 ? 1 : 0,
      play2: target === 2 ? 1 : 0,
      duration: target === null ? 0.9 : 2.4,
      delay: target === null ? 0 : 0.45,
      ease: 'sine.inOut',
      onUpdate: publish,
    });
  }

  function goTo(i: number) {
    const el = scene.current;
    if (!el) return;
    const run = el.offsetHeight - window.innerHeight;
    if (reduceMotion || run < 10) {
      show(i);
      return;
    }
    void pull(null);
    void startClock().then((clock) => {
      const top = el.offsetTop + run * HERO_REST[i]!;
      if (clock?.lenis) clock.lenis.scrollTo(top);
      else window.scrollTo({ top, behavior: 'smooth' });
    });
  }

  return (
    <>
      <section ref={scene} data-scene className="relative moving:h-[270svh] moving:lg:h-[330svh]">
        <div data-draw-host className="sticky top-0 flex h-[100svh] min-h-[34rem] flex-col overflow-hidden px-6 pb-5 pt-20 md:px-[4vw] lg:pb-0 lg:[@media(max-height:700px)]:pt-14">
          {SLOTS.map((slot, i) => (
            <div key={i} data-draw={`hero-${i}`} aria-hidden="true" className={`pointer-events-none absolute ${slot}`}>
              {stillForm === i && <HeroStill form={heroFormsFor(narrow)[i]!} className={i === 0 ? 'hero-stack' : ''} />}
            </div>
          ))}

          {/* Keeps the lines off the header, which has no background at the top. */}
          <div aria-hidden="true" className="quiet absolute inset-x-0 top-0 h-9" />
          <ChapterMarker label="01 / INTRODUCTION" className="quiet relative block w-fit" />
          <h1 className="relative z-10 mt-3 font-display text-name font-bold text-ink">
            <span className="block">Dweep</span> <span className="block">Solanki</span>
          </h1>

          <div className="relative mt-auto grid gap-5 lg:grid-cols-12 lg:items-end lg:pb-8 lg:[@media(max-height:700px)]:pb-4">
            <div className="quiet relative w-fit lg:col-span-7">
              <p className="font-display text-xl font-semibold text-ink md:text-2xl">Builder across software, security &amp; AI</p>
              <p className="label mt-1 text-accent">CUSTOMERS · PRODUCT · ENGINEERING</p>
              <p className="mt-3 max-w-[34rem] text-base leading-relaxed text-ink-muted md:text-xl">
                I build technology at the intersection of software, security, AI and real-world problems.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <a
                  href="#work"
                  className="press inline-flex min-h-11 items-center rounded bg-accent-fill px-5 py-2.5 text-base font-medium text-on-accent hover:bg-accent-fill-hover"
                >
                  Explore my work →
                </a>
                <a
                  href="#contact"
                  className="press inline-flex min-h-11 items-center rounded border border-line-strong bg-paper px-5 py-2.5 text-base font-medium text-ink hover:border-accent hover:text-accent"
                >
                  Let&apos;s talk
                </a>
              </div>
            </div>

            <ul className="quiet relative order-first flex w-fit gap-5 lg:order-none lg:col-span-5 lg:flex-col lg:items-end lg:gap-0 lg:justify-self-end" onPointerLeave={(e) => e.pointerType === 'mouse' && void pull(null)}>
              {DISCIPLINES.map((name, i) => (
                <li key={name}>
                  <button
                    type="button"
                    aria-pressed={form === i}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && void pull(i)}
                    onClick={() => goTo(i)}
                    className={`press inline-flex min-h-11 items-center font-display text-xl font-semibold transition-colors duration-100 motion-reduce:transition-none lg:text-3xl ${
                      form === i ? 'text-accent' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <TitleBlock strip className="relative -mx-[4vw] hidden lg:block" />
          {/* A few points stand nearer than the rest, clear of the name. */}
          <canvas data-draw-front aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 h-full w-full" />
        </div>
      </section>

      <div className="px-6 pt-12 md:px-[4vw] lg:pt-[12svh]">
        <TitleBlock className="mb-12 lg:hidden" />
        <ul className="quiet relative flex flex-wrap gap-x-5 gap-y-1 font-display text-base font-medium text-ink-muted lg:justify-between lg:gap-x-8 lg:text-xl">
          {KEYWORDS.map((word) => (
            <li key={word}>{word}</li>
          ))}
        </ul>
      </div>
    </>
  );
}

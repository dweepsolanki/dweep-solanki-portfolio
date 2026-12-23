'use client';

import { useRef, useState } from 'react';
import { ChapterMarker } from '@/components/chapter/ChapterMarker';
import { SceneStill } from '@/components/drawing/SceneStill';
import { SkipScene } from '@/components/motion/SkipScene';
import { useScrollScene } from '@/components/motion/useScrollScene';
import { timeline } from '@/data/timeline';
import { startClock } from '@/lib/clock';
import { drawLandmark, journeyAt, JOURNEY_REST, JOURNEY_RUN } from '@/lib/drawing/road';
import { screensInto } from '@/lib/drawing/score';

/**
 * Journey. My line, out of Proof, turns out to be a road: the viewer comes
 * down onto it and travels it, and at each stop something builds itself. The
 * road goes on past the last one and stops being finished.
 *
 * The drawing is lib/drawing/road.ts, made by the engine; this component owns
 * the words and shows them by the same clock (journeyAt). Without the live
 * drawing it is a list down one line, with every landmark built.
 */
export function Journey() {
  const scene = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const stops = useRef<(HTMLLIElement | null)[]>([]);
  const [current, setCurrent] = useState(-1);

  useScrollScene(scene, ({ ScrollTrigger }, trigger) => {
    const update = () => {
      const s = journeyAt(screensInto(trigger, JOURNEY_RUN));
      if (title.current) title.current.style.opacity = String(s.title);
      s.words.forEach((t, i) => {
        const el = stops.current[i];
        if (!el) return;
        el.style.opacity = String(t);
        el.style.transform = t < 1 ? `translate3d(0, ${(1 - t) * 14}px, 0)` : '';
      });
      setCurrent(Math.round(s.along) >= 0 && s.along > -0.5 ? Math.round(s.along) : -1);
    };
    ScrollTrigger.create({ trigger, start: 'top bottom', end: 'bottom top', onUpdate: update, onRefresh: update });
  });

  async function goTo(i: number) {
    const clock = await startClock(), el = scene.current;
    if (!clock || !el) return;
    const top = el.getBoundingClientRect().top + window.scrollY + window.innerHeight * JOURNEY_REST[i]!;
    if (clock.lenis) clock.lenis.scrollTo(top);
    else window.scrollTo({ top, behavior: 'smooth' });
  }

  return (
    <section id="journey" className="relative">
      <div ref={scene} data-scene style={{ '--run': `${(1 + JOURNEY_RUN) * 100}svh` } as React.CSSProperties} className="relative moving:h-[var(--run)]">
        <div data-draw-host data-road-stage className="relative px-6 py-24 md:px-[4vw] moving:sticky moving:top-0 moving:h-[100svh] moving:min-h-[34rem] moving:overflow-hidden moving:p-0">
          <span aria-hidden="true" className="line-relay inset-y-0 left-[87%] w-[3.4px] -translate-x-1/2 bg-accent lg:left-[82%]" />
          <div ref={title} className="relative z-10 moving:absolute moving:left-6 moving:right-[20vw] moving:top-24 moving:md:left-[4vw] moving:lg:right-auto moving:lg:top-[24svh] moving:lg:w-[56vw]">
            <ChapterMarker label="06 / JOURNEY" className="mb-4 block" />
            <h2 className="font-display text-row font-bold text-ink lg:text-verdict">Where I&apos;ve been building</h2>
            <p className="mt-6 max-w-xl text-base text-ink-muted lg:text-xl">
              A chronology of systems, teams and independent experiments—less a résumé, more a record of momentum.
            </p>
          </div>

          <ol className="relative mt-20 space-y-24 border-l-[3px] border-accent pl-8 lg:pl-16 moving:static moving:mt-0 moving:space-y-0 moving:border-0 moving:p-0">
            {timeline.map((entry, i) => (
              <li
                key={entry.id}
                ref={(el) => {
                  stops.current[i] = el;
                }}
                className={`relative grid items-center gap-x-[4vw] gap-y-6 lg:grid-cols-[1fr_1.2fr] moving:absolute moving:left-6 moving:right-6 moving:top-20 moving:z-10 moving:block moving:opacity-0 moving:md:left-[4vw] moving:lg:top-[17svh] moving:lg:[@media(max-height:840px)]:top-20 ${
                  i === 1 ? 'moving:lg:left-[60vw] moving:lg:right-[3vw]' : 'moving:lg:right-auto moving:lg:w-[36vw]'
                }`}
              >
                <div>
                  <p className="font-display text-2xl font-semibold text-signal lg:text-3xl">{entry.year}</p>
                  <h3 className="mt-1 font-display text-row font-bold text-ink lg:mt-2 moving:lg:[@media(max-height:840px)]:text-title">{entry.org}</h3>
                  <p className="mt-2 font-display text-xl font-semibold text-ink lg:mt-4 lg:text-2xl">{entry.role}</p>
                  <p className="label mt-1.5 text-ink-muted lg:mt-2">{entry.category}</p>
                </div>
                <SceneStill width={640} height={520} draw={(pen) => drawLandmark(pen, i, 640, 520)} />
              </li>
            ))}
          </ol>

          {/* The road runs under this strip, so the names are never crossed by it. */}
          <div className="absolute inset-x-0 bottom-0 z-10 hidden min-h-11 border-t border-line bg-paper px-6 md:px-[4vw] moving:block">
            <nav aria-label="Journey stops" className="hidden lg:block">
              <ul className="flex gap-x-7">
                {timeline.map((entry, i) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => void goTo(i)}
                      aria-current={i === current ? 'true' : undefined}
                      className={`press inline-flex min-h-11 items-center text-base font-medium ${i === current ? 'text-accent underline decoration-2 underline-offset-8' : 'text-ink-muted hover:text-ink'}`}
                    >
                      {entry.org}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <SkipScene href="#beyond" to="Exploration" />
        </div>
      </div>
    </section>
  );
}

'use client';

import { useRef } from 'react';
import { ChapterMarker } from '@/components/chapter/ChapterMarker';
import { SceneStill } from '@/components/drawing/SceneStill';
import { SkipScene } from '@/components/motion/SkipScene';
import { useScrollScene } from '@/components/motion/useScrollScene';
import { beyondCards } from '@/data/beyondCards';
import { timeline } from '@/data/timeline';
import { jumpTo, startClock } from '@/lib/clock';
import { badgeCorners, drawHouse, fitted, houseAt, HOUSE_REST, HOUSE_RUN, ROOM_REST } from '@/lib/drawing/house';
import { screensInto } from '@/lib/drawing/score';
import { handover } from '@/lib/handover';
import { range } from '@/lib/motion';

const now = timeline[timeline.length - 1]!;
/** The badge as a sheet of paper (px). Its words are laid over the drawn one. */
const BADGE = { w: 440, h: 610 };

/**
 * Exploration. My badge is a door: what is behind it stacks up into a building,
 * and each of its six rooms is one of the things I do besides my job.
 *
 * The drawing is lib/drawing/house.ts, made by the engine; this component owns
 * the words and shows them by the same clock (houseAt). Without the live
 * drawing it is the finished building over a list of its rooms.
 */
export function Exploration() {
  const scene = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const rooms = useRef<(HTMLLIElement | null)[]>([]);

  useScrollScene(scene, ({ ScrollTrigger }, trigger) => {
    const stage = trigger.firstElementChild as HTMLElement;
    const update = () => {
      const s = houseAt(screensInto(trigger, HOUSE_RUN)), narrow = window.innerWidth < 1024;
      handover(stage, Math.max(0, s.y), HOUSE_RUN);
      if (title.current) title.current.style.opacity = String(narrow && s.y < 1 ? 1 - range(s.y, 0.12, 0.22) : s.title); // phones: gone before the squares fall over it
      if (strip.current) strip.current.style.opacity = String(range(s.y, 1.2, 1.36) * (1 - range(s.back, 0, 0.3)));
      if (badge.current) {
        const corners = badgeCorners({ x: 0, y: 0, w: stage.offsetWidth, h: stage.offsetHeight, narrow }, s);
        badge.current.style.opacity = corners ? '1' : '0';
        if (corners) badge.current.style.transform = fitted(corners, BADGE.w, BADGE.h);
      }
      s.words.forEach((t, i) => {
        const el = rooms.current[i];
        if (!el) return;
        el.style.opacity = String(t);
        el.style.transform = t < 1 ? `translate3d(0, ${(1 - t) * 14}px, 0)` : '';
        el.style.pointerEvents = t > 0.5 ? 'auto' : 'none';
      });
    };
    ScrollTrigger.create({ trigger, start: 'top bottom', end: 'bottom top', onUpdate: update, onRefresh: update });
  });

  /** A link reached with the keyboard is in a room; go there. */
  async function showRoom(i: number) {
    const clock = await startClock(), el = scene.current;
    if (!clock || !el || Number(rooms.current[i]?.style.opacity) > 0.9) return;
    const top = el.getBoundingClientRect().top + window.scrollY + window.innerHeight * ROOM_REST[i]!;
    jumpTo(top);
  }

  return (
    <section id="beyond" className="relative">
      <div ref={scene} data-scene style={{ '--run': `${(1 + HOUSE_RUN) * 100}svh` } as React.CSSProperties} className="relative moving:h-[var(--run)]">
        <div data-draw-host data-house-stage className="relative px-6 py-24 md:px-[4vw] moving:sticky moving:top-0 moving:h-[100svh] moving:min-h-[34rem] moving:overflow-hidden moving:p-0">
          <div ref={badge} aria-hidden="true" style={{ width: BADGE.w, height: BADGE.h }} className="absolute left-0 top-0 hidden origin-top-left flex-col items-center px-6 pt-[354px] text-center opacity-0 moving:flex">
            <p className="font-display text-3xl font-bold text-ink">Dweep Solanki</p>
            <p className="mt-2 whitespace-nowrap font-display text-2xl font-semibold text-accent">{now.role}</p>
            <p className="mt-1 font-display text-2xl font-medium text-ink-muted">{now.org}</p>
          </div>

          {/* Phones: the words stand on their own paper, above the room. */}
          <div ref={strip} aria-hidden="true" className="absolute inset-x-0 top-0 hidden h-[41svh] border-b border-line bg-paper opacity-0 moving:block lg:!hidden" />

          <div ref={title} className="relative z-10 moving:absolute moving:left-6 moving:right-6 moving:top-24 moving:md:left-[4vw] moving:lg:right-auto moving:lg:top-[30svh] moving:lg:w-[30vw]">
            <ChapterMarker label="06B / EXPLORATION" className="mb-4 block" />
            <h2 className="font-display text-3xl font-bold text-ink moving:max-[379px]:text-2xl lg:text-row">There&apos;s more to me than my job title.</h2>
          </div>

          <SceneStill width={1200} height={760} className="mt-10 !overflow-hidden" draw={(pen) => drawHouse(pen, { x: -494, y: -40, w: 1600, h: 860, narrow: false }, houseAt(HOUSE_REST), 0)} />

          <ol className="relative mt-14 gap-x-[4vw] md:columns-2 moving:static moving:mt-0 moving:columns-1">
            {beyondCards.map((card, i) => (
              <li
                key={card.id}
                ref={(el) => {
                  rooms.current[i] = el;
                }}
                className={`break-inside-avoid border-t border-line py-6 moving:absolute moving:left-6 moving:right-6 moving:top-20 moving:z-10 moving:border-0 moving:p-0 moving:opacity-0 moving:md:left-[4vw] moving:lg:right-auto moving:lg:top-[33svh] moving:lg:w-[25vw] ${
                  i === 1 || i === 2 || i === 5 ? 'moving:lg:left-[70.5vw]' : ''
                }`}
              >
                <p className="label text-signal">{card.index}</p>
                <h3 className="mt-2 font-display text-3xl font-bold text-ink moving:lg:text-thought">
                  {card.href ? (
                    <a href={card.href} target="_blank" rel="noopener noreferrer" onFocus={() => void showRoom(i)} className="underline decoration-accent decoration-2 underline-offset-[0.14em] transition-colors duration-150 hover:text-accent">
                      {card.title}
                      <span className="sr-only"> (opens in a new tab)</span>
                      <span aria-hidden="true" className="text-accent">&nbsp;↗</span>
                    </a>
                  ) : (
                    card.title
                  )}
                </h3>
                <p className="mt-3 text-xl text-ink-muted lg:mt-5">{card.description}</p>
              </li>
            ))}
          </ol>
          <SkipScene href="#thinking" to="Thinking" />
        </div>
      </div>
    </section>
  );
}

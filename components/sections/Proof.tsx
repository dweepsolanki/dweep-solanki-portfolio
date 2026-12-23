'use client';

import { useRef } from 'react';
import { ChapterMarker } from '@/components/chapter/ChapterMarker';
import { CrowdStill, People } from '@/components/drawing/CrowdStill';
import { SceneStill } from '@/components/drawing/SceneStill';
import { SkipScene } from '@/components/motion/SkipScene';
import { useScrollScene } from '@/components/motion/useScrollScene';
import { COMBINED_TEAMS, recognitions } from '@/data/recognitions';
import { drawPodiumStill, drawRecognitionStill, PANELS, proofAt, PROOF_RUN, stillAudience, stillHall } from '@/lib/drawing/proofSheet';
import { screensInto } from '@/lib/drawing/score';
import { smooth } from '@/lib/motion';

const secondPlaces = recognitions.filter((r) => r.primary);
const others = recognitions.filter((r) => !r.primary);
const VERDICT = ['Second place.', 'Twice.'];
/** The people of the still page: the whole crowd, and the two audiences. */
const HALL = stillHall(1200, 380, 900);
const AUDIENCES = [stillAudience(0, 780, 450), stillAudience(1, 540, 450)] as const;
/** Where each of the other three puts its words: beside its drawing, or below it on a phone. */
const PLACES = ['moving:lg:left-[4vw] moving:lg:w-[34vw]', 'moving:lg:left-[63vw] moving:lg:w-[33vw]', 'moving:lg:left-[4vw] moving:lg:w-[36vw]'];

/**
 * Proof, the one dark page in both themes. Every team is a person. The crowd
 * parts into the audiences of two hackathons; in each one I step out, walk up
 * to the podium and climb to the second step, and the words land with me.
 * Then the screen moves over the same sheet, along my line, to the other
 * three recognitions.
 *
 * The drawing is lib/drawing/proofSheet.ts, made by the engine; this component
 * owns the words and moves them by the same clock (proofAt). Without the live
 * drawing it is a plain section with every drawing finished.
 */
export function Proof() {
  const scene = useRef<HTMLDivElement>(null);
  const panels = useRef<(HTMLDivElement | null)[]>([]);
  const intro = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLParagraphElement>(null);
  const verdicts = useRef<(HTMLParagraphElement | null)[]>([]);
  const names = useRef<(HTMLDivElement | null)[]>([]);

  useScrollScene(scene, ({ ScrollTrigger }, trigger) => {
    const update = () => {
      const s = proofAt(screensInto(trigger, PROOF_RUN));
      const [x, y] = s.camera;
      panels.current.forEach((el, i) => {
        if (!el) return;
        const [px, py] = PANELS[i]!, dx = px - x, dy = py - y;
        el.style.transform = `translate3d(${dx * 100}%, ${dy * 100}%, 0)`;
        el.style.visibility = Math.abs(dx) < 1 && Math.abs(dy) < 1 ? 'visible' : 'hidden';
      });
      if (intro.current) intro.current.style.opacity = String(s.intro);
      if (count.current) count.current.style.opacity = String(s.count);
      s.word.forEach((t, i) => {
        const land = smooth(t), v = verdicts.current[i], n = names.current[i];
        // The words are drawn on from the left as my point lands.
        if (v) {
          v.style.opacity = land > 0 ? '1' : '0';
          v.style.clipPath = land < 1 ? `inset(-10% ${100 * (1 - land)}% -20% 0)` : '';
        }
        if (n) n.style.opacity = String(s.names[i]);
      });
    };
    ScrollTrigger.create({ trigger, start: 'top bottom', end: 'bottom top', onUpdate: update, onRefresh: update });
  });

  const panel = (i: number) => (el: HTMLDivElement | null) => {
    panels.current[i] = el;
  };

  return (
    // While this is on screen the engine lifts the live drawing over the
    // section's background (z 1); the stage's words stand above it (z 2).
    <section id="proof" data-header="dark" className="dark relative bg-paper text-ink">
      <People />
      <div ref={scene} data-scene style={{ '--run': `${(1 + PROOF_RUN) * 100}svh` } as React.CSSProperties} className="relative moving:h-[var(--run)]">
        <div data-draw-host data-proof-stage className="relative z-[2] px-6 pb-28 pt-24 md:px-[4vw] moving:sticky moving:top-0 moving:h-[100svh] moving:min-h-[34rem] moving:overflow-hidden moving:p-0">
          <div ref={panel(0)} className="moving:absolute moving:inset-0">
            <div ref={intro} className="relative z-10 moving:absolute moving:left-6 moving:right-6 moving:top-20 moving:md:left-[4vw] moving:lg:top-24">
              <ChapterMarker label="05 / PROOF" className="mb-4 block" />
              <h2 className="font-display text-3xl font-semibold text-ink lg:text-4xl">Built. Tested. Recognized.</h2>
              <p className="mt-4 max-w-xl text-base text-ink-muted lg:text-xl">
                An archive of work made visible through outcomes, selections and rooms where the ideas had to stand up.
              </p>
            </div>

            <p
              ref={count}
              className="relative z-10 mt-16 font-display text-statement font-bold text-ink moving:absolute moving:left-6 moving:top-20 moving:mt-0 moving:opacity-0 moving:md:left-[4vw] moving:lg:top-[4.75rem]"
            >
              {COMBINED_TEAMS.value.toLocaleString('en-US')}
              {COMBINED_TEAMS.suffix} teams.
            </p>
            <SceneStill className="mt-6" width={1200} height={380} draw={() => {}} behind={<CrowdStill people={HALL} />} />

            <div className="mt-16 grid gap-x-[4vw] gap-y-14 lg:grid-cols-[1.45fr_1fr] moving:absolute moving:inset-x-6 moving:bottom-12 moving:top-16 moving:mt-0 moving:grid-rows-2 moving:gap-y-2 moving:md:inset-x-[4vw] moving:lg:bottom-[6svh] moving:lg:top-[4.75rem] moving:lg:grid-rows-1">
              {secondPlaces.map((r, i) => (
                <div key={r.id} className="relative flex min-h-0 flex-col">
                  <div className="relative min-h-0 grow">
                    <div data-proof-podium={i} aria-hidden="true" className="absolute inset-0" />
                    <SceneStill width={i ? 540 : 780} height={450} draw={(pen) => drawPodiumStill(pen, i ? 1 : 0, i ? 540 : 780, 450)} behind={<CrowdStill people={AUDIENCES[i ? 1 : 0].behind} />} front={<CrowdStill people={AUDIENCES[i ? 1 : 0].front} />} />
                  </div>
                  <p
                    ref={(el) => {
                      verdicts.current[i] = el;
                    }}
                    className="mt-4 font-display text-[clamp(2.25rem,13.6vw,7rem)] font-bold leading-none tracking-[-0.025em] text-ink moving:mt-3 moving:opacity-0 moving:lg:mt-0 lg:order-first lg:mt-0 lg:text-verdict"
                  >
                    {VERDICT[i]}
                  </p>
                  <div
                    ref={(el) => {
                      names.current[i] = el;
                    }}
                    className="mt-3 moving:mt-1.5 moving:opacity-0 moving:lg:mt-4"
                  >
                    <p className="label text-signal">{r.index} / RECOGNITION</p>
                    <h3 className="font-display text-xl font-semibold text-ink lg:mt-1 lg:text-3xl">
                      {r.org}
                    </h3>
                    <p className="label mt-0.5 text-ink-muted">{r.subOrg}</p>
                    <p className="mt-0.5 text-base text-signal lg:text-xl">{r.project}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {others.map((r, i) => (
            <div
              key={r.id}
              ref={panel(i + 1)}
              className="mt-24 grid items-center gap-x-[4vw] gap-y-8 lg:grid-cols-[1fr_1.3fr] moving:invisible moving:absolute moving:inset-0 moving:mt-0 moving:block"
            >
              <SceneStill className="lg:order-last" width={760} height={560} draw={(pen) => drawRecognitionStill(pen, (i + 1) as 1 | 2 | 3, 760, 560)} />
              <div className={`moving:absolute moving:left-6 moving:right-6 moving:top-[58svh] moving:md:left-[4vw] moving:lg:bottom-[17svh] moving:lg:right-auto moving:lg:top-[17svh] moving:lg:flex moving:lg:flex-col moving:lg:justify-center ${PLACES[i]} ${i === 2 ? 'max-lg:pr-[14vw]' : ''}`}>
                <p className="label text-accent">{r.index} / RECOGNITION</p>
                <h3 className="mt-2 font-display text-row font-bold text-ink lg:mt-4 lg:text-title">{r.title}</h3>
                <p className="mt-3 font-display text-2xl font-semibold text-ink max-lg:[@media(max-height:700px)]:mt-2 max-lg:[@media(max-height:700px)]:text-xl lg:mt-6 lg:text-3xl">{r.org}</p>
                <p className="label mt-1.5 text-ink-muted">{r.subOrg}</p>
                <p className="mt-3 max-w-[30rem] text-base text-ink-muted max-lg:[@media(max-height:700px)]:mt-2 max-lg:[@media(max-height:700px)]:text-sm lg:mt-5 lg:text-xl">{r.description}</p>
              </div>
            </div>
          ))}
          {/* The line's way out, as groundOf and roadAt in proofSheet.ts have it. */}
          <span aria-hidden="true" className="line-relay -left-6 bottom-0 right-[calc(13%-2px)] top-[calc(55.5%-2px)] rounded-tr-[20px] border-r-[3.4px] border-t-[3.4px] border-signal lg:right-[calc(18%-2px)] lg:top-[calc(86%-2px)] lg:rounded-tr-[46px]" />
          <SkipScene href="#journey" to="Journey" />
        </div>
      </div>
    </section>
  );
}

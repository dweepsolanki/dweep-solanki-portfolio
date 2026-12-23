'use client';

import { useRef, useState } from 'react';
import { ChapterMarker } from '@/components/chapter/ChapterMarker';
import { TrailSlot } from '@/components/drawing/TrailSlot';
import { useScrollScene } from '@/components/motion/useScrollScene';
import { APPROACH_AT } from '@/lib/drawing/trailForms';
import { range } from '@/lib/motion';

/** Drawn, in this order, by the line on the right. */
const APPROACH = ['UNDERSTAND THE PROBLEM.', 'BUILD THE SYSTEM.', 'MAKE IT USEFUL.'];
const META_ROWS = [
  { label: 'BASED IN', value: 'INDIA' },
  { label: 'FOCUS', value: 'SOFTWARE × SECURITY × AI' },
  { label: 'BUILDING SINCE', value: '2024' },
];

/**
 * About. The words hold still on the left. On the right the hero's line
 * arrives and slowly draws the approach: a gap, a bridge, something crossing.
 */
export function Human() {
  const scene = useRef<HTMLElement>(null);
  /** How many of the approach's three parts are drawn. */
  const [reached, setReached] = useState(3);

  useScrollScene(scene, ({ ScrollTrigger }, root) => {
    const update = () => {
      const r = root.getBoundingClientRect(), vh = window.innerHeight;
      // The same span as the drawing's: see cue() in lib/drawing/engine.ts.
      const held = r.height > vh * 1.4 && window.innerWidth >= 1024;
      const q = held ? range(-r.top, -vh * 0.3, r.height - vh * 1.04) : 1;
      setReached(APPROACH_AT.filter((at) => q >= at).length);
    };
    ScrollTrigger.create({ trigger: root, start: 'top bottom', end: 'bottom top', onUpdate: update, onRefresh: update });
  });

  return (
    <section id="about" ref={scene} data-scene className="relative pt-24 pin:h-[215svh] pin:pt-0">
      <div className="grid gap-y-14 px-6 md:px-[4vw] lg:min-h-[100svh] lg:grid-cols-12 lg:grid-rows-[1fr_auto] lg:gap-x-[4vw] lg:pb-10 lg:pt-24 pin:sticky pin:top-0">
        <div className="lg:col-span-6 lg:self-center">
          <ChapterMarker label="02 / HUMAN" className="block" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-ink-muted">The human behind the code</h2>
          <p className="mt-6 font-display text-thought font-bold text-ink lg:mt-8">I don&apos;t just write code. I like figuring out what should be built.</p>
          <p className="mt-8 max-w-[60ch] text-base leading-relaxed text-ink-muted">
            I started in cybersecurity, moved deeper into software engineering, and found myself
            increasingly interested in the space between technology and the problem it is supposed
            to solve. Today, I work across software engineering, cybersecurity, AI and
            product—turning ambiguous problems into systems people can actually use.
          </p>
        </div>

        <div className="lg:col-span-6 lg:col-start-7 lg:-mr-[2vw] lg:self-center">
          <TrailSlot index={0} className="aspect-[3.2/1.66] w-full" />
        </div>

        <dl className="grid grid-cols-2 gap-x-8 gap-y-8 border-t border-line pt-6 lg:col-span-12 lg:grid-cols-12 lg:gap-x-[4vw]">
          {META_ROWS.map((row) => (
            <div key={row.label} className="lg:col-span-2">
              <dt className="label text-ink-muted">{row.label}</dt>
              <dd className="mt-2 text-sm text-ink">{row.value}</dd>
            </div>
          ))}
          <div className="order-first col-span-2 lg:order-none lg:col-span-5 lg:col-start-7">
            <dt className="label text-ink-muted">APPROACH</dt>
            <dd className="mt-2 text-sm lg:flex lg:gap-x-6">
              {APPROACH.map((part, i) => (
                <span key={part} className={`transition-colors duration-[240ms] motion-reduce:transition-none ${i < reached ? 'text-ink' : 'text-ink-muted'}`}>
                  {part}{' '}
                </span>
              ))}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

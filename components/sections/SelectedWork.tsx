'use client';

import { useCallback, useRef } from 'react';
import { ChapterMarker } from '@/components/chapter/ChapterMarker';
import { TrailGap } from '@/components/drawing/TrailSlot';
import { WorkScene, type WorkSceneHandle } from '@/components/work/WorkScene';
import { projects } from '@/data/projects';
import { isPinned, startClock } from '@/lib/clock';
import { GLIDE } from '@/lib/motion';

export function SelectedWork() {
  const scenes = useRef<(WorkSceneHandle | null)[]>([]);

  /** From one case study to the next: the picture goes back, the page moves on, the next picture opens. */
  const next = useCallback(async (from: number) => {
    const to = (from + 1) % projects.length;
    const clock = await startClock();
    // Once the first picture is home and the page can scroll again.
    await new Promise((done) => window.setTimeout(done, clock ? 480 : 0));
    const scene = scenes.current[to];
    if (!scene) return;
    if (isPinned() && clock?.lenis) {
      const near = to > from; // from the last to the first is too far to travel
      clock.lenis.scrollTo(scene.rest(), { duration: GLIDE, immediate: !near, onComplete: () => window.setTimeout(scene.open, near ? 0 : 60) });
      return;
    }
    scene.picture?.scrollIntoView({ block: 'center', behavior: 'instant' });
    window.setTimeout(scene.open, 60);
  }, []);

  return (
    <section id="work" className="relative pt-24 lg:pt-[10svh]">
      <div className="px-6 md:px-[4vw]">
        <ChapterMarker label="04 / SELECTED WORK" className="mb-4 block" />
        <h2 className="font-display text-statement font-bold text-ink">Things I&apos;ve built.</h2>
        <p className="mt-4 font-display text-3xl font-semibold text-ink-muted lg:text-4xl">Problems I&apos;ve attacked.</p>
      </div>
      <TrailGap className="mt-10 h-px lg:mt-[7svh]" />
      <div className="pt-6 lg:pt-[7svh]">
        {projects.map((project, i) => (
          <WorkScene
            key={project.id}
            ref={(scene) => {
              scenes.current[i] = scene;
            }}
            project={project}
            position={i}
            last={i === projects.length - 1}
            onNext={() => void next(i)}
          />
        ))}
      </div>
    </section>
  );
}

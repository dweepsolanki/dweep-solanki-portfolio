'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { Project } from '@/data/projects';
import { useReducedMotionSafe } from '@/components/motion/useReducedMotionSafe';

/**
 * A project's visual, from the paths in data/projects.ts: its image, or its
 * short clip playing over that image. There is one of these per project and
 * the case study enlarges this same element, so the picture is never fetched
 * a second time and never blank. `sizes` is the full-screen width for that
 * reason: the one file has to be sharp at both sizes.
 */
export function ProjectMedia({ project }: { project: Project }) {
  const video = useRef<HTMLVideoElement>(null);
  const reduceMotion = useReducedMotionSafe();
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState(false);

  // All of Work is fetched as the visitor nears it: its scenes share one
  // screen, and the index jumps between them, so none of them can be late.
  useEffect(() => {
    const section = frame.current?.closest('section');
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: '250% 0px' }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  // Play only while on screen.
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) el.play().catch(() => {}); // refused (e.g. low-power mode): the image stays
      else el.pause();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [reduceMotion]);

  return (
    <div
      ref={frame}
      className="relative w-full overflow-hidden bg-surface bg-cover bg-center"
      // A 16px copy, a few hundred bytes, stretched soft underneath: on a slow
      // connection the frame holds the picture's colours, never an empty box.
      style={{ aspectRatio: project.imageAspect ?? 1.5, backgroundImage: near ? `url("/_next/image?url=${encodeURIComponent(project.image)}&w=16&q=75")` : undefined }}
    >
      <Image src={project.image} alt={`${project.title} — visual preview`} fill sizes="100vw" loading={near ? 'eager' : 'lazy'} className="object-cover" />
      {project.video && !reduceMotion && (
        <video
          ref={video}
          src={project.video}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          onPlaying={() => setPlaying(true)}
          className={`absolute inset-0 h-full w-full object-cover ${playing ? '' : 'invisible'}`}
        />
      )}
    </div>
  );
}

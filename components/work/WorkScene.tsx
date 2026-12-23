'use client';

import { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { animate, useMotionValue, useMotionValueEvent } from 'framer-motion';
import type { Project } from '@/data/projects';
import { FormSvg } from '@/components/drawing/FormSvg';
import { useReducedMotionSafe } from '@/components/motion/useReducedMotionSafe';
import { useScrollScene } from '@/components/motion/useScrollScene';
import { InDevelopmentBadge } from '@/components/sections/InDevelopmentBadge';
import { isPinned, startClock } from '@/lib/clock';
import { projectForms } from '@/lib/drawing/projectForms';
import { BEAT, HOLD, lineFront, score, SWAP, withFront, WORK_LEAD, WORK_REST } from '@/lib/drawing/score';
import { lerp, range, SPRING_MOVE } from '@/lib/motion';
import { useLockBodyScroll } from '@/lib/useLockBodyScroll';
import { CaseStudy } from './CaseStudy';
import { ProjectIndex } from './ProjectIndex';
import { ProjectMedia } from './ProjectMedia';

export interface WorkSceneHandle {
  /** Opens the case study from wherever the picture is. */
  open(): void;
  /** Page position at which this project has landed and is held. */
  rest(): number;
  /** The picture, on layouts that don't hold the scene. */
  picture: HTMLElement | null;
}

interface Props {
  project: Project;
  position: number;
  last: boolean;
  onNext: () => void;
}

/** The names under the drawing: its steps, or for a project with none, the parts its data names. */
const labelsOf = (project: Project) => project.diagram?.steps.map((s) => s.label) ?? (project.treatment === 'quiet' ? project.tags.slice(0, 3) : []);

/**
 * One project, one screen. On a laptop all six share the same held screen:
 * the picture of one leaves to the left as the next comes in from depth on
 * the right, and its system is plotted over the last one's, step by step.
 * Then nothing moves, so it can be read. Sides alternate. On a phone each is
 * a screen of its own.
 *
 * Opening the case study enlarges that same picture to fill the screen. Its
 * transform is always the scene pose blended with the full-screen pose by one
 * number, `open`, driven by a spring. Closing halfway just sends the number
 * back, so the picture turns round from where it is.
 */
export const WorkScene = forwardRef<WorkSceneHandle, Props>(function WorkScene({ project, position, last, onNext }, handle) {
  const scene = useRef<HTMLDivElement>(null);
  const held = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const pose = useRef({ x: 0, z: 0, rx: 0, ry: 0, shown: 1 });

  const first = position === 0;
  const flipped = position % 2 === 1; // picture on the left
  const { wide, tall } = projectForms[project.id]!;
  const names = labelsOf(project);
  const aspect = project.imageAspect ?? 1.5;

  const open = useMotionValue(0);
  const target = useRef({ x: 0, y: 0, scale: 1 });
  const [isOpen, setIsOpen] = useState(false);
  /** 'scene': its text shows. 'moving': only the picture. 'study': the case-study text shows. */
  const [stageOf, setStageOf] = useState<'scene' | 'moving' | 'study'>('scene');
  const [pictureHeight, setPictureHeight] = useState(0);
  const [drawn, setDrawn] = useState(names.length); // complete until a scene says otherwise
  const reduceMotion = useReducedMotionSafe();
  useLockBodyScroll(isOpen);

  const paint = useCallback(() => {
    const el = media.current;
    if (!el) return;
    const o = open.get(), p = pose.current, t = target.current;
    const k = 1 - o;
    el.style.transform = `translate3d(${p.x * k + t.x * o}px, ${t.y * o}px, 0) perspective(1400px) translateZ(${p.z * k}px) rotateX(${p.rx * k}deg) rotateY(${p.ry * k}deg) scale(${lerp(1, t.scale, o)})`;
    el.style.opacity = String(Math.max(p.shown, o));
    if (backdrop.current) backdrop.current.style.opacity = String(range(o, 0.1, 0.7));
  }, [open]);

  useScrollScene(scene, ({ ScrollTrigger }, root) => {
    const out = (t: number) => 1 - (1 - t) * (1 - t), into = (t: number) => t * t;
    const wideForm = () => window.matchMedia('(min-width: 1024px)').matches;

    const plot = (p: number) => {
      score.work[position] = p;
      const { steps } = wideForm() ? wide : tall;
      const front = lineFront(p);
      setDrawn(steps.length ? steps.filter((s) => front >= s.at).length : names.length);
    };

    /** All six in one held screen: y is how far into this one, in beats. */
    function heldAt(y: number) {
      const vw = window.innerWidth, box = stage.current!, p = pose.current;
      const left = box.offsetLeft + (box.offsetParent as HTMLElement).offsetLeft;
      const enter = first ? range(y, -1, 0) : range(y, flipped ? 0.14 : 0.04, SWAP * 1.12); // sooner when the one before leaves from the left
      const leave = last ? 0 : range(y, HOLD, HOLD + SWAP * 0.68);
      if (leave > 0) {
        const t = into(leave);
        Object.assign(p, { x: -(left + box.offsetWidth + vw * 0.06) * t, z: -420 * t, rx: 0, ry: 38 * leave });
      } else if (first) {
        // Swings up into place as its screen arrives, then settles flat.
        const a = out(enter), b = range(y, 0, 0.65);
        Object.assign(p, { x: vw * 0.13 * (1 - a), z: lerp(-520, -70, a) * (1 - b), rx: lerp(11, 4, a) * (1 - b), ry: lerp(-42, -15, a) * (1 - b) });
      } else {
        const k = 1 - out(enter);
        Object.assign(p, { x: (vw * 1.04 - left) * k, z: -640 * k, rx: 6 * k, ry: -50 * k });
      }
      const here = first ? 1 : range(y, 0.02, 0.05);
      p.shown = here * (leave < 1 ? 1 : 0);
      paint();

      // Its words follow the picture in, and are gone before the next one's arrive.
      // From the right the picture crosses the words' side, so they wait for it.
      const late = flipped ? 0.2 : 0;
      const words = (first ? 1 : range(y, 0.56 + late, 0.8 + late)) * (last ? 1 : 1 - range(y, HOLD, HOLD + 0.16));
      const slide = (first ? 0 : (1 - out(range(y, 0.5 + late, 0.86 + late))) * 0.05) - (last ? 0 : into(range(y, HOLD, HOLD + 0.2)) * 0.03);
      if (copy.current) {
        copy.current.style.opacity = String(words);
        copy.current.style.transform = slide ? `translate3d(${slide * vw}px, 0, 0)` : '';
      }
      if (marks.current) marks.current.style.opacity = String((first ? 1 : range(y, 0.72, 0.86)) * (last ? 1 : 1 - range(y, HOLD, HOLD + 0.06)));
      if (labels.current) labels.current.style.opacity = String((first ? 1 : range(y, 0.1, 0.14)) * (last ? 1 : 1 - range(y, HOLD, HOLD + 0.14)));
      if (foot.current) foot.current.style.opacity = (first || y >= 0.38) && (last || y < HOLD + 0.38) ? '1' : '0'; // same line in every scene: a cut, not a dip
      // Six scenes lie on top of each other: only the one on show takes clicks.
      const on = (first || y > 0.4) && (last || y < HOLD + 0.3);
      held.current!.style.pointerEvents = on ? 'auto' : 'none';
      plot(first ? (y > -WORK_LEAD ? withFront(range(y, -WORK_LEAD, 0.62)) : 0) : range(y, 0.06, 1.12));
    }

    /** A scene of its own: the picture swings as it passes, the drawing follows the scroll. */
    function passing() {
      const vh = window.innerHeight, k = wideForm() ? 0.8 : 0.5, p = pose.current;
      const r = stage.current!.getBoundingClientRect(), t = range(r.top, vh, -r.height);
      const side = flipped ? -1 : 1;
      if (t < 0.66) {
        const a = out(range(t, 0, 0.345)), b = range(t, 0.345, 0.45);
        Object.assign(p, { x: side * window.innerWidth * 0.13 * k * (1 - a), z: lerp(-520, -70, a) * k * (1 - b), rx: lerp(11, 4, a) * k * (1 - b), ry: side * lerp(-42, -15, a) * k * (1 - b) });
      } else {
        const a = into(range(t, 0.66, 1));
        Object.assign(p, { x: -side * window.innerWidth * 0.07 * k * a, z: -160 * k * a, rx: 0, ry: side * 16 * k * a });
      }
      p.shown = 1;
      paint();
      const slot = root.querySelector<HTMLElement>(wideForm() ? `[data-draw="work-${project.id}"]` : `[data-draw="work-${project.id}-tall"]`)!;
      const s = slot.getBoundingClientRect(), start = vh * 0.92;
      plot(range(s.top, start, start - s.height * 0.8 - vh * 0.25));
    }

    const update = () => {
      if (isPinned()) return heldAt(beats(root));
      for (const el of [copy.current, labels.current, foot.current, marks.current, held.current]) el?.removeAttribute('style');
      passing();
    };
    ScrollTrigger.create({ trigger: root, start: 'top bottom+=50%', end: 'bottom top-=50%', onUpdate: update, onRefresh: update });
    return () => {
      score.work[position] = 0;
    };
  });

  // Tabbing into a scene that is off show brings it on.
  const onFocus = useCallback(async () => {
    const root = scene.current;
    if (!root || !isPinned() || document.documentElement.style.overflow === 'hidden') return;
    const y = beats(root);
    if ((first || y > 0.5) && y < HOLD + 0.2) return;
    const clock = await startClock();
    clock?.lenis?.scrollTo(restOf(root, first), { immediate: true });
  }, [first]);

  // ---------- the case study ----------
  const measure = useCallback(() => {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const scale = vw / box.width, h = box.height * scale;
    // Fill the width; centre it if that covers the screen, else sit at the top.
    const cy = h >= vh && project.imageFocus !== 'top' ? vh / 2 : h / 2;
    target.current = { x: vw / 2 - (box.left + box.width / 2), y: cy - (box.top + box.height / 2), scale };
    setPictureHeight(Math.min(h, vh * 0.72));
  }, [project.imageFocus]);

  const go = useCallback(
    (to: 0 | 1) => {
      if (reduceMotion) {
        open.jump(to);
        paint();
        setStageOf(to ? 'study' : 'scene');
        return;
      }
      setStageOf('moving');
      animate(open, to, SPRING_MOVE); // from its current value and speed
    },
    [open, paint, reduceMotion]
  );

  const show = useCallback(() => {
    if (open.get() < 0.01) measure();
    setIsOpen(true);
    go(1);
  }, [go, measure, open]);

  const hide = useCallback(() => {
    setIsOpen(false);
    go(0);
  }, [go]);

  useImperativeHandle(
    handle,
    () => ({
      open: show,
      rest: () => (scene.current ? restOf(scene.current, first) : 0),
      get picture() {
        return stage.current;
      },
    }),
    [show, first]
  );

  const isOpenRef = useRef(false);
  isOpenRef.current = isOpen;
  useMotionValueEvent(open, 'change', (o) => {
    paint();
    // Text changes hands only at the ends of the move, never during it.
    if (isOpenRef.current ? o > 0.97 : o < 0.03) setStageOf(isOpenRef.current ? 'study' : 'scene');
  });

  // Give focus back to the title once it is visible again (hidden elements
  // can't take focus).
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen) wasOpen.current = true;
    else if (stageOf === 'scene' && wasOpen.current) {
      wasOpen.current = false;
      if (document.activeElement === document.body) trigger.current?.focus({ preventScroll: true });
    }
  }, [isOpen, stageOf]);

  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => {
      measure();
      paint();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isOpen, measure, paint]);

  const away = stageOf !== 'scene';
  const waiting = first ? '' : 'pin:opacity-0'; // until its turn; the scroll takes over from here
  const listLabel = project.diagram && `How it works · ${project.diagram.title}`;
  const sizes = {
    '--run': `${(1 + (HOLD + (last ? 0 : SWAP)) * BEAT) * 100}svh`,
    '--lap': first ? '0px' : `${-(1 + SWAP * BEAT) * 100}svh`,
    '--rest': `${-(first ? 0.8 : WORK_REST) * BEAT * 100}svh`,
  } as React.CSSProperties;

  return (
    <div
      ref={scene}
      id={`project-${project.id}`}
      data-scene
      style={sizes}
      onFocusCapture={() => void onFocus()}
      className="relative scroll-mt-20 [overflow-x:clip] pin:pointer-events-none pin:mt-[var(--lap)] pin:h-[var(--run)] pin:scroll-mt-[var(--rest)]"
    >
      <div
        ref={held}
        data-draw-host
        className={`flex flex-col gap-y-8 px-6 py-10 md:px-[4vw] lg:min-h-[max(100svh,38rem)] lg:gap-y-0 lg:pb-3 lg:pt-[5.25rem] pin:sticky pin:top-0 pin:h-[100svh] pin:min-h-[38rem] ${
          away || isOpen ? 'z-50' : 'z-[2]'
        } relative`}
      >
        <div className={`grid gap-8 lg:gap-[3vw] ${flipped ? 'lg:grid-cols-[auto_minmax(0,1fr)]' : 'lg:grid-cols-[minmax(0,1fr)_auto]'}`}>
          <div className="scene-text relative" data-away={away}>
            <div ref={copy} className={waiting}>
              <p className="label text-accent">{project.index} / CASE STUDY</p>
              <h3 className={`mt-3 font-display font-bold text-ink ${project.title.split(' ').some((w) => w.length > 11) ? 'text-title-long' : 'text-title'}`}>
                <button
                  ref={trigger}
                  type="button"
                  aria-haspopup="dialog"
                  onClick={show}
                  className="text-start transition-colors duration-150 [overflow-wrap:anywhere] hover:text-accent"
                >
                  {project.title}
                </button>
              </h3>
              <p className="label mt-3 text-ink-muted">{project.category}</p>
              <p className="mt-4 max-w-[30rem] text-base leading-relaxed text-ink-muted [@media(min-width:1280px)_and_(min-height:800px)]:text-xl">{project.description}</p>
              {project.result && <p className="mt-4 font-display text-2xl font-bold text-signal lg:text-3xl">{project.result}</p>}
            </div>
          </div>

          {/* The drawn frame stays flat; the picture swings into it. */}
          <div
            style={{ '--shape': aspect } as React.CSSProperties}
            className={`relative z-10 w-full self-start lg:w-[calc(min(32vw,47.3svh)*var(--shape))] ${flipped ? 'lg:order-first' : ''}`}
          >
            <span aria-hidden="true" className="scene-text absolute inset-0" data-away={away}>
              <span ref={marks} className={`picture-frame ${waiting}`} />
            </span>
            <div ref={stage}>
              <div ref={media} className={`relative will-change-transform ${waiting}`}>
                <button type="button" tabIndex={-1} aria-hidden="true" onClick={show} className="absolute inset-0 z-10 cursor-pointer" />
                <ProjectMedia project={project} />
              </div>
            </div>
          </div>
        </div>

        <div className="scene-text relative lg:mt-auto" data-away={away}>
          <div ref={labels} className={waiting}>
            {/* Laptop: the pipeline runs across the screen. */}
            <div className="mx-auto hidden w-full max-w-[158svh] [container-type:inline-size] lg:block">
              <div data-draw={`work-${project.id}`} className="aspect-[16/2.35] w-full">
                <FormSvg form={wide} />
              </div>
              <ol aria-label={listLabel} className="relative mt-3 h-8">
                {names.map((name, i) => (
                  <li
                    key={name}
                    data-on={i < drawn}
                    style={{ left: `${(wide.steps[i]?.x ?? 0) * 100}%` }}
                    className="step-label absolute top-0 whitespace-nowrap font-display text-[clamp(0.8rem,1.45cqw,1.25rem)] font-semibold leading-7 text-ink"
                  >
                    {name}
                  </li>
                ))}
              </ol>
            </div>
            {/* Phone: the same pipeline, top to bottom. */}
            <div className="flex gap-6 lg:hidden">
              <div
                data-draw={`work-${project.id}-tall`}
                style={{ aspectRatio: tall.view.box[2] / tall.view.box[3] }}
                className={names.length ? 'w-[38vw] max-w-52 shrink-0' : 'w-full max-w-md'}
              >
                <FormSvg form={tall} />
              </div>
              {names.length > 0 && (
                <ol aria-label={listLabel} className="relative grow">
                  {names.map((name, i) => (
                    <li
                      key={name}
                      data-on={i < drawn}
                      style={{ top: `${((i * 3.1 + 1.05) / tall.view.box[3]) * 100}%` }}
                      className="step-label absolute left-0 font-display text-xl font-semibold text-ink"
                    >
                      {name}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>

        <div className="scene-text relative lg:mt-3" data-away={away}>
          <div ref={foot} className={`flex flex-wrap items-center justify-between gap-x-6 border-t border-line ${waiting}`}>
            <ProjectIndex currentId={project.id} />
            <div className="flex items-center gap-6">
              <span className="label text-ink-muted">{project.footerNote}</span>
              {project.githubUrl && (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center whitespace-nowrap text-base font-medium text-ink transition-colors duration-150 hover:text-accent"
                >
                  View on GitHub
                  <span className="sr-only">: {project.title} (opens in a new tab)</span>
                  <span aria-hidden="true">&nbsp;↗</span>
                </a>
              )}
              {project.status === 'in-development' && <InDevelopmentBadge />}
            </div>
          </div>
        </div>

        <div ref={backdrop} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[5] bg-paper opacity-0" />
        <CaseStudy project={project} open={isOpen} visible={stageOf === 'study'} pictureHeight={pictureHeight} onClose={hide} onNext={() => {
          hide();
          onNext();
        }} />
      </div>
    </div>
  );
});

/** Page position at which a held scene has landed. */
function restOf(root: HTMLElement, first: boolean): number {
  return root.getBoundingClientRect().top + window.scrollY + window.innerHeight * BEAT * (first ? 0.8 : WORK_REST);
}
/** How far into its hold a scene is, in beats. Before it, in screens: that is ordinary scrolling. */
function beats(root: HTMLElement): number {
  const y = -root.getBoundingClientRect().top / window.innerHeight;
  return y > 0 ? y / BEAT : y;
}

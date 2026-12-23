'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { animate, useMotionValue, useMotionValueEvent } from 'framer-motion';
import Image from 'next/image';
import { ChapterMarker } from '@/components/chapter/ChapterMarker';
import { SceneStill } from '@/components/drawing/SceneStill';
import { SkipScene } from '@/components/motion/SkipScene';
import { useReducedMotionSafe } from '@/components/motion/useReducedMotionSafe';
import { useScrollScene } from '@/components/motion/useScrollScene';
import { hasDistinctTopic, thinkingPosts } from '@/data/thinkingPosts';
import { jumpTo, startClock } from '@/lib/clock';
import { drawRods, leaveMobile, mobile, mobileAt, mobileRun, MOBILE_REST, placesOf, restPlan } from '@/lib/drawing/mobile';
import type { Box } from '@/lib/drawing/trail';
import { screensInto } from '@/lib/drawing/score';
import { handover } from '@/lib/handover';
import { lerp, range, SPRING_MOVE } from '@/lib/motion';
import { useLockBodyScroll } from '@/lib/useLockBodyScroll';
import { PostSheet } from './PostSheet';

const shapes = thinkingPosts.map((p) => p.imageShape);
const isNarrow = () => window.innerWidth < 1024;
/** Where everything hangs on a page without motion, on a sheet of this size. */
const SHEET = { w: 1440, h: 900 };
/** The part of it that is shown. */
const CUT = { from: 60, h: 680 };
const REST = restPlan(SHEET.w, SHEET.h, false, shapes);
const AT_REST = placesOf(REST);
const pct = (n: number, of: number) => `${((n / of) * 100).toFixed(3)}%`;

/**
 * Thinking. A page out of the notebook carries us outside, to a mobile with my
 * six photos on it. The rods, their weight and me looking up at them are
 * lib/drawing/mobile.ts; the photos are images, hung on the same threads once
 * a frame. A photo can be pulled about, and it takes the rest with it.
 *
 * Opening one unhooks that same picture and enlarges it: its place is always
 * where it hangs blended with where it opens by one number, so closing halfway
 * turns it round from where it is.
 */
export function Thinking() {
  const scene = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const photos = useRef<(HTMLDivElement | null)[]>([]);
  const triggers = useRef<(HTMLButtonElement | null)[]>([]);
  const backdrop = useRef<HTMLDivElement>(null);
  /** How far the photos have been drawn up out of the picture, at the very end. */
  const flown = useRef(0);

  const open = useMotionValue(0);
  const target = useRef({ x: 0, y: 0, scale: 1 });
  const [chosen, setChosen] = useState<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [settled, setSettled] = useState(false);
  /** Phones: where the opened photo ends and its words may start. */
  const [below, setBelow] = useState(0);
  const chosenRef = useRef<number | null>(null);
  const reduceMotion = useReducedMotionSafe();
  useLockBodyScroll(isOpen);

  /** The chosen photo, between where it hangs and where it opens. */
  const paint = useCallback(() => {
    const i = chosenRef.current, el = i === null ? null : photos.current[i], box = i === null ? null : items.current[i];
    if (!el || !box) return;
    const o = open.get(), r = box.getBoundingClientRect(), t = target.current;
    const cx = r.left + el.offsetWidth / 2, cy = r.top + el.offsetHeight / 2;
    el.style.transform = o > 0 ? `translate3d(${(t.x - cx) * o}px, ${(t.y - cy) * o}px, 0) scale(${lerp(1, t.scale, o)})` : '';
    if (backdrop.current) backdrop.current.style.opacity = String(range(o, 0.1, 0.75));
  }, [open]);

  useScrollScene(scene, ({ ScrollTrigger }, trigger) => {
    const size = () => {
      const s = stage.current!, plan = (mobile.plan = restPlan(s.offsetWidth, s.offsetHeight, isNarrow(), shapes));
      plan.sizes.forEach(([w], i) => items.current[i]?.style.setProperty('width', `${w}px`));
      // Someone can land here before the drawing runs.
      if (document.documentElement.dataset.gl !== 'on') mobile.placed?.(placesOf(plan));
    };
    mobile.placed = (places: Box[]) => {
      const up = flown.current ** 2 * window.innerHeight * 1.2;
      places.forEach((p, i) => {
        const el = items.current[i];
        if (el) el.style.transform = `translate3d(${p.x.toFixed(2)}px, ${(p.y - up).toFixed(2)}px, 0)`;
      });
      if (open.get() > 0) paint();
    };
    const update = () => {
      const narrow = isNarrow(), run = mobileRun(narrow), y = screensInto(trigger, run), s = mobileAt(y, narrow), plan = mobile.plan;
      flown.current = range(y, run, run + 0.26);
      handover(stage.current!, y, run, false);
      if (words.current) {
        words.current.style.opacity = String(s.words * (1 - range(y, run, run + 0.1)));
        words.current.style.transform = s.pan && plan ? `translate3d(0, ${-s.pan * (plan.height - stage.current!.offsetHeight)}px, 0)` : '';
      }
      if (flown.current > 0 && flown.current < 1) leaveMobile({ w: stage.current!.offsetWidth, h: stage.current!.offsetHeight, narrow });
      for (const el of items.current) {
        if (!el) continue;
        el.style.visibility = y > 0 && flown.current < 1 ? 'visible' : 'hidden';
        el.style.setProperty('--title', String(1 - range(flown.current, 0, 0.25)));
      }
    };
    let back = 0;
    size();
    ScrollTrigger.create({ trigger, start: 'top bottom', end: 'bottom top', onUpdate: update, onRefresh: () => {
      size();
      update();
      if (chosenRef.current === null) return;
      // The window changed with a photo open. If the page is somewhere else now, come
      // back; after this, because a refresh puts the old scroll position back.
      window.cancelAnimationFrame(back);
      back = window.requestAnimationFrame(() => {
        const i = chosenRef.current, run = mobileRun(isNarrow()), y = screensInto(trigger, run);
        if (i === null) return;
        if (y < 0.5 || y >= run) bring(i);
        update();
        measure();
        paint();
      });
    } });
    return () => {
      window.cancelAnimationFrame(back);
      mobile.placed = null;
      mobile.plan = null;
    };
  });

  // ---------- pulling a photo about ----------
  const drag = useRef<{ id: number; x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  const moving = () => document.documentElement.dataset.gl === 'on' && !!mobile.placed;
  function grab(e: React.PointerEvent, i: number) {
    if (!moving() || isOpen || e.button) return;
    const r = photos.current[i]!.getBoundingClientRect(), s = stage.current!.getBoundingClientRect();
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: r.left + r.width / 2 - e.clientX - s.left, dy: r.top + r.height / 2 - e.clientY - s.top, moved: false };
  }
  function pull(e: React.PointerEvent, i: number) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!e.buttons) return letGo(); // it was let go of somewhere else
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    if (!d.moved) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    mobile.held = { photo: i, x: e.clientX + d.dx, y: e.clientY + d.dy };
  }
  function letGo() {
    mobile.held = null;
    // The click that ends a pull does not open the photo.
    window.setTimeout(() => (drag.current = null), 0);
  }

  // ---------- one photo, opened ----------
  const measure = useCallback(() => {
    const i = chosenRef.current, el = i === null ? null : photos.current[i];
    if (!el) return;
    const vw = document.documentElement.clientWidth, vh = window.innerHeight, wide = vw >= 1024;
    const room = wide ? { x: vw * 0.04, y: vh * 0.08, w: vw * 0.48, h: vh * 0.84 } : { x: 24, y: 72, w: vw - 48, h: vh * 0.46 };
    const scale = Math.min(room.w / el.offsetWidth, room.h / el.offsetHeight);
    target.current = { x: room.x + room.w / 2, y: wide ? room.y + room.h / 2 : room.y + (el.offsetHeight * scale) / 2, scale };
    setBelow(room.y + el.offsetHeight * scale);
  }, []);
  const go = useCallback((to: 0 | 1) => {
    setSettled(false);
    if (reduceMotion) {
      open.jump(to);
      paint();
      setSettled(to === 1);
      if (!to) setChosen((chosenRef.current = null));
    } else animate(open, to, SPRING_MOVE);
  }, [open, paint, reduceMotion]);
  const isOpenRef = useRef(false);
  isOpenRef.current = isOpen;
  useMotionValueEvent(open, 'change', (o) => {
    paint();
    if (isOpenRef.current) setSettled(o > 0.97);
    else if (o < 0.001) {
      if (chosenRef.current !== null) photos.current[chosenRef.current]!.style.transform = '';
      setChosen((chosenRef.current = null));
    }
  });
  function show(i: number) {
    if (drag.current?.moved || (chosenRef.current !== null && chosenRef.current !== i)) return;
    mobile.hot = -1;
    setChosen((chosenRef.current = i));
    if (open.get() < 0.01) measure();
    setIsOpen(true);
    go(1);
  }
  const hide = useCallback(() => {
    setIsOpen(false);
    go(0);
    if (chosenRef.current !== null) triggers.current[chosenRef.current]?.focus({ preventScroll: true });
  }, [go]);
  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => {
      measure();
      paint();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isOpen, measure, paint]);

  /** A photo reached with the keyboard: bring the mobile, and on a phone that photo, into view. */
  async function onFocus(i: number) {
    if (!triggers.current[i]?.matches(':focus-visible')) return;
    mobile.hot = i;
    const clock = await startClock(), el = scene.current;
    if (!clock || !el || chosenRef.current !== null) return; // open, or on its way back
    const narrow = isNarrow(), y = screensInto(el, mobileRun(narrow)), r = photos.current[i]!.getBoundingClientRect();
    if (y > 0.5 && y < mobileRun(narrow) && r.top > 60 && r.bottom < window.innerHeight) return;
    bring(i);
  }
  /** Scrolls to where the mobile is finished, and on a phone to that photo. */
  function bring(i: number) {
    const narrow = isNarrow(), { offsetWidth: w, offsetHeight: h } = stage.current!, plan = restPlan(w, h, narrow, shapes);
    // Along the mobile, one screen of scroll moves this much of it past.
    const past = narrow ? range(placesOf(plan)[i]!.y - h * 0.2, 0, plan.height - h) * 1.78 + 0.62 : MOBILE_REST;
    jumpTo(scene.current!.getBoundingClientRect().top + window.scrollY + window.innerHeight * past);
  }

  const post = chosen === null ? null : thinkingPosts[chosen]!;
  return (
    <section id="thinking" className="pointer-events-none relative moving:[scroll-margin-top:-68svh] moving:-mt-[100svh]">
      <div data-nav className="absolute inset-x-0 bottom-0 top-0 moving:top-[70svh]" />
      <div
        ref={scene}
        data-scene
        style={{ '--run': `${(1 + mobileRun(false)) * 100}svh`, '--run-tall': `${(1 + mobileRun(true)) * 100}svh` } as React.CSSProperties}
        className="relative moving:h-[var(--run-tall)] moving:lg:h-[var(--run)]"
      >
        <div
          ref={stage}
          data-draw-host
          data-mobile-stage
          className={`pointer-events-auto relative px-6 py-24 md:px-[4vw] moving:sticky moving:top-0 moving:h-[100svh] moving:min-h-[34rem] moving:p-0 moving:opacity-0 ${chosen === null ? 'moving:overflow-hidden' : 'z-50'}`}
        >
          <div ref={words} className="relative z-10 moving:absolute moving:left-6 moving:right-6 moving:top-24 moving:opacity-0 moving:md:left-[4vw] moving:lg:bottom-[11.5svh] moving:lg:right-[4vw] moving:lg:top-auto">
            <ChapterMarker label="07 / THINKING" className="mb-3 block" />
            <div className="gap-[14vw] moving:lg:flex moving:lg:items-end moving:lg:justify-between">
              <h2 className="font-display text-3xl font-bold text-ink [text-wrap:balance] lg:text-thought moving:lg:w-[36vw] moving:lg:[@media(max-height:700px)]:text-3xl">Things I&apos;ve been thinking about.</h2>
              <p className="mt-4 max-w-2xl text-base text-ink-muted moving:lg:w-[30vw]">
                A structured place for writing and public thinking—drawn from posts written along the way.
              </p>
            </div>
          </div>

          <div className="relative mt-14 lg:aspect-[1440/680] moving:static moving:mt-0 moving:aspect-auto">
            <SceneStill width={SHEET.w} height={CUT.h} className="absolute inset-0 hidden !overflow-hidden lg:block" draw={(pen) => drawRods(pen, REST, 0, -CUT.from)} />
            <ul className="space-y-12 lg:static lg:space-y-0 moving:space-y-0">
              {thinkingPosts.map((p, i) => {
                const at = AT_REST[i]!;
                return (
                  <li
                    key={p.id}
                    ref={(el) => {
                      items.current[i] = el;
                    }}
                    onPointerDown={(e) => grab(e, i)}
                    onPointerMove={(e) => pull(e, i)}
                    onPointerUp={letGo}
                    onPointerCancel={letGo}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') mobile.hot = i;
                    }}
                    onPointerLeave={() => (mobile.hot = -1)}
                    style={{ '--x': pct(at.x, SHEET.w), '--y': pct(at.y - CUT.from, CUT.h), '--w': pct(at.w, SHEET.w) } as React.CSSProperties}
                    className={`group relative w-[72%] touch-pan-y select-none even:ml-auto lg:absolute lg:left-[var(--x)] lg:top-[var(--y)] lg:w-[var(--w)] lg:even:ml-0 moving:absolute moving:left-0 moving:top-0 moving:cursor-grab moving:even:ml-0 moving:active:cursor-grabbing ${chosen === i ? 'z-30' : 'z-10'}`}
                  >
                    <div ref={(el) => { photos.current[i] = el; }} style={{ aspectRatio: 1 / p.imageShape }} className="relative z-10 overflow-hidden border border-line-strong bg-surface">
                      <Image
                        src={p.image}
                        alt={`${p.title} — LinkedIn post visual`}
                        fill
                        draggable={false}
                        // Large enough for the opened photo: it is the same picture.
                        sizes="(min-width: 1024px) 46vw, 88vw"
                        className="object-cover object-top"
                      />
                    </div>
                    <h3 dir="auto" className={`mt-2 text-start font-display text-base font-semibold leading-tight text-ink moving:lg:[@media(max-height:700px)]:text-sm transition-opacity duration-150 [overflow-wrap:anywhere] [text-wrap:balance] ${chosen === i ? 'opacity-0' : 'moving:opacity-[var(--title,1)]'}`}>
                      <button
                        ref={(el) => {
                          triggers.current[i] = el;
                        }}
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => show(i)}
                        onFocus={() => void onFocus(i)}
                        onBlur={() => (mobile.hot = -1)}
                        className="cursor-[inherit] bg-paper pr-1 text-start transition-colors duration-150 after:absolute after:inset-0 after:z-10 group-hover:text-accent"
                      >
                        {p.title}
                      </button>
                    </h3>
                    {hasDistinctTopic(p) && <p className="label mt-2 text-ink-muted moving:sr-only">{p.topic}</p>}
                  </li>
                );
              })}
            </ul>
          </div>
          <SkipScene href="#right-now" to="Currently" />

          <div ref={backdrop} aria-hidden="true" className="pointer-events-none fixed inset-0 z-20 bg-paper opacity-0" />
          <PostSheet post={post} open={isOpen} visible={settled} below={below} onClose={hide} />
        </div>
      </div>
    </section>
  );
}

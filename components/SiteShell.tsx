'use client';

import { useEffect, useState } from 'react';
import { MotionConfig, useScroll } from 'framer-motion';
import { DrawingCanvas } from '@/components/drawing/DrawingCanvas';
import { Trail } from '@/components/drawing/Trail';
import { Nav } from '@/components/nav/Nav';
import { Terminal } from '@/components/terminal/Terminal';
import { Hero } from '@/components/sections/Hero';
import { Human } from '@/components/sections/Human';
import { Build } from '@/components/sections/Build';
import { SelectedWork } from '@/components/sections/SelectedWork';
import { Proof } from '@/components/sections/Proof';
import { Journey } from '@/components/sections/Journey';
import { Exploration } from '@/components/sections/Exploration';
import { Thinking } from '@/components/sections/Thinking';
import { Currently } from '@/components/sections/Currently';
import { Contact } from '@/components/sections/Contact';

export function SiteShell({ buildYear }: { buildYear: number }) {
  const [terminalOpen, setTerminalOpen] = useState(false);

  // Page scroll position, read by the nav's backdrop.
  const { scrollY } = useScroll();

  // Turn on smooth in-page scrolling only after the initial #hash jump has
  // happened (see html[data-smooth-scroll] in globals.css).
  useEffect(() => {
    document.documentElement.setAttribute('data-smooth-scroll', '');
  }, []);

  return (
    // reducedMotion="user": when the visitor asks the OS for reduced motion,
    // every Framer Motion transform/layout animation jumps straight to its
    // end state and only opacity still fades.
    <MotionConfig reducedMotion="user">
      {/* First Tab stop: parked above the screen until it is focused. */}
      <a
        href="#main"
        className="fixed left-4 top-2.5 z-50 inline-flex min-h-11 -translate-y-20 items-center rounded border border-line-strong bg-surface px-5 text-sm font-medium text-ink focus:translate-y-0"
      >
        Skip to content
      </a>
      <DrawingCanvas />
      <Nav onOpenTerminal={() => setTerminalOpen(true)} scrollY={scrollY} />

      {/* tabIndex -1 lets the skip link move focus here; it isn't a control, so
          no focus ring around the whole page. */}
      <main id="main" tabIndex={-1} className="relative outline-none">
        <Trail />
        <Hero />
        <Human />
        <Build />
        <SelectedWork />
        <Proof />
        <Journey />
        <Exploration />
        <Thinking />
        <Currently />
        <Contact buildYear={buildYear} />
      </main>

      <Terminal open={terminalOpen} onClose={() => setTerminalOpen(false)} />
    </MotionConfig>
  );
}

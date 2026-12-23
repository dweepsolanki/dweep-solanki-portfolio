'use client';

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { motion, AnimatePresence, useIsPresent, useMotionValueEvent, type MotionValue } from 'framer-motion';
import { hasFinePointer, jumpTo } from '@/lib/clock';
import { REDUCED_FADE, useReducedMotionSafe } from '@/components/motion/useReducedMotionSafe';
import { ThemeMenuRow, ThemeToggle } from '@/components/theme/ThemeToggle';

interface NavProps {
  onOpenTerminal: () => void;
  scrollY: MotionValue<number>;
}

// Every section, in page order, so the active underline moves left to right
// as the page scrolls. (Build, Journey, Exploration and Currently used to be
// missing, so there was no way to jump to them.)
const LINKS = [
  { label: 'About', href: '#about' },
  { label: 'Build', href: '#build' },
  { label: 'Work', href: '#work' },
  { label: 'Proof', href: '#proof' },
  { label: 'Journey', href: '#journey' },
  { label: 'Exploration', href: '#beyond' },
  { label: 'Thinking', href: '#thinking' },
  { label: 'Currently', href: '#right-now' },
  { label: 'Contact', href: '#contact' },
];

const SECTION_IDS = LINKS.map((l) => l.href.slice(1));

/**
 * Two small, purpose-driven additions on top of the original nav (spec
 * §4.11 called for a nav underline that was never actually wired up):
 *
 * 1. An active-section underline that slides between links via a shared
 *    `layoutId`, driven by a single IntersectionObserver watching the
 *    sections the nav links point to — gives a genuine "you are here" cue
 *    that was previously missing.
 * 2. Once the page scrolls past the top, the header turns solid paper with
 *    a hairline under it (the drawing-sheet border), so the links stay
 *    legible over whatever scrolls beneath — no translucent blur.
 */
export function Nav({ onOpenTerminal, scrollY }: NavProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const dismissLayerRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotionSafe();
  // Solid paper and a hairline once the page has scrolled past the top, so
  // the links stay legible over content without a translucent blur.
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 8));
  // A deep link can load the page already scrolled, before any change event.
  useEffect(() => setScrolled(window.scrollY > 8), []);
  // Proof and Currently are dark in both themes; the header goes dark with them.
  const [onDark, setOnDark] = useState(false);
  useEffect(() => {
    // Contact lies over the end of Currently, so the last one under the header counts.
    const marks = [...document.querySelectorAll<HTMLElement>('[data-header]')], under = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) under[e.isIntersecting ? 'add' : 'delete'](e.target);
      setOnDark(marks.filter((el) => under.has(el)).pop()?.dataset.header === 'dark');
    }, { rootMargin: '-32px 0px -95% 0px' });
    marks.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const sections = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (sections.length === 0) return;

    // A scene that starts on the last screen of the one before it marks where
    // it takes over (data-nav). The last one on the middle of the screen counts.
    const marks = sections.map((el) => el.querySelector('[data-nav]') ?? el), on = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) on[e.isIntersecting ? 'add' : 'delete'](e.target);
        const last = marks.reduce((found, el, i) => (on.has(el) ? i : found), -1);
        if (last >= 0) setActiveId(sections[last]!.id);
      },
      { rootMargin: '-45% 0px -45% 0px' }
    );

    marks.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Mobile menu: close on Escape (returning focus to the toggle) or on a
  // tap anywhere outside the menu and its toggle. Below the header that tap
  // lands on a transparent layer (see the render), so it only closes the
  // menu and never also opens the card or link under it. While it's open, Tab and
  // Shift+Tab cycle through the toggle and the menu's items only; before,
  // Tab walked out of the open menu into the page hidden behind it.
  useEffect(() => {
    if (!menuOpen) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
        return;
      }
      if (e.key !== 'Tab' || !menuRef.current || !menuButtonRef.current) return;
      const items = [
        menuButtonRef.current,
        ...menuRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      ];
      const index = items.indexOf(document.activeElement as HTMLElement);
      const nextIndex = e.shiftKey
        ? index <= 0
          ? items.length - 1
          : index - 1
        : index === -1 || index === items.length - 1
          ? 0
          : index + 1;
      e.preventDefault();
      items[nextIndex]?.focus();
    }
    function handlePointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || menuButtonRef.current?.contains(target)) return;
      // The layer closes the menu on click, after the tap. Closing here
      // would remove it before the click, which would then reach the page;
      // a swipe that starts on it scrolls the page and leaves the menu open.
      if (dismissLayerRef.current?.contains(target)) return;
      setMenuOpen(false);
    }
    // At lg the menu and its toggle are display:none. If the window widens
    // past it while the menu is open, close it; otherwise the Tab trap above
    // stays active over hidden items and Tab stops working on the page.
    const wide = window.matchMedia('(min-width: 1024px)');
    function handleWide(e: MediaQueryListEvent) {
      if (e.matches) setMenuOpen(false);
    }
    document.addEventListener('keydown', handleKey);
    document.addEventListener('pointerdown', handlePointerDown);
    wide.addEventListener('change', handleWide);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('pointerdown', handlePointerDown);
      wide.removeEventListener('change', handleWide);
    };
  }, [menuOpen]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b px-6 pb-[19px] pt-5 transition-colors duration-200 motion-reduce:transition-none md:px-12 ${
        scrolled || menuOpen ? 'border-line bg-paper' : 'border-transparent bg-transparent'
      } ${onDark ? 'dark' : ''
      }`}
    >
      <a
        href="#"
        onClick={(e) => {
          if (!hasFinePointer()) return;
          e.preventDefault();
          jumpTo(0);
        }}
        className="label -my-3.5 inline-flex min-h-11 items-center font-bold text-ink"
      >
        DWEEP SOLANKI
      </a>

      <nav className="hidden items-center gap-5 text-sm font-medium text-ink-muted lg:flex">
        {LINKS.map((link) => {
          const id = link.href.slice(1);
          const isActive = activeId === id;
          return (
            <a
              key={link.label}
              href={link.href}
              className={`relative -my-[9.5px] inline-flex min-h-11 items-center transition-colors duration-150 hover:text-ink ${isActive ? 'text-ink' : ''}`}
            >
              {link.label}
              {isActive && (
                // A dimension line: a hairline with an end tick at each side.
                <motion.span
                  layoutId="nav-active-underline"
                  className="absolute inset-x-0 bottom-1 h-px bg-accent before:absolute before:-top-[2px] before:left-0 before:h-[5px] before:w-px before:bg-accent before:content-[''] after:absolute after:-top-[2px] after:right-0 after:h-[5px] after:w-px after:bg-accent after:content-['']"
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                />
              )}
            </a>
          );
        })}
      </nav>

      <div className="flex items-center gap-5">
        <ThemeToggle />
        <button
          type="button"
          onClick={onOpenTerminal}
          className="-my-[13.5px] inline-flex min-h-11 items-center font-mono text-xs tracking-[0.1em] text-ink-muted transition-colors duration-150 hover:text-accent"
          aria-haspopup="dialog"
        >
          ~/dweep
        </button>
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          className="-my-[13.5px] inline-flex min-h-11 min-w-11 items-center justify-end text-sm font-medium text-ink transition-colors duration-150 hover:text-accent lg:hidden"
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
      </div>

      {/* Mobile menu — the desktop link row above is hidden below lg, so
          without this, phone visitors had no way to jump between sections. */}
      {/* Transparent layer over the page while the menu is open: a tap on
          it closes the menu and goes no further. -z-10 keeps it under the
          header's own controls. Removed as soon as the menu starts closing. */}
      {menuOpen && (
        <div
          ref={dismissLayerRef}
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 -z-10 lg:hidden"
        />
      )}
      <AnimatePresence>
        {menuOpen && (
          <MenuPanel menuRef={menuRef} reduceMotion={reduceMotion}>
            <ul className="flex flex-col">
              {LINKS.map((link) => {
                const isActive = activeId === link.href.slice(1);
                return (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={isActive ? 'location' : undefined}
                      className={`flex items-center justify-between border-b border-line py-4 text-base font-medium transition-colors duration-150 hover:text-accent ${
                        isActive ? 'text-accent' : 'text-ink'
                      }`}
                    >
                      {link.label}
                      <span className="text-ink-muted" aria-hidden="true">
                        →
                      </span>
                    </a>
                  </li>
                );
              })}
              <li>
                <ThemeMenuRow />
              </li>
            </ul>
          </MenuPanel>
        )}
      </AnimatePresence>
    </header>
  );
}

/**
 * The mobile menu panel. Render it as the direct child of <AnimatePresence>.
 * While it fades out it stops taking taps, so a tap right after closing
 * reaches the page instead of following a menu link that is still drawn.
 */
function MenuPanel({
  menuRef,
  reduceMotion,
  children,
}: {
  menuRef: RefObject<HTMLElement>;
  reduceMotion: boolean;
  children: ReactNode;
}) {
  const isPresent = useIsPresent();
  return (
    <motion.nav
      id="mobile-nav"
      ref={menuRef}
      aria-label="Sections"
      style={{ pointerEvents: isPresent ? 'auto' : 'none' }}
      initial={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
      transition={reduceMotion ? REDUCED_FADE : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="absolute inset-x-0 top-full max-h-[calc(100dvh-100%)] overflow-y-auto overscroll-contain border-b border-line bg-paper px-6 pb-6 pt-2 lg:hidden"
    >
      {children}
    </motion.nav>
  );
}

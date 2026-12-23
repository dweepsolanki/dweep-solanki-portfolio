import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

// Theme colors are CSS variables defined in app/globals.css (light on :root /
// .light, dark on .dark) — the only place colour values live. Channel-form
// vars (paper, surface, ink, accent, signal) keep opacity modifiers working
// (border-accent/50); the others are full colours and take no modifier.
const channel = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'selector',
  // hover: utilities only apply on devices that can really hover (mouse,
  // trackpad). On touch screens a tap used to leave cards lifted and tags
  // lit until the next tap elsewhere. Press feedback comes from active:.
  future: { hoverOnlyWhenSupported: true },
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './data/**/*.{ts,tsx}'],
  theme: {
    // The spec's type scale, and the only sizes there are: this replaces
    // Tailwind's defaults, so an off-scale class (text-lg, text-5xl) does
    // nothing instead of adding a size. Small caps labels are 0.75rem too
    // (.label in globals.css).
    fontSize: {
      xs: ['0.75rem', { lineHeight: '1rem' }],
      sm: ['0.875rem', { lineHeight: '1.25rem' }],
      base: ['1rem', { lineHeight: '1.5rem' }],
      xl: ['1.25rem', { lineHeight: '1.75rem' }],
      '2xl': ['1.75rem', { lineHeight: '2.25rem' }],
      '3xl': ['2.5rem', { lineHeight: '2.75rem' }],
      '4xl': ['4rem', { lineHeight: '1.05' }],
      // v3 display sizes. They follow the screen, and give way to its height
      // so a held scene always fits (1.02 keeps the p of Dweep off the k).
      name: ['min(29vw, 25svh, calc(34svh - 5rem))', { lineHeight: '1.02', letterSpacing: '-0.03em' }],
      title: ['clamp(3rem, min(7.4vw, 12.5svh, calc(21svh - 4.4rem)), 12rem)', { lineHeight: '0.95', letterSpacing: '-0.02em' }],
      'title-long': ['clamp(2.5rem, min(6vw, 10.4svh, calc(19svh - 4.4rem)), 9.5rem)', { lineHeight: '0.95', letterSpacing: '-0.02em' }],
      row: ['clamp(2.75rem, min(5.6vw, 11svh), 7.5rem)', { lineHeight: '0.98', letterSpacing: '-0.02em' }],
      thought: ['clamp(2rem, min(4.3vw, 7.6svh), 5.75rem)', { lineHeight: '1.04', letterSpacing: '-0.015em' }],
      verdict: ['clamp(2.5rem, min(8.6vw, 17svh), 9.5rem)', { lineHeight: '1', letterSpacing: '-0.025em' }],
      statement: ['clamp(3rem, 12.6vw, 15rem)', { lineHeight: '0.95', letterSpacing: '-0.025em' }],
    },
    extend: {
      colors: {
        paper: channel('paper'),
        surface: channel('surface'),
        ink: {
          DEFAULT: channel('ink'),
          muted: channel('ink-muted'),
        },
        accent: {
          DEFAULT: channel('accent'),
          // Accent as a fill behind on-accent text (primary button).
          fill: 'var(--accent-fill)',
          'fill-hover': 'var(--accent-fill-hover)',
        },
        'on-accent': 'var(--on-accent)',
        signal: channel('signal'),
        line: {
          DEFAULT: 'var(--line)',
          strong: 'var(--line-strong)',
        },
        scrim: 'var(--scrim)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [
    plugin(({ addVariant }) => {
      // Scroll scenes only where they can run: data-motion is set before the
      // first paint (app/layout.tsx) unless the visitor asks for reduced
      // motion or the browser has no WebGL. Without it, and without scripts,
      // every scene is an ordinary section showing its finished drawing.
      addVariant('moving', 'html[data-motion="on"] &');
      // The laptop version: held scenes and one line running through them.
      // Must match isPinned() in lib/clock.ts.
      addVariant('pin', '@media (min-width: 1024px) and (hover: hover) and (pointer: fine) { html[data-motion="on"] & }');
    }),
  ],
};

export default config;

import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Condensed } from 'next/font/google';
import './globals.css';
import { SITE_URL } from '@/lib/siteConfig';
import { ThemeProvider } from '@/components/theme/ThemeProvider';

// Self-hosted at build time by next/font (no runtime request to Google).
// Exposed as CSS variables that globals.css maps onto --font-display /
// --font-body / --font-mono, which Tailwind's font families read.
// Plex Sans / Condensed use display 'optional': they are preloaded, so they
// are normally ready at first paint; on a slow first visit the fallback stays
// for that page view instead of swapping in late. A swap moved the hero, nav
// and contact rows (the 500/600/700 weights don't match the Arial fallback).
const plexCondensed = IBM_Plex_Sans_Condensed({
  subsets: ['latin'],
  weight: ['600', '700'],
  display: 'optional',
  variable: '--font-plex-cond',
});
const plex = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500'], display: 'optional', variable: '--font-plex' });
// Mono fallback: real monospace fonts, not next/font's default (Arial resized),
// so the terminal keeps its character grid while the web font loads.
// Consolas is left out on purpose: it is 0.55em wide, not 0.6em.
const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400'],
  display: 'swap',
  variable: '--font-plex-mono',
  adjustFontFallback: false,
  fallback: ['Menlo', 'Courier New', 'monospace'],
});

const TITLE = 'Dweep Solanki — Software · Security · AI · Product';
const DESCRIPTION =
  'Dweep Solanki builds technology at the intersection of software, security, AI and real-world problems.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    url: '/',
    // og:image comes from app/opengraph-image.png (file convention).
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
  },
};

// These two values must mirror --paper (light, dark) in app/globals.css: a
// <meta> tag can't read a CSS variable. Change them together.
// Browser UI color. The media queries follow the OS setting; once the page
// has loaded, ThemeColor (components/theme/ThemeProvider.tsx) switches both
// tags to the theme the visitor chose with the toggle.
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EEF3F8' },
    { media: '(prefers-color-scheme: dark)', color: '#0B1F33' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: next-themes sets the class and color-scheme,
    // and the script below data-motion, on <html> before React hydrates.
    <html lang="en" className={`bg-paper ${plexCondensed.variable} ${plex.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <body className="font-body antialiased">
        {/* Before the first paint, so scenes never change height once shown. See the moving: and pin: variants. */}
        <script
          dangerouslySetInnerHTML={{
            __html: "var s;try{s=sessionStorage.getItem('still')}catch(e){}if(!s&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&'WebGL2RenderingContext' in window)document.documentElement.dataset.motion='on'",
          }}
        />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}

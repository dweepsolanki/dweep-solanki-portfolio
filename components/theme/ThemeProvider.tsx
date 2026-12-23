'use client';

import { useEffect } from 'react';
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes';

/**
 * Light/dark theme via next-themes: follows the OS on first visit, persists
 * the choice in localStorage ("theme"), and injects a blocking script that
 * sets .light/.dark on <html> before first paint, so there is no flash.
 *
 * disableTransitionOnChange suppresses every CSS transition for the one frame
 * of the switch. Without it, the CSS transitions already
 * on cards and links would tween at different speeds, and elements Framer
 * Motion moves must not get extra CSS transitions anyway (README §5).
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey="theme">
      <ThemeColor />
      {children}
    </NextThemesProvider>
  );
}

/**
 * Keeps the browser UI color on the active theme. app/layout.tsx renders one
 * theme-color meta per OS setting; this gives both the color of the theme in
 * use. Each tag's own color is saved in data-color first, so the hex values
 * stay in one place.
 */
function ThemeColor() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (!resolvedTheme) return;
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    metas.forEach((meta) => (meta.dataset.color ??= meta.content));
    const color = metas.find((meta) => meta.media.includes(resolvedTheme))?.dataset.color;
    if (color) metas.forEach((meta) => (meta.content = color));
  }, [resolvedTheme]);

  return null;
}

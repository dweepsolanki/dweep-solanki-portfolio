'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';

/**
 * Switch to `next`. Choosing the theme the OS already uses stores "system"
 * rather than the explicit value, so the site goes back to following the
 * OS instead of pinning a choice that happens to match it today.
 */
function useSwitchTheme() {
  const { resolvedTheme, systemTheme, setTheme } = useTheme();
  const next = resolvedTheme === 'dark' ? 'light' : 'dark';
  const switchTheme = () => setTheme(next === systemTheme ? 'system' : next);
  return { resolvedTheme, next, switchTheme };
}

/** next-themes only knows the resolved theme on the client; false until mount. */
function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

/**
 * Header icon button. Shows the icon of the theme it switches TO (moon in
 * light, sun in dark). Before mount it renders the same box with an empty
 * 14px slot, so there is no layout shift and no hydration mismatch.
 * It's a 44px square (the minimum comfortable touch target) pulled in by
 * negative margins, so the header doesn't get taller.
 */
export function ThemeToggle() {
  const { next, switchTheme } = useSwitchTheme();
  const mounted = useMounted();
  const label = mounted ? `Switch to ${next} theme` : 'Switch theme';

  return (
    <button
      type="button"
      onClick={switchTheme}
      aria-label={label}
      title={label}
      className="-m-[15px] inline-flex h-11 w-11 items-center justify-center text-ink-muted transition-colors duration-150 hover:text-accent"
    >
      {!mounted ? (
        <span className="block h-[14px] w-[14px]" />
      ) : next === 'light' ? (
        <Sun size={14} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Moon size={14} strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  );
}

/** Row for the mobile menu, styled like the menu's section links. */
export function ThemeMenuRow() {
  const { resolvedTheme, next, switchTheme } = useSwitchTheme();
  const mounted = useMounted();
  const current = mounted ? resolvedTheme ?? 'dark' : null;

  return (
    <button
      type="button"
      onClick={switchTheme}
      aria-label={current ? `Theme: ${current}. Switch to ${next} theme` : 'Switch theme'}
      className="label flex w-full items-center justify-between py-4 text-ink-muted transition-colors duration-150 hover:text-accent"
    >
      <span>THEME: {current ? current.toUpperCase() : '—'}</span>
      <span className="text-ink-muted" aria-hidden="true">
        {current ? `→ ${next.toUpperCase()}` : ''}
      </span>
    </button>
  );
}

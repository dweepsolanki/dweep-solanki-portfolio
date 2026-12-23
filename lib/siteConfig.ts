/**
 * Single, isolated source of truth for the site's production URL.
 *
 * `SITE_URL` defaults to the real deployed production URL
 * (https://dweep-solanki-portfolio.vercel.app). It's still overridable via
 * `NEXT_PUBLIC_SITE_URL` with no code changes needed — e.g. if a custom
 * domain is added later, just set that env var in the Vercel project and
 * this fallback stops being used.
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || 'https://dweep-solanki-portfolio.vercel.app';

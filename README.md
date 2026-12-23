# Dweep Solanki — Portfolio

Single-page portfolio, told as one drawing that builds itself as you scroll. Built with Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, GSAP ScrollTrigger, Lenis, Framer Motion and plain WebGL2. Deployed on Vercel at <https://dweep-solanki-portfolio.vercel.app>.

---

## 1. Run it

Requires Node 18+.

```bash
npm install
npm run dev         # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run build` | Production build |
| `npm run start` | Serve the production build (`npm run start -- -p <port>` to change port) |
| `npm run lint` | ESLint (`next/core-web-vitals` + one project rule, see §6) |
| `npm run typecheck` | `tsc --noEmit` (strict) |

No backend and no required environment variables. Optional: `NEXT_PUBLIC_SITE_URL` overrides the production URL used for canonical links, the sitemap and the social card (see `lib/siteConfig.ts`).

Self-hosting note: on Vercel, image optimization works out of the box. If you run `next start` elsewhere, install `sharp` (`npm i sharp`) — without it Next.js falls back to a much slower image encoder.

---

## 2. Where things live

```text
app/
  layout.tsx            root layout, metadata, fonts, and the inline script that picks the page version (§4)
  page.tsx              renders <SiteShell />
  globals.css           Tailwind entry, theme colors, focus styles, shared CSS
  opengraph-image.png   1200×630 social image; its alt text is in opengraph-image.alt.txt
  icon.png, apple-icon.png, favicon.ico   the "DS" icon
  robots.ts, sitemap.ts

components/
  SiteShell.tsx         top-level client component: header, drawing, every section, terminal
  chapter/              ChapterMarker, the small "01 / INTRODUCTION" labels
  drawing/              the canvas, and the still SVG versions of the drawings
  hero/                 the title block with the live IST time
  motion/               skip links, dialog keys and backdrop, useScrollScene, useReducedMotionSafe
  nav/Nav.tsx           fixed header, active-section underline, mobile menu
  sections/             one component per section, plus PostSheet (an open Thinking post)
  terminal/             the ~/dweep terminal
  theme/                ThemeProvider (next-themes) and ThemeToggle
  work/                 the project scenes, case studies and project index

data/                   projects, recognitions, timeline, thinking posts, "beyond" cards
lib/
  clock.ts              the one animation loop; jumpTo() and startStill()
  handover.ts           how one full-screen scene passes to the next
  motion.ts             shared easings, durations and small math helpers
  siteConfig.ts         production URL
  useLockBodyScroll.ts  stops page scroll behind dialogs
  drawing/              everything that is drawn (§4)
```

Longer copy lives in `data/`. The terminal's `projects` command also reads `data/projects.ts`. Section headings and the text of the hero, About, Build, Currently and Contact are in their components.

---

## 3. Common edits

| Task | Where |
|---|---|
| Edit a project | `data/projects.ts` |
| Swap a project's picture | Put the file in `public/images/projects/` and change `image`. Set `imageAspect` if it isn't 3:2. An optional short silent `video` can play in its place. |
| Update a "How it works" diagram | The words are the `diagram` on that project in `data/projects.ts`; its drawing is in `lib/drawing/projectForms.ts`. Each step is mapped from the project's public repository (the source files are named in a comment above it). Re-check against the code when the repo changes, and don't describe anything the code doesn't do. |
| Add a project | Data as above, plus a drawing in `lib/drawing/projectForms.ts`. Then check the length and timing of Work. |
| Edit a LinkedIn post | `data/thinkingPosts.ts`. The comment there explains how `date` is decoded from the post URL. `imageShape` is the photo's height divided by its width. |
| Add a post, role, recognition or "beyond" card | These scenes are composed for the current number of items. Adding one also means changing its scene in `lib/drawing/`. |
| Change a theme color | The variable in `app/globals.css`, in both the light and the dark block. Re-check contrast (§5). |
| Change the headline / role | `components/sections/Hero.tsx`, `TITLE` in `app/layout.tsx`, `WHOAMI` in `components/terminal/useTerminalCommands.ts`, and `app/opengraph-image.png` with its alt text. |

---

## 4. How the page works

### Three versions of the page

| Version | Who sees it | Tailwind variant |
|---|---|---|
| Laptop | Window at least 1024px wide, with a mouse or trackpad | `pin:` (and `moving:`) |
| Phone and tablet | Everyone else with motion on | `moving:` |
| Still | Reduced motion, no WebGL2, or no JavaScript | neither |

Write the still page first, then add `moving:` and `pin:` on top. The inline script in `app/layout.tsx` sets `data-motion` on `<html>` before the first paint, so nothing changes height later. The still page has every word and link; its drawings are SVGs made by the same functions.

### One clock, one drawing

- `lib/clock.ts` runs the only loop for scroll scenes: GSAP's ticker, then Lenis, then ScrollTrigger, then the drawing. Don't start another `requestAnimationFrame` loop for one.
- `lib/drawing/engine.ts` draws everything on one WebGL2 canvas. It finds where to draw through attributes in the markup: `data-draw`, `data-draw-host`, `data-trail-gap` and `data-proof-*`.
- `lib/drawing/score.ts` holds the current scroll positions. Scenes write to it and the drawing reads it once per frame, so none of this goes through React state.

### The scenes

| Section | Drawn by |
|---|---|
| Hero | `heroForms.ts` |
| About, Build | `trailForms.ts`; `trail.ts` is the line that joins the drawings |
| Work | `projectForms.ts` |
| Proof | `proofSheet.ts`, with `crowd.ts` (5,000 people) and `stand.ts` (the podiums) |
| Journey | `road.ts` |
| Exploration | `house.ts` |
| Thinking | `mobile.ts` |
| Currently | `rig.ts` |
| Contact | `city.ts` |

`figure.ts` draws one person and is used from Proof on.

From Proof on, a scene is a plain function of how far it has been scrolled, so it plays the same forwards and backwards. Its timing is in one function (`proofAt`, `journeyAt`, `houseAt`, `mobileAt`, `rigAt`, `cityAt`), and the section's text reads the same function. To change when something happens, change it there. These scenes draw with the `Pen` in `pen.ts`, which makes WebGL on the live page and SVG on the still page.

Thinking, Currently and Contact start on the same screen the scene before them ends on (`lib/handover.ts`). That is why they have a negative top margin, and why the sections let clicks through and only their stage takes them.

### If WebGL fails

If the drawing can't start, or the browser takes WebGL away and doesn't return it within 4 seconds, `startStill()` reloads the page once as the still version for the rest of that visit.

---

## 5. Light and dark themes

`next-themes` puts `.light` or `.dark` on `<html>`. The default is the OS setting, and the choice is saved in `localStorage.theme`. The toggle is in the header and in the mobile menu; the terminal also accepts `theme light|dark|system`.

- **Colors are variables.** Each Tailwind color is a CSS variable in `app/globals.css` with a light and a dark value. Don't hard-code hex values in components. The drawing uses the same colors.
- **Text and fills differ.** `accent` is for text, icons and lines. Solid buttons use `bg-accent-fill` with `text-on-accent`.
- **Always dark:** Proof, Currently and the terminal are dark in both themes. `class="dark"` on an element gives everything inside it the dark colors.
- **Contact** is a city by day in the light theme and by night in the dark one.

Contrast (WCAG 2.1, the lower of the values on `paper` and on `surface`):

| Color | Dark | Light | Dark | Light |
|---|---|---|---|---|
| `ink` | `#E6EEF6` | `#0D2238` | 13.1:1 | 14.4:1 |
| `ink-muted` | `#9FB3C8` | `#44576C` | 7.1:1 | 6.7:1 |
| `accent` | `#82B4FF` | `#1F4FD1` | 7.3:1 | 6.1:1 |
| `signal` | `#F2C14E` | `#8A5A00` | 9.2:1 | 5.3:1 |
| `on-accent` on `accent-fill` | `#0B1F33` on `#82B4FF` | `#FFFFFF` on `#1F4FD1` | 7.9:1 | 6.8:1 |

---

## 6. Gotchas

**Use `useReducedMotionSafe`, never Framer's `useReducedMotion`.** Framer's hook returns `null` on the server but `true` on the client for reduced-motion visitors, so any component that renders differently based on it breaks hydration (React errors #418/#423). `useReducedMotionSafe` returns `false` until mount. A lint rule blocks direct imports of the Framer hook.

**Scroll by script with `jumpTo()`.** Lenis overrides `window.scrollTo` while it is gliding.

**Don't ask whether a shader is linked before it has compiled.** Shaders compile alongside the page (`KHR_parallel_shader_compile`). Asking early freezes the first visit, and repeat visits hide the problem because the system caches compiled shaders.

**Drawings scale with the window's height; text doesn't.** The `max-height` classes keep them apart in short windows. After changing text or spacing, check 1024×640, 1366×650, 360×640 and 375×667.

**`isPinned()` must match `pin:`.** The same condition is written in `lib/clock.ts` and `tailwind.config.ts`.

---

## 7. Accessibility

- With reduced motion, visitors get the still page: nothing is held or tied to the scroll.
- The canvas is hidden from assistive technology. All words and links are normal HTML.
- "Skip to content" is the first Tab stop, and long scenes have their own skip link.
- Dialogs (menu, case study, Thinking post, terminal) close on `Escape` and return focus to where it was.
- In the terminal, `Tab` autocompletes, `Shift+Tab` moves focus back, and `↑`/`↓` walk through the history. Small screens show command buttons instead of a text input.

---

## 8. Before you deploy

```bash
npm run typecheck && npm run lint && npm run build
```

There is no automated test suite. Before a release, check at least:

- a laptop window and a ~390px-wide one, in both themes, scrolling down and back up;
- reduced motion turned on in your OS, with no console errors;
- opening and closing a case study, a Thinking photo, the menu and the terminal;
- the three Contact links.

---

## 9. Known gaps

- **Real devices:** the page has been tested in Chrome, and in the WebKit and Firefox engines through Playwright, at laptop and phone sizes. It has not been tested on a real phone or in the Safari app.
- **Google post excerpt** in `data/thinkingPosts.ts` is a neutral placeholder built only from the post's hashtags. Replace it with the post's real summary.
- **Thinking post excerpts** in general are conservative summaries, not quotes — LinkedIn blocks automated fetching of post text, so none were copied.
- **SecureShareVault is a prototype:** its post-quantum step is simulated in the repository (`kyberMock`; the file key is stored unwrapped) and it encrypts with AES-256-CBC. The card and diagram say so. If the repo gains real ML-KEM key encapsulation and AES-GCM, update its `footerNote` and the "Wrap the key" step.
- **Without JavaScript,** Contact has its words and links but no city: its still drawing is made in the browser to keep the HTML small.

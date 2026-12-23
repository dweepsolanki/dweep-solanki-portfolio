import { CAST, CHEER, parts, STAND, type Body, type Person } from '@/lib/drawing/figure';

/** Everyone in the still crowds, standing and cheering, a thousand units tall. Hair is in `color`, over the fill. */
const POSES = [STAND, CHEER];
export const personId = (body: Body, who: Person): string | null => {
  const p = POSES.indexOf(body), w = CAST.indexOf(who);
  return p < 0 || w < 0 ? null : `person-${w}${p ? '-up' : ''}`;
};
const d = (shape: readonly (readonly [number, number])[]) => shape.map(([x, y]) => `${Math.round(x * 1000)} ${Math.round(-y * 1000)}`).join('L');
const outline = (body: Body, who: Person) =>
  parts(body, who)
    .map((p) => {
      const path = `d="${p.shapes.map((s) => `M${d(s.filter((_, i) => s.length < 16 || i % 2 === 0))}Z`).join('')}"`;
      const seams = p.seams?.length ? `<path d="${p.seams.map((s) => `M${d(s)}`).join('')}" fill="none" stroke-width="9"/>` : '';
      return `<path ${path}/>${p.of === 'hair' ? `<path ${path} fill="currentColor" fill-opacity=".4" stroke="none"/>` : ''}${seams}`;
    })
    .join('');
const PEOPLE = POSES.flatMap((body) => CAST.map((who) => `<g id="${personId(body, who)}" paint-order="stroke">${outline(body, who)}</g>`)).join('');

/** Once on the page, before anyone is placed. */
export const People = () => (
  <svg aria-hidden="true" className="absolute size-0 moving:hidden">
    <defs dangerouslySetInnerHTML={{ __html: PEOPLE }} />
  </svg>
);

/** People standing still: x, y, how tall, arms up, how well lit; the furthest first. */
export function CrowdStill({ people }: { people: number[][] }) {
  const placed = people
    .map(([x = 0, y = 0, tall = 0, up = 0, lit = 0], i) => `<use href="#person-${(i * 3 + (i >> 3)) % CAST.length}${up ? '-up' : ''}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})scale(${(tall / 1000).toFixed(4)})" stroke-opacity="${(0.4 + lit * 0.5).toFixed(1)}"/>`)
    .join('');
  return <g fill="rgb(var(--paper))" color="rgb(var(--accent))" stroke="rgb(var(--accent))" strokeWidth="30" dangerouslySetInnerHTML={{ __html: placed }} />;
}

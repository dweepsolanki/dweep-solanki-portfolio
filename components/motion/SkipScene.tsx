/** The way past a held scene, always in its corner. Not needed where nothing is held. */
export function SkipScene({ href, to }: { href: string; to: string }) {
  return (
    <a href={href} className="label absolute bottom-0 left-6 z-10 hidden min-h-11 items-center text-ink-muted transition-colors duration-150 hover:text-ink moving:inline-flex [[data-over]_&]:opacity-0 moving:lg:left-auto moving:lg:right-[4vw]">
      {/* Its own piece of paper, so it can be read over a drawing. */}
      <span className="-mx-2 bg-paper px-2 py-1">
        Skip to {to}&nbsp;<span aria-hidden="true">↓</span>
      </span>
    </a>
  );
}

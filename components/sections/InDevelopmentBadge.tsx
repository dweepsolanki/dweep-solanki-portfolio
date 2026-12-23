/** Marks a project that has no public link yet because it's still being built. */
export function InDevelopmentBadge() {
  return (
    <span className="label inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border border-line-strong px-2 py-0.5 text-ink-muted">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-signal" />
      In development
    </span>
  );
}

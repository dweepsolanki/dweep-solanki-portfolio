import { projects } from '@/data/projects';

/** Every project by name, always in view in the Work scene, to skip ahead. */
export function ProjectIndex({ currentId, className = '' }: { currentId: string; className?: string }) {
  return (
    <nav aria-label={`Projects, showing ${projects.find((p) => p.id === currentId)?.title}`} className={className}>
      <ul className="flex flex-wrap gap-x-7 lg:gap-x-4 min-[1400px]:gap-x-7">
        {projects.map((p) => (
          <li key={p.id}>
            <a
              href={`#project-${p.id}`}
              aria-current={p.id === currentId ? 'true' : undefined}
              className={`inline-flex min-h-11 items-center text-base transition-colors duration-150 ${
                p.id === currentId ? 'font-medium text-accent' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {p.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

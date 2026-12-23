'use client';

import type { TerminalOutputLine } from './useTerminalCommands';

const LINKS = [
  { label: 'linkedin', href: 'https://www.linkedin.com/in/dweep-solanki/' },
  { label: 'github', href: 'https://github.com/dweepsolanki' },
  { label: 'email', href: 'mailto:shwetdweep@gmail.com' },
];

export function TerminalLine({ line }: { line: TerminalOutputLine }) {
  if (line.type === 'command') {
    return (
      <p className="text-accent">
        <span className="text-ink-muted">$ </span>
        {line.text}
      </p>
    );
  }
  if (line.type === 'error') {
    return <p className="text-signal/80">{line.text}</p>;
  }
  if (line.type === 'links') {
    return (
      <div className="flex flex-col gap-1">
        {LINKS.map((l) => (
          <a
            key={l.label}
            href={l.href}
            target={l.href.startsWith('http') ? '_blank' : undefined}
            rel={l.href.startsWith('http') ? 'noopener noreferrer' : undefined}
            className="w-fit text-ink-muted underline [@media(pointer:coarse)]:inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center decoration-ink-muted underline-offset-2 hover:text-accent"
          >
            {l.label}
            {l.href.startsWith('http') && <span className="sr-only"> (opens in a new tab)</span>}
          </a>
        ))}
      </div>
    );
  }
  return (
    <p className="whitespace-pre-line text-ink-muted">{line.text}</p>
  );
}

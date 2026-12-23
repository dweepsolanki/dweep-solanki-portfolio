'use client';

import { useIstTime } from './useIstTime';

const STATUS_LINES = [
  { label: 'MODE', value: 'PRESENT' },
  { label: 'SIGNAL', value: 'CLEAR' },
  { label: 'STATUS', value: 'BUILDING' },
];

/**
 * The hero's drawing title block: the status, location, live IST time and
 * availability lines that used to sit in the floating status pill and the
 * terminal-style card. Hairlines come from a 1px gap over the line colour.
 */
export function TitleBlock({ className = '', strip = false }: { className?: string; strip?: boolean }) {
  const time = useIstTime();
  const clock = (
    <>
      <span data-ist-clock className="inline-block w-[2.15rem] text-left tabular-nums">
        {time ?? '--:--'}
      </span>
      <span className="text-ink-muted">IST</span>
    </>
  );

  // The strip along the bottom edge of the hero: the same lines in one row,
  // or two where the window is too narrow for the longest.
  if (strip) {
    return (
      <div className={`label border-t border-line bg-[linear-gradient(to_right,rgb(var(--paper))_97vw,transparent_97vw)] ${className}`}>
        <div className="flex items-center justify-between gap-x-6 gap-y-1 whitespace-nowrap px-[4vw] py-4 text-ink-muted max-xl:flex-wrap max-xl:py-3">
          <p className="flex items-center gap-2 text-accent">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
            CURRENTLY BUILDING
          </p>
          <p>12.9716° N · 77.5946° E · IST</p>
          <p className="flex items-center gap-1.5 text-ink">{clock}</p>
          <p className="max-xl:order-last max-xl:basis-full">
            <span className="text-accent">SYSTEM / AVAILABLE</span> BUILDING IDEAS INTO USEFUL SYSTEMS
          </p>
          {STATUS_LINES.map((line) => (
            <p key={line.label}>
              {line.label}: <span className="text-ink">{line.value}</span>
            </p>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`label border border-line-strong ${className}`}>
      <div className="grid grid-cols-3 gap-px bg-line">
        <p className="col-span-2 flex items-center gap-2 bg-surface px-4 py-3 text-accent">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
          CURRENTLY BUILDING
        </p>
        <p className="flex items-center justify-end gap-1.5 bg-surface px-4 py-3 text-ink">
          {/* Fixed box as wide as "HH:MM" (34px), text anchored left: the
              "--:--" placeholder is narrower, and right-aligned text would
              move its start point when the time arrives (a layout shift). */}
          {clock}
        </p>
        <p className="col-span-3 bg-surface px-4 py-3 text-ink-muted">12.9716° N · 77.5946° E · IST</p>
        <div className="col-span-3 bg-surface px-4 py-3">
          <p className="text-accent">SYSTEM / AVAILABLE</p>
          <p className="mt-1 text-ink-muted">BUILDING IDEAS INTO USEFUL SYSTEMS</p>
        </div>
        {STATUS_LINES.map((line) => (
          <p key={line.label} className="bg-surface px-4 py-3">
            <span className="block text-ink-muted">{line.label}:</span>
            <span className="mt-1 block text-ink">{line.value}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

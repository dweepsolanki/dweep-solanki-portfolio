import { HeroStill } from './HeroStill';
import { trailForms } from '@/lib/drawing/trailForms';

/** The box one of the drawings between the hero and Work is made in. */
export function TrailSlot({ index, className }: { index: 0 | 1 | 2 | 3; className: string }) {
  return (
    <div data-draw={`trail-${index}`} aria-hidden="true" className={`pointer-events-none ${className}`}>
      <HeroStill form={trailForms[index]!.form} onTrail />
    </div>
  );
}

/** An empty band the line crosses the page in. */
export function TrailGap({ className = '' }: { className?: string }) {
  return <div data-trail-gap aria-hidden="true" className={className} />;
}

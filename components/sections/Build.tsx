import { ChapterMarker } from '@/components/chapter/ChapterMarker';
import { TrailGap, TrailSlot } from '@/components/drawing/TrailSlot';

const CAPABILITIES = [
  {
    index: '01 / SOFTWARE',
    title: 'Systems that work.',
    description: 'Backend architecture, APIs, enterprise software, automation and product engineering.',
    tags: ['BACKEND ARCHITECTURE', 'APIs', 'ENTERPRISE SOFTWARE', 'AUTOMATION', 'PRODUCT ENGINEERING'],
    slot: 'mt-12 aspect-[2.6/2.7] w-[78%] mx-auto lg:mt-0 lg:mx-0 lg:w-full lg:aspect-auto lg:h-[60svh]',
  },
  {
    index: '02 / SECURITY',
    title: 'Systems that deserve trust.',
    description:
      'Cybersecurity, secure software development, IAM, authentication, authorization, privacy and compliance.',
    tags: ['CYBERSECURITY', 'SECURE SOFTWARE', 'IAM', 'AUTHENTICATION', 'AUTHORIZATION', 'PRIVACY'],
    slot: 'aspect-[2.2/1] w-full lg:aspect-auto lg:h-[60svh]',
  },
  {
    index: '03 / AI × PRODUCT',
    title: 'Technology that solves something.',
    description: 'AI systems, agents, product discovery, MVPs, customer problems and business impact.',
    tags: ['AI SYSTEMS', 'AGENTS', 'PRODUCT DISCOVERY', 'MVPs', 'CUSTOMER PROBLEMS', 'BUSINESS IMPACT'],
    slot: 'aspect-[1.7/1] w-full lg:aspect-auto lg:h-[56svh]',
  },
];

/**
 * Build. Three wide rows of large type, each beside a small version of the
 * hero drawing it belongs to. The line winds from one to the next, so the
 * drawings change sides.
 */
export function Build() {
  return (
    <section id="build" className="relative px-6 pt-20 md:px-[4vw] lg:pt-0">
      <TrailGap className="absolute top-0" />
      <div className="lg:max-w-[46vw] lg:pt-[14svh]">
        <ChapterMarker label="03 / BUILD" className="block" />
        <h2 className="mt-3 font-display text-3xl font-semibold text-ink">What I build</h2>
        <p className="mt-4 max-w-xl text-base text-ink-muted lg:text-xl">
          Different disciplines. One approach: understand the problem, build the system, make it useful.
        </p>
      </div>

      {CAPABILITIES.map((cap, i) => (
        <div key={cap.index}>
          {i > 0 && <TrailGap className="h-px" />}
          <div className="grid items-center gap-x-[4vw] gap-y-10 py-14 lg:min-h-[104svh] lg:grid-cols-2 lg:py-[8svh]">
            <div className={i === 1 ? 'lg:order-last' : ''}>
              <p className="label text-accent">{cap.index}</p>
              <h3 className="mt-4 font-display text-row font-bold text-ink">{cap.title}</h3>
              <p className="mt-6 max-w-[34rem] text-base leading-relaxed text-ink-muted lg:text-xl">{cap.description}</p>
              <div className="label sep-row mt-6 max-w-[36rem] text-ink-muted">
                {cap.tags.map((tag) => (
                  <span key={tag}>{tag} </span>
                ))}
              </div>
            </div>
            <TrailSlot index={(i + 1) as 1 | 2 | 3} className={cap.slot} />
          </div>
        </div>
      ))}
    </section>
  );
}

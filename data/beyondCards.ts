export interface BeyondCard {
  id: string;
  index: string;
  title: string;
  description: string;
  /** Optional external link — only set for cards that should open somewhere
   * (currently just Education / Community). Cards without this remain
   * plain, non-interactive divs exactly as before. */
  href?: string;
}

export const beyondCards: BeyondCard[] = [
  { id: 'hackathons', index: '01 / LIVE PROBLEMS', title: 'Hackathons', description: 'Problems solved under pressure.' },
  { id: 'ai-experiments', index: '02 / APPLIED AI', title: 'AI Experiments', description: 'Agents, automation and applied AI.' },
  { id: 'cybersecurity', index: '03 / TRUST', title: 'Cybersecurity', description: 'Labs, security experiments and secure systems.' },
  {
    id: 'education-community',
    index: '04 / EDUCATION',
    title: "Sweta's Little Elly Ecole Internationale",
    description: 'Board Member · 7+ Years',
    href: 'https://swetaslittleelly.in',
  },
  { id: 'build-in-public', index: '05 / OPEN NOTEBOOK', title: 'Build in Public', description: 'Ideas, experiments and lessons.' },
  { id: 'product-thinking', index: '06 / WHY BEFORE WHAT', title: 'Product Thinking', description: 'Understanding users before building features.' },
];

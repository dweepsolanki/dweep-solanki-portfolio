export interface Recognition {
  id: string;
  index: string;
  title: string;
  org: string;
  subOrg?: string;
  /** Title of the project the recognition was for, as in data/projects.ts. */
  project?: string;
  description?: string;
  /** One of the two 2nd places that lead the Proof section. */
  primary?: boolean;
}

/**
 * Teams across BOTH hackathons below, combined. It is not the size of either
 * one, so it is shown once, in Proof, and never next to a single project.
 */
export const COMBINED_TEAMS = { value: 5000, suffix: '+' };

// Two separate hackathons, two 2nd places (corrected by Dweep, 2026-12-23;
// they used to be merged into one "RBI × PFRDA" entry).
export const recognitions: Recognition[] = [
  {
    id: 'second-place-pfrda',
    index: '01',
    title: 'Second place',
    org: 'PFRDA hackathon',
    subOrg: 'Innovate4NPS · IIT Kanpur',
    project: 'Pension Pathfinder',
    primary: true,
  },
  {
    id: 'second-place-rbi',
    index: '02',
    title: 'Second place',
    org: 'RBI hackathon',
    subOrg: 'HaRBInger',
    project: 'RBI HaRBInger',
    primary: true,
  },
  {
    id: 'top-20',
    index: '03',
    title: 'Top 20',
    org: 'Build AI Innovation Challenge',
    subOrg: 'IIT Madras',
    description: 'AI-driven solution with real-world impact.',
  },
  {
    id: 'cyseck',
    index: '04',
    title: 'Selected',
    org: 'CySecK Cohort-5',
    subOrg: 'IISc Bangalore',
    description: 'Cybersecurity innovation and startup acceleration.',
  },
  {
    id: 'fedex-cohort',
    index: '05',
    title: 'Startup cohort',
    org: 'FedEx × IIT Madras',
    subOrg: 'YellowSense Technologies',
    description:
      'Represented YellowSense and presented enterprise product solutions to mentors, ecosystem partners and industry experts.',
  },
];

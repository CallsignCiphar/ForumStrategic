/**
 * Preview profiles for the research, review and editorial-board features.
 * Replace with real (consenting) members before launch; institutions are invented.
 */
export type Person = {
  slug: string;
  name: string;
  title: string;
  affiliation: string;
  expertise: string[];
  bio: string;
  roles: ("contributor" | "reviewer" | "board" | "editor")[];
  initials: string;
  /** ORCID iD (only for real members). */
  orcid?: string;
  /** Completed reviews for PSF Research. */
  reviews?: number;
};

export const PEOPLE: Person[] = [
  {
    slug: "sara-malik", reviews: 14, name: "Dr. Sara Malik", title: "Associate Professor, International Relations", affiliation: "Margalla University, Islamabad",
    expertise: ["Maritime security", "South Asian deterrence", "Naval strategy"], roles: ["reviewer", "board"], initials: "SM",
    bio: "Researches maritime security in the Arabian Sea and the Indian Ocean region. Chairs PSF's maritime review panel.",
  },
  {
    slug: "imran-qureshi", reviews: 22, name: "Prof. Imran Qureshi", title: "Professor of Strategic Studies", affiliation: "Indus Institute of Strategic Affairs, Islamabad",
    expertise: ["Nuclear deterrence", "Arms control", "Missile technology"], roles: ["reviewer", "board"], initials: "IQ",
    bio: "Works on strategic stability, arms control and missile programmes in South Asia. Senior member of PSF's editorial board.",
  },
  {
    slug: "nadia-hussain", reviews: 11, name: "Dr. Nadia Hussain", title: "Senior Fellow", affiliation: "Khyber Policy Centre, Peshawar",
    expertise: ["Counterterrorism", "Afghanistan", "Border security"], roles: ["reviewer", "board"], initials: "NH",
    bio: "Studies militancy, border governance and the Afghanistan–Pakistan relationship.",
  },
  {
    slug: "omar-farooq", reviews: 8, name: "Air Cdre (R) Omar Farooq", title: "Visiting Fellow", affiliation: "Aerospace Policy Forum, Rawalpindi",
    expertise: ["Air power", "Combat aviation", "Procurement"], roles: ["reviewer", "board"], initials: "OF",
    bio: "Writes on air power, force structure and defence procurement.",
  },
  {
    slug: "hamza-raza", reviews: 0, name: "Hamza Raza", title: "PhD Candidate, Defence and Strategic Studies", affiliation: "Margalla University, Islamabad",
    expertise: ["Naval industry", "Defence economics"], roles: ["contributor"], initials: "HR",
    bio: "Doctoral researcher studying defence-industrial self-reliance and shipbuilding.",
  },
  {
    slug: "ayesha-siddiqui", reviews: 0, name: "Ayesha Siddiqui", title: "MPhil Student, Peace and Conflict Studies", affiliation: "Ravi University, Lahore",
    expertise: ["Education policy", "Human security"], roles: ["contributor"], initials: "AS",
    bio: "Emerging Scholar researching education as a pillar of national resilience.",
  },
  {
    slug: "bilal-ahmed", reviews: 6, name: "Dr. Bilal Ahmed", title: "Assistant Professor, Media and Security Studies", affiliation: "Makran University, Karachi",
    expertise: ["Information operations", "Disinformation", "Cyber policy"], roles: ["contributor", "reviewer"], initials: "BA",
    bio: "Studies information operations, platform governance and cyber policy in South Asia.",
  },
  {
    slug: "mariam-khan", reviews: 0, name: "Mariam Khan", title: "MPhil Student, Maritime Studies", affiliation: "Arabian Sea Maritime Institute, Karachi",
    expertise: ["Blue economy", "Fisheries", "Ports"], roles: ["contributor"], initials: "MK",
    bio: "Emerging Scholar researching the links between maritime economic growth and sea-lane security.",
  },
  {
    slug: "kamran-shah", reviews: 4, name: "Dr. Kamran Shah", title: "Lecturer in Military History", affiliation: "Potohar College of Military History, Rawalpindi",
    expertise: ["Military history", "Crisis studies", "India–Pakistan wars"], roles: ["contributor", "reviewer"], initials: "KS",
    bio: "Military historian working on India–Pakistan crises and the history of signalling.",
  },
  {
    slug: "zainab-ahmed", reviews: 0, name: "Zainab Ahmed", title: "Managing Editor", affiliation: "Pakistan Strategic Forum",
    expertise: ["Editing", "Fact-checking"], roles: ["editor", "board"], initials: "ZA",
    bio: "Leads PSF's editorial desk, review process and corrections.",
  },
];

export const person = (slug: string) => PEOPLE.find((p) => p.slug === slug)!;

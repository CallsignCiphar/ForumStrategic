export type Subtopic = { slug: string; name: string; description: string };
export type Topic = {
  slug: string;
  name: string;
  description: string;
  subtopics: Subtopic[];
};

/** Subject taxonomy. Formats are kept separate (see FORMATS). */
export const TOPICS: Topic[] = [
  {
    slug: "defence",
    name: "Defence",
    description:
      "Pakistan’s armed forces and capabilities across every domain — land, air, sea, cyber and information — and the strategic systems that underpin deterrence.",
    subtopics: [
      { slug: "land", name: "Land", description: "Infantry, armour, artillery, army aviation, air defence, special forces, signals and engineering." },
      { slug: "air", name: "Air", description: "Combat aircraft, air defence, armament, high-value airborne assets, research and procurement." },
      { slug: "sea", name: "Sea", description: "Surface and submarine fleets, naval aviation, shipbuilding and maritime combat capabilities." },
      { slug: "strategic-systems", name: "Strategic Systems", description: "Land, air and sea based missile systems, nuclear policy and strategic deterrence." },
      { slug: "cyber", name: "Cyber & Information", description: "Cyber operations, electronic warfare, information and hybrid warfare, and space-based support." },
    ],
  },
  {
    slug: "geopolitics",
    name: "Geopolitics",
    description:
      "Regional affairs, diplomacy and international security as they bear on Pakistan and its neighbourhood.",
    subtopics: [
      { slug: "south-asia", name: "South Asia", description: "India–Pakistan relations, Kashmir and the regional strategic balance." },
      { slug: "afghanistan", name: "Afghanistan", description: "Afghanistan, the peace process and cross-border militancy." },
      { slug: "americas", name: "Americas", description: "Pakistan’s relations with the United States and the wider Americas." },
      { slug: "middle-east", name: "Middle East", description: "The Gulf, the Middle East and their links to Pakistan." },
    ],
  },
  {
    slug: "national-affairs",
    name: "National Affairs",
    description: "Security, economy, policy and society inside Pakistan.",
    subtopics: [
      { slug: "security", name: "Security", description: "Internal security, terrorism and counterterrorism, and information operations." },
      { slug: "economy", name: "Economy", description: "Economic affairs, maritime resources and development." },
      { slug: "policy", name: "Policy", description: "National policy, education and institutions." },
    ],
  },
  {
    slug: "history",
    name: "History",
    description: "Historic battles, military operations and profiles of those who served.",
    subtopics: [
      { slug: "battles", name: "Battles & Operations", description: "Historic battles, exercises and military operations." },
      { slug: "profiles", name: "Profiles", description: "Profiles of national heroes and those who gave their lives in service." },
    ],
  },
];

export const FORMATS = ["News", "Analysis", "Explainer", "Report", "Opinion", "Profile", "Interview", "Investigation", "Book Review", "News Analysis"] as const;
export type Format = (typeof FORMATS)[number];

export function getTopic(slug: string): Topic | undefined {
  return TOPICS.find((t) => t.slug === slug);
}

export function getSubtopic(topic: string, sub: string): Subtopic | undefined {
  return getTopic(topic)?.subtopics.find((s) => s.slug === sub);
}

export function topicHref(topic: string, sub?: string): string {
  return sub ? `/topics/${topic}/${sub}` : `/topics/${topic}`;
}

/** Legacy WordPress categories mapped to the new taxonomy (for redirects and migrated posts). */
export const LEGACY_CATEGORY_MAP: Record<string, { topic: string; subtopic?: string }> = {
  Land: { topic: "defence", subtopic: "land" },
  Armour: { topic: "defence", subtopic: "land" },
  Infantry: { topic: "defence", subtopic: "land" },
  Artillery: { topic: "defence", subtopic: "land" },
  Air: { topic: "defence", subtopic: "air" },
  "Air Defence": { topic: "defence", subtopic: "air" },
  "Air Defense": { topic: "defence", subtopic: "air" },
  Sea: { topic: "defence", subtopic: "sea" },
  Cyber: { topic: "defence", subtopic: "cyber" },
  "Cyber Security": { topic: "defence", subtopic: "cyber" },
  "Cyber Warfare": { topic: "defence", subtopic: "cyber" },
  "Electronic Warfare": { topic: "defence", subtopic: "cyber" },
  "Hybrid Warfare": { topic: "defence", subtopic: "cyber" },
  "Information Warfare": { topic: "defence", subtopic: "cyber" },
  "Naval Aviation": { topic: "defence", subtopic: "sea" },
  "Combat Capabilities": { topic: "defence", subtopic: "sea" },
  "Strategic Arsenal": { topic: "defence", subtopic: "strategic-systems" },
  "Land Based Systems": { topic: "defence", subtopic: "strategic-systems" },
  "Sea Based Systems": { topic: "defence", subtopic: "strategic-systems" },
  "Air Based Systems": { topic: "defence", subtopic: "strategic-systems" },
  "Geo Politics": { topic: "geopolitics" },
  "World Affairs": { topic: "geopolitics" },
  "International Affairs": { topic: "geopolitics" },
  International: { topic: "geopolitics" },
  "South Asia": { topic: "geopolitics", subtopic: "south-asia" },
  "Middle East": { topic: "geopolitics", subtopic: "middle-east" },
  America: { topic: "geopolitics", subtopic: "americas" },
  "Economic Affairs": { topic: "national-affairs", subtopic: "economy" },
  National: { topic: "national-affairs" },
  "Historic Battles": { topic: "history", subtopic: "battles" },
  History: { topic: "history" },
  "Our Heroes": { topic: "history", subtopic: "profiles" },
};

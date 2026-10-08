import type { Topic } from "@psf/contracts";

/** Used only if the API is unreachable, so navigation never disappears. */
export const FALLBACK_TOPICS: Topic[] = [
  { slug: "defence", name: "Defence", description: "", subtopics: [] },
  { slug: "geopolitics", name: "Geopolitics", description: "", subtopics: [] },
  { slug: "national-affairs", name: "National Affairs", description: "", subtopics: [] },
  { slug: "history", name: "History", description: "", subtopics: [] },
];

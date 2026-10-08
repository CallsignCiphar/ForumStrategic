/** Line icons for navigation sections. Keyed by subtopic slug or a generic name. */
const PATHS: Record<string, React.ReactNode> = {
  land: <><path d="M3 15h14l3-3h1" /><rect x="3" y="15" width="16" height="4" rx="2" /><path d="M7 15v-3h7v3M10 12V9h4" /></>,
  air: <path d="M12 2v7l8 5v2l-8-2.5V18l3 2v1.5L12 20l-3 1.5V20l3-2v-4.5L4 16v-2l8-5" />,
  sea: <><circle cx="12" cy="5" r="2" /><path d="M12 7v14M8 11h8M4 13c0 4 4 8 8 8s8-4 8-8" /></>,
  "strategic-systems": <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /><path d="M12 1v4M12 19v4M1 12h4M19 12h4" /></>,
  cyber: <><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" /><path d="M9 11h6M9 14h6M12 8v9" /></>,
  "south-asia": <><circle cx="12" cy="10" r="3" /><path d="M12 21s-7-6.3-7-11a7 7 0 1 1 14 0c0 4.7-7 11-7 11Z" /></>,
  afghanistan: <><path d="m3 20 6-11 4 6 3-4 5 9H3Z" /><path d="m9 9 2 3" /></>,
  americas: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  "middle-east": <><path d="M3 21h18M5 21V10l7-6 7 6v11" /><path d="M10 21v-6h4v6" /></>,
  security: <><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></>,
  economy: <><path d="M3 20h18M6 16V10M11 16V6M16 16v-4M21 4l-6 6-3-3-5 5" /></>,
  policy: <><path d="M3 10 12 4l9 6M5 10v9M19 10v9M9 10v9M15 10v9M3 21h18" /></>,
  battles: <><path d="m14 4 6 6-9 9-4 1 1-4 6-6M4 4l5 5M4 4v4M4 4h4" /></>,
  profiles: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-7 8-7s8 3 8 7" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  pin: <><circle cx="12" cy="10" r="3" /><path d="M12 21s-7-6.3-7-11a7 7 0 1 1 14 0c0 4.7-7 11-7 11Z" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></>,
  live: <><circle cx="12" cy="12" r="2" /><path d="M8 8a6 6 0 0 0 0 8M16 8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14" /></>,
  timeline: <><path d="M4 6h4M4 12h8M4 18h12" /><circle cx="18" cy="6" r="2" /><circle cx="18" cy="12" r="2" /></>,
  paper: <><path d="M6 3h9l4 4v14H6V3Z" /><path d="M14 3v5h5M9 13h7M9 17h5" /></>,
  osint: <><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5M8 11h6M11 8v6" /></>,
  book: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z" /><path d="M4 19a2 2 0 0 1 2-2h13" /></>,
  people: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4a3.5 3.5 0 0 1 0 7M18 14c2.5.6 4 2.7 4 6" /></>,
};

export function NavIcon({ name, size = 20 }: { name?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name ?? ""] ?? <circle cx="12" cy="12" r="4" />}
    </svg>
  );
}

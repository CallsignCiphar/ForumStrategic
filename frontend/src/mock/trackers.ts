/**
 * Trackers built ONLY from real PakStrategic archive articles and their original
 * dates. Entry text paraphrases nothing new: it reuses each article's own summary.
 * The OSINT entry links to the KS&EW open-source report.
 */
export type EntryKind = "Official statement" | "News" | "Analysis" | "Report" | "OSINT finding" | "Explainer" | "Profile";
export type Confidence = "Confirmed" | "Likely" | "Unverified";

export type TrackerEntry = {
  date: string;
  kind: EntryKind;
  confidence: Confidence;
  articleSlug?: string;
  osintSlug?: string;
  headline?: string;
  note?: string;
};

export type Tracker = {
  slug: string;
  title: string;
  status: "Developing" | "Ongoing" | "Concluded";
  topic: string;
  summary: string;
  whatWeKnow: string[];
  keyFacts: { label: string; value: string }[];
  coverSlug: string;
  entities: string[];
  entries: TrackerEntry[];
};

export const TRACKERS: Tracker[] = [
  {
    slug: "pakistan-navy-modernisation",
    title: "Pakistan Navy modernisation",
    status: "Ongoing",
    topic: "Defence · Sea",
    summary: "How the fleet, and the shipyard that builds it, expanded between 2020 and 2024 — followed through PSF's reporting.",
    whatWeKnow: [
      "KS&EW in Karachi built a larger Syncrolift dry dock and a new construction hall to take on bigger ships and submarines.",
      "The fourth and final Babur-class corvette, PNS TARIQ (F-283), was launched on 2 August 2023.",
      "Type 054A/P frigates for the Pakistan Navy were launched in China from August 2020 onwards.",
    ],
    keyFacts: [
      { label: "Babur-class corvettes", value: "4 ships" },
      { label: "Built in Karachi", value: "2 of 4" },
      { label: "Final launch", value: "Aug 2023" },
      { label: "Entries", value: "7" },
    ],
    coverSlug: "karachi-shipyard-launches-the-fourth-final-babur-class-corvette-pns-tariq",
    entities: ["babur-class-corvette", "ksew", "hangor-class-submarine"],
    entries: [
      { date: "2023-08-03T06:00:00+00:00", kind: "News", confidence: "Confirmed", articleSlug: "karachi-shipyard-launches-the-fourth-final-babur-class-corvette-pns-tariq" },
      { date: "2023-02-22T06:00:00+00:00", kind: "OSINT finding", confidence: "Likely", osintSlug: "reading-the-yard-ksew-dry-dock", headline: "OSINT: reading the yard at KS&EW", note: "Open-source imagery and observations, cross-checked against PSF's February 2023 reporting." },
      { date: "2023-02-21T06:28:01+00:00", kind: "Analysis", confidence: "Confirmed", articleSlug: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { date: "2021-01-30T06:00:00+00:00", kind: "News", confidence: "Confirmed", articleSlug: "chinas-hudong-zhonghua-shipyard-launches-2nd-type-54a-p-guided-missile-frigate-for-pakistan-navy" },
      { date: "2020-10-21T06:00:00+00:00", kind: "Explainer", confidence: "Confirmed", articleSlug: "pakistan-navys-ras-atr-72-sea-eagle-mpa" },
      { date: "2020-10-08T06:00:00+00:00", kind: "Analysis", confidence: "Confirmed", articleSlug: "future-weapons-systems-of-pakistan-navy" },
      { date: "2020-07-16T06:00:00+00:00", kind: "Analysis", confidence: "Confirmed", articleSlug: "modernization-and-capabilities-of-pakistan-navys-submarine-fleet" },
    ],
  },
  {
    slug: "militancy-and-the-afghan-border",
    title: "Militancy and the Afghan border",
    status: "Developing",
    topic: "Geopolitics · Afghanistan",
    summary: "The return of militant networks across the Afghanistan–Pakistan border, from the 2020 peace process to 2024.",
    whatWeKnow: [
      "In 2020 the UN Security Council welcomed steps towards intra-Afghan negotiations.",
      "PSF's 2023 investigation documented how young recruits were sent out as suicide bombers.",
      "By March 2024, PSF reported Al Qaeda reorganising in Afghanistan.",
    ],
    keyFacts: [
      { label: "Span", value: "2020–2024" },
      { label: "Investigations", value: "1" },
      { label: "Status", value: "Developing" },
      { label: "Entries", value: "5" },
    ],
    coverSlug: "al-qaeda-resurfaces-in-afghanistan-a-return-to-dark-days-a-looming-threat",
    entities: [],
    entries: [
      { date: "2024-03-25T11:15:20+00:00", kind: "Analysis", confidence: "Likely", articleSlug: "al-qaeda-resurfaces-in-afghanistan-a-return-to-dark-days-a-looming-threat" },
      { date: "2023-12-31T06:00:00+00:00", kind: "Report", confidence: "Confirmed", articleSlug: "the-story-of-the-blown-up-generation" },
      { date: "2023-07-27T06:00:00+00:00", kind: "Profile", confidence: "Confirmed", articleSlug: "adnan-afridi-a-heros-sacrifice" },
      { date: "2022-04-21T06:00:00+00:00", kind: "Analysis", confidence: "Confirmed", articleSlug: "paksitan-ttp-and-iea" },
      { date: "2020-07-01T06:00:00+00:00", kind: "Official statement", confidence: "Confirmed", articleSlug: "afghanistan-peace-process-unsc-press-statement-on-the-un-assistance-mission-in-afghanistan" },
    ],
  },
  {
    slug: "missiles-and-deterrence",
    title: "Missiles and strategic deterrence",
    status: "Ongoing",
    topic: "Defence · Strategic Systems",
    summary: "Pakistan's missile programmes and the regional balance, explained across PSF's coverage.",
    whatWeKnow: [
      "Babur is Pakistan's first land-attack cruise missile, able to carry conventional and nuclear warheads.",
      "NASR is a tactical ballistic missile discussed as a response to India's Cold Start doctrine.",
      "PSF analysts argued in 2021 that Agni-P does not provide anti-ship capability.",
    ],
    keyFacts: [
      { label: "Systems covered", value: "3" },
      { label: "Span", value: "2020–2021" },
      { label: "Status", value: "Ongoing" },
      { label: "Entries", value: "4" },
    ],
    coverSlug: "explained-pakistans-missiles-why-we-test-them",
    entities: ["babur-cruise-missile", "nasr"],
    entries: [
      { date: "2021-11-02T06:00:00+00:00", kind: "Analysis", confidence: "Confirmed", articleSlug: "why-indias-agni-p-does-not-provide-a2-ad-anti-ship-capabilities" },
      { date: "2021-02-18T06:00:00+00:00", kind: "Explainer", confidence: "Confirmed", articleSlug: "explained-pakistans-missiles-why-we-test-them" },
      { date: "2020-07-25T06:00:00+00:00", kind: "Analysis", confidence: "Confirmed", articleSlug: "nasr-tactical-ballistic-missile-a-death-to-indian-cold-start-doctrine" },
      { date: "2020-07-24T06:00:00+00:00", kind: "Explainer", confidence: "Confirmed", articleSlug: "babur-cruise-missile" },
    ],
  },
];

export const tracker = (slug: string) => TRACKERS.find((t) => t.slug === slug);

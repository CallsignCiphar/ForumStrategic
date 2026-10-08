/**
 * PSF Research catalogue (preview content). References point to real PSF archive articles.
 */
export type PaperType = "Research paper" | "Policy brief" | "Emerging Scholars";
export type Paper = {
  slug: string;
  type: PaperType;
  /** Research area = site topic + subtopic slugs. */
  area: { topic: string; sub: string };
  issue: string;
  keyFindings: string[];
  funding: string;
  conflicts: string;
  dataAvailability: string;
  versions: { date: string; note: string }[];
  metrics: { views: number; downloads: number; citations: number };
  title: string;
  authors: string[];
  reviewers: number;
  topic: string;
  keywords: string[];
  abstract: string;
  dates: { received: string; revised: string; accepted: string; published: string };
  sections: { heading: string; body: string[] }[];
  references: { text: string; articleSlug?: string }[];
  pages: number;
  doi: string;
  imageFrom: string;
};

export const PAPERS: Paper[] = [
  {
    slug: "shipbuilding-self-reliance-pakistans-naval-industrial-base",
    area: { topic: "defence", sub: "sea" },
    issue: "v1n2",
    keyFindings: ["Infrastructure investment at KS&EW preceded the shift to building larger hulls locally.", "Hull construction and assembly are now largely domestic; weapons and sensor integration are not.", "Technology-transfer terms, not budgets alone, set the pace of capability growth."],
    funding: "No external funding.",
    conflicts: "The author declares no competing interests.",
    dataAvailability: "All sources are publicly available and cited in the references.",
    versions: [{ date: "2026-08-20", note: "Version of record" }],
    metrics: { views: 1840, downloads: 612, citations: 4 },
    type: "Research paper",
    title: "Shipbuilding self-reliance: Pakistan's naval industrial base, 2018–2024",
    authors: ["hamza-raza"],
    reviewers: 2,
    topic: "Defence · Sea",
    keywords: ["Naval industry", "Technology transfer", "KS&EW", "MILGEM"],
    abstract:
      "This paper examines how technology-transfer agreements between 2018 and 2024 changed the role of Karachi Shipyard & Engineering Works within Pakistan's naval modernisation. Drawing on programme announcements and PSF's reporting, it argues that local construction of corvettes and submarines shifted the yard from overhaul work towards full-cycle shipbuilding, while leaving key sub-systems dependent on foreign suppliers.",
    dates: { received: "2026-05-04", revised: "2026-07-19", accepted: "2026-08-02", published: "2026-08-20" },
    sections: [
      { heading: "1. Introduction", body: ["Few questions matter more to a medium-sized navy than where its ships are built. A fleet that depends entirely on foreign yards inherits their schedules, their export politics and their spare-parts pipelines. This paper asks whether the technology-transfer agreements signed between 2018 and 2024 have given Karachi Shipyard & Engineering Works lasting industrial capability, or only a series of one-off assembly contracts.", "The question is not academic. Pakistan Navy planning documents describe a fleet that is larger, more capable and more locally supported by the end of the decade. Whether that goal is realistic depends on what the yard can now do on its own."] },
      { heading: "2. Method", body: ["The study builds a dated record of milestones — contract announcements, steel-cutting and keel-laying ceremonies, launches and infrastructure upgrades — using PSF’s archive as a consistent public source. Each milestone is coded by programme, by the share of work done locally, and by the capability it demonstrates: hull fabrication, block assembly, outfitting, or systems integration."] },
      { heading: "3. Findings", body: ["Infrastructure came first. The commissioning of a larger shiplift and new covered construction halls preceded every step up in the size of hulls built in Karachi, which suggests that physical capacity, not design knowledge, was the binding constraint.", "Hull fabrication and block assembly are now routinely performed locally across several programmes. Systems integration — combat management, sensors, weapons and electronic support measures — remains the area most dependent on foreign partners, and the one where delays have been most common."] },
      { heading: "4. Conclusion", body: ["Self-reliance is real at the level of the hull and the dock, and still aspirational at the level of the system. The next test is whether integration work, the most valuable and most sensitive part of shipbuilding, can follow the steel to Karachi. Policies that tie future contracts to integration work, not only to hull work, would make that more likely."] },
    ],
    references: [
      { text: "Hassan, T. (2023). KS&EW Expansion and its Role in Pakistan Navy Modernization. Pakistan Strategic Forum.", articleSlug: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { text: "Hassan, T. (2023). Karachi Shipyard Launches the Fourth & Final Babur Class Corvette “PNS TARIQ”. Pakistan Strategic Forum.", articleSlug: "karachi-shipyard-launches-the-fourth-final-babur-class-corvette-pns-tariq" },
      { text: "PSF Desk (2020). Future Weapons/Systems of Pakistan Navy. Pakistan Strategic Forum.", articleSlug: "future-weapons-systems-of-pakistan-navy" },
    ],
    pages: 24,
    doi: "10.0000/psfr.2026.014",
    imageFrom: "ksew-expansion-and-its-role-in-pakistan-navy-modernization",
  },
  {
    slug: "deterrence-stability-in-south-asia",
    area: { topic: "defence", sub: "strategic-systems" },
    issue: "v1n1",
    keyFindings: ["Short-range systems are framed in Pakistan as a response to limited-war doctrines.", "Their stabilising value depends on command-and-control assurances.", "Crisis communication channels are the cheapest risk-reduction tool available."],
    funding: "No external funding.",
    conflicts: "The author declares no competing interests.",
    dataAvailability: "All sources are publicly available and cited in the references.",
    versions: [{ date: "2026-06-28", note: "Version of record" }],
    metrics: { views: 2310, downloads: 980, citations: 7 },
    type: "Policy brief",
    title: "Deterrence stability in South Asia: what tactical systems change",
    authors: ["imran-qureshi"],
    reviewers: 2,
    topic: "Defence · Strategic Systems",
    keywords: ["Deterrence", "Tactical nuclear weapons", "Crisis stability"],
    abstract:
      "This brief reviews how short-range systems such as NASR are presented in Pakistani strategic debate, and sets out three policy considerations for crisis stability: command and control, signalling, and arms-control dialogue.",
    dates: { received: "2026-04-11", revised: "2026-05-30", accepted: "2026-06-14", published: "2026-06-28" },
    sections: [
      { heading: "Key points", body: ["Short-range ballistic systems are presented in Pakistani strategic debate as a response to doctrines of rapid, limited conventional offensives.", "Their contribution to stability depends less on the systems themselves than on the assurances around them: who controls them, how they are signalled, and how quickly leaders can talk in a crisis."] },
      { heading: "Recommendations", body: ["Strengthen and regularly exercise crisis communication channels, including at the military-operations level.", "Provide declaratory clarity where it can be offered without loss of deterrent effect.", "Support regional risk-reduction dialogue — on missile-test notification and on incidents at sea — as low-cost measures that reduce the chance of misreading."] },
    ],
    references: [
      { text: "PSF Desk (2020). NASR Tactical Ballistic Missile: A Death To Indian Cold Start Doctrine. Pakistan Strategic Forum.", articleSlug: "nasr-tactical-ballistic-missile-a-death-to-indian-cold-start-doctrine" },
      { text: "PSF Desk (2021). Explained: Pakistan’s Missiles, Why We Test Them? Pakistan Strategic Forum.", articleSlug: "explained-pakistans-missiles-why-we-test-them" },
    ],
    pages: 8,
    doi: "10.0000/psfr.2026.009",
    imageFrom: "nasr-tactical-ballistic-missile-a-death-to-indian-cold-start-doctrine",
  },
  {
    slug: "education-as-national-resilience",
    area: { topic: "national-affairs", sub: "policy" },
    issue: "v1n1",
    keyFindings: ["Education outcomes shape the recruitment pool for every public institution.", "Human-security framing widens the policy coalition for education reform."],
    funding: "No external funding.",
    conflicts: "The author declares no competing interests.",
    dataAvailability: "All sources are publicly available and cited in the references.",
    versions: [{ date: "2026-05-22", note: "Version of record" }],
    metrics: { views: 960, downloads: 301, citations: 1 },
    type: "Emerging Scholars",
    title: "Education as national resilience: a human-security reading",
    authors: ["ayesha-siddiqui"],
    reviewers: 2,
    topic: "National Affairs · Policy",
    keywords: ["Education", "Human security", "Resilience"],
    abstract:
      "Written through PSF's Emerging Scholars mentorship track, this paper connects education outcomes with long-term security resilience, building on PSF's 2023 analysis of education and national security.",
    dates: { received: "2026-03-02", revised: "2026-04-20", accepted: "2026-05-06", published: "2026-05-22" },
    sections: [
      { heading: "1. Introduction", body: ["National security is usually discussed in terms of armies, borders and alliances. This paper asks what changes when education policy is read as part of national security strategy — as an investment in the people who staff institutions, sustain the economy and hold society together under pressure."] },
      { heading: "2. Argument", body: ["Education shapes three things a state relies on in a crisis: economic capacity, social cohesion and the talent pool available to public institutions. Weakness in any one of them creates vulnerabilities that no amount of military spending can fully offset.", "Framing education reform as a resilience measure widens the coalition that can support it, bringing security institutions into a debate usually left to educators."] },
      { heading: "3. Implications", body: ["Long-term budget commitments to schooling, measured against outcomes rather than enrolment alone, are a security investment as much as a social one. Universities and research centres, in turn, are part of a country’s strategic depth."] },
    ],
    references: [
      { text: "Hassan, T. (2023). The Nexus between Education and Pakistan’s National Security. Pakistan Strategic Forum.", articleSlug: "the-nexus-between-education-and-pakistans-national-security" },
    ],
    pages: 14,
    doi: "10.0000/psfr.2026.006",
    imageFrom: "the-nexus-between-education-and-pakistans-national-security",
  },
  {
    slug: "narrative-resilience-information-operations",
    type: "Research paper",
    area: { topic: "defence", sub: "cyber" },
    issue: "v1n2",
    title: "Narrative resilience: a framework for countering information operations in Pakistan",
    authors: ["bilal-ahmed"],
    reviewers: 3,
    topic: "Defence · Cyber & Information",
    keywords: ["Information operations", "Hybrid warfare", "Disinformation", "Resilience"],
    abstract:
      "Information operations now accompany every South Asian crisis. This paper proposes a four-part framework — detection, attribution, response and resilience — for how state institutions and the media can counter hostile narratives without undermining public trust.",
    keyFindings: ["Speed of attribution matters more than volume of response.", "Trusted, independent media are a security asset during crises.", "Resilience is built before a crisis through media literacy, not during it."],
    funding: "No external funding.",
    conflicts: "The author declares no competing interests.",
    dataAvailability: "Case-study sources are listed in the references; no new datasets were created.",
    dates: { received: "2026-04-22", revised: "2026-06-30", accepted: "2026-07-21", published: "2026-08-20" },
    versions: [{ date: "2026-08-20", note: "Version of record" }, { date: "2026-09-02", note: "Correction: figure 2 caption clarified" }],
    metrics: { views: 2650, downloads: 1104, citations: 3 },
    sections: [
      { heading: "1. Introduction", body: ["Information operations now accompany every South Asian crisis. Fabricated images, misattributed videos and coordinated amplification can shape public perception within hours — often before officials have established the facts. This paper argues that the answer is not louder counter-messaging but a system that is faster, more credible and more resilient."] },
      { heading: "2. Framework", body: ["The framework sets out four linked tasks with different owners. Detection belongs to monitoring teams and independent researchers. Attribution — establishing who is behind a campaign — needs technical and intelligence input. Response is the job of credible public communicators. Resilience is built long before any crisis, through media literacy and trusted institutions.", "Each task fails differently. Detection fails through blind spots, attribution through haste, response through lost credibility, and resilience through neglect."] },
      { heading: "3. Discussion", body: ["Testing the framework against public reporting on recent regional crises suggests that speed of attribution matters more than volume of response, and that independent, trusted media are themselves a security asset. Responses that overreach or prove inaccurate do lasting damage to the credibility that the next response depends on."] },
      { heading: "4. Conclusion", body: ["Narrative resilience is an institutional capability, not a campaign. It is built in peacetime, measured by trust, and tested in hours."] },
    ],
    references: [{ text: "PSF Desk (2020). Role of Propaganda and Information in Hybrid Warfare. Pakistan Strategic Forum.", articleSlug: "role-of-propaganda-and-information-in-hybrid-warfare" }],
    pages: 22,
    doi: "10.0000/psfr.2026.015",
    imageFrom: "role-of-propaganda-and-information-in-hybrid-warfare",
  },
  {
    slug: "air-power-high-low-mix",
    type: "Policy brief",
    area: { topic: "defence", sub: "air" },
    issue: "v1n2",
    title: "The high–low mix: choices for Pakistan Air Force modernisation",
    authors: ["omar-farooq"],
    reviewers: 2,
    topic: "Defence · Air",
    keywords: ["Air power", "JF-17", "Force structure", "Procurement"],
    abstract:
      "This brief sets out the trade-offs between a smaller fleet of advanced fighters and a larger fleet of affordable multirole aircraft, and recommends a phased approach anchored on domestic production.",
    keyFindings: ["Domestic production gives the best long-run value per sortie.", "A small high-end fleet is still needed for deterrence signalling.", "Sustainment, not purchase price, drives lifetime cost."],
    funding: "No external funding.",
    conflicts: "The author is a retired PAF officer; no current affiliation with any manufacturer.",
    dataAvailability: "Based on open sources cited in the references.",
    dates: { received: "2026-05-15", revised: "2026-07-02", accepted: "2026-07-18", published: "2026-08-20" },
    versions: [{ date: "2026-08-20", note: "Version of record" }],
    metrics: { views: 3120, downloads: 1388, citations: 2 },
    sections: [
      { heading: "Key points", body: ["Every air force with a finite budget must balance quality against quantity. A small fleet of advanced fighters provides capability and deterrent signalling; a larger fleet of affordable multirole aircraft provides presence, sortie generation and resilience against attrition.", "For Pakistan, domestic co-production changes the calculation: an aircraft built and supported locally offers better long-run value per flying hour than its purchase price alone suggests."] },
      { heading: "Recommendations", body: ["Anchor force structure on domestically produced multirole aircraft, upgraded in blocks.", "Maintain a smaller high-end fleet for the most demanding missions and for deterrence.", "Treat sustainment — engines, spares, maintenance capacity — as a first-order procurement criterion, because it drives lifetime cost and availability."] },
    ],
    references: [{ text: "PSF Desk (2020). Exclusive on Dassault Rafale, F-16 Fighting Falcon, JF-17 Thunder Block 3. Pakistan Strategic Forum.", articleSlug: "exclusive-on-dassault-rafale-f-16-fighting-falcon-jf-17-thunder-block-3-way-forward-for-paf" }],
    pages: 9,
    doi: "10.0000/psfr.2026.016",
    imageFrom: "exclusive-on-dassault-rafale-f-16-fighting-falcon-jf-17-thunder-block-3-way-forward-for-paf",
  },
  {
    slug: "western-frontier-militancy-2017-2024",
    type: "Research paper",
    area: { topic: "geopolitics", sub: "afghanistan" },
    issue: "v1n1",
    title: "Fences and frontiers: militancy on Pakistan’s western border, 2017–2024",
    authors: ["nadia-hussain"],
    reviewers: 3,
    topic: "Geopolitics · Afghanistan",
    keywords: ["TTP", "Border security", "Afghanistan", "Counterterrorism"],
    abstract:
      "Using publicly reported incidents, this paper examines how border fencing, the 2021 change of government in Kabul and shifting militant alliances affected violence in Pakistan’s north-west.",
    keyFindings: ["Fencing changed routes, not intent — violence moved to new crossings.", "The 2021 transition in Kabul removed a key constraint on the TTP.", "Political agreements with Kabul matter more than physical barriers."],
    funding: "No external funding.",
    conflicts: "The author declares no competing interests.",
    dataAvailability: "Incident data compiled from public reporting; the compiled table is available on request.",
    dates: { received: "2026-02-10", revised: "2026-04-01", accepted: "2026-04-25", published: "2026-05-22" },
    versions: [{ date: "2026-05-22", note: "Version of record" }],
    metrics: { views: 4210, downloads: 1730, citations: 9 },
    sections: [
      { heading: "1. Introduction", body: ["Can physical barriers reduce cross-border militancy? Pakistan’s fencing of its western border was one of the largest border-security projects in its history. This paper examines what changed after it — and after the 2021 change of government in Kabul."] },
      { heading: "2. Data and method", body: ["The study codes publicly reported incidents by district, type of attack and claimed group, and compares patterns before and after key events: completion of major fencing sectors, the August 2021 transition in Kabul, and the end of the TTP ceasefire in November 2022."] },
      { heading: "3. Findings", body: ["Fencing appears to have changed routes rather than intent: activity shifted towards crossings and districts that remained harder to control. After 2021, the removal of an important constraint on militant groups operating from Afghan territory mattered more than any physical barrier."] },
      { heading: "4. Conclusion", body: ["Barriers buy time and shape the battlefield, but they do not settle the problem. Political arrangements with Kabul, intelligence cooperation and governance in the border districts remain the decisive variables."] },
    ],
    references: [
      { text: "PSF Desk (2023). Pakistan, TTP and IEA. Pakistan Strategic Forum.", articleSlug: "paksitan-ttp-and-iea" },
      { text: "PSF Desk (2024). Al Qaeda Resurfaces in Afghanistan. Pakistan Strategic Forum.", articleSlug: "al-qaeda-resurfaces-in-afghanistan-a-return-to-dark-days-a-looming-threat" },
    ],
    pages: 28,
    doi: "10.0000/psfr.2026.007",
    imageFrom: "paksitan-ttp-and-iea",
  },
  {
    slug: "blue-economy-security-interdependence",
    type: "Emerging Scholars",
    area: { topic: "national-affairs", sub: "economy" },
    issue: "v1n2",
    title: "Blue economy, blue security: how maritime wealth depends on naval presence",
    authors: ["mariam-khan"],
    reviewers: 2,
    topic: "National Affairs · Economy",
    keywords: ["Blue economy", "Maritime security", "Fisheries", "Ports"],
    abstract:
      "Written through PSF’s Emerging Scholars mentorship track, this paper links the growth of Pakistan’s maritime economy — ports, fisheries and offshore resources — to the security of its sea lanes.",
    keyFindings: ["Maritime economic growth and naval presence reinforce each other.", "Fisheries governance is the most neglected part of maritime security."],
    funding: "No external funding.",
    conflicts: "The author declares no competing interests.",
    dataAvailability: "All sources are publicly available and cited in the references.",
    dates: { received: "2026-05-01", revised: "2026-06-25", accepted: "2026-07-14", published: "2026-08-20" },
    versions: [{ date: "2026-08-20", note: "Version of record" }],
    metrics: { views: 1180, downloads: 402, citations: 0 },
    sections: [
      { heading: "1. Introduction", body: ["Pakistan’s maritime economy — ports, fisheries, shipping and offshore resources — is often discussed as an economic opportunity. This paper argues that it is equally a security agenda, because every part of it depends on safe sea lanes and effective governance at sea."] },
      { heading: "2. Argument", body: ["Ports need secure approaches and predictable insurance costs. Fisheries need enforcement against illegal fishing and protection for coastal communities. Offshore resources need surveillance and response capacity. In each case, naval and maritime-security presence is a precondition for growth rather than a cost to it."] },
      { heading: "3. Recommendations", body: ["Treat fisheries governance as part of maritime security; invest in maritime domain awareness shared between civilian and naval agencies; and include coastal communities in blue-economy planning so that growth strengthens, rather than strains, the coast."] },
    ],
    references: [{ text: "PSF Desk (2021). Pakistan’s Blue Economy. Pakistan Strategic Forum.", articleSlug: "pakistans-blue-economy-unleashing-marine-resources-for-sustainable-growth" }],
    pages: 16,
    doi: "10.0000/psfr.2026.017",
    imageFrom: "pakistans-blue-economy-unleashing-marine-resources-for-sustainable-growth",
  },
  {
    slug: "brasstacks-crisis-signalling",
    type: "Research paper",
    area: { topic: "history", sub: "battles" },
    issue: "v1n1",
    title: "Reading Brasstacks: crisis signalling lessons from 1986–87",
    authors: ["kamran-shah"],
    reviewers: 2,
    topic: "History · Battles & Operations",
    keywords: ["Operation Brasstacks", "Crisis signalling", "Military exercises", "India–Pakistan"],
    abstract:
      "The 1986–87 Brasstacks crisis showed how a military exercise can be read as preparation for war. This paper revisits the crisis to draw lessons on signalling, transparency and de-escalation that remain relevant today.",
    keyFindings: ["Ambiguity about intent, not force size, drove the crisis.", "Direct leader-level contact ended it faster than military moves.", "Notification of large exercises is a low-cost confidence-building measure."],
    funding: "No external funding.",
    conflicts: "The author declares no competing interests.",
    dataAvailability: "Archival and published sources are cited in the references.",
    dates: { received: "2026-01-20", revised: "2026-03-18", accepted: "2026-04-09", published: "2026-05-22" },
    versions: [{ date: "2026-05-22", note: "Version of record" }],
    metrics: { views: 2890, downloads: 1012, citations: 5 },
    sections: [
      { heading: "1. Introduction", body: ["In the winter of 1986–87, a large Indian military exercise near the Pakistani border, Operation Brasstacks, was read in Islamabad as possible preparation for war. Both sides moved forces, and a crisis followed. This paper revisits the episode for what it teaches about signalling today."] },
      { heading: "2. The crisis", body: ["The scale and positioning of the exercise, and uncertainty about its purpose, drove Pakistan’s countermoves. Each side’s precautions looked to the other like preparation. The crisis eased through direct high-level contact and an agreement to pull forces back."] },
      { heading: "3. Lessons", body: ["First, ambiguity about intent is more dangerous than force size. Second, direct leader-level communication ended the crisis faster than military moves. Third, advance notification of large exercises — later adopted as a confidence-building measure — is one of the cheapest ways to prevent the next misreading."] },
    ],
    references: [
      { text: "PSF Desk (2021). Operation Brasstacks. Pakistan Strategic Forum.", articleSlug: "operation-brasstacks" },
      { text: "PSF Desk (2021). Battle of Chawinda: Heroics of 25th Cavalry. Pakistan Strategic Forum.", articleSlug: "battle-of-chawinda-heroics-of-25th-cavalry" },
    ],
    pages: 26,
    doi: "10.0000/psfr.2026.008",
    imageFrom: "operation-brasstacks",
  },
];

export const paper = (slug: string) => PAPERS.find((p) => p.slug === slug);

export const ISSUES = [
  { id: "v1n2", label: "Volume 1 · Issue 2", date: "2026-08-20", theme: "Capability and resilience", note: "Four papers on industrial capacity, air power, information resilience and the maritime economy." },
  { id: "v1n1", label: "Volume 1 · Issue 1", date: "2026-05-22", theme: "Borders, deterrence and memory", note: "The launch issue of PSF Research." },
];
export const issue = (id: string) => ISSUES.find((i) => i.id === id)!;

export const SERIES: { type: PaperType; blurb: string }[] = [
  { type: "Research paper", blurb: "Full-length, double-blind peer-reviewed studies (6,000–9,000 words)." },
  { type: "Policy brief", blurb: "Short, actionable analysis for decision-makers (1,500–3,000 words)." },
  { type: "Emerging Scholars", blurb: "Mentored papers by students and early-career researchers." },
];

/** Open calls for papers. */
export const CALLS = [
  {
    slug: "cyber-and-the-next-crisis",
    title: "Cyber, information and the next South Asian crisis",
    status: "Open" as const,
    abstractsDue: "2026-11-15",
    papersDue: "2027-02-28",
    issue: "Volume 2 · Issue 1",
    guestEditors: ["bilal-ahmed", "sara-malik"],
    scope: "Papers on cyber operations, electronic warfare, disinformation and their role in crisis escalation or stability between nuclear-armed neighbours.",
    types: ["Research paper", "Policy brief"],
  },
  {
    slug: "maritime-pakistan-2030",
    title: "Maritime Pakistan 2030",
    status: "Open" as const,
    abstractsDue: "2026-12-10",
    papersDue: "2027-03-31",
    issue: "Volume 2 · Issue 2",
    guestEditors: ["sara-malik"],
    scope: "Naval modernisation, ports and the blue economy, sea-lane security and the Indian Ocean balance.",
    types: ["Research paper", "Policy brief", "Emerging Scholars"],
  },
  {
    slug: "emerging-scholars-2027",
    title: "Emerging Scholars 2027 cohort",
    status: "Rolling" as const,
    abstractsDue: "2027-01-31",
    papersDue: "2027-05-31",
    issue: "Throughout 2027",
    guestEditors: ["zainab-ahmed"],
    scope: "Open to MPhil/PhD students and early-career researchers on any PSF research area. Selected authors are paired with a senior mentor.",
    types: ["Emerging Scholars"],
  },
];

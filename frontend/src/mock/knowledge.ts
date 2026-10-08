/**
 * Knowledge-base entities. Every fact cites the PSF archive article it comes from.
 */
export type Entity = {
  slug: string;
  name: string;
  kind: "Platform" | "Missile" | "Organisation" | "Programme" | "Aircraft";
  domain: string;
  summary: string;
  facts: { label: string; value: string; source: string }[];
  articles: string[];
  trackers: string[];
  imageFrom: string;
};

export const ENTITIES: Entity[] = [
  {
    slug: "babur-class-corvette", name: "Babur-class corvette", kind: "Platform", domain: "Sea",
    summary: "The Pakistan Navy's four-ship MILGEM corvette class, built with Türkiye — two in Turkish yards and two by KS&EW in Karachi.",
    facts: [
      { label: "Programme", value: "PN MILGEM, contract signed 2018", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { label: "Ships", value: "4 (2 built in Pakistan)", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { label: "Pakistan-built", value: "PNS BADR (launched May 2022), PNS TARIQ", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { label: "Final launch", value: "PNS TARIQ (F-283), 2 August 2023", source: "karachi-shipyard-launches-the-fourth-final-babur-class-corvette-pns-tariq" },
    ],
    articles: ["karachi-shipyard-launches-the-fourth-final-babur-class-corvette-pns-tariq", "ksew-expansion-and-its-role-in-pakistan-navy-modernization"],
    trackers: ["pakistan-navy-modernisation"], imageFrom: "karachi-shipyard-launches-the-fourth-final-babur-class-corvette-pns-tariq",
  },
  {
    slug: "ksew", name: "Karachi Shipyard & Engineering Works (KS&EW)", kind: "Organisation", domain: "Sea",
    summary: "Pakistan's leading shipbuilder, central to the navy's 2030 modernisation plan for building, overhauling and integrating ships and submarines.",
    facts: [
      { label: "Location", value: "Karachi", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { label: "New infrastructure", value: "Larger Syncrolift dry dock; new construction hall", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { label: "Submarines", value: "4 Hangor-class (Type-039B) to be built locally", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { label: "Surface ships", value: "Babur-class corvettes; Azmat-class fast attack craft", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
    ],
    articles: ["ksew-expansion-and-its-role-in-pakistan-navy-modernization", "karachi-shipyard-launches-the-fourth-final-babur-class-corvette-pns-tariq"],
    trackers: ["pakistan-navy-modernisation"], imageFrom: "ksew-expansion-and-its-role-in-pakistan-navy-modernization",
  },
  {
    slug: "hangor-class-submarine", name: "Hangor-class submarine", kind: "Programme", domain: "Sea",
    summary: "Eight Type-039B submarines ordered from China, half to be built by Wuchang Shipbuilding in Wuhan and half by KS&EW in Karachi.",
    facts: [
      { label: "Ordered", value: "8 submarines", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { label: "Built in Karachi", value: "4, by KS&EW", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { label: "Steel cutting (5th boat)", value: "December 2021", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
      { label: "Planned delivery", value: "By 2030", source: "ksew-expansion-and-its-role-in-pakistan-navy-modernization" },
    ],
    articles: ["ksew-expansion-and-its-role-in-pakistan-navy-modernization", "modernization-and-capabilities-of-pakistan-navys-submarine-fleet"],
    trackers: ["pakistan-navy-modernisation"], imageFrom: "ksew-expansion-and-its-role-in-pakistan-navy-modernization",
  },
  {
    slug: "babur-cruise-missile", name: "Babur cruise missile", kind: "Missile", domain: "Strategic Systems",
    summary: "Pakistan's first land-attack cruise missile, able to carry conventional and nuclear warheads, with several variants in service.",
    facts: [
      { label: "Type", value: "Land-attack cruise missile", source: "babur-cruise-missile" },
      { label: "Warheads", value: "Conventional or nuclear", source: "babur-cruise-missile" },
    ],
    articles: ["babur-cruise-missile", "explained-pakistans-missiles-why-we-test-them"],
    trackers: ["missiles-and-deterrence"], imageFrom: "babur-cruise-missile",
  },
  {
    slug: "nasr", name: "NASR tactical ballistic missile", kind: "Missile", domain: "Strategic Systems",
    summary: "A short-range tactical ballistic missile, discussed by PSF as Pakistan's answer to India's Cold Start doctrine.",
    facts: [
      { label: "Type", value: "Tactical ballistic missile", source: "nasr-tactical-ballistic-missile-a-death-to-indian-cold-start-doctrine" },
      { label: "Role", value: "Deterrence against limited incursions", source: "nasr-tactical-ballistic-missile-a-death-to-indian-cold-start-doctrine" },
    ],
    articles: ["nasr-tactical-ballistic-missile-a-death-to-indian-cold-start-doctrine", "explained-pakistans-missiles-why-we-test-them"],
    trackers: ["missiles-and-deterrence"], imageFrom: "nasr-tactical-ballistic-missile-a-death-to-indian-cold-start-doctrine",
  },
  {
    slug: "jf-17-thunder", name: "JF-17 Thunder", kind: "Aircraft", domain: "Air",
    summary: "The Pakistan Air Force's multirole fighter, compared by PSF with the Dassault Rafale and F-16 in its 2020 air-power analysis.",
    facts: [
      { label: "Operator", value: "Pakistan Air Force", source: "exclusive-on-dassault-rafale-f-16-fighting-falcon-jf-17-thunder-block-3-way-forward-for-paf" },
      { label: "Variant discussed", value: "Block-3", source: "exclusive-on-dassault-rafale-f-16-fighting-falcon-jf-17-thunder-block-3-way-forward-for-paf" },
    ],
    articles: ["exclusive-on-dassault-rafale-f-16-fighting-falcon-jf-17-thunder-block-3-way-forward-for-paf"],
    trackers: [], imageFrom: "pakistan-air-force-the-nations-pride",
  },
];

export const entity = (slug: string) => ENTITIES.find((e) => e.slug === slug);

/**
 * OSINT reports. Findings reuse imagery and observations from PSF’s published reporting.
 */
export type OsintReport = {
  slug: string;
  title: string;
  dek: string;
  date: string;
  analysts: string[];
  basedOn: string;
  bottomLine: string;
  findings: { claim: string; confidence: "Confirmed" | "Likely" | "Unverified"; evidence: string }[];
  method: string[];
  evidence: { asset: string; caption: string }[];
  limitations: string[];
  tracker: string;
};

export const OSINT: OsintReport[] = [
  {
    slug: "reading-the-yard-ksew-dry-dock",
    title: "Reading the yard: KS&EW's expansion in open sources",
    dek: "What open-source imagery shows about the build-out at Karachi Shipyard & Engineering Works — and how confident we are in each finding.",
    date: "2023-02-22T06:00:00+00:00",
    analysts: ["PSF OSINT Desk"],
    basedOn: "ksew-expansion-and-its-role-in-pakistan-navy-modernization",
    bottomLine: "Open-source imagery is consistent with a substantial build-out at KS&EW: a larger dry dock, a new construction hall, and work on corvettes, submarines and upgrades.",
    findings: [
      { claim: "A larger Syncrolift dry dock has been built to handle bigger ships and submarines.", confidence: "Confirmed", evidence: "Described in PSF's February 2023 reporting and visible in published imagery." },
      { claim: "A new construction hall supports building larger warships and sub-system integration.", confidence: "Confirmed", evidence: "PSF reporting, February 2023." },
      { claim: "A small submarine for shallow-water operations has been sighted at the yard.", confidence: "Likely", evidence: "Satellite images cited in PSF's reporting; no official specification published." },
      { claim: "An F-22P frigate is undergoing an upgrade at KS&EW.", confidence: "Likely", evidence: "Photograph published with PSF's reporting." },
    ],
    method: [
      "Collected published photographs and satellite observations referenced in PSF's reporting.",
      "Cross-checked each observation against programme announcements and launch events.",
      "Graded each finding using PSF's confidence scale: Confirmed, Likely, Unverified.",
      "Archived every source link at the time of publication.",
    ],
    evidence: [
      { asset: "figure-01", caption: "Construction at KS&EW (credit Twitter @CovertShores, as published in 2023)" },
      { asset: "figure-02", caption: "PNS BADR under construction at KS&EW" },
      { asset: "figure-05", caption: "F-22P undergoing upgradation at KS&EW" },
      { asset: "figure-06", caption: "STM-500 exhibition at IDEAS 2022, Karachi" },
    ],
    limitations: [
      "Imagery and observations date from early 2023 and may not reflect the yard’s current state.",
      "Satellite-based observations can be ambiguous without corroborating ground imagery.",
    ],
    tracker: "pakistan-navy-modernisation",
  },
];

export const osint = (slug: string) => OSINT.find((o) => o.slug === slug);

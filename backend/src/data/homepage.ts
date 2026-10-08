/**
 * Editorial curation for the homepage. Editors choose slugs; the API
 * assembles the feed. Until the CMS exists, this file is the control panel.
 */
export const HOMEPAGE = {
  lead: "karachi-shipyard-launches-the-fourth-final-babur-class-corvette-pns-tariq",
  secondary: [
    "ksew-expansion-and-its-role-in-pakistan-navy-modernization",
    "al-qaeda-resurfaces-in-afghanistan-a-return-to-dark-days-a-looming-threat",
  ],
  latest: [
    "pakistans-blue-economy-unleashing-marine-resources-for-sustainable-growth",
    "the-nexus-between-education-and-pakistans-national-security",
    "paksitan-ttp-and-iea",
    "why-indias-agni-p-does-not-provide-a2-ad-anti-ship-capabilities",
    "explained-pakistans-missiles-why-we-test-them",
    "chinas-hudong-zhonghua-shipyard-launches-2nd-type-54a-p-guided-missile-frigate-for-pakistan-navy",
  ],
  defenceStart: {
    land: "pakistans-viper-ifv",
    air: "exclusive-on-dassault-rafale-f-16-fighting-falcon-jf-17-thunder-block-3-way-forward-for-paf",
    sea: "future-weapons-systems-of-pakistan-navy",
    "strategic-systems": "nasr-tactical-ballistic-missile-a-death-to-indian-cold-start-doctrine",
  } as Record<string, string>,
  geopoliticsFeature: "pakistan-us-relations-post-donald-trump-implications-of-changed-us-presidency-on-pakistan",
  geopolitics: [
    "indian-military-modernization-implications-for-pakistan",
    "afghanistan-peace-process-unsc-press-statement-on-the-un-assistance-mission-in-afghanistan",
  ],
  nationalAffairs: [
    "pakistan-worlds-most-improved-nation-in-nuclear-security-2020-according-to-nti-report",
    "role-of-propaganda-and-information-in-hybrid-warfare",
  ],
  inDepth: "the-story-of-the-blown-up-generation",
  history: [
    "adnan-afridi-a-heros-sacrifice",
    "lieutenant-general-sarfraz-ali-soomro",
    "battle-of-chawinda-heroics-of-25th-cavalry",
    "operation-brasstacks",
  ],
};

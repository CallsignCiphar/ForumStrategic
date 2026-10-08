/**
 * Flashpoints for the Atlas "tensions" layer.
 *
 * SAMPLE ASSESSMENT for the preview: these are real, widely reported situations,
 * summarised in general terms with dates of well-documented events. Status levels
 * are editorial judgements that PSF editors will own and keep current in the CMS.
 * Related stories are real archive articles only.
 */
export type FlashStatus = "Active conflict" | "High tension" | "Watch";

export type Flashpoint = {
  id: string;
  name: string;
  short: string;
  status: FlashStatus;
  region: "south-asia" | "middle-east" | "europe" | "africa" | "east-asia" | "americas";
  parties: string;
  /** Zone centre [lon, lat] and approximate radius in degrees (x, y). */
  coord: [number, number];
  radius: [number, number];
  summary: string;
  milestones: { date: string; text: string }[];
  whyItMatters: string;
  storySlugs: string[];
  trackerSlug?: string;
};

export const FLASHPOINTS: Flashpoint[] = [
  {
    id: "kp-afghan-border",
    region: "south-asia",
    short: "KP & Afghan border",
    name: "Khyber Pakhtunkhwa & the Afghan border",
    status: "Active conflict",
    parties: "Pakistan · TTP and allied militant groups · Afghan Taliban authorities",
    coord: [70.9, 33.6],
    radius: [1.5, 1.35],
    summary:
      "Militant violence in the north-west has risen sharply since the Taliban returned to power in Kabul in 2021, with Pakistan accusing the TTP of operating from Afghan soil.",
    milestones: [
      { date: "Aug 2021", text: "Taliban take Kabul; TTP attacks in Pakistan begin to climb." },
      { date: "Nov 2022", text: "TTP formally ends its ceasefire with Pakistan." },
      { date: "Oct 2025", text: "Armed clashes on the border; ceasefire mediated by Qatar and Türkiye." },
    ],
    whyItMatters: "The most lethal internal security front for Pakistan, and the key test of relations with Kabul.",
    storySlugs: ["paksitan-ttp-and-iea", "al-qaeda-resurfaces-in-afghanistan-a-return-to-dark-days-a-looming-threat", "adnan-afridi-a-heros-sacrifice", "the-story-of-the-blown-up-generation", "afghanistan-peace-process-unsc-press-statement-on-the-un-assistance-mission-in-afghanistan"],
    trackerSlug: "militancy-and-the-afghan-border",
  },
  {
    id: "balochistan",
    region: "south-asia",
    short: "Balochistan",
    name: "Balochistan",
    status: "Active conflict",
    parties: "Pakistan · Baloch separatist groups (BLA, BLF)",
    coord: [65.9, 28.2],
    radius: [2.3, 1.9],
    summary:
      "A long-running separatist insurgency targets security forces, infrastructure and Chinese-linked CPEC projects across Pakistan's largest province.",
    milestones: [
      { date: "Aug 2024", text: "Coordinated BLA attacks across several districts." },
      { date: "Mar 2025", text: "Militants hijack the Jaffar Express passenger train near Bolan." },
    ],
    whyItMatters: "Security of CPEC, Gwadar port and Pakistan's mineral wealth depends on stability here.",
    storySlugs: ["lieutenant-general-sarfraz-ali-soomro"],
  },
  {
    id: "loc-kashmir",
    region: "south-asia",
    short: "Line of Control",
    name: "Line of Control, Kashmir",
    status: "High tension",
    parties: "Pakistan · India",
    coord: [74.3, 34.1],
    radius: [0.95, 1.05],
    summary:
      "The de facto line dividing Jammu & Kashmir remains the most dangerous fault line between two nuclear-armed states.",
    milestones: [
      { date: "Feb 2019", text: "Pulwama attack, Balakot strike and aerial engagement." },
      { date: "Feb 2021", text: "Both militaries recommit to the 2003 ceasefire." },
      { date: "May 2025", text: "Four days of strikes and air combat after the Pahalgam attack; ceasefire on 10 May." },
    ],
    whyItMatters: "Any crisis here can escalate quickly under the nuclear threshold — the core of Pakistan's deterrence thinking.",
    storySlugs: ["nasr-tactical-ballistic-missile-a-death-to-indian-cold-start-doctrine", "indian-military-modernization-implications-for-pakistan", "role-of-propaganda-and-information-in-hybrid-warfare", "battle-of-chawinda-heroics-of-25th-cavalry"],
    trackerSlug: "missiles-and-deterrence",
  },
  {
    id: "iran-border",
    region: "south-asia",
    short: "Iran border",
    name: "Iran–Pakistan border",
    status: "Watch",
    parties: "Pakistan · Iran · militant groups on both sides",
    coord: [61.9, 27.4],
    radius: [1.0, 1.3],
    summary:
      "Militant groups operating across the Balochistan–Sistan-Baluchestan border periodically strain otherwise cordial relations.",
    milestones: [{ date: "Jan 2024", text: "Iran and Pakistan exchange strikes on militant targets, then de-escalate within days." }],
    whyItMatters: "Pakistan cannot afford a hostile western flank while managing the Afghan and Indian fronts.",
    storySlugs: [],
  },
  {
    id: "lac-ladakh",
    region: "south-asia",
    short: "LAC · India–China",
    name: "India–China Line of Actual Control",
    status: "Watch",
    parties: "India · China",
    coord: [78.9, 34.4],
    radius: [1.2, 1.0],
    summary:
      "The disputed Himalayan frontier saw the deadliest India–China clash in decades in 2020; a patrolling agreement followed in 2024.",
    milestones: [
      { date: "Jun 2020", text: "Galwan Valley clash." },
      { date: "Oct 2024", text: "India and China agree on patrolling arrangements along the LAC." },
    ],
    whyItMatters: "How much of India's army is tied down facing China shapes the balance on Pakistan's eastern front.",
    storySlugs: ["indian-military-modernization-implications-for-pakistan", "why-indias-agni-p-does-not-provide-a2-ad-anti-ship-capabilities"],
  },
  {
    id: "arabian-sea",
    region: "south-asia",
    short: "Arabian Sea lanes",
    name: "Arabian Sea lanes",
    status: "Watch",
    parties: "Regional navies · commercial shipping",
    coord: [64.4, 23.4],
    radius: [1.7, 0.95],
    summary:
      "Busy energy and trade routes off Pakistan's coast, with growing naval competition in the Indian Ocean and spill-over risk from Gulf and Red Sea tensions.",
    milestones: [{ date: "2024", text: "Attacks on Red Sea shipping push regional navies into wider patrols." }],
    whyItMatters: "Most of Pakistan's trade and energy imports arrive by sea through these lanes.",
    storySlugs: ["future-weapons-systems-of-pakistan-navy", "pakistan-navys-ras-atr-72-sea-eagle-mpa", "pakistans-blue-economy-unleashing-marine-resources-for-sustainable-growth"],
    trackerSlug: "pakistan-navy-modernisation",
  },

  /* ---- Beyond South Asia ---- */
  {
    id: "ukraine",
    region: "europe",
    short: "Russia–Ukraine",
    name: "Russia–Ukraine war",
    status: "Active conflict",
    parties: "Russia · Ukraine",
    coord: [34.5, 48.5],
    radius: [5, 3],
    summary: "The largest war in Europe since 1945, fought along a front line stretching more than a thousand kilometres through eastern and southern Ukraine.",
    milestones: [
      { date: "Feb 2014", text: "Russia annexes Crimea; war begins in the Donbas." },
      { date: "Feb 2022", text: "Russia launches its full-scale invasion." },
      { date: "2025", text: "US-led diplomacy, including an August summit in Alaska, without a settlement." },
    ],
    whyItMatters: "It reshaped global arms markets and drove up the grain and energy prices that hit Pakistan’s economy.",
    storySlugs: [],
  },
  {
    id: "gaza",
    region: "middle-east",
    short: "Gaza",
    name: "Gaza & Israel–Palestine",
    status: "High tension",
    parties: "Israel · Hamas · regional actors",
    coord: [34.4, 31.4],
    radius: [1.6, 1.6],
    summary: "Two years of war devastated Gaza; a US-brokered ceasefire in October 2025 halted major fighting but left the territory’s future unresolved.",
    milestones: [
      { date: "Oct 2023", text: "Hamas attack on Israel; Israel launches war in Gaza." },
      { date: "Oct 2025", text: "Ceasefire and exchange of hostages and prisoners under a US-brokered plan." },
    ],
    whyItMatters: "Central to Pakistani public opinion and to Pakistan’s diplomacy across the Muslim world.",
    storySlugs: [],
  },
  {
    id: "iran-israel",
    region: "middle-east",
    short: "Iran–Israel",
    name: "Iran, Israel & the Gulf",
    status: "High tension",
    parties: "Iran · Israel · United States",
    coord: [53.5, 32.5],
    radius: [4, 3],
    summary: "Years of shadow war turned into direct strikes between Iran and Israel, drawing in the United States.",
    milestones: [
      { date: "Apr & Oct 2024", text: "First direct Iranian missile and drone attacks on Israel, and Israeli retaliation." },
      { date: "Jun 2025", text: "Twelve-day war; US strikes on Iranian nuclear sites, followed by a ceasefire." },
    ],
    whyItMatters: "Iran is Pakistan’s neighbour — escalation threatens energy supplies, the shared border and stability at home.",
    storySlugs: [],
  },
  {
    id: "red-sea",
    region: "middle-east",
    short: "Red Sea",
    name: "Red Sea & Bab el-Mandeb",
    status: "High tension",
    parties: "Houthis · commercial shipping · Western navies",
    coord: [42.5, 14.8],
    radius: [2.2, 2.6],
    summary: "Houthi attacks on merchant ships diverted much of the Asia–Europe trade away from the Suez route.",
    milestones: [
      { date: "Nov 2023", text: "Houthis begin attacking shipping in the Red Sea." },
      { date: "Jan 2024", text: "US and UK strikes on Houthi targets in Yemen." },
      { date: "May 2025", text: "Oman-brokered truce between the US and the Houthis." },
    ],
    whyItMatters: "Longer shipping routes raise freight and fuel costs for Pakistan’s trade with Europe.",
    storySlugs: [],
  },
  {
    id: "sudan",
    region: "africa",
    short: "Sudan",
    name: "Sudan civil war",
    status: "Active conflict",
    parties: "Sudanese Armed Forces · Rapid Support Forces",
    coord: [30.0, 14.0],
    radius: [4, 3.5],
    summary: "A war between the army and the RSF paramilitary has created one of the world’s largest humanitarian crises.",
    milestones: [
      { date: "Apr 2023", text: "Fighting erupts in Khartoum between the army and the RSF." },
      { date: "Oct 2025", text: "RSF captures El Fasher, the army’s last stronghold in Darfur." },
    ],
    whyItMatters: "A test of how the world — including Muslim-majority states like Pakistan — responds to mass-atrocity crises.",
    storySlugs: [],
  },
  {
    id: "drc",
    region: "africa",
    short: "Eastern DRC",
    name: "Eastern DR Congo",
    status: "Active conflict",
    parties: "DR Congo · M23 rebels · Rwanda",
    coord: [28.5, -2.0],
    radius: [2.5, 3],
    summary: "Decades of conflict in the mineral-rich east escalated when M23 rebels seized the region’s largest cities.",
    milestones: [
      { date: "Jan 2025", text: "M23 captures Goma, then Bukavu." },
      { date: "Jun 2025", text: "DR Congo and Rwanda sign a peace agreement in Washington." },
    ],
    whyItMatters: "Pakistani peacekeepers have served with the UN mission in Congo for decades.",
    storySlugs: [],
  },
  {
    id: "sahel",
    region: "africa",
    short: "Central Sahel",
    name: "Central Sahel",
    status: "Active conflict",
    parties: "Mali · Burkina Faso · Niger · jihadist groups",
    coord: [-1.5, 14.5],
    radius: [6, 3.5],
    summary: "The region has become the world’s deadliest centre of jihadist violence as military juntas replaced elected governments.",
    milestones: [
      { date: "2020–23", text: "Military coups in Mali, Burkina Faso and Niger." },
      { date: "2024", text: "The three juntas form the Alliance of Sahel States and expel Western forces." },
    ],
    whyItMatters: "A live test of counter-terrorism without Western forces — lessons Pakistan knows well.",
    storySlugs: [],
  },
  {
    id: "myanmar",
    region: "east-asia",
    short: "Myanmar",
    name: "Myanmar civil war",
    status: "Active conflict",
    parties: "Military junta · resistance and ethnic armed groups",
    coord: [96.0, 21.0],
    radius: [3, 4],
    summary: "Since the 2021 coup, armed resistance has spread across the country, and the military has lost control of large areas.",
    milestones: [
      { date: "Feb 2021", text: "Military seizes power in a coup." },
      { date: "Oct 2023", text: "Ethnic armed groups launch Operation 1027 in the north." },
    ],
    whyItMatters: "Instability on the flanks of China and India shapes both powers’ regional calculations.",
    storySlugs: [],
  },
  {
    id: "taiwan",
    region: "east-asia",
    short: "Taiwan Strait",
    name: "Taiwan Strait",
    status: "High tension",
    parties: "China · Taiwan · United States",
    coord: [120.5, 24.0],
    radius: [2.2, 2.2],
    summary: "Large Chinese military drills around Taiwan have become routine, raising the risk of a US–China crisis.",
    milestones: [
      { date: "Aug 2022", text: "Major PLA exercises after a US House Speaker’s visit to Taipei." },
      { date: "2024–25", text: "Repeated large-scale drills encircling Taiwan." },
    ],
    whyItMatters: "A crisis would shake Pakistan’s closest strategic partner and the supply chains behind its defence equipment.",
    storySlugs: ["chinas-hudong-zhonghua-shipyard-launches-2nd-type-54a-p-guided-missile-frigate-for-pakistan-navy"],
  },
  {
    id: "south-china-sea",
    region: "east-asia",
    short: "South China Sea",
    name: "South China Sea",
    status: "Watch",
    parties: "China · Philippines · Vietnam · others",
    coord: [114.5, 12.5],
    radius: [4, 4],
    summary: "Competing claims over reefs and shoals bring frequent confrontations between Chinese and Philippine vessels.",
    milestones: [
      { date: "Jul 2016", text: "International tribunal rules against China’s sweeping claims." },
      { date: "2023–25", text: "Repeated clashes at Second Thomas Shoal and Scarborough Shoal." },
    ],
    whyItMatters: "Shows how China uses maritime pressure short of war — relevant to Indian Ocean competition.",
    storySlugs: [],
  },
  {
    id: "korea",
    region: "east-asia",
    short: "Korean Peninsula",
    name: "Korean Peninsula",
    status: "Watch",
    parties: "North Korea · South Korea · United States",
    coord: [127.5, 38.5],
    radius: [2, 2],
    summary: "North Korea keeps expanding its nuclear and missile arsenal and has deepened military ties with Russia.",
    milestones: [{ date: "2024", text: "North Korea signs a defence pact with Russia and sends troops to fight for it." }],
    whyItMatters: "A benchmark in global debates on nuclear deterrence and proliferation.",
    storySlugs: [],
  },
];

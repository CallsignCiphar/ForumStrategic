import { readFileSync } from "node:fs";
import path from "node:path";
import { geoContains, geoMercator } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { feature } from "topojson-client";

export const MAP_W = 1000;
export const MAP_H = 860;
const EXTENT: [[number, number], [number, number]] = [[60.5, 21.3], [80.5, 38.2]];

export type Place = {
  id: string;
  name: string;
  theatre: "Sea" | "Western border" | "Eastern front" | "Interior";
  coord: [number, number];
  slugs: string[];
  /** Which side of the pin the name sits, to keep crowded areas readable. */
  label?: "right" | "left" | "above";
};

/** Where each archive story happened. Coordinates are approximate city/area centres. */
export const PLACES: Place[] = [
  { id: "karachi", name: "Karachi", theatre: "Sea", coord: [66.99, 24.86], slugs: ["ksew-expansion-and-its-role-in-pakistan-navy-modernization", "karachi-shipyard-launches-the-fourth-final-babur-class-corvette-pns-tariq", "modernization-and-capabilities-of-pakistan-navys-submarine-fleet", "future-weapons-systems-of-pakistan-navy", "pakistan-navys-ras-atr-72-sea-eagle-mpa"] },
  { id: "arabian-sea", name: "Arabian Sea", theatre: "Sea", coord: [64.2, 23.0], slugs: ["pakistans-blue-economy-unleashing-marine-resources-for-sustainable-growth"] },
  { id: "kabul", name: "Kabul", theatre: "Western border", coord: [69.17, 34.53], slugs: ["al-qaeda-resurfaces-in-afghanistan-a-return-to-dark-days-a-looming-threat", "afghanistan-peace-process-unsc-press-statement-on-the-un-assistance-mission-in-afghanistan"] },
  { id: "khyber", name: "Khyber & Jamrud", theatre: "Western border", coord: [71.38, 34.0], label: "left", slugs: ["adnan-afridi-a-heros-sacrifice", "paksitan-ttp-and-iea", "the-story-of-the-blown-up-generation"] },
  { id: "quetta", name: "Quetta", theatre: "Western border", coord: [67.0, 30.18], slugs: ["lieutenant-general-sarfraz-ali-soomro"] },
  { id: "islamabad", name: "Islamabad & Rawalpindi", theatre: "Interior", coord: [73.05, 33.66], slugs: ["the-nexus-between-education-and-pakistans-national-security", "pakistan-worlds-most-improved-nation-in-nuclear-security-2020-according-to-nti-report", "role-of-propaganda-and-information-in-hybrid-warfare", "explained-pakistans-missiles-why-we-test-them", "babur-cruise-missile", "nasr-tactical-ballistic-missile-a-death-to-indian-cold-start-doctrine"] },
  { id: "kamra", name: "Kamra & Taxila", theatre: "Interior", coord: [72.4, 34.15], label: "above", slugs: ["exclusive-on-dassault-rafale-f-16-fighting-falcon-jf-17-thunder-block-3-way-forward-for-paf", "pakistans-viper-ifv"] },
  { id: "lahore", name: "Lahore", theatre: "Eastern front", coord: [74.35, 31.55], slugs: ["pakistan-air-force-the-nations-pride"] },
  { id: "sialkot", name: "Chawinda, Sialkot", theatre: "Eastern front", coord: [74.75, 32.4], slugs: ["battle-of-chawinda-heroics-of-25th-cavalry"] },
  { id: "thar", name: "Thar & Rajasthan border", theatre: "Eastern front", coord: [70.6, 26.4], slugs: ["operation-brasstacks"] },
  { id: "delhi", name: "New Delhi", theatre: "Eastern front", coord: [77.2, 28.6], slugs: ["why-indias-agni-p-does-not-provide-a2-ad-anti-ship-capabilities", "indian-military-modernization-implications-for-pakistan"] },
];

/** Stories set outside the map's frame. */
export const BEYOND = [
  { id: "washington", name: "Washington", direction: "West", slugs: ["pakistan-us-relations-post-donald-trump-implications-of-changed-us-presidency-on-pakistan"] },
  { id: "shanghai", name: "Shanghai", direction: "East", slugs: ["chinas-hudong-zhonghua-shipyard-launches-2nd-type-54a-p-guided-missile-frigate-for-pakistan-navy"] },
];

export const LABELS: { text: string; coord: [number, number]; kind: "country" | "sea" | "region" }[] = [
  { text: "PAKISTAN", coord: [69.6, 28.6], kind: "country" },
  { text: "AFGHANISTAN", coord: [65.6, 33.6], kind: "country" },
  { text: "IRAN", coord: [61.4, 28.5], kind: "country" },
  { text: "INDIA", coord: [76.8, 24.6], kind: "country" },
  { text: "CHINA", coord: [78.6, 36.9], kind: "country" },
  { text: "ARABIAN SEA", coord: [63.4, 21.9], kind: "sea" },
  { text: "Jammu & Kashmir (disputed)", coord: [76.9, 32.75], kind: "region" },
];

type Dot = [number, number];

let cache: { pk: Dot[]; near: Dot[]; disputed: Dot[] } | null = null;

const projection = () =>
  geoMercator().fitExtent(
    [[0, 0], [MAP_W, MAP_H]],
    { type: "Feature", properties: {}, geometry: { type: "MultiPoint", coordinates: [EXTENT[0], EXTENT[1], [EXTENT[0][0], EXTENT[1][1]], [EXTENT[1][0], EXTENT[0][1]]] } },
  );

export function project(coord: [number, number]): [number, number] {
  const p = projection()(coord)!;
  return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
}

/** Dot-matrix rendering of the region: Pakistan, neighbours, and disputed Jammu & Kashmir. No borders are drawn. */
export function mapDots() {
  if (cache) return cache;
  const file = path.join(process.cwd(), "node_modules/world-atlas/countries-50m.json");
  const topo = JSON.parse(readFileSync(file, "utf8"));
  const fc = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
  const want = new Set(["Pakistan", "India", "Afghanistan", "Iran", "China", "Tajikistan", "Turkmenistan", "Oman", "Siachen Glacier"]);
  const feats = fc.features.filter((f) => want.has(f.properties.name)) as Feature<Geometry, { name: string }>[];
  const proj = projection();
  const pk: Dot[] = [], near: Dot[] = [], disputed: Dot[] = [];
  const step = 0.26;
  for (let lat = EXTENT[0][1]; lat <= EXTENT[1][1]; lat += step) {
    for (let lon = EXTENT[0][0]; lon <= EXTENT[1][0]; lon += step) {
      const f = feats.find((x) => geoContains(x, [lon, lat]));
      if (!f) continue;
      const p = proj([lon, lat])!;
      const d: Dot = [Math.round(p[0]), Math.round(p[1])];
      const name = f.properties.name;
      if (name === "Pakistan") pk.push(d);
      else if (name === "Siachen Glacier" || (name === "India" && lat > 32.3 && lon > 73.6 && lon < 80.2)) disputed.push(d);
      else near.push(d);
    }
  }
  cache = { pk, near, disputed };
  return cache;
}

/** Compact SVG path drawing a small circle at every dot. */
export function dotsPath(dots: Dot[], r: number) {
  return dots.map(([x, y]) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join("");
}

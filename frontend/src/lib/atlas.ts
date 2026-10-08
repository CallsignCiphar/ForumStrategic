import type { ArticleSummary } from "@psf/contracts";
import { articleMap } from "./demo";
import { LABELS, PLACES } from "./strategic-map";
import { type GlobeShapes, globeShapes, type RegionId, REGIONS } from "./world-map";
import { FLASHPOINTS, type Flashpoint, type FlashStatus } from "@/mock/flashpoints";
import { tracker } from "@/mock/trackers";
import { SHOW_PREVIEW } from "./site";

type LonLat = [number, number];
export type AtlasStory = { slug: string; title: string; topic: string; format: string; date: string; image: string | null };
export type AtlasPlace = { id: string; name: string; theatre: string; coord: LonLat; label: "right" | "left" | "above"; stories: AtlasStory[] };
export type AtlasFlash = {
  id: string; name: string; short: string; status: FlashStatus; region: RegionId; parties: string;
  coord: LonLat; radius: LonLat;
  summary: string; milestones: { date: string; text: string }[]; whyItMatters: string;
  stories: AtlasStory[]; placeIds: string[]; tracker?: { slug: string; title: string };
};
export type AtlasData = {
  places: AtlasPlace[];
  flashpoints: AtlasFlash[];
  labels: { text: string; coord: LonLat; kind: string }[];
  regions: { id: RegionId; name: string; center: LonLat; zoom: number }[];
  shapes: GlobeShapes;
};

/** Coverage set outside South Asia. */
const FAR_PLACES = [
  { id: "washington", name: "Washington", theatre: "Americas", coord: [-77.04, 38.9] as LonLat, slugs: ["pakistan-us-relations-post-donald-trump-implications-of-changed-us-presidency-on-pakistan"] },
  { id: "shanghai", name: "Shanghai", theatre: "East Asia", coord: [121.47, 31.23] as LonLat, slugs: ["chinas-hudong-zhonghua-shipyard-launches-2nd-type-54a-p-guided-missile-frigate-for-pakistan-navy"] },
];

const toStory = (a: ArticleSummary): AtlasStory => ({
  slug: a.slug, title: a.title, topic: a.topic.subtopic?.name ?? a.topic.name, format: a.format, date: a.publishedAt, image: a.image?.url ?? null,
});

type DbFlash = { id: string; name: string; short: string; status: FlashStatus; region: Flashpoint["region"]; parties: string; lon: number; lat: number; radiusLon: number; radiusLat: number; summary: string; milestones: { date: string; text: string }[]; whyItMatters: string; storySlugs: string[]; trackerSlug: string | null };

/** Flashpoints as maintained by editors in the Portal (published only). The bundled preview set is used only when previews are enabled. */
export async function liveFlashpoints(): Promise<Flashpoint[]> {
  try {
    const res = await fetch(`${(process.env.API_URL || "http://localhost:4000").replace(/\/+$/, "")}/v1/atlas/flashpoints`, { next: { revalidate: 120, tags: ["atlas"] } });
    if (!res.ok) throw new Error(String(res.status));
    const { items } = (await res.json()) as { items: DbFlash[] };
    if (!items.length) return SHOW_PREVIEW ? FLASHPOINTS : [];
    const order = new Map(FLASHPOINTS.map((f, i) => [f.id, i]));
    return items
      .map((f) => ({ id: f.id, name: f.name, short: f.short, status: f.status, region: f.region, parties: f.parties, coord: [f.lon, f.lat] as [number, number], radius: [f.radiusLon, f.radiusLat] as [number, number], summary: f.summary, milestones: f.milestones, whyItMatters: f.whyItMatters, storySlugs: f.storySlugs, trackerSlug: f.trackerSlug ?? undefined }))
      .sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
  } catch {
    // Bundled preview flashpoints are unverified: only shown when previews are enabled.
    return SHOW_PREVIEW ? FLASHPOINTS : [];
  }
}

/** Everything the Atlas needs, resolved against real archive articles. */
export async function loadAtlas(): Promise<AtlasData> {
  const FPS = await liveFlashpoints();
  const map = await articleMap();
  const stories = (slugs: string[]) => slugs.map((s) => map.get(s)).filter((a): a is ArticleSummary => !!a).map(toStory);
  const allPlaces = [...PLACES, ...FAR_PLACES];

  return {
    places: allPlaces.map((p) => ({
      id: p.id, name: p.name, theatre: p.theatre, coord: p.coord, label: ("label" in p && p.label) || "right", stories: stories(p.slugs),
    }) as AtlasPlace),
    flashpoints: FPS.map((f) => {
      const t = SHOW_PREVIEW && f.trackerSlug ? tracker(f.trackerSlug) : undefined;
      return {
        id: f.id, name: f.name, short: f.short, status: f.status, region: f.region, parties: f.parties, coord: f.coord, radius: f.radius,
        summary: f.summary, milestones: f.milestones, whyItMatters: f.whyItMatters,
        stories: stories(f.storySlugs),
        // Coverage pins holding this flashpoint's related stories — drawn as connections.
        placeIds: allPlaces.filter((p) => p.slugs.some((s) => f.storySlugs.includes(s))).map((p) => p.id),
        tracker: t ? { slug: t.slug, title: t.title } : undefined,
      };
    }),
    labels: LABELS.map((l) => ({ text: l.text, coord: l.coord, kind: l.kind })),
    regions: REGIONS.map((r) => ({ id: r.id, name: r.name, center: [...r.center] as LonLat, zoom: r.zoom })),
    shapes: globeShapes(),
  };
}

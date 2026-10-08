import { readFileSync } from "node:fs";
import path from "node:path";
import { geoEquirectangular, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { feature } from "topojson-client";

/**
 * Geometry for the Atlas globe. Shapes are sent as equirectangular paths on a
 * MASK_W × MASK_H plate; the client rasterises them once into a land mask and
 * samples it to place dots on the sphere. No borders are ever drawn.
 */
export const MASK_W = 2048;
export const MASK_H = 1024;

export const REGIONS = [
  { id: "world", name: "World", center: [62, 18], zoom: 1 },
  { id: "south-asia", name: "South Asia", center: [71, 29], zoom: 3.4 },
  { id: "middle-east", name: "Middle East", center: [44, 27], zoom: 2.6 },
  { id: "europe", name: "Europe", center: [24, 49], zoom: 2.5 },
  { id: "africa", name: "Africa", center: [17, 4], zoom: 1.7 },
  { id: "east-asia", name: "East Asia", center: [113, 26], zoom: 2.3 },
  { id: "americas", name: "Americas", center: [-82, 16], zoom: 1.35 },
] as const;
export type RegionId = (typeof REGIONS)[number]["id"];

export type GlobeShapes = { land: string; pakistan: string; india: string; disputed: [number, number, number, number] };

let cache: GlobeShapes | null = null;
const read = (f: string) => JSON.parse(readFileSync(path.join(process.cwd(), "node_modules/world-atlas", f), "utf8"));
export const plate = () => geoEquirectangular().scale(MASK_W / (2 * Math.PI)).translate([MASK_W / 2, MASK_H / 2]);

export function globeShapes(): GlobeShapes {
  if (cache) return cache;
  const gp = geoPath(plate()).digits(1);
  const landTopo = read("land-110m.json");
  const land = gp(feature(landTopo, landTopo.objects.land) as unknown as Feature) ?? "";
  const topo = read("countries-50m.json");
  const fc = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
  const by = (n: string) => fc.features.find((f) => f.properties.name === n);
  const pakistan = gp(by("Pakistan")!) ?? "";
  const india = [gp(by("India")!), by("Siachen Glacier") ? gp(by("Siachen Glacier")!) : ""].join("");
  // India-administered Jammu & Kashmir (plus Siachen) is shown in its own "disputed" tone.
  const [x0, y0] = plate()([73.6, 37.2])!;
  const [x1, y1] = plate()([80.2, 32.3])!;
  cache = { land, pakistan, india, disputed: [x0, y0, x1 - x0, y1 - y0] };
  return cache;
}

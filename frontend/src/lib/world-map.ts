import { readFileSync } from "node:fs";
import path from "node:path";
import { geoEquirectangular, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry, MultiLineString } from "geojson";
import { feature, mesh } from "topojson-client";
import numericCodes from "../../public/data/country-numeric-codes.json";

/**
 * Geometry for the Atlas globe. Shapes are sent as equirectangular paths on a
 * MASK_W × MASK_H plate; the client rasterises them once into a land mask and
 * samples it to place dots on the sphere. Optional country outlines are loaded separately.
 */
export const MASK_W = 2048;
export const MASK_H = 1024;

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

export type GlobeBoundaries={countries:{code:string;name:string;geometry:Geometry}[];borders:MultiLineString};
let boundaryCache:GlobeBoundaries|null=null;
/** Display outlines need four decimals (~11m), not floating-point conversion noise.
 * Keep every vertex and topology; editorial location coordinates are never rounded here. */
function displayGeometry<T>(value:T):T{return JSON.parse(JSON.stringify(value,(_key,item)=>typeof item==='number'?Math.round(item*10000)/10000:item));}
/** Low-resolution Natural Earth outlines; editorial regional entries do not invent polygons. */
export function globeBoundaries():GlobeBoundaries{
 if(boundaryCache)return boundaryCache;
 const topo=read("countries-110m.json"),fc=feature(topo,topo.objects.countries) as unknown as FeatureCollection<Geometry,{name:string}>;
 const codes=numericCodes as Record<string,string>;
 boundaryCache={countries:fc.features.flatMap(f=>{const code=codes[String(f.id).padStart(3,"0")];return code?[{code,name:f.properties.name,geometry:displayGeometry(f.geometry)}]:[]}),borders:displayGeometry(mesh(topo,topo.objects.countries,(a,b)=>a!==b))};
 return boundaryCache;
}

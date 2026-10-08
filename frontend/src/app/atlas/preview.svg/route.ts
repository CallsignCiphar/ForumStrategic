import { readFileSync } from "node:fs";
import path from "node:path";
import { geoCircle, geoDistance, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { feature } from "topojson-client";
import { loadAtlas } from "@/lib/atlas";

export const revalidate = 3600;

const COLOR = { "Active conflict": "#ff5a52", "High tension": "#ff9440", Watch: "#5cc8ff" } as const;
const read = (f: string) => JSON.parse(readFileSync(path.join(process.cwd(), "node_modules/world-atlas", f), "utf8"));

/** Still of the Atlas globe for the homepage teaser and menu — keeps geometry out of page HTML. */
export async function GET() {
  const { flashpoints, places } = await loadAtlas();
  const S = 800, R = 360, C: [number, number] = [58, 20];
  const proj = geoOrthographic().rotate([-C[0], -C[1]]).scale(R).translate([S / 2, S / 2]).clipAngle(90).precision(0.5);
  const gp = geoPath(proj).digits(1);
  const landTopo = read("land-110m.json");
  const land = gp(feature(landTopo, landTopo.objects.land) as unknown as Feature) ?? "";
  const topo = read("countries-50m.json");
  const fc = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
  const pk = gp(fc.features.find((f) => f.properties.name === "Pakistan")!) ?? "";
  const grat = gp(geoGraticule10()) ?? "";
  const visible = (c: [number, number]) => geoDistance(c, C) < Math.PI / 2 - 0.05;

  const zones = flashpoints.filter((f) => visible(f.coord)).map((f) => {
    const c = COLOR[f.status];
    const ring = gp(geoCircle().center(f.coord).radius(Math.max(f.radius[0], f.radius[1], 1.6))()) ?? "";
    const glow = gp(geoCircle().center(f.coord).radius(Math.max(f.radius[0], f.radius[1], 1.6) * 1.9)()) ?? "";
    const [x, y] = proj(f.coord)!;
    const pulse = f.status === "Watch" ? "" : `<path d="${ring}" fill="none" stroke="${c}" stroke-width="1.5" class="p"/>`;
    return `<path d="${glow}" fill="${c}" opacity=".16"/><path d="${ring}" fill="${c}" opacity=".22"/>${pulse}<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${c}"/>`;
  }).join("");
  const pins = places.filter((p) => p.stories.length && visible(p.coord)).map((p) => {
    const [x, y] = proj(p.coord)!;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(3 + Math.min(p.stories.length, 6) * 0.5).toFixed(1)}" fill="#f1bb3e" stroke="#fff" stroke-width="1"/>`;
  }).join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}">
<style>.p{transform-box:fill-box;transform-origin:center;animation:p 2.8s cubic-bezier(.16,1,.3,1) infinite}@keyframes p{0%{opacity:.8;transform:scale(.8)}100%{opacity:0;transform:scale(1.6)}}@media (prefers-reduced-motion:reduce){.p{animation:none}}</style>
<defs>
<radialGradient id="atm"><stop offset=".86" stop-color="#0096ed" stop-opacity=".3"/><stop offset="1" stop-color="#0096ed" stop-opacity="0"/></radialGradient>
<radialGradient id="sea" cx=".35" cy=".3"><stop offset="0" stop-color="#1a2f62"/><stop offset=".75" stop-color="#0e1b3d"/><stop offset="1" stop-color="#0a1430"/></radialGradient>
<radialGradient id="rim"><stop offset=".8" stop-color="#070c18" stop-opacity="0"/><stop offset="1" stop-color="#070c18" stop-opacity=".55"/></radialGradient>
<pattern id="d" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.7" fill="#4d66a6"/></pattern>
<pattern id="k" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="2" fill="#f1bb3e"/></pattern>
<clipPath id="l"><path d="${land}"/></clipPath><clipPath id="pk"><path d="${pk}"/></clipPath>
</defs>
<circle cx="${S / 2}" cy="${S / 2}" r="${R * 1.16}" fill="url(#atm)"/>
<circle cx="${S / 2}" cy="${S / 2}" r="${R}" fill="url(#sea)"/>
<path d="${grat}" fill="none" stroke="#8fd0ff" stroke-opacity=".07"/>
<rect width="${S}" height="${S}" fill="url(#d)" clip-path="url(#l)"/>
<rect width="${S}" height="${S}" fill="url(#k)" clip-path="url(#pk)"/>
${zones}${pins}
<circle cx="${S / 2}" cy="${S / 2}" r="${R}" fill="url(#rim)"/>
</svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

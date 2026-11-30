import {readFileSync} from "node:fs";
import path from "node:path";
import {geoDistance,geoGraticule10,geoOrthographic,geoPath} from "d3-geo";
import type {Feature} from "geojson";
import {feature} from "topojson-client";
import {globeStatusColors,groupGlobeStatuses} from "@/lib/coverage";
import type {CoverageData} from "@psf/contracts";
import {globeBoundaries} from "@/lib/world-map";
const S=800,R=360,C:[number,number]=[58,20];
function buildArtwork(){
 const proj=geoOrthographic().rotate([-C[0],-C[1]]).scale(R).translate([S/2,S/2]).clipAngle(90).precision(.5);
 const gp=geoPath(proj).digits(1),boundaries=globeBoundaries();
 const landTopo=JSON.parse(readFileSync(path.join(process.cwd(),"node_modules/world-atlas","land-110m.json"),"utf8"));
 const land=gp(feature(landTopo,landTopo.objects.land) as unknown as Feature)||"";
 const pk=gp(boundaries.countries.find(country=>country.code==="PK")!.geometry)||"";
 const grat=gp(geoGraticule10())||"";
 const borderPaths=[gp(boundaries.borders)||"",gp(boundaries.official.outline)||"",geoPath(proj).pointRadius(.5)(boundaries.official.lineOfControl)||""];
 return {proj,gp,boundaries,land,pk,grat,borderPaths};
}
let artwork:ReturnType<typeof buildArtwork>|undefined;
export function coveragePreviewSvg(data:CoverageData){
 // Geometry is immutable. Status fills and coverage pins always use the current public response.
 const {proj,gp,boundaries,land,pk,grat,borderPaths}=artwork??=buildArtwork();
 const settings=data.config.settings;
 const visible=(c:[number,number])=>geoDistance(c,C)<Math.PI/2-.05;
 const colors=globeStatusColors;
 const statuses=settings.statusOn?groupGlobeStatuses(data.config.entries).map(entries=>{const lead=entries[0],country=entries.find(entry=>!entry.regionName),geometry=country?boundaries.countries.find(c=>c.code===country.country.countryCode)?.geometry:undefined,fill=geometry&&country?`<path d="${gp(geometry)||""}" fill="${colors[country.status]}" fill-opacity=".35"/>`:"",coord:[number,number]=[lead.country.lon,lead.country.lat];if(!visible(coord))return fill;const [x,y]=proj(coord)!,code=lead.country.countryCode.replace(/[^A-Z]/g,"").slice(0,2);return fill+`<circle data-status-country="${code}" data-status-level="${lead.status}" data-status-count="${entries.length}" cx="${x.toFixed(1)}" cy="${(y-16).toFixed(1)}" r="6" fill="${colors[lead.status]}" stroke="#fff"/>`+(entries.length>1?`<text x="${x.toFixed(1)}" y="${(y-16).toFixed(1)}" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="7" fill="#000">${entries.length}</text>`:"");}).join(""):"";
 const pins=settings.coverageOn?data.points.filter(p=>visible([p.lon,p.lat])).map(p=>{const [x,y]=proj([p.lon,p.lat])!;const radius=p.count===1?4:p.count<=5?6:p.count<=20?8:10;return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" fill="#DCE5E0" stroke="#fff" stroke-width="1"/>`;}).join(""):"";
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}"><defs><radialGradient id="atm"><stop offset=".86" stop-color="#0096ed" stop-opacity=".3"/><stop offset="1" stop-color="#0096ed" stop-opacity="0"/></radialGradient><radialGradient id="sea" cx=".35" cy=".3"><stop offset="0" stop-color="#1a2f62"/><stop offset=".75" stop-color="#0e1b3d"/><stop offset="1" stop-color="#0a1430"/></radialGradient><radialGradient id="rim"><stop offset=".8" stop-color="#070c18" stop-opacity="0"/><stop offset="1" stop-color="#070c18" stop-opacity=".55"/></radialGradient><pattern id="d" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.7" fill="#4d66a6"/></pattern><pattern id="k" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="2" fill="#34c77b"/></pattern><clipPath id="l"><path d="${land}"/></clipPath><clipPath id="pk"><path d="${pk}"/></clipPath></defs><circle cx="${S/2}" cy="${S/2}" r="${R*1.16}" fill="url(#atm)"/><circle cx="${S/2}" cy="${S/2}" r="${R}" fill="url(#sea)"/><path d="${grat}" fill="none" stroke="#8fd0ff" stroke-opacity=".07"/><rect width="${S}" height="${S}" fill="url(#d)" clip-path="url(#l)"/><rect width="${S}" height="${S}" fill="url(#k)" clip-path="url(#pk)"/>${settings.bordersOn?`<path d="${borderPaths[0]}" fill="none" stroke="#C9C2B0" stroke-width=".5" opacity=".55"/><path d="${borderPaths[1]}" fill="none" stroke="#9fe3bd" stroke-width=".7"/><path d="${borderPaths[2]}" fill="#9fe3bd"/>`:""}${statuses}${pins}<circle cx="${S/2}" cy="${S/2}" r="${R}" fill="url(#rim)"/></svg>`;
}

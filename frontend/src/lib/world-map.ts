import {readFileSync} from 'node:fs';
import path from 'node:path';
import {geoEquirectangular,geoPath} from 'd3-geo';
import type {Feature,Geometry,MultiLineString,MultiPoint} from 'geojson';
import {feature} from 'topojson-client';
import approved from '../../../shared/data/world-cartography.json';
/** Native source and derivation: brand/maps/MAP_POLICY.md; never default Pakistan boundaries. */
export const MASK_W=2048,MASK_H=1024;
export type GlobeShapes={land:string;pakistan:string;source:string};
export type GlobeBoundaries={countries:{code:string;name:string;geometry:Geometry}[];borders:MultiLineString;official:{outline:MultiLineString;lineOfControl:MultiPoint};source:string};
export const plate=()=>geoEquirectangular().scale(MASK_W/(2*Math.PI)).translate([MASK_W/2,MASK_H/2]);
const read=(file:string)=>JSON.parse(readFileSync(path.join(process.cwd(),'node_modules/world-atlas',file),'utf8'));
/** Four-decimal display precision; editorial coordinates are never rounded here. */
function displayGeometry<T>(value:T):T{return JSON.parse(JSON.stringify(value,(_key,item)=>typeof item==='number'?Math.round(item*10000)/10000:item));}
let shapes:GlobeShapes|null=null,boundaries:GlobeBoundaries|null=null;
export function globeBoundaries():GlobeBoundaries{
 if(boundaries)return boundaries;
 const value=approved as unknown as GlobeBoundaries;
 if(!value.countries.some(country=>country.code==='PK')||!value.official?.outline||!value.official.lineOfControl)throw Error('Approved PSF cartography is unavailable.');
 boundaries={source:value.source,countries:displayGeometry(value.countries),borders:displayGeometry(value.borders),official:displayGeometry(value.official)};
 return boundaries;
}
export function globeShapes():GlobeShapes{
 if(shapes)return shapes;
 const gp=geoPath(plate()).digits(1),landTopo=read('land-110m.json'),pk=globeBoundaries().countries.find(country=>country.code==='PK')!;
 shapes={land:gp(feature(landTopo,landTopo.objects.land) as unknown as Feature)||'',pakistan:gp(pk.geometry)||'',source:approved.source};
 return shapes;
}

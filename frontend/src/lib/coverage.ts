import type {CoverageData,CoverageFilters,CoverageKind,CoveragePoint,GlobeStatusEntry} from "@psf/contracts";
export type GlobePlace={id:string;name:string;theatre:string;coord:[number,number];label:"right"|"left"|"above";stories:{slug:string;title:string;topic:string;format:string;date:string;image:string|null;href?:string}[];count?:number;countryCode?:string;countryName?:string;recency?:"breaking"|"week"|"month"|"older"};
export const coverageKinds:Record<CoverageKind,string>={article:"Articles",report:"Reports",research:"Research",newsroom:"Newsroom"};
export const coverageRegions=[
 {id:"south-asia",name:"South Asia",center:[71,29],zoom:3},
 {id:"middle-east",name:"Middle East",center:[44,27],zoom:2.5},
 {id:"central-asia",name:"Central Asia",center:[65,42],zoom:2.6},
 {id:"east-asia",name:"East Asia",center:[113,32],zoom:2.1},
 {id:"southeast-asia",name:"Southeast Asia",center:[110,10],zoom:2.6},
 {id:"europe",name:"Europe",center:[24,49],zoom:2.5},
 {id:"africa",name:"Africa",center:[17,4],zoom:1.7},
 {id:"north-america",name:"North America",center:[-103,42],zoom:1.6},
 {id:"latin-america",name:"Latin America and the Caribbean",center:[-67,-14],zoom:1.6},
 {id:"oceania",name:"Oceania",center:[145,-25],zoom:1.8},
];
/** Topic and region may each hold several comma-separated choices. */
export const coverageSelections=(value:string)=>value.split(",").filter(Boolean);
export function coverageQuery(filters:CoverageFilters){const q=new URLSearchParams({range:filters.range,types:filters.types.join(",")});for(const field of ["topic","subtopic","region","country","from","to"] as const)if(filters[field])q.set(field,filters[field]);return q;}
export function globePlace(point:CoveragePoint):GlobePlace{return {id:point.id,name:point.name,countryName:point.countryName,countryCode:point.countryCode,theatre:coverageRegions.find(r=>r.id===point.region)?.name||point.region,coord:[point.lon,point.lat],label:"right",count:point.count,recency:point.recency,stories:[{slug:point.latest.slug,title:point.latest.title,topic:point.latest.topic.name,format:point.latest.format,date:point.latest.publishedAt,image:point.latest.image?.url||null,href:point.latest.href}]};}

export const globeStatusLabels={active_conflict:"Crisis",high_tension:"Elevated",watch:"Watch",stable:"Stable"} as const;
export const globeStatusOrder={active_conflict:0,high_tension:1,watch:2,stable:3} as const;
export const globeStatusColors={active_conflict:"#d9534a",high_tension:"#34c77b",watch:"#86cba1",stable:"#bfe3cc"} as const;
/** Country shading uses its own assessment; shared markers lead with the most severe regional/country entry. */
export function groupGlobeStatuses(entries:GlobeStatusEntry[]):GlobeStatusEntry[][]{
 const countries=new Map<string,GlobeStatusEntry[]>();
 for(const entry of entries){const group=countries.get(entry.country.id)||[];group.push(entry);countries.set(entry.country.id,group);}
 return Array.from(countries.values()).map(group=>group.toSorted((a,b)=>globeStatusOrder[a.status]-globeStatusOrder[b.status]||a.id.localeCompare(b.id)));
}
export type GlobeLayers={coverage:boolean;status:boolean;borders:boolean};

export function coveragePosterUrls(filters: CoverageFilters, layers?: GlobeLayers) {
 const query = coverageQuery(filters);
 if (layers) query.set('layers', Object.keys(layers).filter(key => layers[key as keyof GlobeLayers]).join(','));
 const responsive = [480,640,800].map(width => '/atlas/preview.avif?' + query + '&size=' + width + ' ' + width + 'w');
 return {svg:'/atlas/preview.svg?' + query, srcSet:responsive.join(', '), sizes:'(max-width: 539px) calc(100vw - 80px), 460px'};
}

/** Dependent filters are cleared together, so an automatic update never sends a stale child. */
export function changeCoverageFilters(value:CoverageFilters,patch:Partial<CoverageFilters>):CoverageFilters{
 const next={...value,...patch};
 if(patch.topic!==undefined&&patch.topic!==value.topic)next.subtopic="";
 if(patch.region!==undefined&&patch.region!==value.region)next.country="";
 if(next.range!=="custom"){next.from="";next.to="";}
 return next;
}
export function coverageDateError(value:CoverageFilters):string{
 if(value.range!=="custom")return "";
 if(!value.from||!value.to)return "Choose both dates to update coverage.";
 for(const date of [value.from,value.to]){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return "Choose valid publication dates.";
  const parsed=new Date(date+"T00:00:00Z");
  if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)return "Choose valid publication dates.";
 }
 return value.from>value.to?"The end date must be on or after the start date.":"";
}
/** Request timestamps are not content changes. Camera and layers survive an unchanged refresh. */
export function coverageRevision(data:CoverageData):string{
 const {generatedAt,...content}=data;return JSON.stringify(content);
}

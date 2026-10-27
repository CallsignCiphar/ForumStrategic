import {and,asc,desc,eq,inArray} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import type {CoverageLocation} from '@psf/contracts';
type Reader=Pick<typeof db,'select'>;
const present=(l:typeof schema.locations.$inferSelect):CoverageLocation=>({id:l.id,name:l.name,countryCode:l.countryCode||'',countryName:l.countryName||l.name,region:l.region,lon:l.lon,lat:l.lat});
/** Call only after the publication or private preview's access has been checked. */
export async function publicationLocations(slug:string,kind:string,reader:Reader=db):Promise<CoverageLocation[]>{
 const rows=await reader.select({location:schema.locations}).from(schema.contentLocations).innerJoin(schema.locations,eq(schema.locations.id,schema.contentLocations.locationId)).where(and(eq(schema.contentLocations.contentSlug,slug),eq(schema.contentLocations.contentKind,kind),eq(schema.contentLocations.confirmed,true),eq(schema.locations.active,true))).orderBy(desc(schema.contentLocations.primary),asc(schema.locations.name));
 return rows.map(r=>present(r.location));
}
/** Saved private locations stay inside the authorised preview response. */
export async function previewLocations(ids:readonly string[]|undefined,reader:Reader):Promise<CoverageLocation[]>{
 if(!ids?.length)return[];
 const rows=await reader.select().from(schema.locations).where(and(inArray(schema.locations.id,[...ids]),eq(schema.locations.active,true)));
 const byId=new Map(rows.map(r=>[r.id,present(r)]));return [...new Set(ids)].flatMap(id=>byId.has(id)?[byId.get(id)!]:[]);
}

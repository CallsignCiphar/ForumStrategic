import {and,desc,eq,inArray} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import type {LiveSnapshot} from '@/db/schema';
import type {Post} from './publication-snapshots';
import {bad} from './http';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
/** Existing publications predate versioned geography. Capture their confirmed map once, without rewriting archive rows. */
export async function withPublicationLocations(reader:Pick<typeof db,'select'>,p:Post):Promise<Post>{
 if(!p.publication)return p;
 const links=await reader.select().from(schema.contentLocations).where(and(eq(schema.contentLocations.contentSlug,p.slug),eq(schema.contentLocations.contentKind,p.publication.kind),eq(schema.contentLocations.confirmed,true))).orderBy(desc(schema.contentLocations.primary),schema.contentLocations.locationId);
 const ids=links.map(l=>l.locationId);
 return {...p,publication:{...p.publication,locationIds:p.publication.locationIds??ids},live:p.live?{...p.live,...p.live.publication?{publication:{...p.live.publication,locationIds:p.live.publication.locationIds??ids}}:{}}:p.live};
}
export async function validatePublicationLocations(tx:Tx,ids:string[]){
 const found=ids.length?await tx.select({id:schema.locations.id}).from(schema.locations).where(and(inArray(schema.locations.id,ids),eq(schema.locations.active,true))).for('share'):[];
 if(found.length!==ids.length)throw bad('Choose active locations from the standard dataset.','details.locationIds');
}
/** A private save never changes the public map. Only the reviewed snapshot is applied on publication. */
export async function publishLocations(tx:Tx,slug:string,view:LiveSnapshot,by:string|null){
 const p=view.publication;if(!p||p.locationIds===undefined)return;
 await validatePublicationLocations(tx,p.locationIds);
 await tx.delete(schema.contentLocations).where(and(eq(schema.contentLocations.contentKind,p.kind),eq(schema.contentLocations.contentSlug,slug)));
 if(p.locationIds.length)await tx.insert(schema.contentLocations).values(p.locationIds.map((locationId,i)=>({contentKind:p.kind,contentSlug:slug,locationId,primary:i===0,confirmed:true,confirmedAt:new Date(),confirmedBy:by})));
}

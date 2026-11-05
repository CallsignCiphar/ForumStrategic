import {and,desc,eq,isNull,lte,sql} from "drizzle-orm";
import {z} from "zod";
import type {GlobeAdminData,GlobeAdminEntry,GlobeLinkedItem,GlobePublicConfig,GlobeSettings,GlobeStatusEntry} from "@psf/contracts";
import {db,schema} from "@/db/client";
import {allArticles} from "@/lib/content";
import {ensureLive} from "@/lib/live";
import {publicCoveragePublication} from "./coverage-health";
import {lockRoleManagement} from "./role-management";
import {audit} from "./audit";
import {bad,conflict,notFound} from "./http";
import {revalidateSite} from "./revalidate";
import type {AuthUser} from "./session";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Entry=typeof schema.globeStatusEntries.$inferSelect;
const publicSettings=(s:typeof schema.globeSettings.$inferSelect):GlobeSettings=>({version:s.version,defaultRange:s.defaultRange as GlobeSettings["defaultRange"],coverageOn:s.coverageOn,statusOn:s.statusOn,bordersOn:s.bordersOn,rotationSpeed:s.rotationSpeed,homeEnabled:s.homeEnabled,disclaimer:s.disclaimer});
export const DEFAULT_GLOBE_SETTINGS:GlobeSettings={version:0,defaultRange:"90",coverageOn:true,statusOn:true,bordersOn:true,rotationSpeed:5,homeEnabled:true,disclaimer:"Locations are approximate and follow the source dataset. Pakistan follows the official political-map depiction; boundary detail preserves the source Line of Control and undefined-frontier distinctions."};
export const GlobeSettingsInput=z.object({version:z.number().int().nonnegative(),defaultRange:z.enum(["7","30","90","365","all"]),coverageOn:z.boolean(),statusOn:z.boolean(),bordersOn:z.boolean(),rotationSpeed:z.number().min(0).max(10),homeEnabled:z.boolean(),disclaimer:z.string().trim().min(20).max(700)});
const ref=z.object({kind:z.enum(["article","report","research","newsroom"]),id:z.uuid()});
export const GlobeStatusInput=z.object({version:z.number().int().positive().optional(),countryId:z.string().regex(/^country-[a-z]{2}$/),regionName:z.string().trim().max(100).default(""),status:z.enum(["active_conflict","high_tension","watch","stable"]),headline:z.string().trim().min(1).max(80).optional(),note:z.string().trim().min(1).max(1000),markReviewed:z.boolean().default(false),startDate:z.iso.date(),reviewDate:z.iso.date(),linkedItems:z.array(ref).max(10).default([]).refine(items=>new Set(items.map(i=>i.kind+":"+i.id)).size===items.length,"Choose each publication only once.")});
const place=(l:typeof schema.locations.$inferSelect)=>({id:l.id,name:l.name,countryCode:l.countryCode||"",countryName:l.countryName||l.name,region:l.region,lon:l.lon,lat:l.lat});
export async function globeSettings(executor:Pick<typeof db,"select">=db):Promise<GlobeSettings>{const [row]=await executor.select().from(schema.globeSettings).where(eq(schema.globeSettings.id,"global"));return row?publicSettings(row):{...DEFAULT_GLOBE_SETTINGS};}
async function linkedPublications(refs:Entry["linkedItems"]):Promise<GlobeLinkedItem[]>{
 if(!refs.length)return [];await ensureLive();const articles=new Map(allArticles().map(a=>[a.slug,a])),result:GlobeLinkedItem[]=[];
 for(const item of refs){try{const {row}=await publicCoveragePublication(db,item.kind,item.id);if(item.kind==="newsroom"&&"headline" in row)result.push({...item,title:row.headline,href:"/newsroom/"+row.slug,publishedAt:row.publishedAt!.toISOString()});else{const a=articles.get(row.slug);if(a)result.push({...item,title:a.title,href:`/${item.kind==="article"?"articles":item.kind==="report"?"reports":"research"}/${a.slug}`,publishedAt:a.publishedAt});}}catch(e){if((e as {status?:number}).status!==404)throw e;}}
 return result;
}
async function present(row:Entry):Promise<GlobeStatusEntry|null>{const [country]=await db.select().from(schema.locations).where(and(eq(schema.locations.id,row.countryId),eq(schema.locations.active,true)));if(!country)return null;return {id:row.id,country:place(country),regionName:row.regionName,status:row.status as GlobeStatusEntry["status"],headline:row.headline,note:row.note,startsAt:row.startsAt.toISOString(),reviewBy:row.reviewBy.toISOString(),reviewedAt:row.reviewedAt?.toISOString()||null,links:await linkedPublications(row.linkedItems)};}
export async function publicGlobeConfig():Promise<GlobePublicConfig>{const now=new Date(),[settings,rows]=await Promise.all([globeSettings(),db.select().from(schema.globeStatusEntries).where(and(isNull(schema.globeStatusEntries.endedAt),lte(schema.globeStatusEntries.startsAt,now))).orderBy(desc(schema.globeStatusEntries.startsAt))]);const entries=await Promise.all(rows.map(present));return {settings,entries:entries.filter((e):e is GlobeStatusEntry=>!!e)};}
export async function adminGlobe():Promise<GlobeAdminData>{
 const [settings,rows]=await Promise.all([globeSettings(),db.select().from(schema.globeStatusEntries).orderBy(desc(schema.globeStatusEntries.updatedAt),schema.globeStatusEntries.id)]),now=new Date(),entries:GlobeAdminEntry[]=[];
 for(const row of rows){let publicEntry=await present(row);if(!publicEntry){const [country]=await db.select().from(schema.locations).where(eq(schema.locations.id,row.countryId));if(!country)continue;publicEntry={id:row.id,country:place(country),regionName:row.regionName,status:row.status as GlobeStatusEntry["status"],headline:row.headline,note:row.note,startsAt:row.startsAt.toISOString(),reviewBy:row.reviewBy.toISOString(),reviewedAt:row.reviewedAt?.toISOString()||null,links:await linkedPublications(row.linkedItems)};}
 entries.push({...publicEntry,version:row.version,endedAt:row.endedAt?.toISOString()||null,state:row.endedAt?"ended":row.startsAt>now?"scheduled":"active",reviewOverdue:!row.endedAt&&row.reviewBy<now,linkedItems:row.linkedItems,unavailableLinks:row.linkedItems.length-publicEntry.links.length,updatedAt:row.updatedAt.toISOString()});}
 return {settings,entries,reviewDue:entries.filter(e=>e.reviewOverdue).length};
}
async function validateStatus(tx:Tx,input:z.infer<typeof GlobeStatusInput>,id?:string){
 const startsAt=new Date(input.startDate+"T00:00:00+05:00"),reviewBy=new Date(input.reviewDate+"T23:59:59.999+05:00");if(reviewBy<startsAt)throw bad("The review date must be on or after the start date.","reviewDate");
 const [country]=await tx.select().from(schema.locations).where(and(eq(schema.locations.id,input.countryId),eq(schema.locations.active,true))).for("share");if(!country)throw bad("Choose an active country from the standard dataset.","countryId");
 const open=await tx.select({id:schema.globeStatusEntries.id,region:schema.globeStatusEntries.regionName}).from(schema.globeStatusEntries).where(and(eq(schema.globeStatusEntries.countryId,input.countryId),isNull(schema.globeStatusEntries.endedAt)));
 const area=input.regionName.replace(/\s+/g," ");if(open.some(e=>e.id!==id&&e.region.toLocaleLowerCase()===area.toLocaleLowerCase()))throw conflict("An open status entry already covers this area. Edit it or end it first.","countryId");
 for(const item of input.linkedItems){try{await publicCoveragePublication(tx,item.kind,item.id,true);}catch(e){if((e as {status?:number}).status===404)throw bad("Linked items must be currently published. Remove any unavailable item before saving.","linkedItems");throw e;}}
 return {countryId:country.id,regionName:area,status:input.status,...(input.headline===undefined?{}:{headline:input.headline}),note:input.note,startsAt,reviewBy,linkedItems:input.linkedItems};
}
export async function saveGlobeStatus(req:Request,user:AuthUser,input:z.infer<typeof GlobeStatusInput>,id?:string){
 if(id)z.uuid().parse(id);
 const result=await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,"globe.manage"),now=new Date();let before:Entry|undefined;
 if(id){[before]=await tx.select().from(schema.globeStatusEntries).where(eq(schema.globeStatusEntries.id,id)).for("update");if(!before)throw notFound();if(before.version!==input.version)throw conflict("This status entry changed. Reload it before saving.");if(before.endedAt)throw conflict("Ended status entries are retained as history. Create a new entry instead.");}
 if(!id&&!input.headline)throw bad("Add a headline for the new assessment.","headline");if(!id&&!input.markReviewed)throw bad("Review the assessment before starting tracking.","markReviewed");
 const data={...await validateStatus(tx,input,id),...(input.markReviewed?{reviewedAt:now}:{})};const [row]=id?await tx.update(schema.globeStatusEntries).set({...data,version:sql`${schema.globeStatusEntries.version}+1`,updatedAt:now,updatedBy:actor.id}).where(eq(schema.globeStatusEntries.id,id)).returning():await tx.insert(schema.globeStatusEntries).values({...data,createdBy:actor.id,updatedBy:actor.id}).returning();
 await audit(req,actor,id?"globe.status_updated":"globe.status_created",{type:"globe_status",id:row.id},before||null,row,tx);return row;});
 await revalidateSite(["coverage","home"]);return {id:result.id,version:result.version};
}
export async function endGlobeStatus(req:Request,user:AuthUser,id:string,version:number){
 z.uuid().parse(id);await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,"globe.manage"),[before]=await tx.select().from(schema.globeStatusEntries).where(eq(schema.globeStatusEntries.id,id)).for("update");if(!before)throw notFound();if(before.version!==version)throw conflict("This status entry changed. Reload it before ending it.");if(before.endedAt)throw conflict("This status entry has already ended.");const [after]=await tx.update(schema.globeStatusEntries).set({endedAt:new Date(),updatedAt:new Date(),updatedBy:actor.id,version:sql`${schema.globeStatusEntries.version}+1`}).where(eq(schema.globeStatusEntries.id,id)).returning();await audit(req,actor,"globe.status_ended",{type:"globe_status",id},before,after,tx);});await revalidateSite(["coverage","home"]);return {ok:true};
}
export async function saveGlobeSettings(req:Request,user:AuthUser,input:z.infer<typeof GlobeSettingsInput>){
 const result=await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,"globe.manage"),before=await globeSettings(tx);if(before.version!==input.version)throw conflict("Globe settings changed. Reload them before saving.");const {version,...fields}=input;const [row]=await tx.insert(schema.globeSettings).values({id:"global",...fields,version:version+1,updatedBy:actor.id,updatedAt:new Date()}).onConflictDoUpdate({target:schema.globeSettings.id,set:{...fields,version:version+1,updatedBy:actor.id,updatedAt:new Date()}}).returning();await audit(req,actor,"globe.settings_changed",{type:"globe_settings",id:"global"},before,publicSettings(row),tx);return publicSettings(row);});await revalidateSite(["coverage","home"]);return result;
}

import {TablePageSize} from './list-controls';
import { appendAudit } from "@/server/audit";
import {randomBytes} from "node:crypto";
import {and,asc,desc,eq,gte,lte,sql} from "drizzle-orm";
import {z} from "zod";
import {db,schema} from "@/db/client";
import type {IdCard,IdCards,CardVerification} from "@psf/contracts";
import {audit} from "./audit";
import {conflict,notFound} from "./http";
import {geoIpStatus} from "./geoip";
import {lockRoleManagement} from "./role-management";
import type {AuthUser} from "./session";

type Transaction=Parameters<Parameters<typeof db.transaction>[0]>[0];
const label=(max:number)=>z.string().trim().normalize().min(1,"Enter a value.").max(max,`Use ${max} characters or fewer.`).refine(v=>!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(v),"Use a single line without control characters.");
export const CardCreate=z.object({requestId:z.uuid(),cardId:label(40),designation:label(80)}).strict();
export const CardEdit=z.object({version:z.number().int().positive(),cardId:label(40),designation:label(80)}).strict();
export const CardStatus=z.object({version:z.number().int().positive(),active:z.boolean(),reason:z.string().trim().max(500,"Use 500 characters or fewer for the reason.").default("")}).strict();
const date=z.union([z.literal(""),z.iso.date()]).default("");
export const CardQuery=z.object({pageSize:TablePageSize,q:z.string().trim().max(80).default(""),status:z.enum(["all","active","inactive"]).default("all"),from:date,to:date,sort:z.enum(["newest","oldest","card_id","designation","scans"]).default("newest"),page:z.coerce.number().int().min(1).max(100000).default(1)}).refine(v=>!v.from||!v.to||v.from<=v.to,{message:"The end date must be on or after the start date.",path:["to"]});
function baseUrl(){
 const u=new URL(process.env.SITE_URL||"http://www.localhost:3001");
 if(process.env.NODE_ENV==="production"&&u.protocol!=="https:"&&!["localhost","www.localhost","127.0.0.1"].includes(u.hostname))throw new Error("SITE_URL requires HTTPS");
 return u.origin;
}
function dto(row:typeof schema.idCards.$inferSelect,creator:string|null):IdCard{return {id:row.id,cardId:row.cardId,designation:row.designation,active:row.active,version:row.version,verificationUrl:baseUrl()+"/verify/"+row.token,scanCount:row.scanCount,firstScannedAt:row.firstScannedAt?.toISOString()||null,lastScannedAt:row.lastScannedAt?.toISOString()||null,createdBy:creator,createdAt:row.createdAt.toISOString(),updatedAt:row.updatedAt.toISOString(),editable:row.firstScannedAt===null};}
export async function getCard(id:string,tx:Pick<Transaction,"select">=db){
 const [row]=await tx.select({card:schema.idCards,creator:schema.users.name}).from(schema.idCards).leftJoin(schema.users,eq(schema.users.id,schema.idCards.createdBy)).where(eq(schema.idCards.id,id));
 if(!row)throw notFound("Card not found.");return dto(row.card,row.creator);
}
export async function listCards(query:z.infer<typeof CardQuery>):Promise<IdCards>{
 const c=schema.idCards,needle=query.q.toLowerCase(),where=and(query.status!=="all"?eq(c.active,query.status==="active"):undefined,needle?sql`(strpos(lower(${c.cardId}::text),${needle})>0 or strpos(lower(${c.designation}),${needle})>0)`:undefined,query.from?gte(c.createdAt,new Date(query.from+"T00:00:00+05:00")):undefined,query.to?lte(c.createdAt,new Date(new Date(query.to+"T00:00:00+05:00").getTime()+86400000-1)):undefined);
 const base=and(needle?sql`(strpos(lower(${c.cardId}::text),${needle})>0 or strpos(lower(${c.designation}),${needle})>0)`:undefined,query.from?gte(c.createdAt,new Date(query.from+"T00:00:00+05:00")):undefined,query.to?lte(c.createdAt,new Date(new Date(query.to+"T00:00:00+05:00").getTime()+86400000-1)):undefined);
 return db.transaction(async tx=>{
  const tally=await tx.select({active:c.active,n:sql<number>`count(*)::integer`}).from(c).where(base).groupBy(c.active),active=tally.find(r=>r.active)?.n||0,inactive=tally.find(r=>!r.active)?.n||0;
  const [{total}]=await tx.select({total:sql<number>`count(*)::integer`}).from(c).where(where);
  const pageCount=Math.max(1,Math.ceil(total/query.pageSize)),page=Math.min(query.page,pageCount);
  const order=query.sort==="oldest"?asc(c.createdAt):query.sort==="card_id"?asc(c.cardId):query.sort==="designation"?asc(sql`lower(${c.designation})`):query.sort==="scans"?desc(c.scanCount):desc(c.createdAt);
  const rows=await tx.select({card:c,creator:schema.users.name}).from(c).leftJoin(schema.users,eq(schema.users.id,c.createdBy)).where(where).orderBy(order,desc(c.id)).limit(query.pageSize).offset((page-1)*query.pageSize);
  return {items:rows.map(r=>dto(r.card,r.creator)),counts:{all:active+inactive,active,inactive},total,page,pageCount,pageSize:query.pageSize,geoIp:await geoIpStatus()};
 },{isolationLevel:"repeatable read",accessMode:"read only"});
}
function uniqueError(error:unknown):never{const e=error as {code?:string;constraint?:string;cause?:{code?:string;constraint?:string}};const pg=e.cause||e;if(pg.code==="23505"&&pg.constraint==="id_cards_card_id_unique")throw conflict("This card ID is already in use.","cardId");throw error;}
const auditValue=(c:typeof schema.idCards.$inferSelect)=>({cardId:c.cardId,designation:c.designation,active:c.active,version:c.version});
export async function createCard(req:Request,actor:AuthUser,input:z.infer<typeof CardCreate>){
 try{return await db.transaction(async tx=>{
  const user=await lockRoleManagement(tx,actor,"cards.manage");
  const [existing]=await tx.select().from(schema.idCards).where(eq(schema.idCards.id,input.requestId));
  if(existing){if(existing.createdBy!==user.id||existing.cardId!==input.cardId||existing.designation!==input.designation)throw conflict("This creation request was already used. Reopen the create dialog.");return {card:await getCard(existing.id,tx),created:false};}
  const [card]=await tx.insert(schema.idCards).values({id:input.requestId,cardId:input.cardId,designation:input.designation,token:randomBytes(18).toString("base64url"),createdBy:user.id,updatedBy:user.id}).returning();
  await audit(req,user,"card.created",{type:"id_card",id:card.id},undefined,auditValue(card),tx);return {card:await getCard(card.id,tx),created:true};
 });}catch(e){uniqueError(e);}
}
export async function editCard(req:Request,actor:AuthUser,id:string,input:z.infer<typeof CardEdit>){
 try{return await db.transaction(async tx=>{
  const user=await lockRoleManagement(tx,actor,"cards.manage");
  const [card]=await tx.select().from(schema.idCards).where(eq(schema.idCards.id,id)).for("update");
  if(!card)throw notFound("Card not found.");
  if(card.firstScannedAt)throw conflict("This card has been scanned. Its ID and designation are permanently locked. Deactivate it and create a new card instead.");
  if(card.version!==input.version)throw conflict("This card changed. Reload before saving.");
  if(card.cardId===input.cardId&&card.designation===input.designation)return {card:await getCard(id,tx)};
  const [updated]=await tx.update(schema.idCards).set({cardId:input.cardId,designation:input.designation,version:card.version+1,updatedBy:user.id,updatedAt:new Date()}).where(eq(schema.idCards.id,id)).returning();
  await audit(req,user,"card.edited",{type:"id_card",id},auditValue(card),auditValue(updated),tx);return {card:await getCard(id,tx)};
 });}catch(e){uniqueError(e);}
}
export async function setCardStatus(req:Request,actor:AuthUser,id:string,input:z.infer<typeof CardStatus>){return db.transaction(async tx=>{
 const user=await lockRoleManagement(tx,actor,"cards.manage");
 const [card]=await tx.select().from(schema.idCards).where(eq(schema.idCards.id,id)).for("update");
 if(!card)throw notFound("Card not found.");
 if(card.version!==input.version)throw conflict("This card changed. Reload before changing its status.");
 if(card.active===input.active)return {card:await getCard(id,tx)};
 const [updated]=await tx.update(schema.idCards).set({active:input.active,version:card.version+1,updatedBy:user.id,updatedAt:new Date()}).where(eq(schema.idCards.id,id)).returning();
 await audit(req,user,input.active?"card.activated":"card.deactivated",{type:"id_card",id},auditValue(card),{...auditValue(updated),reason:input.reason||null},tx);return {card:await getCard(id,tx)};
});}

export const CARD_TOKEN=/^[A-Za-z0-9_-]{24}$/;
/** Serialises the first scan with edits. HEAD probes never count as scans. */
export async function verifyCard(token:string,country:string|null,scan=true):Promise<CardVerification>{
 if(!CARD_TOKEN.test(token))return {state:"unknown"};
 return db.transaction(async tx=>{
  const query=tx.select().from(schema.idCards).where(eq(schema.idCards.token,token));
  const [card]=await (scan?query.for("update"):query);if(!card)return {state:"unknown"};
  if(scan)await tx.execute(sql`select pg_advisory_xact_lock_shared(hashtext('psf-card-scan-audit'))`);
  // Use the database clock after locking, so midnight/concurrent requests never regress scan dates.
  const clock=(await tx.execute<{at:string;day:string}>(sql`select clock_timestamp() as at, (clock_timestamp() at time zone 'Asia/Karachi')::date::text as day`)).rows[0];
  const at=new Date(clock.at),day=clock.day;
  if(scan){
   await tx.insert(schema.idCardScans).values({cardId:card.id,country,scannedAt:at});
   await tx.update(schema.idCards).set({scanCount:sql`${schema.idCards.scanCount}+1`,firstScannedAt:card.firstScannedAt||at,lastScannedAt:at}).where(eq(schema.idCards.id,card.id));
   const d=schema.idCardScanDays;await tx.insert(d).values({cardId:card.id,day}).onConflictDoNothing();
   const [bucket]=await tx.select().from(d).where(and(eq(d.cardId,card.id),eq(d.day,day))).for("update");
   const key=country||"unknown";await tx.update(d).set({count:bucket.count+1,countries:{...bucket.countries,[key]:(bucket.countries[key]||0)+1}}).where(and(eq(d.cardId,card.id),eq(d.day,day)));
  }
  return card.active?{state:"active",cardId:card.cardId,designation:card.designation,verifiedAt:at.toISOString()}:{state:"inactive",cardId:card.cardId,verifiedAt:at.toISOString()};
 });
}
/** Roll up completed PKT days exactly once; preserve append-only audit indefinitely (owner O18). */
export async function auditCardScanDays(){return db.transaction(async tx=>{
 const result=await tx.execute<{locked:boolean}>(sql`select pg_try_advisory_xact_lock(hashtext('psf-card-scan-audit')) as locked`);if(!result.rows[0].locked)return 0;
 const d=schema.idCardScanDays;const rows=await tx.select().from(d).where(and(sql`${d.auditedAt} is null`,sql`${d.day} < (clock_timestamp() at time zone 'Asia/Karachi')::date`)).orderBy(d.day).limit(1000).for("update");
 for(const row of rows){await appendAudit(null,{action:"card.scanned",targetType:"id_card",targetId:row.cardId,after:{day:row.day,timeZone:"Asia/Karachi",count:row.count,countries:row.countries}},tx);await tx.update(d).set({auditedAt:new Date()}).where(and(eq(d.cardId,row.cardId),eq(d.day,row.day)));}
 return rows.length;
});}
export async function purgeCardScans(){
 await auditCardScanDays();
 const r=await db.execute(sql`delete from id_card_scans s using id_card_scan_days d where s.card_id=d.card_id and (s.scanned_at at time zone 'Asia/Karachi')::date=d.day and d.audited_at is not null and s.scanned_at < now()-interval '90 days'`);
 return r.rowCount||0;
}

import {AD_DEFAULT_ROTATION_SECONDS,AD_MAX_IMPRESSION_GOAL,AD_MAX_ROTATION_SECONDS,AD_MIN_ROTATION_SECONDS} from '../../../shared/advertising-config';
import {isContextualAdSlot} from '../../../shared/ad-targeting';
import {HardDeletionInput} from './hard-deletion-input';
import {consumeReauthentication} from './reauthentication';
import {markSelectedAdCreatives,purgeSelectedAdCreatives} from './ad-creatives';
import {campaignReservesWindows} from './ad-reservations';
import {TargetFields,canonicalAdTargets,targetSpacesOverlap,publicAdTargetMatch} from './ad-targeting';
import {taxonomySnapshot} from './taxonomy';
import {TablePageSize} from "@/server/list-controls";
import {and,asc,desc,eq,inArray,isNull,ne,sql} from "drizzle-orm";
import {z} from "zod";
import {db,schema} from "@/db/client";
import {AD_SLOTS,adSlot,topicAdvertisingApproved} from "./ads-registry";
import {audit} from "./audit";
import {bad,conflict,forbidden,notFound} from "./http";
import {adReportingPage,adTrackingToken,adWindowTotals,campaignMetricTotals} from "./ad-measurement";
import {signValue} from "./crypto";
import {lockRoleManagement} from "./role-management";
import type {AuthUser} from "./session";

type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Campaign=typeof schema.adCampaigns.$inferSelect;
const text=(min:number,max:number)=>z.string().trim().min(min).max(max).refine(v=>!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(v),"Use a single line without control characters.");
const url=z.string().trim().max(2000).refine(v=>{if(!v)return true;try{const u=new URL(v);return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password&&!/[\x00-\x20\x7f\\]/.test(v);}catch{return false;}},"Use a complete HTTPS destination without credentials.");
const Slide=z.object({id:z.uuid(),desktopId:z.uuid(),mobileId:z.uuid().nullable(),alt:text(2,300),url:url.default(""),newTab:z.boolean().default(true)}).strict();
const Placement=z.object({...TargetFields,id:z.uuid(),slotKey:z.string().max(80),startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}),rotationSeconds:z.number().int().min(AD_MIN_ROTATION_SECONDS).max(AD_MAX_ROTATION_SECONDS).optional(),slides:z.array(Slide).min(1).max(5)}).strict();
const Fields=z.object({number:text(0,40).regex(/^[A-Za-z0-9_-]*$/,"Use letters, numbers, underscores or hyphens.").default(""),brand:text(2,160),name:text(2,160),notes:z.string().trim().max(5000).default(""),contactName:text(0,101).default(""),contactEmail:z.union([z.literal(""),z.email().max(254)]).default(""),enquiryId:z.uuid().nullable().default(null),impressionGoal:z.number().int().positive().max(AD_MAX_IMPRESSION_GOAL).nullable().optional(),placements:z.array(Placement).max(24).default([])}).strict();
export const CampaignCreate=Fields.extend({requestId:z.uuid()});
export const CampaignUpdate=Fields.extend({version:z.number().int().positive()});
export const CampaignAction=z.union([z.object({version:z.number().int().positive(),action:z.enum(["activate","pause","resume","archive","delete","restore"]),reason:text(5,500)}).strict(),HardDeletionInput]);
const date=z.union([z.literal(""),z.iso.date()]).default("");
export const CampaignQuery=z.object({ending:z.enum(['','7']).default(''),q:z.string().trim().max(120).default(""),brand:z.string().trim().max(160).default(""),status:z.enum(["all","draft","scheduled","live","paused","ended","archived","deleted"]).default("all"),slotKey:z.string().max(80).default(""),from:date,to:date,sort:z.enum(['newest','impressions','ctr']).default('newest'),pageSize:TablePageSize,page:z.coerce.number().int().min(1).max(100000).default(1)}).refine(v=>!v.from||!v.to||v.from<=v.to,{message:"End date must not precede start date.",path:["to"]});
export const CalendarQuery=z.object({from:z.iso.date(),to:z.iso.date(),page:z.enum(["all","Home","Topics","Publications","Newsroom","Reports","Global Watch"]).default("all")}).refine(v=>v.from<=v.to&&(new Date(v.to).getTime()-new Date(v.from).getTime())<=93*86400000,{message:"Choose a date range of up to 94 days.",path:["to"]});
const phaseSql=sql<string>`case when ad_campaigns.state in ('draft','paused','archived','deleted') then ad_campaigns.state when exists(select 1 from ad_placements p where p.campaign_id=ad_campaigns.id and p.removed_at is null and p.starts_at<=now() and p.ends_at>now()) then 'live' when exists(select 1 from ad_placements p where p.campaign_id=ad_campaigns.id and p.removed_at is null and p.ends_at>now()) then 'scheduled' else 'ended' end`;
export function campaignPhase(row:Pick<Campaign,"state">,placements:{startsAt:Date;endsAt:Date}[],now=new Date()){
 if(row.state!=="active")return row.state;
 return placements.some(p=>p.startsAt<=now&&p.endsAt>now)?"live":placements.some(p=>p.endsAt>now)?"scheduled":"ended";
}
const overlap=(a:{startsAt:string;endsAt:string},b:{startsAt:string;endsAt:string})=>new Date(a.startsAt)<new Date(b.endsAt)&&new Date(b.startsAt)<new Date(a.endsAt);
const clean=(c:Campaign)=>({id:c.id,number:c.number,brand:c.brand,name:c.name,notes:c.notes,contactName:c.contactName,contactEmail:c.contactEmail,enquiryId:c.enquiryId,impressionGoal:c.impressionGoal,state:c.state,version:c.version,createdAt:c.createdAt,updatedAt:c.updatedAt});
export async function campaignDetail(id:string,tx:Pick<Tx,"select">=db){
 const [c]=await tx.select().from(schema.adCampaigns).where(eq(schema.adCampaigns.id,id));if(!c||c.purgedAt)throw notFound("Campaign not found.");
 const placements=await tx.select().from(schema.adPlacements).where(and(eq(schema.adPlacements.campaignId,id),isNull(schema.adPlacements.removedAt))).orderBy(asc(schema.adPlacements.startsAt),asc(schema.adPlacements.id));
 const ids=placements.map(p=>p.id),slides=ids.length?await tx.select().from(schema.adPlacementSlides).where(and(inArray(schema.adPlacementSlides.placementId,ids),isNull(schema.adPlacementSlides.removedAt))).orderBy(asc(schema.adPlacementSlides.position)):[];
 const creativeIds=[...new Set(slides.flatMap(s=>[s.desktopId,s.mobileId].filter(Boolean) as string[]))],creatives=creativeIds.length?await tx.select({id:schema.adCreatives.id,width:schema.adCreatives.width,height:schema.adCreatives.height,mime:schema.adCreatives.mime,bytes:schema.adCreatives.bytes,frames:schema.adCreatives.frames}).from(schema.adCreatives).where(inArray(schema.adCreatives.id,creativeIds)):[];
 const taxonomy=await taxonomySnapshot(tx);return {...clean(c),deletedAt:c.deletedAt,deletedFromState:c.deletedFromState,status:campaignPhase(c,placements),placements:placements.map(p=>({...p,...canonicalAdTargets(taxonomy,p),slides:slides.filter(s=>s.placementId===p.id).map(s=>({...s,desktop:creatives.find(c=>c.id===s.desktopId),mobile:creatives.find(c=>c.id===s.mobileId)||null}))}))};
}
export async function listCampaigns(input:z.infer<typeof CampaignQuery>){
 if(input.slotKey&&!adSlot(input.slotKey))throw bad("Choose a valid slot.","slotKey");
 const c=schema.adCampaigns,where=and(isNull(c.purgedAt),input.status!=='deleted'?isNull(c.deletedAt):undefined,input.ending==='7'?sql`ad_campaigns.state='active' and (select max(p.ends_at) from ad_placements p where p.campaign_id=ad_campaigns.id and p.removed_at is null)>now() and (select max(p.ends_at) from ad_placements p where p.campaign_id=ad_campaigns.id and p.removed_at is null)<=now()+interval '7 days'`:undefined,input.q?sql`strpos(lower(${c.number}||' '||${c.brand}||' '||${c.name}),lower(${input.q}))>0`:undefined,input.brand?eq(c.brand,input.brand):undefined,input.status!=="all"?sql`${phaseSql}=${input.status}`:undefined,input.slotKey?sql`exists(select 1 from ad_placements p where p.campaign_id=ad_campaigns.id and p.removed_at is null and p.slot_key=${input.slotKey})`:undefined,input.from||input.to?sql`exists(select 1 from ad_placements p where p.campaign_id=ad_campaigns.id and p.removed_at is null and p.ends_at>${input.from?new Date(input.from+'T00:00:00+05:00'):new Date('1900-01-01')} and p.starts_at<${input.to?new Date(new Date(input.to+'T00:00:00+05:00').getTime()+86400000):new Date('9999-01-01')})`:undefined);
 const [{total}]=await db.select({total:sql<number>`count(*)::int`}).from(c).where(where),pageCount=Math.max(1,Math.ceil(total/input.pageSize)),page=Math.min(pageCount,input.page),offset=(page-1)*input.pageSize;
 // Results are measured rather than stored on the campaign, so ordering by them ranks every match before paging.
 let ranked:string[]|null=null;
 if(input.sort!=='newest'){
  const matches=await db.select({id:c.id}).from(c).where(where).orderBy(desc(c.createdAt),desc(c.id)),all=await campaignMetricTotals(matches.map(r=>r.id)),key=input.sort;
  ranked=matches.map(r=>r.id).sort((a,b)=>(all.get(b)?.[key]||0)-(all.get(a)?.[key]||0)).slice(offset,offset+input.pageSize);
 }
 const query=db.select({id:c.id,number:c.number,brand:c.brand,name:c.name,version:c.version,status:phaseSql,createdAt:c.createdAt,placements:sql<number>`(select count(*)::int from ad_placements p where p.campaign_id=ad_campaigns.id and p.removed_at is null)`,slotKeys:sql<string[]>`array(select distinct p.slot_key from ad_placements p where p.campaign_id=ad_campaigns.id and p.removed_at is null order by 1)`,startsAt:sql<string|null>`(select min(starts_at) from ad_placements p where p.campaign_id=ad_campaigns.id and p.removed_at is null)`,endsAt:sql<string|null>`(select max(ends_at) from ad_placements p where p.campaign_id=ad_campaigns.id and p.removed_at is null)`}).from(c);
 const found=ranked?(ranked.length?await query.where(inArray(c.id,ranked)):[]):await query.where(where).orderBy(desc(c.createdAt),desc(c.id)).limit(input.pageSize).offset(offset);
 const rows=ranked?ranked.flatMap(id=>found.filter(r=>r.id===id)):found;
 const [metrics,summary]=await Promise.all([campaignMetricTotals(rows.map(r=>r.id)),campaignSummary()]);
 return {items:rows.map(({slotKeys,...r})=>({...r,slots:AD_SLOTS.filter(s=>slotKeys.includes(s.key)).map(s=>s.name),...metrics.get(r.id)||{impressions:0,clicks:0,ctr:0}})),total,page,pageCount,pageSize:input.pageSize,summary};
}
/** Headline figures for the campaign list. They describe all advertising, not the current filters. */
export async function campaignSummary(now=new Date()){
 const pkt=(at:number)=>new Date(at+5*3600000).toISOString().slice(0,10),day=86400000,t=now.getTime();
 const month=pkt(t).slice(0,7),monthStart=new Date(month+'-01T00:00:00+05:00'),[year,m]=month.split('-').map(Number),monthEnd=new Date(`${m===12?year+1:year}-${String(m===12?1:m+1).padStart(2,'0')}-01T00:00:00+05:00`);
 const c=schema.adCampaigns,p=schema.adPlacements;
 const [current,previous,[{active}],slots,booked]=await Promise.all([
  adWindowTotals(pkt(t-29*day),pkt(t)),adWindowTotals(pkt(t-59*day),pkt(t-30*day)),
  db.select({active:sql<number>`count(*)::int`}).from(c).where(and(isNull(c.purgedAt),isNull(c.deletedAt),sql`${phaseSql}='live'`)),
  db.select().from(schema.adSlots).where(eq(schema.adSlots.active,true)),
  db.select({slotKey:p.slotKey,startsAt:p.startsAt,endsAt:p.endsAt}).from(p).innerJoin(c,eq(p.campaignId,c.id)).where(and(isNull(p.removedAt),isNull(c.deletedAt),campaignReservesWindows(),sql`${p.startsAt}<${monthEnd.toISOString()}::timestamptz and ${p.endsAt}>${monthStart.toISOString()}::timestamptz`)),
 ]);
 const inventory=AD_SLOTS.filter(s=>!slots.length||slots.some(a=>a.key===s.key));
 const used=inventory.reduce((sum,slot)=>{
  let end=monthStart.getTime(),total=0;
  for(const w of booked.filter(b=>b.slotKey===slot.key).sort((a,b)=>a.startsAt.getTime()-b.startsAt.getTime())){const from=Math.max(end,w.startsAt.getTime()),to=Math.min(monthEnd.getTime(),w.endsAt.getTime());if(to>from){total+=to-from;end=to;}}
  return sum+total;
 },0);
 return {active,impressions30d:current.impressions,clicks30d:current.clicks,impressionsPrevious30d:previous.impressions,clicksPrevious30d:previous.clicks,slotsBookedPercent:inventory.length?Math.round(100*used/(inventory.length*(monthEnd.getTime()-monthStart.getTime()))):0};
}
export async function advertisingOptions(){const [slots,taxonomy]=await Promise.all([db.select().from(schema.adSlots),taxonomySnapshot()]);return {slots:AD_SLOTS.map(s=>({...s,active:slots.find(r=>r.key===s.key)?.active||false,activationAllowed:s.key!=="topic_banner"||topicAdvertisingApproved()})),topics:taxonomy.topics().map(t=>({slug:t.slug,name:t.name,subtopics:t.subtopics.map(s=>({slug:s.slug,name:s.name}))})),targetingModes:{all:topicAdvertisingApproved('all'),selected:topicAdvertisingApproved('selected')},timeZone:"Asia/Karachi"};}
export async function campaignCalendar(input:z.infer<typeof CalendarQuery>){
 const p=schema.adPlacements,c=schema.adCampaigns;const rows=await db.select({id:p.id,campaignId:p.campaignId,slotKey:p.slotKey,startsAt:p.startsAt,endsAt:p.endsAt,number:c.number,name:c.name,state:c.state,topicScope:p.topicScope,topicSlugs:p.topicSlugs,subtopicPaths:p.subtopicPaths}).from(p).innerJoin(c,eq(p.campaignId,c.id)).where(and(isNull(p.removedAt),campaignReservesWindows(),sql`${p.endsAt}>${new Date(input.from+'T00:00:00+05:00')}`,sql`${p.startsAt}<${new Date(new Date(input.to+'T00:00:00+05:00').getTime()+86400000)}`)).orderBy(asc(p.startsAt));
 const taxonomy=await taxonomySnapshot(),slots=AD_SLOTS.filter(s=>input.page==="all"||s.page===input.page);return {slots,bookings:rows.filter(r=>slots.some(s=>s.key===r.slotKey)).map(r=>({...r,...canonicalAdTargets(taxonomy,r),targetSummary:targetSummary(taxonomy,r)})),timeZone:"Asia/Karachi",from:input.from,to:input.to};
}
async function validate(tx:Tx,input:z.infer<typeof Fields>,existing?:Campaign){
 const taxonomy=await taxonomySnapshot(tx);const activeSlots=await tx.select().from(schema.adSlots).where(eq(schema.adSlots.active,true));
 const pids=input.placements.map(p=>p.id),sids=input.placements.flatMap(p=>p.slides.map(s=>s.id));if(new Set(pids).size!==pids.length||new Set(sids).size!==sids.length)throw bad("Each placement and slide must have its own ID.");
 for(const p of input.placements){
  const targets=canonicalAdTargets(taxonomy,p,true);if(!isContextualAdSlot(p.slotKey)&&targets.topicScope!=='all')throw bad('Topic selection is available for topic and publication placements.','placements');
  const slot=adSlot(p.slotKey);if(!slot||!activeSlots.some(s=>s.key===p.slotKey))throw bad("Choose an available advertising slot.","placements");
  const start=new Date(p.startsAt),end=new Date(p.endsAt);if(end<=start)throw bad("End time must be after start time.","placements");
  if(p.slides.length>slot.maxSlides)throw bad(`This slot allows ${slot.maxSlides} creative${slot.maxSlides>1?'s':''}.`,"placements");
  if(input.placements.some(q=>p.id!==q.id&&p.slotKey===q.slotKey&&overlap(p,q)&&targetSpacesOverlap(taxonomy,p,q)))throw conflict("Two placements in this campaign overlap. Adjust their dates.","placements");
  const [old]=await tx.select().from(schema.adPlacements).where(eq(schema.adPlacements.id,p.id));if(old&&old.campaignId!==existing?.id)throw bad("Choose placements belonging to this campaign.");
  const conflicts=await tx.select({number:schema.adCampaigns.number,startsAt:schema.adPlacements.startsAt,endsAt:schema.adPlacements.endsAt,topicScope:schema.adPlacements.topicScope,topicSlugs:schema.adPlacements.topicSlugs,subtopicPaths:schema.adPlacements.subtopicPaths}).from(schema.adPlacements).innerJoin(schema.adCampaigns,eq(schema.adPlacements.campaignId,schema.adCampaigns.id)).where(and(eq(schema.adPlacements.slotKey,p.slotKey),isNull(schema.adPlacements.removedAt),campaignReservesWindows(),existing?ne(schema.adCampaigns.id,existing.id):undefined,sql`${schema.adPlacements.startsAt}<${end}`,sql`${schema.adPlacements.endsAt}>${start}`)).limit(1001);
  if(conflicts.length>1000)throw conflict('Narrow this booking window to check its availability.','placements');const occupied=conflicts.find(q=>targetSpacesOverlap(taxonomy,p,q));
  if(occupied)throw conflict(`This audience and slot are already booked by ${occupied.number}. Choose an available window or different topics.` ,"placements");
  for(const slide of p.slides){
   const [oldSlide]=await tx.select().from(schema.adPlacementSlides).where(eq(schema.adPlacementSlides.id,slide.id));if(oldSlide&&oldSlide.placementId!==p.id)throw bad("Choose slides belonging to this placement.");
   for(const [variant,id] of [["desktop",slide.desktopId],["mobile",slide.mobileId]] as const){
    if(variant==="mobile"&&!slot.mobileSize){if(id)throw bad("This slot has no mobile creative.","placements");continue;}
    if(!id)throw bad(`Add the ${variant} creative for ${slot.name}.`,"placements");
    const [creative]=await tx.select().from(schema.adCreatives).where(eq(schema.adCreatives.id,id)).for('share');if(!creative||creative.deletedAt||creative.slotKey!==slot.key||creative.variant!==variant)throw bad(`Choose an uploaded ${variant} creative for ${slot.name}.`,"placements");
   }
  }
 }
}
async function writePlacements(tx:Tx,id:string,placements:z.infer<typeof Placement>[]){
 const at=new Date();await tx.update(schema.adPlacements).set({removedAt:at,updatedAt:at}).where(and(eq(schema.adPlacements.campaignId,id),isNull(schema.adPlacements.removedAt)));
 for(const p of placements){const values={campaignId:id,slotKey:p.slotKey,topicScope:p.topicScope||'all',topicSlugs:p.topicSlugs||[],subtopicPaths:p.subtopicPaths||[],startsAt:new Date(p.startsAt),endsAt:new Date(p.endsAt),rotationSeconds:p.rotationSeconds??AD_DEFAULT_ROTATION_SECONDS,removedAt:null,updatedAt:at};await tx.insert(schema.adPlacements).values({id:p.id,...values}).onConflictDoUpdate({target:schema.adPlacements.id,set:values});
  await tx.update(schema.adPlacementSlides).set({removedAt:at}).where(and(eq(schema.adPlacementSlides.placementId,p.id),isNull(schema.adPlacementSlides.removedAt)));
  for(let i=0;i<p.slides.length;i++){const {id:slideId,...s}=p.slides[i],values={...s,placementId:p.id,position:i+1,removedAt:null};await tx.insert(schema.adPlacementSlides).values({id:slideId,...values}).onConflictDoUpdate({target:schema.adPlacementSlides.id,set:values});}
 }
}
function activeAllowed(input:z.infer<typeof Fields>){if(!input.placements.length)throw bad("Add at least one placement before activating this campaign.","placements");if(input.placements.some(p=>(p.slotKey==='topic_banner'||p.topicScope==='selected')&&!topicAdvertisingApproved(p.topicScope||'all')))throw conflict("Topic targeting needs owner configuration before this campaign can be activated.","placements");}
function uniqueness(error:unknown):never{const e=error as {code?:string;cause?:{code?:string}};if((e.cause||e).code==="23505")throw conflict("That campaign number or placement is already in use. Reload and try again.");throw error;}
export async function saveCampaign(req:Request,actor:AuthUser,input:z.infer<typeof CampaignCreate>|z.infer<typeof CampaignUpdate>,id?:string){
 try{return await db.transaction(async tx=>{
  const user=await lockRoleManagement(tx,actor,"ads.manage");if(!user.permissions.has("ads.view"))throw forbidden();await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-ad-booking'))`);
  const requestHash=signValue("ad-campaign",JSON.stringify(input));let existing:Campaign|undefined;
  if(id){[existing]=await tx.select().from(schema.adCampaigns).where(eq(schema.adCampaigns.id,id)).for("update");if(!existing||existing.purgedAt)throw notFound();if(existing.deletedAt)throw conflict("Restore this campaign before editing.");if(existing.state==="archived")throw conflict("Archived campaigns cannot be edited.");if(!("version"in input)||existing.version!==input.version)throw conflict("This campaign changed. Reload before saving; keep your draft.");}
  else {id=(input as z.infer<typeof CampaignCreate>).requestId;const [prior]=await tx.select().from(schema.adCampaigns).where(eq(schema.adCampaigns.id,id));if(prior){if(prior.createdBy!==user.id||prior.requestHash!==requestHash)throw conflict("This creation request was already used. Start a new campaign.");return campaignDetail(id,tx);}}
  if((existing?.enquiryId??null)!==input.enquiryId){
   if(!user.permissions.has("inbox.view"))throw forbidden("Inbox access is required to change the linked enquiry.");
   if(input.enquiryId){
    const [thread]=await tx.select({source:schema.inboxThreads.source,status:schema.inboxThreads.status}).from(schema.inboxThreads).where(eq(schema.inboxThreads.id,input.enquiryId)).for("share");
    if(!thread||thread.source!=="advertise"||thread.status==="spam")throw bad("Choose an available advertising enquiry.","enquiryId");
   }
  }
  const priorTargets=input.placements.length?await tx.select().from(schema.adPlacements).where(inArray(schema.adPlacements.id,input.placements.map(p=>p.id))):[],taxonomy=await taxonomySnapshot(tx);
  input={...input,placements:input.placements.map(p=>{const old=priorTargets.find(v=>v.id===p.id);if(p.topicScope===undefined&&(p.topicSlugs!==undefined||p.subtopicPaths!==undefined))throw bad('Choose the targeting mode.','placements');return {...p,rotationSeconds:p.rotationSeconds??old?.rotationSeconds??AD_DEFAULT_ROTATION_SECONDS,...canonicalAdTargets(taxonomy,p.topicScope===undefined&&old?old:p,true)};})};
  await validate(tx,input,existing);if(existing?.state==="active")activeAllowed(input);
  let number=input.number||existing?.number,sequence:number|undefined;
  if(!number){const row=(await tx.execute<{n:string}>(sql`select nextval(pg_get_serial_sequence('ad_campaigns','sequence'))::text as n`)).rows[0];sequence=Number(row.n);number=`CMP-${new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Karachi'}).format(new Date())}-${String(sequence).padStart(4,'0')}`;}
  const values={number,brand:input.brand,name:input.name,notes:input.notes,contactName:input.contactName,contactEmail:input.contactEmail,enquiryId:input.enquiryId,impressionGoal:input.impressionGoal===undefined?existing?.impressionGoal??null:input.impressionGoal,updatedBy:user.id,updatedAt:new Date()};
  const before=existing?await campaignDetail(id,tx):null;
  if(existing)await tx.update(schema.adCampaigns).set({...values,version:existing.version+1}).where(eq(schema.adCampaigns.id,id));else await tx.insert(schema.adCampaigns).values({id,sequence,...values,createdBy:user.id,requestHash});
  await writePlacements(tx,id,input.placements);await audit(req,user,existing?"ad.campaign_updated":"ad.campaign_created",{type:"ad_campaign",id},before?{number:before.number,title:before.name,brand:before.brand,impressionGoal:before.impressionGoal,state:before.state,version:before.version}:undefined,{number:values.number,title:values.name,brand:values.brand,impressionGoal:values.impressionGoal,version:existing?existing.version+1:1,placements:input.placements},tx);
  const shape=(p:{topicScope?:'all'|'selected';topicSlugs?:string[];subtopicPaths?:string[];id:string;slotKey:string;startsAt:string|Date;endsAt:string|Date;rotationSeconds?:number;slides:{id:string;desktopId:string;mobileId:string|null;alt:string;url:string;newTab:boolean}[]})=>({id:p.id,slotKey:p.slotKey,topicScope:p.topicScope||'all',topicSlugs:p.topicSlugs||[],subtopicPaths:p.subtopicPaths||[],startsAt:new Date(p.startsAt).toISOString(),endsAt:new Date(p.endsAt).toISOString(),rotationSeconds:p.rotationSeconds??AD_DEFAULT_ROTATION_SECONDS,slides:p.slides.map(s=>({id:s.id,desktopId:s.desktopId,mobileId:s.mobileId,alt:s.alt,url:s.url,newTab:s.newTab}))});
  for(const old of before?.placements||[])if(!input.placements.some(p=>p.id===old.id))await audit(req,user,"ad.placement_removed",{type:"ad_placement",id:old.id},shape(old),{campaignId:id},tx);
  for(const p of input.placements){const old=before?.placements.find(t=>t.id===p.id);if(!old||JSON.stringify(shape(old))!==JSON.stringify(shape(p)))await audit(req,user,old?"ad.placement_updated":"ad.placement_added",{type:"ad_placement",id:p.id},old?shape(old):undefined,{campaignId:id,...shape(p)},tx);}
  return campaignDetail(id,tx);
 });}catch(error){uniqueness(error);}
}
export async function actOnCampaign(req:Request,actor:AuthUser,id:string,input:z.infer<typeof CampaignAction>){
 const result=await db.transaction(async tx=>{
  const user=await lockRoleManagement(tx,actor,input.action==='hard_delete'?'ads.hard_delete':input.action==='delete'||input.action==='restore'?'ads.delete':input.action==='pause'||input.action==='resume'?'ads.deactivate':'ads.manage');
  if(!user.permissions.has('ads.manage')||!user.permissions.has('ads.view'))throw forbidden();
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-ad-booking'))`);
  const [row]=await tx.select().from(schema.adCampaigns).where(eq(schema.adCampaigns.id,id)).for('update');
  if(!row||row.purgedAt)throw notFound();if(row.version!==input.version)throw conflict('This campaign changed. Reload before changing its status.');
  const now=new Date();
  if(input.action==='hard_delete'){
   if(!row.deletedAt||row.state!=='deleted'||!row.deletedFromState)throw conflict('Move this campaign to Deleted before permanently deleting it.');
   await consumeReauthentication(tx,req,user,'bulk-hard-delete:ads');
   await audit(req,user,'ad.campaign_hard_deleted',{type:'ad_campaign',id},{number:row.number,title:row.name,ownerId:row.createdBy,state:row.state,version:row.version},{permanent:true,reason:input.reason},tx);
   const placements=await tx.select({id:schema.adPlacements.id}).from(schema.adPlacements).where(eq(schema.adPlacements.campaignId,id)),ids=placements.map(p=>p.id),slides=ids.length?await tx.select().from(schema.adPlacementSlides).where(inArray(schema.adPlacementSlides.placementId,ids)):[],creativeIds=[...new Set(slides.flatMap(s=>[s.desktopId,s.mobileId].filter((v):v is string=>!!v)))];
   if(ids.length)await tx.delete(schema.adPlacementSlides).where(inArray(schema.adPlacementSlides.placementId,ids));await tx.delete(schema.adPlacements).where(eq(schema.adPlacements.campaignId,id));
   await tx.update(schema.adCampaigns).set({brand:'Removed campaign',name:'Removed campaign',notes:'',contactName:'',contactEmail:'',enquiryId:null,impressionGoal:null,requestHash:'removed',createdBy:null,updatedBy:null,deletedBy:null,deletedFromState:null,purgedAt:now,version:row.version+1,updatedAt:now}).where(eq(schema.adCampaigns.id,id));
   const marked=await markSelectedAdCreatives(tx,creativeIds);return {permanent:true as const,id,creativeIds:marked};
  }
  if(input.action==='delete'){
   if(row.deletedAt||row.state==='deleted')throw conflict('This campaign is already in Deleted.');if(input.reason.length<5)throw bad('Give a reason of at least 5 characters.','reason');
   await tx.update(schema.adCampaigns).set({state:'deleted',deletedAt:now,deletedBy:user.id,deletedFromState:row.state,version:row.version+1,updatedAt:now,updatedBy:user.id}).where(eq(schema.adCampaigns.id,id));
  }else if(input.action==='restore'){
   if(!row.deletedAt||row.state!=='deleted'||!['draft','active','paused','archived'].includes(row.deletedFromState||''))throw conflict('This campaign has no recoverable previous state.');
   if(input.reason.length<5)throw bad('Give a reason of at least 5 characters.','reason');
   // Soft deletion retained its reservation. Recheck current slots, creatives and audience
   // before restoring a campaign that can appear publicly; never revive an invalid booking.
   if(row.deletedFromState==='active'){const detail=await campaignDetail(id,tx),fields={...detail,placements:detail.placements.map(p=>({...p,startsAt:p.startsAt.toISOString(),endsAt:p.endsAt.toISOString()}))};await validate(tx,fields,row);activeAllowed(fields);}
   await tx.update(schema.adCampaigns).set({state:row.deletedFromState!,deletedAt:null,deletedBy:null,deletedFromState:null,version:row.version+1,updatedAt:now,updatedBy:user.id}).where(eq(schema.adCampaigns.id,id));
  }else{
   if(row.deletedAt||row.state==='deleted')throw conflict('Restore this campaign before changing its status.');if(row.state==='archived')throw conflict('This campaign is already archived.');
   const next=input.action==='archive'?'archived':input.action==='pause'?'paused':'active';
   if(input.action==='activate'&&row.state!=='draft'||input.action==='pause'&&row.state!=='active'||input.action==='resume'&&row.state!=='paused')throw conflict('This action is unavailable for the current campaign state.');
   if(next==='active'){const detail=await campaignDetail(id,tx),fields={...detail,placements:detail.placements.map(p=>({...p,startsAt:p.startsAt.toISOString(),endsAt:p.endsAt.toISOString()}))};await validate(tx,fields,row);activeAllowed(fields);}
   await tx.update(schema.adCampaigns).set({state:next,version:row.version+1,updatedAt:now,updatedBy:user.id}).where(eq(schema.adCampaigns.id,id));
  }
  const after=await campaignDetail(id,tx);await audit(req,user,'ad.campaign_'+input.action,{type:'ad_campaign',id},{state:row.state,version:row.version},{state:after.state,version:after.version,reason:input.reason,bookingsRetained:input.action==='delete'&&row.state!=='archived'},tx);
  return {permanent:false as const,campaign:after};
 });
 if(result.permanent){const removed=await purgeSelectedAdCreatives(result.creativeIds);return {ok:true,permanent:true,id:result.id,creativesRemoved:removed,creativesPending:result.creativeIds.length-removed};}
 return result.campaign;
}
export async function campaignFromEnquiry(actor:AuthUser,id:string){
 if(!actor.permissions.has("ads.manage")||!actor.permissions.has("ads.view")||!actor.permissions.has("inbox.view"))throw forbidden();
 const [t]=await db.select().from(schema.inboxThreads).where(eq(schema.inboxThreads.id,id));if(!t||t.source!=="advertise"||t.status==="spam")throw notFound("Advertising enquiry not found.");
 return {enquiryId:t.id,brand:String(t.fields.company||""),contactName:t.name,contactEmail:t.email,notes:String(t.fields.message||""),name:"",number:"",placements:[]};
}

export const CampaignEnquiryQuery = z.string().trim().max(120);
export async function campaignEnquiries(actor:AuthUser, query:string){
 if(!actor.permissions.has('ads.view')||!actor.permissions.has('ads.manage')||!actor.permissions.has('inbox.view'))throw forbidden();
 const thread=schema.inboxThreads;
 const code=(number:number)=>'MSG-'+String(number).padStart(6,'0');
 const match=query?sql`position(lower(${query}) in lower(${thread.subject} || ' MSG-' || lpad(${thread.number}::text,6,'0'))) > 0`:undefined;
 const rows=await db.select({id:thread.id,number:thread.number,subject:thread.subject}).from(thread)
  .where(and(eq(thread.source,'advertise'),ne(thread.status,'spam'),match))
  .orderBy(desc(thread.createdAt),desc(thread.id)).limit(30);
 return rows.map(row=>({id:row.id,code:code(row.number),subject:row.subject}));
}

/** Public projection deliberately excludes campaign identity, contacts, notes and private storage. */
export async function liveAdvertising(slotKey:string,req?:Request){
 const slot=adSlot(slotKey);if(!slot)throw bad("Choose a valid advertising slot.","slotKey");
 if(slotKey==="topic_banner"&&!topicAdvertisingApproved())return {placement:null,asOf:new Date(),nextChangeAt:null};
 const p=schema.adPlacements,c=schema.adCampaigns,a=schema.adSlots;
 const params=req?new URL(req.url).searchParams:new URLSearchParams(),match=isContextualAdSlot(slotKey)?publicAdTargetMatch(await taxonomySnapshot(),params.get('topic')||'',params.get('subtopic')||''):null;
 if(slotKey==='topic_banner'&&!match)return {placement:null,asOf:new Date(),nextChangeAt:null};
 const target=isContextualAdSlot(slotKey)?and(match||eq(p.topicScope,'all'),topicAdvertisingApproved('selected')?undefined:eq(p.topicScope,'all')):undefined;
 const [placement]=await db.select({id:p.id,endsAt:p.endsAt,rotationSeconds:p.rotationSeconds}).from(p).innerJoin(c,eq(p.campaignId,c.id)).innerJoin(a,eq(p.slotKey,a.key)).where(and(eq(p.slotKey,slotKey),isNull(p.removedAt),isNull(c.deletedAt),isNull(c.purgedAt),target,eq(c.state,"active"),eq(a.active,true),sql`${p.startsAt}<=now()`,sql`${p.endsAt}>now()`)).limit(1);
 if(!placement){const [next]=await db.select({startsAt:p.startsAt}).from(p).innerJoin(c,eq(p.campaignId,c.id)).innerJoin(a,eq(p.slotKey,a.key)).where(and(eq(p.slotKey,slotKey),isNull(p.removedAt),isNull(c.deletedAt),isNull(c.purgedAt),target,eq(c.state,"active"),eq(a.active,true),sql`${p.startsAt}>now()`)).orderBy(asc(p.startsAt)).limit(1);return {placement:null,asOf:new Date(),nextChangeAt:next?.startsAt||null};}
 const slides=await db.select({id:schema.adPlacementSlides.id,desktopId:schema.adPlacementSlides.desktopId,mobileId:schema.adPlacementSlides.mobileId,alt:schema.adPlacementSlides.alt,url:schema.adPlacementSlides.url,newTab:schema.adPlacementSlides.newTab,desktopAnimated:sql<boolean>`(select frames>1 from ad_creatives where id=${schema.adPlacementSlides.desktopId})`,mobileAnimated:sql<boolean>`coalesce((select frames>1 from ad_creatives where id=${schema.adPlacementSlides.mobileId}),false)`}).from(schema.adPlacementSlides).where(and(eq(schema.adPlacementSlides.placementId,placement.id),isNull(schema.adPlacementSlides.removedAt))).orderBy(asc(schema.adPlacementSlides.position));
 const page=req?await adReportingPage(req,slotKey).catch(()=>undefined):undefined;
 return {asOf:new Date(),nextChangeAt:placement.endsAt,placement:{id:placement.id,slotKey,endsAt:placement.endsAt,rotationSeconds:placement.rotationSeconds,desktopSize:slot.desktopSize,mobileSize:slot.mobileSize,slides:slides.map(s=>({...s,trackingToken:req?adTrackingToken(req,placement.id,s.id,page):undefined,desktopUrl:`/api/v1/ads/creatives/${s.desktopId}`,mobileUrl:s.mobileId?`/api/v1/ads/creatives/${s.mobileId}`:null}))}};
}

export const AvailabilityQuery=z.object({topicScope:z.enum(['all','selected']).default('all'),topicSlugs:z.string().max(8000).default(''),subtopicPaths:z.string().max(16000).default(''),slotKey:z.string().max(80),startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}),excludeCampaign:z.uuid().optional()}).refine(v=>new Date(v.endsAt)>new Date(v.startsAt),{message:"End time must be after start time."});
export async function advertisingAvailability(input:z.infer<typeof AvailabilityQuery>){
 if(!adSlot(input.slotKey))throw bad("Choose a valid slot.","slotKey");
 const p=schema.adPlacements,c=schema.adCampaigns,taxonomy=await taxonomySnapshot(),target=canonicalAdTargets(taxonomy,{topicScope:input.topicScope,topicSlugs:input.topicSlugs.split(',').filter(Boolean),subtopicPaths:input.subtopicPaths.split(',').filter(Boolean)},true);
 if(!isContextualAdSlot(input.slotKey)&&target.topicScope!=='all')throw bad('Selected topics are available for topic and publication placements.');
 const bookings=await db.select({id:p.id,campaignId:p.campaignId,slotKey:p.slotKey,startsAt:p.startsAt,endsAt:p.endsAt,number:c.number,name:c.name,state:c.state,topicScope:p.topicScope,topicSlugs:p.topicSlugs,subtopicPaths:p.subtopicPaths}).from(p).innerJoin(c,eq(p.campaignId,c.id)).where(and(eq(p.slotKey,input.slotKey),isNull(p.removedAt),campaignReservesWindows(),input.excludeCampaign?ne(c.id,input.excludeCampaign):undefined,sql`${p.startsAt}<${new Date(input.endsAt)}`,sql`${p.endsAt}>${new Date(input.startsAt)}`)).orderBy(asc(p.startsAt)).limit(1001);
 return {bookings:bookings.slice(0,1000).filter(p=>targetSpacesOverlap(taxonomy,target,p)).map(p=>({...p,...canonicalAdTargets(taxonomy,p),targetSummary:targetSummary(taxonomy,p)})),truncated:bookings.length>1000};
}

function targetSummary(t:Awaited<ReturnType<typeof taxonomySnapshot>>,value:Parameters<typeof canonicalAdTargets>[1]){const v=canonicalAdTargets(t,value);if(v.topicScope==='all')return 'All topics';return [...v.topicSlugs.map(s=>(t.resolve('/topics/'+s)?.name||s)+' (all)'),...v.subtopicPaths.map(s=>{const node=t.resolve('/topics/'+s);return(t.canonical(node?.parentId||null)?.name||s.split('/')[0])+' / '+(node?.name||s.split('/')[1]);})].join(', ');}

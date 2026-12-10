import {canReadSummary,monthlyReadPeriod,readSummaryMessage} from './read-summaries';
import {assertWorkspaceAccess} from './workspace-access';
import {templateFields,renderEmailTemplate,type EmailTemplateContext} from './email-templates';
import {randomUUID} from "node:crypto";
import {and,asc,desc,eq,inArray,isNull,lte,or,sql,type SQL} from "drizzle-orm";
import {z} from "zod";
import {db,schema} from "@/db/client";
import {accessFor} from "./access";
import {accountIsAvailable} from "./account-state";
import {audit} from "./audit";
import {bad,conflict,notFound} from "./http";
import {lockRoleManagement} from "./role-management";
import {ROLES,type Permission,type Role} from "./permissions";
import {legacyPlatformPermissions} from "./platform-permissions";
import type {AuthUser} from "./session";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader=Pick<typeof db,"select"|"execute">;
export const NOTIFICATION_CATEGORIES=["submissions","reviews","coauthors","editorial","featured","globe","campaigns","inbox","readership","account"] as const;
export const OPTIONAL_CATEGORIES=NOTIFICATION_CATEGORIES.filter(c=>c!=="account");
type Category=typeof NOTIFICATION_CATEGORIES[number];
type Audience={id:string;email:string;permissions:Set<Permission>};
export const PreferenceInput=z.object({version:z.number().int().positive(),email:z.object({submissions:z.boolean(),reviews:z.boolean(),coauthors:z.boolean(),editorial:z.boolean(),featured:z.boolean(),globe:z.boolean(),campaigns:z.boolean(),inbox:z.boolean(),readership:z.boolean().optional()}).strict(),dailyDigest:z.boolean()}).strict();
const DIGEST_PERMISSIONS=["applications.decide","articles.decide","reports.decide","research.screen","research.final_decide","gallery.decide"] as const;
const canDigest=(permissions:Set<Permission>)=>DIGEST_PERMISSIONS.some(p=>permissions.has(p));
const defaults=()=>Object.fromEntries(OPTIONAL_CATEGORIES.map(c=>[c,c!=="readership"]));
export async function preferences(userId:string,tx:Reader=db){
 const [row]=await tx.select().from(schema.notificationPreferences).where(eq(schema.notificationPreferences.userId,userId));
 const user=await audience(userId,tx);
 return {canDigest:!!user&&canDigest(user.permissions),canReadSummary:!!user&&canReadSummary(user.permissions),email:{...defaults(),...row?.email},dailyDigest:row?.dailyDigest??false,version:row?.version??1,updatedAt:row?.updatedAt??null,mandatory:["account","security"]};
}
/** Permission and assignment revocations apply to notification previews as well as destination pages. */
export function visibleNotifications(u:Audience):SQL{
 const n=schema.notifications,permissions=[...u.permissions];
 return and(eq(n.userId,u.id),canReadSummary(u.permissions)?undefined:sql`${n.category} <> 'readership'`,u.permissions.has("ads.manage")&&u.permissions.has("ads.view")?undefined:sql`${n.category} <> 'campaigns'`,or(isNull(n.requiresPermission),permissions.length?inArray(n.requiresPermission,permissions):sql`false`),sql`(${n.reviewId} is null or exists (
  select 1 from review_assignments ra join submissions s on s.id=ra.submission_id join submission_versions sv on sv.submission_id=s.id and sv.version=ra.version
  where ra.id=${n.reviewId} and ra.reviewer_id=${u.id} and ra.status in ('invited','accepted','submitted') and s.status not in ('deleted','removed_ban')
   and (ra.status <> 'invited' or ra.created_at > now()-interval '5 days') and s.author_id <> ${u.id}
   and not exists(select 1 from jsonb_array_elements(coalesce(s.details->'coauthors','[]'::jsonb)) c where (c->>'userId'=${u.id} or lower(c->>'email')=lower(${u.email})))
   and not exists(select 1 from jsonb_array_elements(coalesce(sv.metadata->'details'->'coauthors','[]'::jsonb)) c where (c->>'userId'=${u.id} or lower(c->>'email')=lower(${u.email})))
 ))`)!;
}
async function audience(userId:string,tx:Reader=db){
 const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,userId));if(!user||!accountIsAvailable(user))return null;
 const rows=await tx.select({role:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,userId));
 const access=await accessFor(user.id,["reader",...rows.map(r=>r.role)] as Role[],tx);return {...user,permissions:access.permissions,mfaRequired:access.mfaRequired};
}
export type Notice={userId:string;kind:string;category:Category;title:string;body:string;href:string;dedupeKey?:string;permission?:Permission;reviewId?:string;email?:boolean;urgent?:boolean;template?:EmailTemplateContext};
export async function notify(tx:Tx,input:Notice){
 if(!/^\/(portal|admin)(\/|\?|$)/.test(input.href)||/[\\\r\n]/.test(input.href)||input.href.length>500)throw bad("Invalid notification destination.");
 const user=await audience(input.userId,tx);if(!user||input.permission&&!user.permissions.has(input.permission)||input.category==="campaigns"&&(!user.permissions.has("ads.manage")||!user.permissions.has("ads.view")))return null;
 const pref=await preferences(user.id,tx),email=input.email!==false&&(input.category==="account"||pref.email[input.category]!==false),daily=email&&input.category==="editorial"&&canDigest(user.permissions)&&!input.urgent&&pref.dailyDigest;
 const [row]=await tx.insert(schema.notifications).values({...input.template?templateFields({...input.template,variables:{actionUrl:site()+input.href,...input.template.variables}}):{},userId:user.id,kind:input.kind,category:input.category,title:input.title.slice(0,220),body:input.body.slice(0,5000),href:input.href,dedupeKey:input.dedupeKey||randomUUID(),requiresPermission:input.permission,reviewId:input.reviewId,emailState:!email?"none":daily?"pending":"queued"}).onConflictDoNothing().returning();
 if(!row)return null;
 if(email&&!daily)await tx.insert(schema.emailOutbox).values({to:user.email,recipientId:user.id,notificationIds:[row.id],kind:input.kind,subject:row.title,body:noticeText(row)});
 return row;
}
const site=()=> (process.env.SITE_URL||"https://www.forumstrategic.com").replace(/\/$/,"");
function noticeText(n:typeof schema.notifications.$inferSelect){return `${n.title}\n\n${n.body}\n\n${site()}${n.href}\n\nManage optional emails: ${site()}/portal/notifications/preferences`;}
export async function notifyStaff(tx:Tx,permission:Permission,input:Omit<Notice,"userId"|"permission">){
 const legacy=ROLES.filter(r=>legacyPlatformPermissions([r]).includes(permission as never));
 const candidates=await tx.select({id:schema.users.id}).from(schema.users).where(sql`exists(select 1 from platform_role_grants g join platform_roles r on r.id=g.role_id where g.user_id=${schema.users.id} and ${permission}=any(r.permissions)) or exists(select 1 from user_roles ur where ur.user_id=${schema.users.id} and ${JSON.stringify(legacy)}::jsonb ? ur.role::text)`);
 for(const user of candidates)await notify(tx,{...input,userId:user.id,permission});
}
export async function notificationList(u:AuthUser,params:URLSearchParams,executor:Pick<typeof db,"select">=db){
 assertWorkspaceAccess(u);
 const category=params.get("category")||"all",unread=params.get("state")==="unread";if(category!=="all"&&!NOTIFICATION_CATEGORIES.includes(category as Category))throw bad("Choose a valid notification category.");
 // Someone in the contributor portal sees contributor notices only; staff notices stay in the admin panel.
 const n=schema.notifications,surface=params.get("surface"),visible=and(visibleNotifications(u),surface==="portal"?sql`${n.href} like '/portal%'`:undefined),where=and(visible,...(category!=="all"?[eq(n.category,category)]:[]),...(unread?[isNull(n.readAt)]:[]));
 const [{total}]=await executor.select({total:sql<number>`count(*)::int`}).from(n).where(where);
 const [{unreadCount}]=await executor.select({unreadCount:sql<number>`count(*)::int`}).from(n).where(and(visible,isNull(n.readAt)));
 const pageSize=params.get("compact")==="true"?5:25,pageCount=Math.max(1,Math.ceil(total/pageSize)),page=Math.min(pageCount,Math.max(1,Number(params.get("page"))||1));
 const items=await executor.select({id:n.id,kind:n.kind,category:n.category,title:n.title,body:n.body,href:n.href,readAt:n.readAt,createdAt:n.createdAt}).from(n).where(where).orderBy(desc(n.createdAt),desc(n.id)).limit(pageSize).offset((Math.floor(page)-1)*pageSize);
 return {items,total,unread:unreadCount,page:Math.floor(page),pageCount,asOf:new Date().toISOString()};
}
export const ReadInput=z.discriminatedUnion("action",[z.object({action:z.literal("read"),ids:z.array(z.uuid()).min(1).max(100),read:z.boolean()}),z.object({action:z.literal("read_all"),before:z.iso.datetime({offset:true})})]);
export async function changeRead(req:Request,actor:AuthUser,input:z.infer<typeof ReadInput>){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,"account.self");assertWorkspaceAccess(u);const n=schema.notifications,visible=visibleNotifications(u);
 const bound=input.action==="read_all"?new Date(Math.min(Date.now(),new Date(input.before).getTime())):null;
 const where=and(visible,input.action==="read"?inArray(n.id,input.ids):lte(n.createdAt,bound!));
 if(input.action==="read"){const rows=await tx.select({id:n.id}).from(n).where(where);if(rows.length!==new Set(input.ids).size)throw notFound("A notification is no longer available.");}
 const rows=await tx.update(n).set({readAt:input.action==="read"&&!input.read?null:new Date()}).where(where).returning({id:n.id});
 return {changed:rows.length};
});}
export async function savePreferences(req:Request,actor:AuthUser,input:z.infer<typeof PreferenceInput>){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,"account.self");assertWorkspaceAccess(u);
 if(input.dailyDigest&&!canDigest(u.permissions))throw bad("Daily digests are available to editorial decision-makers.","dailyDigest");
 await tx.insert(schema.notificationPreferences).values({userId:u.id}).onConflictDoNothing();
 const [row]=await tx.select().from(schema.notificationPreferences).where(eq(schema.notificationPreferences.userId,u.id)).for("update");
 if(row.version!==input.version)throw conflict("Your preferences changed in another tab. Reload before saving.");
 const email={...row.email,...input.email},enabled=email.readership===true,wasEnabled=row.email.readership===true;
 if(enabled&&!wasEnabled&&!canReadSummary(u.permissions))throw bad("Monthly reads summaries are available to contributors who can view their readership.","readership");
 const readSummaryEnabledAt=enabled?(wasEnabled?row.readSummaryEnabledAt:new Date()):null;
 await tx.update(schema.notificationPreferences).set({email,dailyDigest:input.dailyDigest,readSummaryEnabledAt,readSummaryProcessedMonth:enabled?row.readSummaryProcessedMonth:null,version:row.version+1,updatedAt:new Date()}).where(eq(schema.notificationPreferences.userId,u.id));
 await audit(req,u,"notifications.preferences_changed",{type:"user",id:u.id},{email:row.email,dailyDigest:row.dailyDigest},{email,dailyDigest:input.dailyDigest},tx);
 return preferences(u.id,tx);
});}
/** Rebuild optional mail immediately before delivery using current permissions and preferences. */
export async function resolveNotificationEmail(userId:string,ids:string[],tx:Reader=db){
 const u=await audience(userId,tx);if(!u)return null;const pref=await preferences(userId,tx);
 const rows=(await tx.select().from(schema.notifications).where(and(visibleNotifications(u),inArray(schema.notifications.id,ids))).orderBy(asc(schema.notifications.createdAt))).filter(n=>n.category==="account"||pref.email[n.category]!==false);
 if(!rows.length)return null;
 if(rows.some(n=>n.kind==='monthly_reads_summary')){
  if(rows.length!==1||!canReadSummary(u.permissions)||!u.emailVerifiedAt||u.mfaRequired&&!u.mfaEnabled)return null;
  const [stored]=await tx.select().from(schema.notificationPreferences).where(eq(schema.notificationPreferences.userId,u.id));
  const month=rows[0].templateVariables?.month;
  if(!stored?.readSummaryEnabledAt||stored.readSummaryEnabledAt>rows[0].createdAt||!month)return null;
  const summary=await readSummaryMessage(tx,u.id,month);if(!summary)return null;
  return {to:u.email,...await renderEmailTemplate('monthly_reads_summary',summary.title,summary.body+'\n\n'+site()+'/portal\n\nManage optional emails: '+site()+'/portal/notifications/preferences',{},tx)};
 }
 const current={to:u.email,subject:rows.length===1?rows[0].title:`PSF daily digest · ${rows.length} updates`,body:rows.length===1?noticeText(rows[0]):rows.slice(0,100).map(n=>`${n.title}\n${n.body.slice(0,600)}${n.body.length>600?"…":""}\n${site()}${n.href}`).join("\n\n— — —\n\n")+`\n\n${rows.length>100?`${rows.length-100} further updates are in Notifications.\n`:""}View all updates: ${site()}/admin/notifications\nManage optional emails: ${site()}/admin/notifications/preferences`};
 const key=rows.length===1?rows[0].templateKey:'admin_digest',variables=rows.length===1?rows[0].templateVariables:{date:new Date().toLocaleDateString('en-GB',{timeZone:'Asia/Karachi'}),n:String(rows.length),actionUrl:site()+'/admin/notifications'};
 return {...current,...await renderEmailTemplate(key,current.subject,current.body,variables,tx)};
}
/** One atomic queue per notification. 08:00 PKT is 03:00 UTC, including restarts after the boundary. */
export async function queueNotificationDigests(now=new Date()){
 const boundary=new Date(Math.floor((now.getTime()-3*3600000)/86400000)*86400000+3*3600000);let queued=0;
 await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-notification-digests'))`);
  const n=schema.notifications;
  const rows=await tx.select().from(n).where(and(eq(n.emailState,"pending"),lte(n.createdAt,boundary))).orderBy(asc(n.createdAt)).limit(1000).for("update");
  const grouped=new Map<string,string[]>();for(const row of rows)grouped.set(row.userId,[...(grouped.get(row.userId)||[]),row.id]);
  for(const [userId,ids] of grouped){
   const mail=await resolveNotificationEmail(userId,ids,tx);
   if(mail){await tx.insert(schema.emailOutbox).values({...mail,recipientId:userId,notificationIds:ids,kind:"notification_digest"});queued++;}
   await tx.update(n).set({emailState:mail?"queued":"none"}).where(inArray(n.id,ids));
  }
 });return {queued};
}
/** Daily, idempotent attention reminders for existing editorial management tools. */
export async function queueEditorialReminders(now=new Date()){
 const day=new Date(now.getTime()+5*3600000).toISOString().slice(0,10);let queued=0;
 await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  const featured=await tx.select().from(schema.featuredPlacements).where(and(eq(schema.featuredPlacements.state,"holding"),isNull(schema.featuredPlacements.endedAt)));
  for(const f of featured){await notifyStaff(tx,"featured.manage",{kind:"featured_attention",category:"featured",title:"Featured placement needs attention",body:`The ${f.slotKey} placement is holding an expired item. Replace it or set a new end date.`,href:"/admin/featured",dedupeKey:`featured:${f.id}:${day}`,email:false});queued++;}
  const statuses=await tx.select().from(schema.globeStatusEntries).where(and(isNull(schema.globeStatusEntries.endedAt),lte(schema.globeStatusEntries.reviewBy,now)));
  for(const s of statuses){await notifyStaff(tx,"globe.manage",{kind:"globe_attention",category:"globe",title:"Review the Global Watch status layer",body:`The status entry for ${s.countryId}${s.regionName?" — "+s.regionName:""} has passed its review date. Check its sources and update or end it.`,href:"/admin/global-watch",dedupeKey:`globe:${s.id}:${day}`,email:false});queued++;}
 });return {checked:queued};
}

/** Opted-in contributors only; first Monday08:00PKT, restart catch-up within this month. */
export async function queueMonthlyReadSummaries(now=new Date()){
 const period=monthlyReadPeriod(now);if(!period||now<period.due)return {queued:0,processed:0,due:false};let queued=0,processed=0;
 await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-monthly-read-summaries'))`);
  const p=schema.notificationPreferences;const rows=await tx.select().from(p).where(and(sql`${p.email}->>'readership'='true'`,lte(p.readSummaryEnabledAt,period.due),sql`${p.readSummaryProcessedMonth} is distinct from ${period.queueMonth}::date`)).orderBy(asc(p.userId)).limit(100).for('update');
  for(const pref of rows){
   const user=await audience(pref.userId,tx);
   if(user&&user.emailVerifiedAt&&canReadSummary(user.permissions)&&(!user.mfaRequired||user.mfaEnabled)){
    const summary=await readSummaryMessage(tx,user.id,period.month,now);
    if(summary){const notice=await notify(tx,{userId:user.id,kind:'monthly_reads_summary',category:'readership',permission:'submission.own',title:summary.title,body:summary.body,href:'/portal',dedupeKey:'read-summary:'+period.month,template:{key:'monthly_reads_summary',variables:{month:period.month}}});if(notice)queued++;}
   }
   // Progress past unavailable accounts without starving the bounded next batch.
   await tx.update(p).set({readSummaryProcessedMonth:period.queueMonth}).where(eq(p.userId,pref.userId));processed++;
  }
 });return {queued,processed,due:true};
}

import {randomUUID} from 'node:crypto';
import {and,eq,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {getUser,type AuthUser} from './session';
import {signValue,safeEqual} from './crypto';
import {limit} from './rate-limit';
import {analyticsContent,type AnalyticsContent} from './analytics-content';
import {geographyForIp} from './geoip';
import {analyticsBinding,analyticsConsented,analyticsIp,attribution,browserDimensions,clearVisitorCookie,dailyVisitor,measurementExcluded,safeSearchTerm,visitorCookie} from './analytics-privacy';

export const PageViewInput=z.object({
 viewId:z.uuid(),path:z.string().max(300),referrer:z.string().max(2000).default(''),screenWidth:z.number().int().min(0).max(10000).default(0),
 utmSource:z.string().max(100).default(''),utmMedium:z.string().max(100).default(''),utmCampaign:z.string().max(100).default(''),
}).strict();
const eventKinds=['engagement','read','share_click','pdf_download','video_play','globe_point_click','globe_filter','ticker_click','search','form_submit'] as const;
const Event=z.object({id:z.uuid(),kind:z.enum(eventKinds),duration:z.number().int().min(0).max(7200).default(0),scrollDepth:z.union([z.literal(0),z.literal(25),z.literal(50),z.literal(75),z.literal(100)]).default(0),value:z.string().max(120).default(''),targetPath:z.string().max(300).optional(),resultCount:z.number().int().min(0).max(10000000).optional()}).strict();
export const ReaderEvents=z.object({token:z.string().max(1000),events:z.array(Event).min(1).max(10)}).strict();
export const ReaderRead=z.object({token:z.string().max(1000),duration:z.number().int().min(0).max(7200),scrollDepth:z.union([z.literal(0),z.literal(25),z.literal(50),z.literal(75),z.literal(100)])}).strict();
type Context=AnalyticsContent&ReturnType<typeof browserDimensions>&Awaited<ReturnType<typeof geographyForIp>>&ReturnType<typeof attribution>&{screen:string;returning:boolean};
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const ViewToken=z.object({v:z.literal(1),id:z.uuid(),binding:z.string().length(32),expires:z.number().int()}).strict();
const tokenFor=(id:string,binding:string,expires:Date)=>{const payload=Buffer.from(JSON.stringify({v:1,id,binding,expires:expires.getTime()})).toString('base64url');return payload+'.'+signValue('analytics-view',payload);};
function parseToken(req:Request,token:string){
 const [raw,sig,...extra]=token.split('.');if(extra.length||!raw||!sig||!safeEqual(signValue('analytics-view',raw),sig))return null;
 try{const v=ViewToken.parse(JSON.parse(Buffer.from(raw,'base64url').toString()));return v.binding===analyticsBinding(req)&&v.expires>Date.now()?v:null;}catch{return null;}
}
const sessionKey=(req:Request)=>signValue('analytics-session',analyticsBinding(req));
const staff=(actor:AuthUser|null)=>!!actor&&(actor.roles.some(r=>['admin','super_admin','editor','moderator'].includes(r))||actor.permissions.has('dashboard.view')||actor.permissions.has('analytics.view')||actor.platformRoles.some(r=>r.rank>=2));
async function identity(req:Request){if(!await analyticsConsented(req)||await measurementExcluded(req))return null;const actor=await getUser(req);return staff(actor)?null:{actor,ip:analyticsIp(req)!};}
const screenBucket=(width:number)=>!width?'Unknown':width<480?'<480':width<768?'480–767':width<1024?'768–1023':width<1440?'1024–1439':'1440+';
function eventRow(req:Request,context:Context,view:{id:string;sessionId:string},kind:string,at=new Date()){
 return {...context,id:randomUUID(),at,kind,pageViewId:view.id,sessionId:view.sessionId,visitorHash:dailyVisitor(req,at),ip:analyticsIp(req)};
}
async function session(req:Request,tx:Tx){
 const key=sessionKey(req),now=new Date(),candidateId=randomUUID();
 const result=await tx.execute<{id:string;started_at:Date}>(sql`insert into analytics_sessions(key,id,started_at,last_at,expires_at) values(${key},${candidateId}::uuid,${now},${now},${new Date(now.getTime()+1800000)}) on conflict(key) do update set id=case when analytics_sessions.expires_at<=${now} then excluded.id else analytics_sessions.id end,started_at=case when analytics_sessions.expires_at<=${now} then excluded.started_at else analytics_sessions.started_at end,last_at=excluded.last_at,expires_at=excluded.expires_at returning id,started_at`);
 return {isNew:result.rows[0].id===candidateId,id:result.rows[0].id,startedAt:new Date(result.rows[0].started_at)};
}
/** Both document middleware and the browser use the same navigation UUID. */
export async function openReaderView(req:Request,input:z.infer<typeof PageViewInput>){
 const eligible=await identity(req);if(!eligible)return {token:null,cookie:await analyticsConsented(req)?null:clearVisitorCookie()};
 await limit('analytics:view:'+analyticsBinding(req),120,60);
 const content=await analyticsContent(input.path,eligible.actor);if(!content)return {token:null,cookie:null};
 const geographic=await geographyForIp(eligible.ip),visitor=await visitorCookie(req),binding=analyticsBinding(req);
 return db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${binding},0))`);
  await tx.execute(sql`select pg_advisory_xact_lock_shared(hashtext('psf-consent-policy'))`);if(!await analyticsConsented(req,tx))return {token:null,cookie:clearVisitorCookie()};
  const [prior]=await tx.select().from(schema.analyticsViews).where(eq(schema.analyticsViews.id,input.viewId));
  if(prior){
   if(prior.path!==input.path||prior.binding!==binding||prior.expiresAt<=new Date())return {token:null,cookie:null,reset:true};
   const [active]=await tx.select({id:schema.analyticsSessions.id}).from(schema.analyticsSessions).where(and(eq(schema.analyticsSessions.key,sessionKey(req)),eq(schema.analyticsSessions.id,prior.sessionId),sql`${schema.analyticsSessions.expiresAt}>now()`));
   if(!active)return {token:null,cookie:null,reset:true};
   if(input.screenWidth&&(prior.context as Context).screen==='Unknown'){
    const screen=screenBucket(input.screenWidth);await tx.update(schema.analyticsViews).set({context:{...prior.context,screen}}).where(eq(schema.analyticsViews.id,prior.id));
    await tx.update(schema.analyticsEvents).set({screen}).where(eq(schema.analyticsEvents.pageViewId,prior.id));
   }
   return {token:tokenFor(prior.id,binding,prior.expiresAt),cookie:visitor.cookie};
  }
  const current=await analyticsContent(input.path,eligible.actor,tx);if(!current)return {token:null,cookie:null};
  const at=new Date(),sessionRecord=await session(req,tx),expires=new Date(at.getTime()+7200000);
  const context:Context={...current,...geographic,...browserDimensions(req),...attribution(input.referrer,input.utmSource,input.utmMedium,input.utmCampaign),screen:screenBucket(input.screenWidth),returning:visitor.issued<sessionRecord.startedAt.getTime()-60000};
  const view={id:input.viewId,sessionId:sessionRecord.id};
  await tx.insert(schema.analyticsViews).values({...view,binding,path:input.path,context,startedAt:at,expiresAt:expires});
  await tx.insert(schema.analyticsEvents).values({...eventRow(req,context,view,'page_view',at),id:view.id,sessionStart:sessionRecord.isNew});
  return {token:tokenFor(view.id,binding,expires),cookie:visitor.cookie};
 });
}
function eventValue(context:Context,event:z.infer<typeof Event>){
 const value=event.value;
 if(event.kind==='share_click')return new Set(['copy','x','facebook','linkedin','whatsapp','email','native','telegram']).has(value)?value:null;
 if(event.kind==='pdf_download')return context.itemId&&['research','report','article'].includes(context.itemKind||'')?'pdf':null;
 if(event.kind==='video_play')return /^[A-Za-z0-9_-]{11}$/.test(value)?value:null;
 if(event.kind==='globe_point_click')return ['/', '/global-watch'].includes(context.path)&&/^[A-Z]{2}$/.test(value)?value:null;
 if(event.kind==='globe_filter')return ['/', '/global-watch'].includes(context.path)&&/^(region|country|type|range):[a-zA-Z0-9_-]{1,60}$/.test(value)?value:null;
 if(event.kind==='ticker_click')return ['/', '/newsroom'].includes(context.path)&&/^[a-z0-9-]{1,100}$/.test(value)?value:null;
 if(event.kind==='search')return context.path==='/search'?safeSearchTerm(value):null;
 if(event.kind==='form_submit')return new Set(['/contact','/corrections','/advertise','/copyright']).has(context.path)?context.path.slice(1):null;
 return '';
}
export async function trackReaderEvents(req:Request,input:z.infer<typeof ReaderEvents>){
 const eligible=await identity(req);if(!eligible)return {received:true};
 const token=parseToken(req,input.token);if(!token)return {received:true,reset:true};
 await limit('analytics:event:'+analyticsBinding(req),180,60);
 return db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${token.binding},0))`);
  await tx.execute(sql`select pg_advisory_xact_lock_shared(hashtext('psf-consent-policy'))`);if(!await analyticsConsented(req,tx))return {received:true};
  const [view]=await tx.select().from(schema.analyticsViews).where(and(eq(schema.analyticsViews.id,token.id),eq(schema.analyticsViews.binding,token.binding))).for('update');
  if(!view||view.expiresAt<=new Date())return {received:true,reset:true};
  if(!await analyticsContent(view.path,eligible.actor,tx))return {received:true};
  const [active]=await tx.select({id:schema.analyticsSessions.id}).from(schema.analyticsSessions).where(and(eq(schema.analyticsSessions.key,sessionKey(req)),eq(schema.analyticsSessions.id,view.sessionId),sql`${schema.analyticsSessions.expiresAt}>now()`));
  if(!active)return {received:true,reset:true};
  const context=view.context as Context,at=new Date();let duration=view.duration,scroll=view.scrollDepth;
  for(const event of input.events){
   const eventContext=event.kind==='pdf_download'&&event.targetPath?{...context,...await analyticsContent(event.targetPath,eligible.actor,tx)}:context;if(event.targetPath&&eventContext.path!==event.targetPath)continue;const value=eventValue(eventContext,event);if(value===null)continue;
   const candidate=Math.min(event.duration,Math.max(0,Math.floor((at.getTime()-view.startedAt.getTime())/1000)));
   duration=Math.max(duration,candidate);scroll=Math.max(scroll,event.scrollDepth);
   if(event.kind==='engagement'||event.kind==='read'){
    if(!context.itemId||duration<10&&scroll<25)continue;
    const key=signValue('read-24h',eligible.ip+'\n'+context.itemKind+'\n'+context.itemId);
    const inserted=await tx.execute(sql`insert into analytics_read_locks(key,expires_at) values(${key},${new Date(at.getTime()+86400000)}) on conflict(key) do update set expires_at=excluded.expires_at where analytics_read_locks.expires_at<=${at} returning key`);
    if(!inserted.rowCount)continue;
    await tx.insert(schema.analyticsEvents).values({...eventRow(req,context,view,'read',at),duration,scrollDepth:scroll});
    await tx.execute(sql`insert into item_read_counts(item_id,item_kind,reads,updated_at) values(${context.itemId}::uuid,${context.itemKind},1,${at}) on conflict(item_id,item_kind) do update set reads=item_read_counts.reads+1,updated_at=excluded.updated_at`);
   }else{
    const key='reader:'+view.id+':'+signValue('reader-event',event.id),accepted=await tx.insert(schema.analyticsReceipts).values({key,expiresAt:view.expiresAt}).onConflictDoNothing().returning({key:schema.analyticsReceipts.key});if(!accepted.length)continue;
    await tx.insert(schema.analyticsEvents).values({...eventRow(req,eventContext,view,event.kind,at),value,resultCount:event.kind==='search'?event.resultCount??null:null});
   }
  }
  await tx.update(schema.analyticsViews).set({duration,scrollDepth:scroll,updatedAt:at,expiresAt:new Date(at.getTime()+7200000)}).where(eq(schema.analyticsViews.id,view.id));
  await tx.update(schema.analyticsEvents).set({duration,scrollDepth:scroll}).where(and(eq(schema.analyticsEvents.pageViewId,view.id),sql`${schema.analyticsEvents.kind} in ('page_view','read')`));
  await tx.update(schema.analyticsSessions).set({lastAt:at,expiresAt:new Date(at.getTime()+1800000)}).where(and(eq(schema.analyticsSessions.key,sessionKey(req)),eq(schema.analyticsSessions.id,view.sessionId)));
  return {received:true,token:tokenFor(view.id,token.binding,new Date(at.getTime()+7200000))};
 });
}

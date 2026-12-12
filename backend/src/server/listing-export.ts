import {inboxLocationLabel} from '../../../shared/inbox-context';
import {mediaLibrary} from './media-library';
import {LIST_EXPORT_ROW_LIMIT,TablePageSize} from './list-controls';
import {z} from 'zod';
import {TABLE_MODULES,tableConfig} from '../../../shared/workspace-tables';
import {requireUser,type AuthUser} from './session';
import {bad,forbidden,conflict} from './http';
import {limit} from './rate-limit';
import {freshAdmin} from './admin-overview';
import {audit} from './audit';
import {pageList} from './page-content';
import {videoAdmin} from './videos';
import {managedContent} from './content-management';
import {applicationList} from './application-review';
import {userDirectory} from './user-listing';
import {roleDirectory} from './role-listing';
import {CardQuery,listCards} from './id-cards';
import {newsroomAdminList} from './newsroom-management';
import {tagsAdmin} from './tag-management';
import {InboxQuery,listInbox} from './inbox';
import {CampaignQuery,listCampaigns} from './ads';
export const ListingExport=z.object({module:z.enum(['media','pages','videos','articles','reports','research','users','applications','roles','newsroom','cards','tags','campaigns','inbox']),query:z.string().max(8000),scope:z.enum(['all','selected']),selected:z.array(z.string().min(1).max(80)).max(100).default([])}).strict().refine(v=>v.scope==='selected'?v.selected.length>0:v.selected.length===0,{message:'Choose records for a selected export, or use all matching records.',path:['selected']});
type Row=Record<string,unknown>;
type Prepared={key:string;values:Record<string,unknown>};
const stamp=(v:unknown)=>{if(!v)return '';const d=new Date(v as string);return isNaN(+d)?'':new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'}).format(d)+' PKT';};
const text=(v:unknown)=>typeof v==='string'?v:'';
const array=(v:unknown)=>Array.isArray(v)?v:[];
function prepare(module:string,r:Row):Prepared{
 const key=(module==='media'?r.source+':':['articles','reports','research'].includes(module)?r.kind+':':'')+(r.id??r.key);
 if(['articles','reports','research'].includes(module))return {key,values:{id:r.code,authors:array(r.authors).map(a=>a.name+' ['+array(a.roles).map(role=>role.name).join(', ')+']').join('; ')||r.author||'Identity restricted',locations:array(r.locations).map(l=>[l.name,l.countryName].filter(Boolean).join(', ')).join('; '),featured:r.featured?'Yes':'No',updated:stamp(r.updatedAt),title:text(r.title)+'\n'+(text(r.author)||'Identity restricted'),type:r.type,topic:[r.areaTopic,r.areaSub].filter(Boolean).join(' / '),status:r.status,submitted:stamp(r.submittedAt),published:stamp(r.publishedAt),reads:r.reads,editor:r.editorName,reviews:r.reviews?JSON.stringify(r.reviews):''}};
 if(module==='media')return {key,values:{name:r.name,type:r.mime,dimensions:r.width&&r.height?r.width+' × '+r.height:'',size:r.bytes,credit:r.credit,uploader:r.uploader,created:stamp(r.createdAt),usage:r.used?'In use':'Unused'}};
 if(module==='pages')return {key,values:{page:r.name,url:r.path,kind:r.policy?'Policy':'Content',status:r.hasDraft?'Draft changes pending':'Published',editor:r.updatedBy,updated:stamp(r.updatedAt)}};
 if(module==='videos')return {key,values:{title:r.title,published:stamp(r.publishedAt),status:[r.hidden?'Hidden':r.available?'Visible':'',!r.available?'Unavailable on YouTube':''].filter(Boolean).join(' · '),featured:r.pinRank,synced:stamp(r.fetchedAt)}};
 if(module==='users')return {key,values:{user:r.name+'\n'+r.email,roles:[...array(r.platformRoles).map(x=>x.name),...array(r.roles).filter(x=>x!=='reader')].join('; '),status:r.displayStatus||r.status,institution:[r.institution,r.designation].filter(Boolean).join(' / '),published:r.published,pending:r.pending,joined:stamp(r.createdAt),active:stamp(r.lastActiveAt),country:r.signupCountry,reviews:r.reviewWorkload?JSON.stringify(r.reviewWorkload):undefined,public:r.isPublic?"Shown":"Hidden",education:[r.programme,r.graduationStatus,r.graduationYear,r.orcid].filter(Boolean).join(" / "),decision:[stamp(r.statusChangedAt),r.statusChangedByName,r.statusReason,r.banRemovedCount?String(r.banRemovedCount)+" items removed":""].filter(Boolean).join(" · ")}};
 if(module==='applications')return {key,values:{applicant:r.name+'\n'+r.email,track:r.track,institution:[r.institution,r.designation].filter(Boolean).join(' / '),expertise:array(r.expertise).join('; '),submitted:stamp(r.submittedAt),attempt:r.attempt,country:r.signupCountry,identity:r.hasId?'Yes':'No',status:r.status}};
 if(module==='cards')return {key,values:{card:r.cardId,designation:r.designation,status:r.active?'Active':'Inactive',scans:r.scanCount,scanned:stamp(r.lastScannedAt),creator:r.createdBy,created:stamp(r.createdAt)}};
 if(module==='roles')return {key,values:{role:r.name,type:r.system?'System':'Custom',users:r.userCount,permissions:array(r.permissions).length,updated:stamp(r.updatedAt)}};
 if(module==='tags')return {key,values:{tag:r.name,usage:r.contentCount,published:r.publishedCount}};
 if(module==='newsroom'){const location=r.location as {name?:string;countryName?:string}|null;return {key,values:{headline:r.headline,status:r.effectiveStatus,published:stamp(r.publishedAt||r.scheduledAt),location:[location?.countryName,location?.name,r.topicSlug].filter(Boolean).join(' / '),labels:[r.pinned?'Pinned':'',r.breakingUntil&&new Date(r.breakingUntil as string)>new Date()?'Breaking':''].filter(Boolean).join('; '),author:r.creatorName,reads:r.reads}};}
 if(module==='campaigns')return {key,values:{campaign:r.number+'\n'+r.name,brand:r.brand,status:r.status,placements:r.placements,window:stamp(r.startsAt)+' – '+stamp(r.endsAt),impressions:r.impressions,clicks:r.clicks,ctr:r.ctr}};
 return {key,values:{from:r.name+'\n'+r.email,source:r.source,subject:r.subject+'\n'+r.code,received:stamp(r.createdAt),status:r.status,assigned:r.assignedName||'Unassigned',ip:r.ip||'Not available or expired',location:inboxLocationLabel(r)}};
}
async function rows(req:Request,user:AuthUser,module:string,p:URLSearchParams,all:boolean):Promise<Row[]>{
 if(['articles','reports','research'].includes(module)){if(!(module==='articles'&&p.get('family')==='editorial'))p.set('family',module);return (await managedContent(user,p,all)).items as unknown as Row[];}
 const request=new Request(new URL('/v1/admin/listing?'+p,req.url),{headers:req.headers});
 if(module==='media')return (await mediaLibrary(request,all)).items;
 if(module==='pages')return (await pageList(request,all)).items;
 if(module==='videos')return (await videoAdmin(req,p,all)).items;
 if(module==='users')return (await userDirectory(request,all)).users;
 if(module==='applications')return (await applicationList(request,all)).items;
 if(module==='roles')return (await roleDirectory(request,all)).items;
 if(module==='cards'){const q=CardQuery.parse(Object.fromEntries(p));if(all)q.pageSize=(LIST_EXPORT_ROW_LIMIT+1);return (await listCards(q)).items as unknown as Row[];}
 if(module==='newsroom')return (await newsroomAdminList(user,p,all)).items as unknown as Row[];
 if(module==='tags')return (await tagsAdmin(p,all)).items;
 if(module==='campaigns'){const q=CampaignQuery.parse(Object.fromEntries(p));if(all)q.pageSize=(LIST_EXPORT_ROW_LIMIT+1);return (await listCampaigns(q)).items;}
 const q=InboxQuery.parse(Object.fromEntries(p));if(all)q.pageSize=(LIST_EXPORT_ROW_LIMIT+1);return (await listInbox(user,q)).items;
}
/** Quoted cells plus formula neutralisation, including leading whitespace and tabs. */
export function listingCsvCell(value:unknown){let s=value==null?'':String(value).replace(/\0/g,'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
export async function exportListing(req:Request,input:z.infer<typeof ListingExport>){
 const def=TABLE_MODULES[input.module],user=await requireUser(req);
 if(![def.permission,...def.alternatePermissions||[]].some(p=>user.permissions.has(p as never)))throw forbidden();
 if(input.module==='campaigns'&&!user.permissions.has('ads.export'))throw forbidden();
 await limit('listing:export:'+user.id,30,3600);
 const query=new URLSearchParams(input.query),params=new URLSearchParams(),allowed=new Set([...def.filters,...def.transientFilters||[],'page','pageSize','columns','view',...['articles','reports','research'].includes(input.module)?['family']:[]]);
 for(const [key,value] of query){if(!allowed.has(key))throw bad('This filter is not supported.');if(!['columns','view','family'].includes(key))params.append(key,value);}
 if(input.module==='articles'&&query.get('family')==='editorial')params.set('family','editorial');
 // Every export uses listing pagination, including role directories that also serve unpaginated pickers.
 params.set('pageSize',String(TablePageSize.parse(params.get('pageSize')??undefined)));
 if(input.scope==='all')params.set('page','1');
 const config=tableConfig(input.module,input.query),columns=def.columns.filter(c=>config.columns.includes(c.key)&&c.key!=='action'&&(!c.permission||user.permissions.has(c.permission as never)));
 let records=(await rows(req,user,input.module,params,input.scope==='all')).map(r=>prepare(input.module,r));
 if(records.length>LIST_EXPORT_ROW_LIMIT)throw bad('More than 5,000 records match. Narrow your filters before exporting.');
 if(input.scope==='selected'){const selected=new Set(input.selected);if(records.filter(r=>selected.has(r.key)).length!==selected.size)throw conflict('The selected page changed. Refresh the listing and select the records again.');records=records.filter(r=>selected.has(r.key));}
 const includeRecordId=!['articles','reports','research'].includes(input.module);
 const header=[...includeRecordId?['Record ID']:[],...columns.map(c=>c.label)];
 const table=records.map(r=>[...includeRecordId?[r.key]:[],...columns.map(c=>r.values[c.key])]);
 const content='\uFEFF'+[header,...table].map(r=>r.map(listingCsvCell).join(',')).join('\r\n')+'\r\n';
 const fresh=await freshAdmin(req,user);await audit(req,fresh,'workspace.list_exported',undefined,undefined,{module:input.module,count:records.length,scope:input.scope,columns:columns.map(c=>c.key)});await freshAdmin(req,fresh);
 return new Response(content,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="psf-${input.module}.csv"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'",'Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'}});
}

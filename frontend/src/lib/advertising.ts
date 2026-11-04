import {adTargetFields} from '../../../shared/ad-targeting';
import type {AdCampaignFields,AdPlacement,AdvertisingOptions} from "@psf/contracts";
export const campaignFields=(c:AdCampaignFields):AdCampaignFields=>({number:c.number,brand:c.brand,name:c.name,notes:c.notes,contactName:c.contactName,contactEmail:c.contactEmail,enquiryId:c.enquiryId,placements:c.placements.map(p=>({...adTargetFields(p),id:p.id,slotKey:p.slotKey,startsAt:p.startsAt,endsAt:p.endsAt,slides:p.slides.map(s=>({id:s.id,desktopId:s.desktopId,mobileId:s.mobileId,alt:s.alt,url:s.url,newTab:s.newTab}))}))});
export const pktInput=(value:string)=>new Date(new Date(value).getTime()+5*3600000).toISOString().slice(0,16);
export const pktDate=(value:string)=>new Date(value+"+05:00").toISOString();
export const adDate=(value:string|null)=>value?new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Karachi"}).format(new Date(value)):"—";
export const overlap=(a:Pick<AdPlacement,"startsAt"|"endsAt">,b:Pick<AdPlacement,"startsAt"|"endsAt">)=>new Date(a.startsAt)<new Date(b.endsAt)&&new Date(b.startsAt)<new Date(a.endsAt);

/** datetime-local controls use minutes; never round a booking's end back into its reserved window. */
export function nextWindowAfter(endsAt:string,durationMs:number){const start=Math.ceil(new Date(endsAt).getTime()/60_000)*60_000;return {start:pktInput(new Date(start).toISOString()),end:pktInput(new Date(start+durationMs).toISOString())};}

export function adTargetSummary(p:Pick<AdPlacement,'topicScope'|'topicSlugs'|'subtopicPaths'>,topics:AdvertisingOptions['topics']=[]){if(p.topicScope!=='selected')return 'All topics';return [...(p.topicSlugs||[]).map(slug=>(topics.find(t=>t.slug===slug)?.name||slug)+' (all)'),...(p.subtopicPaths||[]).map(path=>{const [root,child]=path.split('/'),topic=topics.find(t=>t.slug===root);return (topic?.name||root)+' / '+(topic?.subtopics.find(s=>s.slug===child)?.name||child);})].join(', ')||'No targets selected';}

export const adCampaignStateLabel=(key:string)=>key==='paused'?'Inactive':key[0].toUpperCase()+key.slice(1);

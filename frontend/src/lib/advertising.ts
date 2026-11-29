import {adTargetFields} from '../../../shared/ad-targeting';
import type {AdCampaignFields,AdPlacement,AdvertisingOptions} from "@psf/contracts";
export {adCampaignStateLabel,adCtr,adDay} from '../../../shared/ad-report-presentation';
export const campaignFields=(c:AdCampaignFields):AdCampaignFields=>({number:c.number,brand:c.brand,name:c.name,notes:c.notes,contactName:c.contactName,contactEmail:c.contactEmail,enquiryId:c.enquiryId,impressionGoal:c.impressionGoal,placements:c.placements.map(p=>({...adTargetFields(p),id:p.id,slotKey:p.slotKey,startsAt:p.startsAt,endsAt:p.endsAt,rotationSeconds:p.rotationSeconds,slides:p.slides.map(s=>({id:s.id,desktopId:s.desktopId,mobileId:s.mobileId,alt:s.alt,url:s.url,newTab:s.newTab}))}))});
export const pktInput=(value:string)=>new Date(new Date(value).getTime()+5*3600000).toISOString().slice(0,16);
export const pktDate=(value:string)=>new Date(value+"+05:00").toISOString();
export const adDate=(value:string|null)=>value?new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Karachi"}).format(new Date(value)):"—";

export function adBookedProgress(placements: { startsAt: string; endsAt: string; removed: boolean }[], now: number) {
  const windows = placements.filter(p => !p.removed).map(p => ({ start: Date.parse(p.startsAt), end: Date.parse(p.endsAt) }))
    .filter(w => w.end > w.start).sort((a, b) => a.start - b.start);
  let previousEnd = -Infinity, elapsed = 0, booked = 0;
  for (const window of windows) {
    const start = Math.max(previousEnd, window.start);
    if (window.end > start) {
      booked += window.end - start;
      elapsed += Math.max(0, Math.min(now, window.end) - start);
      previousEnd = window.end;
    }
  }
  return booked ? 100 * elapsed / booked : null;
}

export function adDestination(value: string) {
  if (!/^https:\/\//i.test(value) || /\s|\\/.test(value)) return null;
  try {
    const destination = new URL(value);
    if (destination.protocol === 'https:' && !destination.username && !destination.password) return destination;
  } catch { /* The editor may contain a partially typed URL. */ }
  return null;
}
export const overlap=(a:Pick<AdPlacement,"startsAt"|"endsAt">,b:Pick<AdPlacement,"startsAt"|"endsAt">)=>new Date(a.startsAt)<new Date(b.endsAt)&&new Date(b.startsAt)<new Date(a.endsAt);

/** datetime-local controls use minutes; never round a booking's end back into its reserved window. */
export function nextWindowAfter(endsAt:string,durationMs:number){const start=Math.ceil(new Date(endsAt).getTime()/60_000)*60_000;return {start:pktInput(new Date(start).toISOString()),end:pktInput(new Date(start+durationMs).toISOString())};}

export function adTargetSummary(p:Pick<AdPlacement,'topicScope'|'topicSlugs'|'subtopicPaths'>,topics:AdvertisingOptions['topics']=[]){if(p.topicScope!=='selected')return 'All topics';return [...(p.topicSlugs||[]).map(slug=>(topics.find(t=>t.slug===slug)?.name||slug)+' (all)'),...(p.subtopicPaths||[]).map(path=>{const [root,child]=path.split('/'),topic=topics.find(t=>t.slug===root);return (topic?.name||root)+' / '+(topic?.subtopics.find(s=>s.slug===child)?.name||child);})].join(', ')||'No targets selected';}

import type {AdCampaignFields,AdPlacement} from "@psf/contracts";
export const campaignFields=(c:AdCampaignFields):AdCampaignFields=>({number:c.number,brand:c.brand,name:c.name,notes:c.notes,contactName:c.contactName,contactEmail:c.contactEmail,enquiryId:c.enquiryId,placements:c.placements.map(p=>({id:p.id,slotKey:p.slotKey,startsAt:p.startsAt,endsAt:p.endsAt,slides:p.slides.map(s=>({id:s.id,desktopId:s.desktopId,mobileId:s.mobileId,alt:s.alt,url:s.url,newTab:s.newTab}))}))});
export const pktInput=(value:string)=>new Date(new Date(value).getTime()+5*3600000).toISOString().slice(0,16);
export const pktDate=(value:string)=>new Date(value+"+05:00").toISOString();
export const adDate=(value:string|null)=>value?new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Karachi"}).format(new Date(value)):"—";
export const overlap=(a:Pick<AdPlacement,"startsAt"|"endsAt">,b:Pick<AdPlacement,"startsAt"|"endsAt">)=>new Date(a.startsAt)<new Date(b.endsAt)&&new Date(b.startsAt)<new Date(a.endsAt);

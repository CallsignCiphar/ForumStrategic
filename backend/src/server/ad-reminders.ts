import {sql} from "drizzle-orm";
import {db} from "@/db/client";
import {notifyStaff} from "./notifications";

/** Bell-only, one notice per campaign boundary. Restart catch-up is limited to one day. */
export async function queueAdCampaignNotices(now=new Date()){
 let checked=0;
 await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-ad-booking'))`);
  const rows=(await tx.execute<{id:string;number:string;name:string;start:Date;end:Date}>(sql`
   select c.id,c.number,c.name,min(p.starts_at) as start,max(p.ends_at) as end
   from ad_campaigns c join ad_placements p on p.campaign_id=c.id and p.removed_at is null
   where c.state='active' group by c.id
   having max(p.ends_at)>${new Date(now.getTime()-86400000)}
  `)).rows;
  for(const c of rows){
   const start=new Date(c.start),end=new Date(c.end),remaining=end.getTime()-now.getTime();
   const kind=remaining<=0?"ended":start<=now&&now.getTime()-start.getTime()<86400000?"starting":remaining<=3*86400000&&start<=now?"ending":null;
   if(!kind)continue;
   const when=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(kind==='starting'?start:end);
   await notifyStaff(tx,"ads.manage",{kind:"campaign_"+kind,category:"campaigns",title:kind==='starting'?"Campaign has started":kind==='ending'?"Campaign ends within 3 days":"Campaign has ended",body:`${c.number} · ${c.name}. ${kind==='starting'?'Started':kind==='ended'?'Ended':'Ends'} ${when} PKT. Review the campaign and its booked placements.`,href:"/admin/ads/campaigns/"+c.id,dedupeKey:`ad:${c.id}:${kind}:${(kind==='starting'?start:end).toISOString()}`,email:false});checked++;
  }
 });return {checked};
}

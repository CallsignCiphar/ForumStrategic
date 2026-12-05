import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Gantt, type GanttKind } from "@/components/proto/Gantt";
import { ListFilters } from "@/components/proto/ListFilters";
import { PillTabs } from "@/components/proto/PillTabs";
import { PageHead } from "@/components/workspace/WorkspaceKit";
import { btn } from "@/components/ui";
import { formatDateRange } from "@/lib/format";
import {isContextualAdSlot} from '../../../../../../shared/ad-targeting';
import Link from "next/link";import type {AdCalendar} from "@psf/contracts";import {privateApi,requireWorkspaceUser} from "@/lib/account-server";import {adDate,pktInput} from "@/lib/advertising";
const day=86400000;
export default async function Page({searchParams}:{searchParams:Promise<{date?:string;view?:string;page?:string}>}){
 const user=await requireWorkspaceUser("ads.view");const q=await searchParams,today=pktInput(new Date().toISOString()).slice(0,10),raw=q.date&&/^\d{4}-\d{2}-\d{2}$/.test(q.date)&&Number.isFinite(Date.parse(q.date))&&new Date(q.date).toISOString().slice(0,10)===q.date?q.date:today,view=q.view==="week"?"week":"month",groups=["all","Home","Topics","Publications","Newsroom","Reports","Global Watch"],page=groups.includes(q.page||"")?q.page!:"all",anchor=new Date(raw+"T00:00:00Z");
 const start=view==="month"?new Date(Date.UTC(anchor.getUTCFullYear(),anchor.getUTCMonth(),1)):new Date(anchor.getTime()-((anchor.getUTCDay()+6)%7)*day),end=view==="month"?new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)):new Date(start.getTime()+6*day),from=start.toISOString().slice(0,10),to=end.toISOString().slice(0,10),count=Math.round((end.getTime()-start.getTime())/day)+1,data=await privateApi<AdCalendar>("/admin/ads/calendar?"+new URLSearchParams({from,to,page}));
 const first=new Date(from+"T00:00:00+05:00").getTime(),last=first+count*day,href=(patch:Record<string,string>)=>"/admin/ads/calendar?"+new URLSearchParams({view,page,date:raw,...patch}),shift=(n:number)=>view==="month"?new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+n,1)).toISOString().slice(0,10):new Date(start.getTime()+n*7*day).toISOString().slice(0,10);
 const booked=new Set<string>();
 for(const booking of data.bookings){
  const begins=Math.max(0,Math.floor((Date.parse(booking.startsAt)-first)/day));
  const ends=Math.min(count,Math.ceil((Date.parse(booking.endsAt)-first)/day));
  for(let index=begins;index<ends;index++)booked.add(booking.slotKey+":"+index);
 }
 const utilisation=data.slots.length?Math.round(booked.size/(data.slots.length*count)*100):null;
 const now=Date.now(),dayAt=(i:number)=>new Date(start.getTime()+i*day);
 const rows=data.slots.map(slot=>({key:slot.key,name:slot.name,bars:data.bookings.filter(b=>b.slotKey===slot.key).sort((a,b)=>a.startsAt.localeCompare(b.startsAt)).map(b=>{
  const x=Math.max(0,(Date.parse(b.startsAt)-first)/day),right=Math.min(count,(Date.parse(b.endsAt)-first)/day);
  const kind:GanttKind=b.state!=="active"?"hold":Date.parse(b.startsAt)>now?"scheduled":Date.parse(b.endsAt)<=now?"ended":"live";
  const target=isContextualAdSlot(b.slotKey)?" · "+b.targetSummary:"";
  return {id:b.id,label:b.name,href:"/admin/ads/campaigns/"+b.campaignId,from:x,to:Math.max(x+0.2,right),kind,title:`${b.number} ${b.name}: ${adDate(b.startsAt)} to ${adDate(b.endsAt)} PKT (${b.state})${target}`};
 })}));
 const legend:[GanttKind,string][]=[["live","Booked, live"],["scheduled","Booked, scheduled"],["hold","On hold"],...rows.some(r=>r.bars.some(b=>b.kind==="ended"))?[["ended","Ended"] as [GanttKind,string]]:[]];
 const period=view==="month"?new Intl.DateTimeFormat("en-GB",{month:"long",year:"numeric",timeZone:"UTC"}).format(start):formatDateRange(from,to);
 const step="size-10 grid place-items-center rounded-full bg-white shadow-soft text-ink-700 hover:text-brand-800";

 return <><PageHead title="Slot calendar" crumbs={[{label:"Campaigns",href:"/admin/ads/campaigns"},{label:"Slot calendar"}]}
  desc={period+(utilisation===null?"":" · "+utilisation+"% of slot-days booked")}
  actions={user.permissions.includes("ads.manage")&&<Link href="/admin/ads/campaigns/new" prefetch={false} className={btn("primary","md","rounded-full")}><Plus className="size-4" aria-hidden/>New campaign</Link>}/>
 <div className="mb-4 flex flex-wrap items-center gap-3">
  <div className="flex items-center gap-1.5">
   <Link className={step} aria-label="Previous period" href={href({date:shift(-1)})} prefetch={false}><ChevronLeft className="size-4" aria-hidden/></Link>
   <Link className="h-10 px-4 inline-flex items-center rounded-full bg-white shadow-soft text-sm font-semibold text-ink-700 hover:text-brand-800" href={href({date:today})} prefetch={false}>Today</Link>
   <Link className={step} aria-label="Next period" href={href({date:shift(1)})} prefetch={false}><ChevronRight className="size-4" aria-hidden/></Link>
  </div>
  <PillTabs label="Calendar view" size="sm" items={[{label:"Month",href:href({view:"month"}),active:view==="month"},{label:"Week",href:href({view:"week"}),active:view==="week"}]}/>
 </div>
 <div className="mb-4"><ListFilters selects={[{key:"page",label:"Page",options:groups.slice(1).map(g=>({label:g,params:{page:g}}))}]} count={data.bookings.length} noun="bookings"/></div>
 <Gantt label={view+" booking calendar"} days={Array.from({length:count},(_,i)=>{const d=dayAt(i);return {key:d.toISOString(),label:String(d.getUTCDate()),today:d.toISOString().slice(0,10)===today};})} rows={rows} legend={legend}/>
 <p className="mt-3 text-[13px] text-ink-500">Empty rows are free to book. A slot-day counts once when any booking overlaps it, including drafts and held campaigns.</p></>;
}

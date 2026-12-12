import Link from "next/link";
import {CalendarDays,Plus} from "lucide-react";
import type {AdCampaignList as Data,AdvertisingOptions} from "@psf/contracts";
import {PageHead} from "@/components/workspace/WorkspaceKit";
import {AdCampaignList} from "@/components/workspace/AdCampaignList";
import {btn} from "@/components/ui";
import {privateApi,requireWorkspaceUser} from "@/lib/account-server";

export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const user=await requireWorkspaceUser("ads.view"),raw=await searchParams,get=(key:string)=>typeof raw[key]==="string"?raw[key] as string:"";
 const options=await privateApi<AdvertisingOptions>("/admin/ads/options");
 const pick=(key:string,allowed:string[])=>allowed.includes(get(key))?get(key):"";
 const query=new URLSearchParams();
 const put=(key:string,value:string)=>{if(value)query.set(key,value);};
 put("q",get("q").slice(0,120));put("brand",get("brand").slice(0,160));
 put("status",pick("status",["draft","scheduled","live","paused","ended","archived","deleted"]));
 put("slotKey",pick("slotKey",options.slots.map(slot=>slot.key)));
 put("sort",pick("sort",["impressions","ctr"]));
 put("ending",pick("ending",["7"]));
 put("page",/^\d{1,5}$/.test(get("page"))&&Number(get("page"))>1?get("page"):"");
 const data=await privateApi<Data>("/admin/ads/campaigns"+(query.size?"?"+query:""));
 return <>
  <PageHead title="Campaigns" desc="Ad management" actions={<>
   <Link href="/admin/ads/calendar" prefetch={false} className={btn("secondary","md","rounded-full")}><CalendarDays className="size-4" aria-hidden/>Slot calendar</Link>
   {user.permissions.includes("ads.manage")&&<Link href="/admin/ads/campaigns/new" prefetch={false} className={btn("primary","md","rounded-full")}><Plus className="size-4" aria-hidden/>New campaign</Link>}
  </>}/>
  <AdCampaignList data={data} slots={options.slots.map(({key,name})=>({key,name}))} permissions={user.permissions}/>
 </>;
}

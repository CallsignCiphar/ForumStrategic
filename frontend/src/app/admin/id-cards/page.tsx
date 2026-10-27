import type {IdCards} from "@psf/contracts";
import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import {IdCardsManager} from "@/components/workspace/IdCardsManager";
import "@/styles/id-cards.css";
type Query=Record<string,string|string[]|undefined>;
const date=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v?v:"";
export default async function Page({searchParams}:{searchParams:Promise<Query>}){
 const user=await requireWorkspaceUser("cards.view"),raw=await searchParams;
 const value=(k:string)=>typeof raw[k]==="string"?raw[k] as string:"";
 const filters={pageSize:["50","100"].includes(value("pageSize"))?value("pageSize"):"25",q:value("q").slice(0,80),status:["active","inactive"].includes(value("status"))?value("status"):"all",from:date(value("from")),to:date(value("to"))};
 if(filters.from&&filters.to&&filters.to<filters.from)filters.to="";
 const page=/^\d{1,6}$/.test(value("page"))?Math.min(100000,Math.max(1,Number(value("page")))):1;
 const initial=await privateApi<IdCards>("/admin/id-cards?"+new URLSearchParams({...filters,page:String(page)}));
 return <><div className="workspace-heading"><div><h1>ID cards</h1><p>Issue and manage PSF card verification. Card IDs and designations lock after the first scan.</p></div></div><IdCardsManager createInitially={raw.create==='1'} initial={initial} filters={filters} canManage={user.permissions.includes("cards.manage")}/></>;
}

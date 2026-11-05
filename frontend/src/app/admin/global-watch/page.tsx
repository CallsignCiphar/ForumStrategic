import Link from "next/link";
import {WorkspaceTabs} from "@/components/workspace/WorkspaceTabs";
import {GlobeStatusManager,GlobeSettingsForm} from "@/components/workspace/GlobeManager";
import type {CoverageHealthData,GlobeAdminData} from "@psf/contracts";
import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import {CoverageHealth} from "@/components/workspace/CoverageHealth";
import type {GeoLocation} from "@/components/workspace/LocationPicker";
import "@/styles/coverage-admin.css";
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 await requireWorkspaceUser("globe.manage");
 const query=await searchParams,params=new URLSearchParams();
 for(const key of ["kind","source","state","q","page"])if(typeof query[key]==="string")params.set(key,query[key]);
 const view=["health","settings"].includes(String(query.view))?String(query.view):"status";
 const tabs=<WorkspaceTabs label="Global Watch management" active={view}>{[["health","Coverage health"],["status","Status layer"],["settings","Globe settings"]].map(([key,label])=><Link key={key} href={"/admin/global-watch?view="+key} aria-current={view===key?"page":undefined}>{label}</Link>)}</WorkspaceTabs>;
 if(view!=="health"){const [data,countries]=await Promise.all([privateApi<GlobeAdminData>("/admin/globe"),privateApi<{items:GeoLocation[]}>("/locations?kind=country")]);return <><div className="workspace-heading"><div><h1>Global Watch</h1><p>Manage editorial assessments and the coverage globe.</p></div><Link className="btn btn-outline" href="/global-watch">View globe</Link></div>{tabs}{view==="status"?<GlobeStatusManager overdueOnly={query.review==='overdue'} data={data} countries={countries.items}/>:<GlobeSettingsForm initial={data.settings}/>}</>;}
 const [data,countries]=await Promise.all([privateApi<CoverageHealthData>("/admin/coverage?"+params),privateApi<{items:GeoLocation[]}>("/locations?kind=country")]);
 return <><div className="workspace-heading"><div><h1>Global Watch</h1><p>Review the places behind PSF’s published coverage.</p></div></div>{tabs}<CoverageHealth data={data} countries={countries.items}/></>;
}

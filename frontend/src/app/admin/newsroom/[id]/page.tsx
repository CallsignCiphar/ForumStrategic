import {NewsroomDetail} from '@/components/workspace/NewsroomDetail';
import {ContentAvailability} from '@/components/workspace/ContentAvailability';
import {ShareImagePanel} from '@/components/workspace/ShareImagePanel';
import Link from "next/link";
import {ContentRecovery} from "@/components/workspace/ContentRecovery";
import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { api } from "@/lib/api";
import { type LocationOption,type NewsroomRecord } from "@/components/workspace/NewsroomEditor";
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{action?:string}>}){await requireWorkspaceUser("newsroom.manage");const {id}=await params,query=await searchParams;const [data,locations,topics]=await Promise.all([privateApi<{item:NewsroomRecord}>("/admin/newsroom/"+id),privateApi<{items:LocationOption[]}>("/locations"),api.topics()]);if(data.item.status==="deleted")return <><Link className="workspace-backlink" href="/admin/newsroom?status=deleted">← Deleted newsroom posts</Link><div className="workspace-heading"><h1>{data.item.headline}</h1></div><section className="workspace-panel"><h2>Saved summary</h2><div className="newsroom-summary" dangerouslySetInnerHTML={{__html:data.item.publicSummary}}/></section><ContentRecovery id={id} state={data.item.deletion} initialAction={query.action}/></>;return <><NewsroomDetail item={data.item} locations={locations.items} topics={topics}/>{!data.item.restricted&&<ShareImagePanel id={id} kind="newsroom"/>}<ContentAvailability id={id} initial={data.item.availability} endpoint={"/admin/newsroom/"+id+"/availability"} recordLabel="newsroom post"/><ContentRecovery id={id} state={data.item.deletion} initialAction={query.action}/></>;}

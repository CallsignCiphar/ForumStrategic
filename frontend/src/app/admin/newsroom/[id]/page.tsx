import {ShareImagePanel} from '@/components/workspace/ShareImagePanel';
import Link from "next/link";
import {ContentRecovery} from "@/components/workspace/ContentRecovery";
import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { api } from "@/lib/api";
import { NewsroomEditor,type LocationOption,type NewsroomRecord } from "@/components/workspace/NewsroomEditor";
export default async function Page({params}:{params:Promise<{id:string}>}){await requireWorkspaceUser("newsroom.manage");const {id}=await params;const [data,locations,topics]=await Promise.all([privateApi<{item:NewsroomRecord}>("/admin/newsroom/"+id),privateApi<{items:LocationOption[]}>("/locations"),api.topics()]);if(data.item.status==="deleted")return <><Link className="workspace-backlink" href="/admin/newsroom?status=deleted">← Deleted newsroom posts</Link><div className="workspace-heading"><h1>{data.item.headline}</h1></div><section className="workspace-panel"><h2>Saved summary</h2><p>{data.item.summary}</p></section><ContentRecovery id={id} state={data.item.deletion}/></>;return <><NewsroomEditor key={data.item.version} item={data.item} locations={locations.items} topics={topics}/>{!data.item.restricted&&<ShareImagePanel id={id} kind="newsroom"/>}</>;}

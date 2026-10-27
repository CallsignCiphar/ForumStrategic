import Link from "next/link";
import {notFound} from "next/navigation";
import type {InboxDetail} from "@psf/contracts";
import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import {InboxThread} from "@/components/workspace/Inbox";
import "@/styles/inbox.css";
export default async function Page({params}:{params:Promise<{id:string}>}){
 const user=await requireWorkspaceUser("inbox.view"),{id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))notFound();
 const canManage=user.permissions.includes("inbox.manage"),[initial,people]=await Promise.all([privateApi<InboxDetail>("/admin/inbox/"+id),canManage?privateApi<{staff:{id:string;name:string;email:string}[]}>("/admin/inbox/staff"):Promise.resolve({staff:[]})]);
 return <>{initial.source==="advertise"&&initial.status!=="spam"&&user.permissions.includes("ads.view")&&user.permissions.includes("ads.manage")&&<div className="btn-row" style={{marginBottom:24}}><Link className="btn btn-outline" href={"/admin/ads/campaigns/new?enquiry="+initial.id}>Convert to campaign</Link></div>}<InboxThread initial={initial} canManage={canManage} staff={people.staff}/></>;
}

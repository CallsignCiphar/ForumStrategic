import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import {NotificationList,type Notices} from "@/components/workspace/Notifications";
export const metadata={title:"Notifications",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){await requireWorkspaceUser();const p=await searchParams,category=p.category||"all",state=p.state||"all";const data=await privateApi<Notices>("/me/notifications?"+new URLSearchParams({category,state,page:p.page||"1"}));return <NotificationList initial={data} category={category} state={state} base="/portal/notifications" admin={false}/>;}

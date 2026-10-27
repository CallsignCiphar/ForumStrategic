import { redirect,notFound } from "next/navigation";
import { SignupForm } from "@/components/auth/SignupForm";
import { getAccount } from "@/lib/account-server";
import { api } from "@/lib/api";
export const metadata={title:"Application status",robots:{index:false,follow:false}};
export default async function Application({searchParams}:{searchParams:Promise<{track?:string|string[]}>}){const q=await searchParams;if(q.track!==undefined&&(typeof q.track!=="string"||!["article","research"].includes(q.track)))notFound();const {applications}=await getAccount();const selected=q.track?applications.find(a=>a.track===q.track):applications.find(a=>a.status!=="approved");if(!selected){if(q.track)notFound();redirect("/portal");}if(selected.status==="approved")redirect("/portal");const topics=await api.topics();return <div className="workspace-account application-workspace"><SignupForm key={selected.track} statusOnly track={selected.track} topics={topics}/></div>;}

import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/SignupForm";
import { getAccount } from "@/lib/account-server";
import { api } from "@/lib/api";
export const metadata={title:"Your application",robots:{index:false,follow:false}};
export default async function Application({searchParams}:{searchParams:Promise<{track?:string}>}){const q=await searchParams;const {applications}=await getAccount();const selected=applications.find(a=>a.track===q.track)||applications.find(a=>a.status!=="approved");if(!selected)redirect("/portal");const topics=await api.topics();return <section className="workspace-panel workspace-account"><SignupForm statusOnly track={selected.track} topics={topics}/></section>;}

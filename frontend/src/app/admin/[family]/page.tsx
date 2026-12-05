import { notFound } from "next/navigation";
import { EditorialList } from "@/components/workspace/content/EditorialList";
import { ResearchList } from "@/components/workspace/content/ResearchList";
import { requireWorkspaceUser } from "@/lib/account-server";
import { families, type Family } from "@/lib/submissions";
import "@/styles/content-listings.css";

export default async function EditorialQueue({params,searchParams}:{params:Promise<{family:string}>;searchParams:Promise<Record<string,string|undefined>>}) {
  const {family}=await params;
  if(!families.includes(family as Family))notFound();
  const user=await requireWorkspaceUser(family+".view_all");
  if(user.permissions.includes("research.review"))notFound();
  const p=await searchParams;
  if(family==="research")return <ResearchList user={user} p={p}/>;
  return <EditorialList view={family==="reports"?"reports":"editorial"} user={user} p={p}/>;
}

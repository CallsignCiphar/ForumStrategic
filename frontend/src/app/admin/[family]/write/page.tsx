import { notFound } from "next/navigation";
import { requireWorkspaceUser,privateApi } from "@/lib/account-server";
import { api } from "@/lib/api";
import { families,type Family } from "@/lib/submissions";
import { SubmissionEditor } from "@/components/workspace/SubmissionEditor";
/** PSF desk: staff with write_direct write and publish here without using the contributor portal. */
export default async function WriteFromDesk({params}:{params:Promise<{family:string}>}){
  const {family}=await params;
  if(!families.includes(family as Family)||family==="research")notFound();
  const user=await requireWorkspaceUser(family+".write_direct");
  const [taxonomy,locations]=await Promise.all([api.taxonomy(),privateApi<{items:{id:string;name:string;countryName:string|null;region:string}[]}>("/locations")]);
  return <SubmissionEditor desk family={family as Family} userId={user.id} labels={taxonomy.contentLabels?.map(label=>label.name)} topics={taxonomy.topics} categories={family==="reports"?taxonomy.reportCategories:taxonomy.researchCategories} locations={locations.items}/>;
}

import { notFound,redirect } from "next/navigation";
import { requireWorkspaceUser,privateApi } from "@/lib/account-server";
import { api } from "@/lib/api";
import { contentFamily } from "@/lib/workspace";
import { families,type Family,type Submission } from "@/lib/submissions";
import { SubmissionEditor } from "@/components/workspace/SubmissionEditor";
export default async function ContinueDeskDraft({params}:{params:Promise<{family:string;id:string}>}){
  const {family,id}=await params;
  if(!families.includes(family as Family)||family==="research"||!/^[a-f0-9-]{36}$/.test(id))notFound();
  const user=await requireWorkspaceUser(family+".write_direct");
  const [{submission},taxonomy,locations]=await Promise.all([privateApi<{submission:Submission}>("/submissions/"+id),api.taxonomy(),privateApi<{items:{id:string;name:string;countryName:string|null;region:string}[]}>("/locations")]);
  if(submission.access!=="author"||contentFamily(submission.type)!==family)notFound();
  if(submission.status!=="draft")redirect("/admin/"+family);
  return <SubmissionEditor desk key={id} family={family as Family} userId={user.id} initial={submission} labels={taxonomy.contentLabels?.map(label=>label.name)} topics={taxonomy.topics} categories={family==="reports"?taxonomy.reportCategories:taxonomy.researchCategories} locations={locations.items}/>;
}

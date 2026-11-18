import { notFound } from "next/navigation";
import { requireWorkspaceUser,privateApi } from "@/lib/account-server";
import { api } from "@/lib/api";
import { families,type Family } from "@/lib/submissions";
import type { ResearchProfile } from "@/components/workspace/ResearchFields";
import { SubmissionEditor } from "@/components/workspace/SubmissionEditor";
export default async function New({params,searchParams}:{params:Promise<{family:string}>;searchParams:Promise<{step?:string}>}){const {family}=await params;if(!families.includes(family as Family))notFound();const user=await requireWorkspaceUser(family+".submit");const [taxonomy,locations]=await Promise.all([api.taxonomy(),privateApi<{items:{id:string;name:string;countryName:string|null;region:string}[]}>("/locations")]);const profile=family==="research"?await privateApi<ResearchProfile>("/me/profile"):undefined;const requestedStep=family==="research"?Number((await searchParams).step):1;return <SubmissionEditor initialStep={[1,2,3].includes(requestedStep)?requestedStep:1} family={family as Family} userId={user.id} profile={profile} labels={taxonomy.contentLabels?.map(label=>label.name)} topics={taxonomy.topics} categories={family==="reports"?taxonomy.reportCategories:taxonomy.researchCategories} locations={locations.items}/>;}

import {notFound} from "next/navigation";
import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import {CoauthorResponse,type CoauthorRequest} from "@/components/workspace/Coauthors";
export default async function Invitation({params}:{params:Promise<{id:string}>}){await requireWorkspaceUser("submission.own");const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))notFound();const invitation=await privateApi<CoauthorRequest>("/me/coauthors/"+id);return <CoauthorResponse initial={invitation}/>;}

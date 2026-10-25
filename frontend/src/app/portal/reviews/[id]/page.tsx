import { notFound } from "next/navigation";
import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { ReviewWorkspace,type ReviewData } from "@/components/workspace/ReviewWorkspace";
export default async function Review({params}:{params:Promise<{id:string}>}){await requireWorkspaceUser("research.review");const {id}=await params;if(! /^[a-f0-9-]{36}$/.test(id))notFound();return <ReviewWorkspace key={id} data={await privateApi<ReviewData>("/reviews/"+id)}/>;}

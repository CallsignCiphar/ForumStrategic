import {z} from "zod";import {api} from "@/server/route";import {requireUser} from "@/server/session";import {adCreativeFile} from "@/server/ad-creatives";
export const GET=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"ads.view");return adCreativeFile(req,z.uuid().parse(params.id),u);});

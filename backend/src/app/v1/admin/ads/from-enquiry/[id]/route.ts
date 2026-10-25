import {z} from "zod";import {api} from "@/server/route";import {ok} from "@/server/http";import {requireUser} from "@/server/session";import {campaignFromEnquiry} from "@/server/ads";
export const GET=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"ads.manage");return ok(await campaignFromEnquiry(u,z.uuid().parse(params.id)));});

import {z} from "zod";
import {limit} from "@/server/rate-limit";
import {api} from "@/server/route";
import {body,ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {MetadataChange,publicationMetadataView,savePublicationMetadata} from "@/server/research-publication-metadata";
export const GET=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"research.view_all");return ok(await publicationMetadataView(u,z.uuid().parse(params.id),"publication"));});
export const PUT=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"research.final_decide");await limit("publication-metadata:"+u.id,60,900);return ok(await savePublicationMetadata(req,u,z.uuid().parse(params.id),"publication",await body(req,MetadataChange)));});

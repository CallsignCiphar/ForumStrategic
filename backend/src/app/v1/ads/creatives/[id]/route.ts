import {z} from "zod";import {api} from "@/server/route";import {adCreativeFile} from "@/server/ad-creatives";
export const GET=api<{id:string}>(async(req,{params})=>adCreativeFile(req,z.uuid().parse(params.id)));

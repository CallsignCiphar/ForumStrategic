import {z} from "zod";import {api} from "@/server/route";import {adClick} from "@/server/ad-measurement";
export const GET=api<{placement:string;slide:string}>(async(req,{params})=>adClick(req,z.uuid().parse(params.placement),z.uuid().parse(params.slide),z.string().max(1000).parse(new URL(req.url).searchParams.get('token')||'')));

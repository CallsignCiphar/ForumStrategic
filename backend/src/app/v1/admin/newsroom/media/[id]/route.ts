import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {newsroomImageFile} from "@/server/newsroom-media";
export const GET=api<{id:string}>(async(req,{params})=>{await requireUser(req,"newsroom.manage");return newsroomImageFile(params.id);});

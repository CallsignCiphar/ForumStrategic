import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {NewsroomInput} from "@/server/newsroom";
import {newsroomAdminList,saveNewsroom} from "@/server/newsroom-management";
export const GET=api(async req=>{const user=await requireUser(req,"newsroom.manage");const data=await newsroomAdminList(user,new URL(req.url).searchParams);await requireUser(req,"newsroom.manage");return ok(data);});
export const POST=api(async req=>{const user=await requireUser(req,"newsroom.manage");return ok({item:await saveNewsroom(req,user,await body(req,NewsroomInput))},{status:201});});

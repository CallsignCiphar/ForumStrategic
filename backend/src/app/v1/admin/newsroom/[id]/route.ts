import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {NewsroomInput} from "@/server/newsroom";
import {newsroomAdminItem,saveNewsroom} from "@/server/newsroom-management";
export const GET=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,"newsroom.manage");return ok({item:await newsroomAdminItem(user,params.id)});});
export const PATCH=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,"newsroom.manage"),{version,...input}=await body(req,NewsroomInput.extend({version:z.number().int().positive()}));return ok({item:await saveNewsroom(req,user,input,params.id,version)});});

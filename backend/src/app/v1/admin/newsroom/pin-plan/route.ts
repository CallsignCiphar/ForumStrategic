import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {ok} from "@/server/http";
import {newsroomPinPlan} from "@/server/newsroom-management";
export const GET=api(async req=>{await requireUser(req,"newsroom.manage");const id=new URL(req.url).searchParams.get("id")||undefined;if(id)z.uuid().parse(id);return ok(await newsroomPinPlan(undefined,id));});

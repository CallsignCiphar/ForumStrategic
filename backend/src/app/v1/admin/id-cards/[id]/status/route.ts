import {z} from "zod";
import {api} from "@/server/route";
import {body,ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {limit} from "@/server/rate-limit";
import {CardStatus,setCardStatus} from "@/server/id-cards";
export const POST=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,"cards.manage");await limit("cards:write:"+user.id,60,60);return ok(await setCardStatus(req,user,z.uuid().parse(params.id),await body(req,CardStatus)));});

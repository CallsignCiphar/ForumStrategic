import {api} from "@/server/route";
import {body,ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {limit} from "@/server/rate-limit";
import {CardQuery,CardCreate,listCards,createCard} from "@/server/id-cards";
export const GET=api(async req=>{const user=await requireUser(req,"cards.view");await limit("cards:list:"+user.id,120,60);const data=await listCards(CardQuery.parse(Object.fromEntries(new URL(req.url).searchParams)));await requireUser(req,"cards.view");return ok(data);});
export const POST=api(async req=>{const user=await requireUser(req,"cards.manage");await limit("cards:write:"+user.id,60,60);const result=await createCard(req,user,await body(req,CardCreate));return ok(result,{status:result.created?201:200});});

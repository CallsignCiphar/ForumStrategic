import { z } from "zod";
import { body, bad, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { setAccountAvailability } from "@/server/account-status";
import { banAccount, BanInput } from "@/server/account-ban";
export const POST = api<{id:string}>(async(req,{params})=>{
  const d=await body(req,z.object({status:z.enum(["active","suspended","banned"]),version:z.number().int().positive(),reason:z.string().trim().max(1000).optional(),days:z.number().int().min(1).max(365).optional(),impactToken:z.string().optional(),confirmEmail:z.string().optional(),note:z.string().optional(),notify:z.boolean().optional()}));
  const actor=await requireUser(req,d.status==="banned"?"users.ban":"users.suspend"),id=z.uuid().parse(params.id);
  if(d.status==="banned")return ok(await banAccount(req,actor,id,BanInput.parse(d)));
  if(d.status!=="active"&&(!d.reason||d.reason.length<5))throw bad("Give a reason for the restriction.","reason");
  return ok(await setAccountAvailability(req,actor,id,{action:d.status==="active"?"reactivate":"deactivate",version:d.version,reason:d.reason||"",days:d.days}));
});

import { z } from "zod";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { body, ok } from "@/server/http";
import { banAccount, banImpact, BanInput } from "@/server/account-ban";
export const GET = api<{id:string}>(async(req,{params})=>ok(await banImpact(await requireUser(req,"users.ban"),z.uuid().parse(params.id))));
export const POST = api<{id:string}>(async(req,{params})=>ok(await banAccount(req,await requireUser(req,"users.ban"),z.uuid().parse(params.id),await body(req,BanInput))));

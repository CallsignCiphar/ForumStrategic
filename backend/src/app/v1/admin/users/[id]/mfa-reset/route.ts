import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {ResetMfaInput,securityPreview,resetManagedMfa} from "@/server/user-administration";
export const GET=api<{id:string}>(async(req,{params})=>{const actor=await requireUser(req,"users.edit");return ok(await securityPreview(actor,z.uuid().parse(params.id)));});
export const POST=api<{id:string}>(async(req,{params})=>{const actor=await requireUser(req,"users.edit");await limit("admin-mfa-reset:"+actor.id,10,3600);return ok(await resetManagedMfa(req,actor,z.uuid().parse(params.id),await body(req,ResetMfaInput)));});

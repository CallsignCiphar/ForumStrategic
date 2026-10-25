import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {ManagedProfileInput,managedProfile,editManagedProfile} from "@/server/user-administration";
export const GET=api<{id:string}>(async(req,{params})=>{const actor=await requireUser(req,"users.edit");return ok(await managedProfile(actor,z.uuid().parse(params.id)));});
export const PATCH=api<{id:string}>(async(req,{params})=>{const actor=await requireUser(req,"users.edit");return ok(await editManagedProfile(req,actor,z.uuid().parse(params.id),await body(req,ManagedProfileInput)));});

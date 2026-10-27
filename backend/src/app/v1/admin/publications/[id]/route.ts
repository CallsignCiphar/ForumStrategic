import {limit} from "@/server/rate-limit";
import { z } from "zod";
import { body, ok } from "@/server/http";
import { managedPublication, managePublication, PublicationAction } from "@/server/publication-management";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
export const GET=api<{id:string}>(async(req,{params})=>ok({publication:await managedPublication(await requireUser(req),z.uuid().parse(params.id))}));
export const POST=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req);await limit("publication-action:"+u.id,60,900);return ok({publication:await managePublication(req,u,z.uuid().parse(params.id),await body(req,PublicationAction))});});

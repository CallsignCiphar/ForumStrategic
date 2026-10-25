import {z} from "zod";
import {api} from "@/server/route";
import {body,ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {endGlobeStatus} from "@/server/globe-management";
export const POST=api<{id:string}>(async(req,{params})=>ok(await endGlobeStatus(req,await requireUser(req,"globe.manage"),params.id,(await body(req,z.object({version:z.number().int().positive()}))).version)));

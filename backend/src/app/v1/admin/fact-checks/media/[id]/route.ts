import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {factCheckImageFile} from "@/server/fact-checks";
export const GET=api<{id:string}>(async(req,{params})=>{await requireUser(req,"factchecks.manage");return factCheckImageFile(params.id);});

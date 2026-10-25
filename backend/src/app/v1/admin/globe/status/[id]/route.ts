import {api} from "@/server/route";
import {body,ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {saveGlobeStatus,GlobeStatusInput} from "@/server/globe-management";
export const PUT=api<{id:string}>(async(req,{params})=>ok(await saveGlobeStatus(req,await requireUser(req,"globe.manage"),await body(req,GlobeStatusInput),params.id)));

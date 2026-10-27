import {api} from "@/server/route";
import {body,ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {coverageHealthDetail,saveCoverageLocations,CoverageLocationInput} from "@/server/coverage-health";
export const GET=api<{kind:string;id:string}>(async(req,{params})=>{await requireUser(req,"globe.manage");return ok(await coverageHealthDetail(params.kind,params.id));});
export const PUT=api<{kind:string;id:string}>(async(req,{params})=>ok(await saveCoverageLocations(req,await requireUser(req,"globe.manage"),params.kind,params.id,await body(req,CoverageLocationInput))));

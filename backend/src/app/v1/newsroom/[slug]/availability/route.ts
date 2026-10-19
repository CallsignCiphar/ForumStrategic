import {api} from "@/server/route";
import {ok} from "@/server/http";
import {newsroomAvailability} from "@/server/newsroom";
export const GET=api<{slug:string}>(async(_req,{params})=>ok({state:await newsroomAvailability(params.slug)}));

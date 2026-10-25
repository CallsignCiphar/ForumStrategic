import {api} from "@/server/route";
import {ok} from "@/server/http";
import {publicGlobeConfig} from "@/server/globe-management";
export const GET=api(async()=>ok(await publicGlobeConfig()));

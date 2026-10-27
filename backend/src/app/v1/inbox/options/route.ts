import {api} from "@/server/route";
import {ok} from "@/server/http";
import {publicFormOptions} from "@/server/inbox";
export const GET=api(async()=>ok(await publicFormOptions()));

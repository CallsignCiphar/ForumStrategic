import {api} from "@/server/route";
import {ok} from "@/server/http";
import {taxonomySnapshot} from "@/server/taxonomy";
export const GET=api(async()=>ok((await taxonomySnapshot()).publicData()));

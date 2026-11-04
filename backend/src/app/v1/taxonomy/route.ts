import {researchEnabled} from "@/server/research-module";
import {api} from "@/server/route";
import {ok} from "@/server/http";
import {taxonomySnapshot} from "@/server/taxonomy";
export const GET=api(async()=>{const data=(await taxonomySnapshot()).publicData();return ok({...data,researchCategories:await researchEnabled()?data.researchCategories:[]});});

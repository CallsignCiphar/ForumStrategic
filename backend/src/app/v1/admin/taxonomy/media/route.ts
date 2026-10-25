import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {ok} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {uploadTaxonomyMedia} from "@/server/taxonomy-media";
export const POST=api(async req=>{const u=await requireUser(req,"taxonomy.manage");await limit("taxonomy:upload:"+u.id,60,3600);return ok({media:await uploadTaxonomyMedia(req,u)},{status:201});});

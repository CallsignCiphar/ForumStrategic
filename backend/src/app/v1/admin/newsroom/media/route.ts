import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {ok} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {uploadNewsroomImage} from "@/server/newsroom-media";
export const POST=api(async req=>{const user=await requireUser(req,"newsroom.manage");await limit("newsroom:image:"+user.id,60,3600);return ok({media:await uploadNewsroomImage(req,user)},{status:201});});

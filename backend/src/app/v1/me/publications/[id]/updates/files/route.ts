import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {uploadPublicationUpdateFile} from '@/server/publication-updates';
export const POST=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,'account.self');await limit('publication-update-file:'+u.id,20,3600);return ok(await uploadPublicationUpdateFile(req,u,z.uuid().parse(params.id)),{status:201});});

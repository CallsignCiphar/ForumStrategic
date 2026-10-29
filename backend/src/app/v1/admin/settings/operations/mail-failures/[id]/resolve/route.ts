import {z} from 'zod';
import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {limit} from '@/server/rate-limit';
import {ResolveExpiredMail,resolveExpiredMail} from '@/server/mail-failure-review';
export const POST=api<{id:string}>(async(req,{params})=>{const user=await requireSettingsUser(req);await limit('mail-failure-review:'+user.id,20,3600);return ok(await resolveExpiredMail(req,user,z.uuid().parse(params.id),await body(req,ResolveExpiredMail)));});

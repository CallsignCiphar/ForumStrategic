import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {ResetMfaInput,sendManagedPasswordReset} from '@/server/user-administration';

export const POST=api<{id:string}>(async(req,{params})=>{
 const actor=await requireUser(req,'users.edit');
 await limit('admin-password-reset:'+actor.id,10,3600);
 return ok(await sendManagedPasswordReset(req,actor,z.uuid().parse(params.id),await body(req,ResetMfaInput)),{status:202});
});

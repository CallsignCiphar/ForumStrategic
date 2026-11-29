import {z} from 'zod';
import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {securityPreview} from '@/server/user-administration';
import {changeManagedEmail,ManagedEmailInput} from '@/server/admin-email';
import {limit} from '@/server/rate-limit';
export const GET=api<{id:string}>(async(req,{params})=>{const actor=await requireUser(req,'users.change_email'),id=z.uuid().parse(params.id);return ok(await securityPreview(actor,id));});
export const POST=api<{id:string}>(async(req,{params})=>{const actor=await requireUser(req,'users.change_email');await limit('admin-email:'+actor.id,5,3600);return ok(await changeManagedEmail(req,actor,z.uuid().parse(params.id),await body(req,ManagedEmailInput)));});

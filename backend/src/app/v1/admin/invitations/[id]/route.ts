import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {deliverQueuedEmail} from '@/server/mail';
import {manageInvitation} from '@/server/invitations';
export const POST=api<{id:string}>(async(req,{params})=>{
 const actor=await requireUser(req,'users.create');await limit('invite:manage:'+actor.id,30,3600);
 const {action}=await body(req,z.object({action:z.enum(['resend','revoke','copy'])}).strict());
 const {mailId,...result}=await manageInvitation(req,actor,z.uuid().parse(params.id),action);if(mailId)await deliverQueuedEmail(mailId);return ok(result);
});

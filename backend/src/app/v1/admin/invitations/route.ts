import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {deliverQueuedEmail} from '@/server/mail';
import {createInvitation,invitationOptions,InvitationInput} from '@/server/invitations';
export const GET=api(async req=>ok(await invitationOptions(await requireUser(req,'users.create'))));
export const POST=api(async req=>{
 const actor=await requireUser(req,'users.create');await limit('invite:create:'+actor.id,30,3600);
 const {mailId,...result}=await createInvitation(req,actor,await body(req,InvitationInput));if(mailId)await deliverQueuedEmail(mailId);
 return ok(result,{status:result.replayed?200:201});
});

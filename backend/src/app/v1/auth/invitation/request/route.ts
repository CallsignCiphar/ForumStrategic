import {isInvitationLinkToken,invitationLinkUnavailable} from '../../../../../../../shared/auth-links';
import {z} from 'zod';
import {api} from '@/server/route';
import {body,clientIp,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {requestInvitation} from '@/server/invitations';
export const POST=api(async req=>{
 await limit('invitation:renew:'+clientIp(req),5,3600);const {token}=await body(req,z.object({token:z.string().refine(isInvitationLinkToken,invitationLinkUnavailable)}).strict());await requestInvitation(req,token);
 return ok({message:'If this invitation is eligible, PSF administrators will review your request for a new link.'},{status:202});
});

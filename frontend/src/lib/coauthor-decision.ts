import {accountApi} from './auth-client';

export function respondToCoauthorInvitation(invitation:{id:string;version:number;editRevision:number},action:'accept'|'decline') {
  return accountApi<{status:string;version:number}>(`/me/coauthors/${invitation.id}`,'POST',{
    action,version:invitation.version,editRevision:invitation.editRevision,
  });
}

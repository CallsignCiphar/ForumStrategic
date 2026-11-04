import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {ContributorTrackInput} from '@/server/contributor-applications';
import {ApplicationInfoReply,replyToApplicationInformation} from '@/server/application-information';
import {limit} from '@/server/rate-limit';
export const POST=api<{track:string}>(async(req,{params})=>{
 const actor=await requireUser(req,'account.self'),track=ContributorTrackInput.parse(params.track);
 await limit('application-info-reply:'+actor.id,30,3600);
 const input=await body(req,ApplicationInfoReply,16000);
 return ok(await replyToApplicationInformation(req,actor,track,input));
});

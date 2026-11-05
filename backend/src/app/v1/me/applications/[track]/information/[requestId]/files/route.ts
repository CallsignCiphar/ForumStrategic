import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {ok} from '@/server/http';
import {ContributorTrackInput} from '@/server/contributor-applications';
import {uploadApplicationInformationFile} from '@/server/application-information';
import {limit} from '@/server/rate-limit';
export const POST=api<{track:string;requestId:string}>(async(req,{params})=>{
 const actor=await requireUser(req,'account.self'),track=ContributorTrackInput.parse(params.track),requestId=z.uuid().parse(params.requestId);
 await limit('private-files:'+actor.id,40,3600);
 return ok(await uploadApplicationInformationFile(req,actor,track,requestId),{status:201});
});

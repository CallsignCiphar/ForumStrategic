import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {authorizedFile} from '@/server/private-files';
import {reportCover,reportCoverResponse} from '@/server/report-cover';
import {notFound} from '@/server/http';
import {limit} from '@/server/rate-limit';
export const GET=api<{id:string}>(async(req,{params})=>{
 const id=z.uuid().parse(params.id),actor=await requireUser(req),{file}=await authorizedFile(actor,id);
 if(file.purpose!=='report')throw notFound();await limit('private-report-cover:'+actor.id,120,60);
 const bytes=await reportCover(file),fresh=await authorizedFile(await requireUser(req),id);
 if(fresh.file.status!=='ready'||fresh.file.storageKey!==file.storageKey)throw notFound();return reportCoverResponse(bytes,true);
});

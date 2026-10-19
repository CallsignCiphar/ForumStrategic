import {z} from 'zod';
import {api} from '@/server/route';
import {publicDocument} from '@/server/report-files';
import {reportCover,reportCoverResponse} from '@/server/report-cover';
import {notFound,clientIp} from '@/server/http';
import {limit} from '@/server/rate-limit';
export const GET=api<{id:string}>(async(req,{params})=>{
 const id=z.uuid().parse(params.id),fileId=z.uuid().parse(new URL(req.url).searchParams.get('file'));
 const {file}=await publicDocument(fileId,id);if(file.purpose!=='report')throw notFound();
 await limit('report-cover:'+clientIp(req),240,60);const bytes=await reportCover(file);
 const fresh=await publicDocument(fileId,id);if(fresh.file.storageKey!==file.storageKey)throw notFound();return reportCoverResponse(bytes);
});

import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {bad,ok,forbidden} from '@/server/http';
import {contributorReadership} from '@/server/readership';
export const GET=api(async req=>{
 const user=await requireUser(req),params=new URL(req.url).searchParams;
 if([...params.keys()].some(key=>key!=='range')||params.getAll('range').length>1||params.has('range')&&!['30','90'].includes(params.get('range')!))throw bad('Choose a 30-day or 90-day readership period.');
 const report=await contributorReadership(user,params.get('range')==='90'?90:30),fresh=await requireUser(req);
 if(!['articles.submit','reports.submit','research.submit','submission.own'].some(p=>fresh.permissions.has(p as never)))throw forbidden();return ok(report);
});

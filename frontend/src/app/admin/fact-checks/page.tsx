import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {api} from '@/lib/api';
import {FactCheckManager} from '@/components/workspace/FactCheckManager';
import type {FactCheckAdminList} from '../../../../../shared/fact-check';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 await requireWorkspaceUser('factchecks.manage');
 const params=await searchParams,q=new URLSearchParams();
 for(const field of ['status','q','verdict','page'])if(typeof params[field]==='string')q.set(field,params[field] as string);
 q.set('pageSize','25');
 const [data,topics]=await Promise.all([privateApi<FactCheckAdminList>('/admin/fact-checks?'+q),api.topics()]);
 return <FactCheckManager data={{...data,filters:{status:q.get('status')||'',q:q.get('q')||'',verdict:q.get('verdict')||''}}} topics={topics}/>;
}

import {safeWorkspaceDateFilters} from '@/lib/workspace-date-filters';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {api} from '@/lib/api';
import {NewsroomManager} from '@/components/workspace/NewsroomManager';
import type {NewsroomAdminData,LocationOption} from '@/components/workspace/NewsroomEditor';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){await requireWorkspaceUser('newsroom.manage');const params=await searchParams,q=new URLSearchParams();for(const field of ['status','q','type','sort','region','country','topic','from','to','breaking','pinned','page','pageSize'])if(typeof params[field]==='string')q.set(field,params[field]);const dateFilters=safeWorkspaceDateFilters(q,[['from','to','Publication date']]);const [data,locations,topics]=await Promise.all([privateApi<NewsroomAdminData>('/admin/newsroom?'+dateFilters.query),privateApi<{items:LocationOption[]}>('/locations'),api.topics()]);return <><NewsroomManager data={{...data,filters:{...data.filters,from:q.get('from')||'',to:q.get('to')||''}}} topics={topics} locations={locations.items} dateErrors={dateFilters.errors}/></>;}

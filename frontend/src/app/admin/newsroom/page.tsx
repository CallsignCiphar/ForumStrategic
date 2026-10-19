import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {api} from '@/lib/api';
import {NewsroomManager} from '@/components/workspace/NewsroomManager';
import type {NewsroomAdminData,LocationOption} from '@/components/workspace/NewsroomEditor';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){await requireWorkspaceUser('newsroom.manage');const params=await searchParams,q=new URLSearchParams();for(const field of ['status','q','region','country','topic','from','to','breaking','pinned','page','pageSize'])if(typeof params[field]==='string')q.set(field,params[field]);const [data,locations,topics]=await Promise.all([privateApi<NewsroomAdminData>('/admin/newsroom?'+q),privateApi<{items:LocationOption[]}>('/locations'),api.topics()]);return <NewsroomManager data={data} topics={topics} locations={locations.items}/>;}

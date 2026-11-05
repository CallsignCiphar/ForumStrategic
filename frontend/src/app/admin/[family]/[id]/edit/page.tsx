import {notFound} from 'next/navigation';
import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {api} from '@/lib/api';
import {contentFamily} from '@/lib/workspace';
import {ManuscriptEditor,type ManuscriptEditingData} from '@/components/workspace/ManuscriptEditor';
import type {GeoLocation} from '@/components/workspace/LocationPicker';
export default async function Edit({params}:{params:Promise<{family:string;id:string}>}){
 const {family,id}=await params;if(!['articles','reports'].includes(family)||! /^[a-f0-9-]{36}$/.test(id))notFound();await requireWorkspaceUser(family+'.edit_any');
 const [data,taxonomy,locations]=await Promise.all([privateApi<ManuscriptEditingData>('/admin/submissions/'+id+'/editor'),api.taxonomy(),privateApi<{items:GeoLocation[]}>('/locations')]);
 if(contentFamily(data.submission.type)!==family)notFound();return <ManuscriptEditor initial={data} labels={taxonomy.contentLabels?.map(label=>label.name)} topics={taxonomy.topics} categories={family==='reports'?taxonomy.reportCategories:[]} locations={locations.items}/>;
}

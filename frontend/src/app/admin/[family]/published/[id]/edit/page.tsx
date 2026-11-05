import {notFound} from 'next/navigation';
import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {api} from '@/lib/api';
import type {GeoLocation} from '@/components/workspace/LocationPicker';
import {PublicationEditor,type PublicationEditingData} from '@/components/workspace/PublicationEditor';
export default async function EditPublication({params}:{params:Promise<{id:string;family:string}>}){
 const {id,family}=await params;if(!['articles','reports'].includes(family)||!/^[0-9a-f-]{36}$/.test(id))notFound();
 await requireWorkspaceUser(family+'.edit_any');const [data,taxonomy,locations]=await Promise.all([privateApi<PublicationEditingData>('/admin/publications/'+id+'/editor'),api.taxonomy(),privateApi<{items:GeoLocation[]}>('/locations')]);if(data.family!==family)notFound();
 return <PublicationEditor initial={data} labels={taxonomy.contentLabels?.map(label=>label.name)} topics={taxonomy.topics} categories={taxonomy.reportCategories} locations={locations.items}/>;
}

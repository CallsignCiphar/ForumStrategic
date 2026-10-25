import Link from 'next/link';
import {notFound} from 'next/navigation';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {UpdateRequests,type PublicationUpdates} from '@/components/workspace/UpdateRequests';
export default async function PublicationUpdatesPage({params}:{params:Promise<{id:string}>}){
 await requireWorkspaceUser();const {id}=await params;if(!/^[a-f0-9-]{36}$/i.test(id))notFound();
 const data=await privateApi<PublicationUpdates>('/me/publications/'+id+'/updates');
 return <><Link className="workspace-backlink" href={'/portal/'+data.publication.family}>← My {data.publication.family}</Link><div className="workspace-heading"><div><p className="eyebrow">Published work</p><h1>{data.publication.title}</h1></div>{data.publication.status==='published'&&<Link className="btn btn-outline" href={data.publication.url}>View publication</Link>}</div><UpdateRequests initial={data} mode="author"/></>;
}

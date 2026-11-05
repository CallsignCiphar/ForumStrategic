import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import type {GalleryDetail as Detail} from '@/lib/gallery-workspace';
import {GalleryDetail} from '@/components/gallery/GalleryDetail';
export default async function Contribution({params}:{params:Promise<{id:string}>}){const user=await requireWorkspaceUser('gallery.submit'),data=await privateApi<Detail>('/me/photos/'+(await params).id);return <GalleryDetail initial={data} user={user}/>;}

import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import type {GalleryDetail as Detail} from '@/lib/gallery-workspace';
import {GalleryDetail} from '@/components/gallery/GalleryDetail';
export default async function ReviewPhoto({params}:{params:Promise<{id:string}>}){const user=await requireWorkspaceUser('gallery.view_all'),data=await privateApi<Detail>('/admin/gallery/'+(await params).id);return <GalleryDetail initial={data} user={user} admin/>;}

import {notFound} from 'next/navigation';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import type {GalleryQueue,GalleryQuota} from '@/lib/gallery-workspace';
import {GalleryForm} from '@/components/gallery/GalleryForm';
import {PageHead} from '@/components/workspace/WorkspaceKit';
export const metadata={title:'Add a photo from the PSF desk'};
export default async function DeskPhoto(){
 const user=await requireWorkspaceUser('gallery.write_direct');if(!user.permissions.includes('gallery.view_all'))notFound();
 const queue=await privateApi<GalleryQueue>('/admin/gallery');
 return <><PageHead crumbs={[{label:'Gallery',href:'/admin/gallery'},{label:'PSF desk'}]} title="Add a photo from the PSF desk" desc="Published straight away under the credit you choose. No second review is needed."/>
  <GalleryForm desk categories={queue.uploadCategories??queue.categories} quota={{used:0,limit:9999} as unknown as GalleryQuota} credit="PSF"/></>;
}

import Link from 'next/link';
import {FolderTree,ImagePlus,Settings2} from 'lucide-react';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import type {GalleryQueue as Queue} from '@/lib/gallery-workspace';
import {AdminGalleryList,type GallerySetting} from '@/components/gallery/AdminGalleryList';
import {btn} from '@/components/ui';
import {PageHead} from '@/components/workspace/WorkspaceKit';
export default async function AdminGallery({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const user=await requireWorkspaceUser('gallery.view_all'),raw=await searchParams;
 const query=new URLSearchParams(['status','q','category','photographer','sort','page'].flatMap(key=>typeof raw[key]==='string'?[[key,raw[key] as string]]:[]));
 const settings=user.permissions.includes('settings.manage')&&(user.roles.includes('super_admin')||user.platformRoles.some(r=>r.key==='super_admin'));
 const [data,setting,applications]=await Promise.all([privateApi<Queue>('/admin/gallery?'+query),settings?privateApi<GallerySetting>('/admin/settings/gallery'):null,
  user.permissions.includes('applications.view')?privateApi<{total:number}>('/admin/contributor-applications?track=photographer&status=pending'):null]);
 return <><PageHead title="Gallery" desc="Photographer submissions. Nothing appears in the public gallery until it is approved." actions={<>{user.permissions.includes('gallery.write_direct')&&<Link href="/admin/gallery/write" className={btn('primary','md','rounded-full')}><ImagePlus className="size-4" aria-hidden/>Add photo</Link>}{user.permissions.includes('taxonomy.manage')&&<Link href="/admin/taxonomy/gallery-categories" className={btn('secondary','md','rounded-full')}><FolderTree className="size-4" aria-hidden/>Categories</Link>}{settings&&<Link href="/admin/settings?tab=gallery" className={btn('secondary','md','rounded-full')}><Settings2 className="size-4" aria-hidden/>Upload rules</Link>}</>}/>
  <AdminGalleryList data={data} permissions={user.permissions} userId={user.id} setting={setting} applicationsWaiting={applications?.total??null}/></>;
}

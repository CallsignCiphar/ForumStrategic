import Link from 'next/link';
import {FolderTree,Settings2} from 'lucide-react';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import type {GalleryQueue as Queue} from '@/lib/gallery-workspace';
import {GalleryQueue} from '@/components/gallery/GalleryQueue';
import {btn} from '@/components/ui';
import {PageHead} from '@/components/workspace/WorkspaceKit';
export default async function AdminGallery({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){const user=await requireWorkspaceUser('gallery.view_all'),raw=await searchParams,q=Object.fromEntries(['status','q','category','photographer','sort','page','from','to'].flatMap(key=>typeof raw[key]==='string'?[[key,raw[key] as string]]:[])),data=await privateApi<Queue>('/admin/gallery?'+new URLSearchParams(q));return <><PageHead title="Gallery" desc="Photographer submissions. Nothing appears in the public gallery until approved and published." actions={<>{user.permissions.includes('taxonomy.manage')&&<Link href="/admin/taxonomy/gallery-categories" className={btn('secondary','md','rounded-full')}><FolderTree className="size-4" aria-hidden/>Categories</Link>}{user.permissions.includes('settings.manage')&&<Link href="/admin/settings?tab=gallery" className={btn('secondary','md','rounded-full')}><Settings2 className="size-4" aria-hidden/>Upload rules</Link>}</>}/><GalleryQueue initial={data} admin/></>;}

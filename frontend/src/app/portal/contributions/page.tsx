import Link from 'next/link';
import {Upload} from 'lucide-react';
import type {GalleryQueue as Queue} from '@/lib/gallery-workspace';
import {privateApi} from '@/lib/account-server';
import {GalleryQueue} from '@/components/gallery/GalleryQueue';
import {PageHead} from '@/components/workspace/WorkspaceKit';
import {btn} from '@/components/ui';
export default async function Contributions({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const raw=await searchParams,q=Object.fromEntries(['status','q','category','sort','page'].flatMap(key=>typeof raw[key]==='string'?[[key,raw[key] as string]]:[])),data=await privateApi<Queue>('/me/photos?'+new URLSearchParams(q));
 return <><PageHead title="My Contributions" desc="Your photographs, their review status and how readers use them." actions={<Link prefetch={false} href="/portal/contributions/upload" className={btn('primary','md','rounded-full')}><Upload className="size-4" aria-hidden />Upload a photo</Link>}/><GalleryQueue initial={data}/></>;
}

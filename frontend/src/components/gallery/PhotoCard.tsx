import Image from 'next/image';
import Link from 'next/link';
import {Download,Eye,Maximize2} from 'lucide-react';
import type {GalleryPhotoCard} from '@psf/contracts';
export function PhotoCard({photo,onOpen,onDownload,headingLevel='h3'}:{headingLevel?:'h2'|'h3';photo:GalleryPhotoCard;onOpen?:()=>void;onDownload?:()=>void}){
 const Heading=headingLevel;
 return <article className="group flex flex-col overflow-hidden rounded-[22px] bg-white shadow-soft transition-shadow hover:shadow-lift">
  <div className="relative">
   <Link href={'/gallery/'+photo.slug} className="block" aria-label={photo.title}>
    <span className="relative block aspect-[3/2] overflow-hidden bg-brand-950"><Image unoptimized src={photo.images.thumb800||photo.images.display} alt={photo.alt} fill className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.03]"/></span>
    <span className="flex h-7 items-center gap-2 bg-brand-900 px-3 text-[11px] text-white" aria-hidden><Image src="/brand/psf-emblem-64.png" alt="" width={16} height={16}/><span className="font-serif font-semibold">Pakistan Strategic Forum</span><span className="ml-auto font-semibold text-mint-300">forumstrategic.com</span></span>
   </Link>
   <span className="absolute left-3 top-3 grid h-7 place-items-center rounded-full bg-white/95 px-2.5 text-xs font-semibold text-brand-800">{photo.category.name}</span>
   <div className="absolute right-3 top-3 flex gap-1.5 transition [@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
    {onOpen&&<button type="button" onClick={onOpen} aria-label={'Full view: '+photo.title} className="grid size-11 place-items-center rounded-full bg-white/95 text-brand-900 shadow-lift hover:bg-white"><Maximize2 className="size-4" aria-hidden/></button>}
    {onDownload&&photo.allowDownload&&<button type="button" onClick={onDownload} aria-label={'Download '+photo.title} className="grid size-11 place-items-center rounded-full bg-white/95 text-brand-900 shadow-lift hover:bg-white"><Download className="size-4" aria-hidden/></button>}
   </div>
  </div>
  <div className="flex flex-1 flex-col p-4"><Heading><Link href={'/gallery/'+photo.slug} className="line-clamp-2 break-words text-[15.5px] font-semibold leading-snug hover:text-brand-700">{photo.title}</Link></Heading>
   <div className="mt-auto flex items-center justify-between gap-3 pt-3 text-[13px] text-ink-500">
    {photo.photographer.slug?<Link href={'/photographers/'+photo.photographer.slug} className="inline-flex min-h-11 min-w-0 items-center truncate font-medium text-ink-700 hover:text-brand-700"><span className="truncate">{photo.photographer.name}</span></Link>:<span>{photo.photographer.name}</span>}
    <span className="inline-flex shrink-0 items-center gap-1 tabular-nums"><Eye className="size-3.5" aria-hidden/><span className="sr-only">Views: </span>{photo.views.toLocaleString('en-GB')}</span>
   </div>
  </div>
 </article>;
}

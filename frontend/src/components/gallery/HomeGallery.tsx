import Link from 'next/link';
import Image from 'next/image';
import {ArrowRight,Camera} from 'lucide-react';
import type {GalleryHome} from '@psf/contracts';
import {FramedPhoto} from './FramedPhoto';
export function HomeGallery({data}:{data:GalleryHome}){
 return <section className="container-site mt-14 sm:mt-20" aria-labelledby="home-gallery-title">
  <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow text-brand-600">Through the lens</p><h2 id="home-gallery-title" className="mt-2 font-serif text-[28px] font-semibold sm:text-[36px]">The photographers’ arena</h2></div><Link href="/gallery" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-800">Explore the gallery<ArrowRight className="size-4" aria-hidden/></Link></div>
  <div className="mb-5 flex gap-2 overflow-x-auto pb-1">{data.categories.map(category=><Link key={category.id} href={'/gallery?category='+category.slug} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-ink-700 shadow-soft hover:text-brand-800">{category.name}<span className="text-xs tabular-nums text-ink-500">{category.count}</span></Link>)}</div>
  <div className="grid gap-5 lg:grid-cols-12">{data.lead&&<Link href={'/gallery/'+data.lead.slug} className="group lg:col-span-7"><FramedPhoto photo={data.lead} className="rounded-3xl shadow-soft transition-shadow group-hover:shadow-lift"/><h3 className="mt-3 font-serif text-xl font-semibold leading-snug group-hover:text-brand-700 sm:text-[22px]">{data.lead.title}</h3><p className="mt-1 text-sm text-ink-500">{data.lead.photographer.name} · {data.lead.location}</p></Link>}
   <div className={data.lead?'grid content-start grid-cols-2 gap-4 lg:col-span-5':'lg:col-span-12'}>{data.recent.map(photo=><Link key={photo.slug} href={'/gallery/'+photo.slug} className="group"><span className="relative block aspect-[3/2] overflow-hidden rounded-2xl bg-brand-950 shadow-soft"><Image unoptimized src={photo.images.thumb800||photo.images.display} alt={photo.alt} fill className="object-cover transition-transform motion-safe:group-hover:scale-[1.03]"/></span><h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug group-hover:text-brand-700">{photo.title}</h3></Link>)}
    <Link href="/join/photographer" className="col-span-2 flex items-center gap-4 rounded-2xl bg-brand-800 p-5 text-white transition hover:bg-brand-700"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 text-mint-300"><Camera className="size-5" aria-hidden/></span><span className="min-w-0 flex-1"><span className="block font-semibold">Share your photographs</span><span className="mt-1 block text-sm text-white/75">Apply as a photographer and publish with your name</span></span><ArrowRight className="size-5 shrink-0" aria-hidden/></Link>
   </div>
  </div>
 </section>;
}

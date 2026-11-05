import Link from 'next/link';
import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {cache} from 'react';
import {CalendarDays,Download,Eye,MapPin} from 'lucide-react';
import {api,ApiRequestError} from '@/lib/api';
import {shareMetadata} from '@/lib/share-metadata';
import {siteUrl} from '@/lib/site';
import {formatShortDate} from '@/lib/format';
import {JsonLd} from '@/components/JsonLd';
import {Breadcrumbs} from '@/components/PageParts';
import {ShareMenu} from '@/components/ShareMenu';
import {FramedPhoto} from '@/components/gallery/FramedPhoto';
import {PhotoActions} from '@/components/gallery/PhotoActions';
import {PhotoCard} from '@/components/gallery/PhotoCard';
const load=cache(async(slug:string)=>{try{return await api.galleryPhoto(slug);}catch(error){if(error instanceof ApiRequestError&&[404,410].includes(error.status))notFound();throw error;}});
export const dynamic='force-dynamic';
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{return shareMetadata('gallery',(await params).slug);}
export default async function PhotoPage({params}:Props){
 const {photo:p,related}=await load((await params).slug),url=siteUrl('/gallery/'+p.slug);
 return <><div className="container-site pt-5 sm:pt-8"><Breadcrumbs items={[{name:'Home',href:'/'},{name:'Gallery',href:'/gallery'},{name:p.category.name,href:'/gallery?category='+p.category.slug},{name:p.title,href:'/gallery/'+p.slug}]}/></div>
  <div className="container-site mt-5 grid items-start gap-6 lg:grid-cols-12 lg:gap-8"><div className="min-w-0 lg:col-span-8"><FramedPhoto photo={p} priority className="shadow-lift sm:rounded-3xl"/></div>
   <aside className="min-w-0 space-y-4 lg:sticky lg:top-28 lg:col-span-4"><div className="rounded-3xl bg-white p-5 shadow-soft sm:p-6"><Link href={'/gallery?category='+p.category.slug} className="text-xs font-bold uppercase tracking-wider text-brand-600">{p.category.name}</Link><h1 className="mt-2 break-words font-serif text-[26px] font-semibold leading-tight tracking-[-0.01em] sm:text-[30px]">{p.title}</h1><p className="mt-3 break-words text-[15.5px] leading-relaxed text-ink-600">{p.caption}</p><div className="mt-5"><PhotoActions photo={p}/></div>
    <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">{[[MapPin,'Location',p.location],[CalendarDays,'Taken',p.takenOn?formatShortDate(p.takenOn):'—'],[Eye,'Views',p.views.toLocaleString('en-GB')],[Download,'Downloads',p.downloads.toLocaleString('en-GB')]].map(([I,label,value])=>{const Icon=I as typeof Eye;return <div key={label as string} className="rounded-2xl bg-canvas p-3"><dt className="flex items-center gap-1.5 text-ink-500"><Icon className="size-3.5" aria-hidden/>{label as string}</dt><dd className="mt-1 break-words font-semibold tabular-nums">{value as string}</dd></div>;})}</dl>
    <ul className="mt-4 flex flex-wrap gap-1.5" role="list" aria-label="Tags">{p.tags.map(tag=><li key={tag}><Link href={'/gallery?tag='+encodeURIComponent(tag)} className="inline-flex min-h-11 items-center rounded-full bg-mint-100 px-3 text-sm font-medium text-brand-800">{tag}</Link></li>)}</ul>
    <div className="mt-5 border-t border-line pt-5"><p className="mb-2 text-sm font-semibold">Share this photograph</p><ShareMenu url={url} title={p.title}/></div>
   </div><div className="rounded-3xl bg-white p-5 shadow-soft"><p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Photographer</p>{p.photographer.slug?<Link href={'/photographers/'+p.photographer.slug} className="mt-2 inline-flex min-h-11 items-center font-serif text-xl font-semibold text-brand-800 hover:underline">{p.photographer.name}</Link>:<p className="mt-2 font-serif text-xl font-semibold">{p.photographer.name}</p>}<p className="mt-3 text-sm leading-relaxed text-ink-600">Copyright remains with the photographer. The public download includes their credit and the PSF frame.</p></div></aside>
  </div>
  {related.length>0&&<section className="container-site mt-14"><h2 className="mb-5 font-serif text-[28px] font-semibold">More in {p.category.name}</h2><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{related.map(photo=><PhotoCard key={photo.slug} photo={photo}/>)}</div></section>}
  <JsonLd data={{'@context':'https://schema.org','@type':'ImageObject',name:p.title,description:p.metaDescription||p.caption,contentUrl:p.images.display,caption:p.caption,keywords:p.tags.join(', '),contentLocation:p.location,dateCreated:p.takenOn,datePublished:p.publishedAt,creator:{'@type':'Person',name:p.photographer.name,...p.photographer.slug?{url:siteUrl('/photographers/'+p.photographer.slug)}:{}},creditText:p.photographer.name+' / Pakistan Strategic Forum',width:p.originalWidth,height:p.originalHeight}}/>
 </>;
}

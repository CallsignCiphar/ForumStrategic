import Link from 'next/link';
import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {cache} from 'react';
import {CalendarDays,Camera,Download,Eye,MapPin,Tag} from 'lucide-react';
import {api,ApiRequestError} from '@/lib/api';
import {shareMetadata} from '@/lib/share-metadata';
import {siteUrl} from '@/lib/site';
import {formatShortDate} from '@/lib/format';
import {JsonLd} from '@/components/JsonLd';
import {Breadcrumbs} from '@/components/PageParts';
import {CopyLink} from '@/components/CopyLink';
import {Avatar} from '@/components/ui';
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
 const photographer=p.photographer.slug,profileHref=photographer?'/photographers/'+photographer:null;
 const others=photographer?await api.gallery({photographer,pageSize:'4'}).catch(()=>null):null;
 const more=others?.items.filter(photo=>photo.slug!==p.slug).slice(0,3)||[];
 const categoryHref='/gallery?category='+p.category.slug;
 const inCategory=related.filter(photo=>!more.some(item=>item.slug===photo.slug));
 return <><div className="container-site pt-5 sm:pt-8"><Breadcrumbs items={[{name:'Home',href:'/'},{name:'Gallery',href:'/gallery'},{name:p.category.name,href:'/gallery?category='+p.category.slug},{name:p.title,href:'/gallery/'+p.slug}]}/></div>
  <div className="container-site mt-5 grid items-start gap-6 lg:grid-cols-12 lg:gap-8"><div className="min-w-0 lg:col-span-8"><FramedPhoto photo={p} priority className="shadow-lift sm:rounded-[24px]"/></div>
   <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:col-span-4"><div className="rounded-[24px] bg-white p-5 shadow-soft sm:p-6"><Link href={'/gallery?category='+p.category.slug} className="text-xs font-bold uppercase tracking-wider text-brand-600">{p.category.name}</Link><h1 className="mt-2 break-words font-serif text-[26px] font-semibold leading-tight tracking-[-0.01em] sm:text-[30px]">{p.title}</h1><p className="mt-3 break-words text-[15.5px] leading-relaxed text-ink-600">{p.caption}</p><div className="mt-5 flex flex-wrap items-start gap-2"><PhotoActions photo={p}/><CopyLink url={url}/></div>
    <dl className="mt-5 grid grid-cols-2 gap-3 text-[13.5px]">{[[MapPin,'Location',p.location],[CalendarDays,'Taken',p.takenOn?formatShortDate(p.takenOn):'—'],[Eye,'Views',p.views.toLocaleString('en-GB')],[Download,'Downloads',p.downloads.toLocaleString('en-GB')]].map(([I,label,value])=>{const Icon=I as typeof Eye;return <div key={label as string} className="rounded-2xl bg-canvas p-3"><dt className="flex items-center gap-1.5 text-ink-500"><Icon className="size-3.5" aria-hidden/>{label as string}</dt><dd className="mt-0.5 break-words font-semibold tabular-nums">{value as string}</dd></div>;})}</dl>
    <ul className="mt-4 flex flex-wrap gap-1.5" role="list" aria-label="Tags">{p.tags.map(tag=><li key={tag}><Link href={'/gallery?tag='+encodeURIComponent(tag)} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-mint-100 px-3 text-[13px] font-semibold text-brand-800"><Tag className="size-3" aria-hidden/>{tag}</Link></li>)}</ul>
    <p className="mt-4 text-[12.5px] text-ink-500">Published <time dateTime={p.publishedAt}>{formatShortDate(p.publishedAt)}</time>. Downloads carry the Pakistan Strategic Forum frame and the photographer credit.</p>
   </div><div className="rounded-[24px] bg-white p-5 shadow-soft">
    <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-500"><Camera className="size-3.5" aria-hidden/>Photographer</p>
    <div className="flex min-w-0 items-center gap-3"><Avatar initials={p.photographer.initials} size={48}/>{profileHref?<Link className="font-semibold text-ink-900 hover:text-brand-700" href={profileHref}>{p.photographer.name}</Link>:<p className="font-semibold">{p.photographer.name}</p>}</div>
    <p className="mt-3 text-sm leading-relaxed text-ink-600">Copyright remains with the photographer.</p>
   </div><div className="rounded-[24px] bg-white p-5 shadow-soft"><p className="mb-2 text-sm font-semibold">Share this photograph</p><ShareMenu url={url} title={p.title}/></div></aside>
  </div>
  {profileHref&&more.length>0&&<section className="container-site mt-14"><div className="mb-5 flex items-end justify-between gap-3"><h2 className="font-serif text-[26px] font-semibold sm:text-[30px]">More from {p.photographer.name}</h2><Link href={profileHref} className="shrink-0 text-sm font-semibold text-brand-700">View profile</Link></div><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{more.map(photo=><PhotoCard key={photo.slug} photo={photo}/>)}</div></section>}
  {inCategory.length>0&&<section className="container-site mt-12"><div className="mb-5 flex items-end justify-between gap-3"><h2 className="font-serif text-[26px] font-semibold sm:text-[30px]">More in {p.category.name}</h2><Link href={categoryHref} className="shrink-0 text-sm font-semibold text-brand-700">See all</Link></div><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{inCategory.map(photo=><PhotoCard key={photo.slug} photo={photo}/>)}</div></section>}
  <JsonLd data={{'@context':'https://schema.org','@type':'ImageObject',name:p.title,description:p.metaDescription||p.caption,contentUrl:p.images.display,caption:p.caption,keywords:p.tags.join(', '),contentLocation:p.location,dateCreated:p.takenOn,datePublished:p.publishedAt,creator:{'@type':'Person',name:p.photographer.name,...p.photographer.slug?{url:siteUrl('/photographers/'+p.photographer.slug)}:{}},creditText:p.photographer.name+' / Pakistan Strategic Forum',width:p.originalWidth,height:p.originalHeight}}/>
 </>;
}

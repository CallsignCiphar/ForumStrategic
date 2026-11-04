import Image from 'next/image';
import {cache} from 'react';
import {notFound,permanentRedirect} from 'next/navigation';
import type {Metadata} from 'next';
import {Download,Eye,Images,Mail} from 'lucide-react';
import {api,ApiRequestError} from '@/lib/api';
import {shareMetadata} from '@/lib/share-metadata';
import {Breadcrumbs} from '@/components/PageParts';
import {Avatar,Cover} from '@/components/ui';
import {GalleryBrowser} from '@/components/gallery/GalleryBrowser';
export const dynamic='force-dynamic';
const load=cache(async(slug:string)=>{try{return await api.photographer(slug);}catch(error){if(error instanceof ApiRequestError&&[404,410].includes(error.status))notFound();throw error;}});
type Props={params:Promise<{slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
export async function generateMetadata({params}:Props):Promise<Metadata>{return shareMetadata('photographer',(await params).slug);}
export default async function PhotographerPage({params,searchParams}:Props){const p=await load((await params).slug);if(p.redirect)permanentRedirect('/photographers/'+p.redirect);const raw=await searchParams,q=Object.fromEntries(['category','q','tag','sort','page'].flatMap(key=>typeof raw[key]==='string'?[[key,raw[key] as string]]:[])),feed=await api.gallery({...q,photographer:p.slug}),cover=p.cover||feed.items[0]?.images.thumb1200||feed.items[0]?.images.display;
 return <><section className="sm:container-site sm:pt-5"><div className="relative overflow-hidden bg-white shadow-soft sm:rounded-[32px]"><div className="relative h-36 bg-brand-950 sm:h-56">{cover?<Image unoptimized src={cover} alt="" fill priority className="object-cover"/>:<Cover seed={60} kind="waves" dark className="absolute inset-0"/>}<span className="absolute inset-0 bg-linear-to-t from-brand-950/40 to-transparent"/></div>
  <div className="relative -mt-12 px-5 pb-8 sm:-mt-14 sm:px-10">{p.photo?<Image unoptimized src={p.photo} alt="" width={104} height={104} className="size-[104px] rounded-full object-cover shadow-lift ring-4 ring-white"/>:<Avatar initials={p.initials} size={104} className="shadow-lift ring-4 ring-white"/>}
   <div className="mt-4 grid items-end gap-6 lg:grid-cols-12"><div className="lg:col-span-7"><p className="eyebrow text-brand-600">Photographer</p><h1 className="mt-1 break-words font-serif text-[32px] font-semibold leading-tight tracking-[-0.02em] sm:text-[44px]">{p.name}</h1>{p.since&&<p className="mt-2 text-sm text-ink-500">Contributing since {new Date(p.since).toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'Asia/Karachi'})}</p>}{p.bio&&<p className="mt-4 max-w-2xl break-words text-[17px] leading-relaxed text-ink-600">{p.bio}</p>}{p.fullBio&&<p className="mt-4 max-w-2xl whitespace-pre-line break-words text-base leading-relaxed text-ink-600">{p.fullBio}</p>}
    <div className="mt-5 flex flex-wrap gap-2">{p.links.map(link=><a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 items-center rounded-full bg-canvas px-4 text-sm font-semibold hover:bg-mint-100 hover:text-brand-800">{link.label}<span className="sr-only"> (opens in a new tab)</span></a>)}{p.email&&<a href={'mailto:'+p.email} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-canvas px-4 text-sm font-semibold hover:bg-mint-100"><Mail className="size-4" aria-hidden/>Email</a>}</div>
   </div><dl className="grid grid-cols-3 gap-3 lg:col-span-5">{[[Images,p.counts.photos,'Photos'],[Eye,p.counts.views,'Views'],[Download,p.counts.downloads,'Downloads']].map(([I,value,label])=>{const Icon=I as typeof Eye;return <div key={label as string} className="rounded-2xl bg-canvas p-3 text-center sm:p-4"><Icon className="mx-auto size-5 text-brand-600" aria-hidden/><dd className="mt-2 font-serif text-[22px] font-semibold tabular-nums sm:text-2xl">{(value as number).toLocaleString('en-GB')}</dd><dt className="text-xs text-ink-500">{label as string}</dt></div>;})}</dl></div>
  </div></div></section><div className="container-site mt-6"><Breadcrumbs items={[{name:'Home',href:'/'},{name:'Gallery',href:'/gallery'},{name:p.name,href:'/photographers/'+p.slug}]}/></div><section className="container-site mt-6"><h2 className="mb-5 font-serif text-[28px] font-semibold">Published photos</h2><GalleryBrowser feed={feed}/></section></>;
}

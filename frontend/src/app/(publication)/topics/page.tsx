import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import Link from 'next/link';
import {ArrowRight,BookOpen,Globe,Hash,Landmark,Shield} from 'lucide-react';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {Cover,SectionHeader} from '@/components/ui';
import {StaticImage} from '@/components/StaticImage';
import {api} from '@/lib/api';
import {formatShortDate} from '@/lib/format';
import {topicHref,contentHref} from '@/lib/site';
export const revalidate=300;
export const generateMetadata=()=>pageMetadata('topics');
export default async function TopicsPage(){
 const [page,topics,catalogue]=await Promise.all([sitePage('topics'),api.topics(),api.topicDirectory()]),v=pageValues(page),icons={defence:Shield,geopolitics:Globe,'national-affairs':Landmark,history:BookOpen},max=Math.max(1,...topics.map(t=>catalogue.topics[t.slug]?.count||0));
 const tagCounts = new Map<string, number>();
 for (const item of topics.flatMap(t => catalogue.topics[t.slug]?.recent || [])) {
   for (const tag of new Set(item.tags || [])) tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
 }
 const tags = [...tagCounts].sort(([first, a], [second, b]) => b - a || first.localeCompare(second)).slice(0, 12);
 return <><PageHero art={11} crumbs={[{name:'Home',href:'/'},{name:'Topics',href:'/topics'}]} eyebrow={v.text('eyebrow')||'Browse'} title={v.text('title')} accent={v.text('accent')} lede={v.text('lede')} illustration={<div className="rounded-3xl bg-white/10 ring-1 ring-white/15 backdrop-blur-sm p-5"><p className="text-sm font-semibold text-white">Items per topic</p><ul className="mt-4 space-y-3" role="list">{topics.map(topic=>{const count=catalogue.topics[topic.slug]?.count||0;return <li key={topic.slug} className="text-sm"><div className="flex justify-between gap-3 text-white/85"><span>{topic.name}</span><span className="tabular-nums">{count}</span></div><div className="mt-1.5 h-2 rounded-full bg-white/10" role="meter" aria-label={topic.name+' publications'} aria-valuemin={0} aria-valuemax={max} aria-valuenow={count}><div className="h-2 rounded-full bg-mint-300" style={{width:`${count/max*100}%`}}/></div></li>;})}</ul></div>}/>
 <section className="container-site mt-8 sm:mt-10 grid md:grid-cols-2 gap-4 sm:gap-5" aria-label="Topic desks">{topics.map((topic,i)=>{const summary=catalogue.topics[topic.slug],items=summary?.recent||[],count=summary?.count||0,Icon=icons[topic.slug as keyof typeof icons]||Globe,image=topic.hero;return <article key={topic.slug} className="card card-hover group relative overflow-hidden flex flex-col">
  <div className="relative h-32 sm:h-36 flex items-end p-5">{image?<StaticImage src={image.url} alt="" fill sizes="(max-width:767px) 100vw, 600px" className="object-cover transition-transform duration-500 group-hover:scale-105"/>:<Cover seed={80+i} dark className="absolute inset-0"/>}<span className="absolute inset-0 bg-linear-to-t from-brand-950/90 to-brand-950/10"/><span className="relative flex items-center gap-3 text-white"><span className="size-11 rounded-2xl bg-white/15 grid place-items-center shrink-0">{topic.icon?<StaticImage src={topic.icon.url} alt="" width={28} height={28} className="size-7 object-contain"/>:<Icon className="size-6" aria-hidden/>}</span><span><h2 className="font-serif text-[26px] font-semibold leading-none text-white">{topic.name}</h2><span className="block mt-1.5 text-sm text-white/75">{count} {count===1?'piece':'pieces'}</span></span></span></div>
  <div className="p-4 sm:p-5 flex flex-col gap-3.5 flex-1">
   {topic.description&&<p className="text-[15px] leading-relaxed text-ink-600 line-clamp-3">{topic.description}</p>}
   <ul className="relative z-10 flex flex-wrap gap-1.5" role="list" aria-label={topic.name+' sections'}>{topic.subtopics.filter(sub=>sub.active!==false).map(sub=><li key={sub.slug}><Link href={topicHref(topic.slug,sub.slug)} className="min-h-8 px-3 inline-flex items-center gap-1.5 rounded-[6px] bg-brand-50 text-brand-800 text-[13px] font-semibold hover:bg-brand-100">{sub.icon&&<StaticImage src={sub.icon.url} alt="" width={20} height={20} className="size-4 object-contain"/>}{sub.name}</Link></li>)}</ul>
   {items.length>0&&<ul className="relative z-10 divide-y divide-line border-t border-line" role="list" aria-label={'Recent '+topic.name.toLowerCase()+' coverage'}>{items.slice(0,2).map(item=><li key={item.slug}><Link href={contentHref(item)} className="group/read block py-2.5"><span className="flex flex-wrap items-center gap-x-2 text-[11px] font-bold uppercase tracking-[0.06em] text-brand-700">{item.publicationLabel||item.format}<span className="font-medium normal-case tracking-normal text-ink-500">{formatShortDate(item.publishedAt)}</span></span><span className="mt-0.5 block font-semibold leading-snug text-ink-900 group-hover/read:text-brand-700 line-clamp-2">{item.title}</span><span className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700">Read {(item.publicationLabel||item.format||'article').toLowerCase()}<ArrowRight className="size-3.5 transition-transform group-hover/read:translate-x-0.5" aria-hidden/></span></Link></li>)}</ul>}
   <Link href={topicHref(topic.slug)} className="mt-auto inline-flex items-center justify-between min-h-11 gap-3 px-4 rounded-xl bg-canvas font-semibold text-brand-800 group-hover:bg-brand-50 after:absolute after:inset-0 after:content-['']">Go to {topic.name}<ArrowRight className="size-4 shrink-0" aria-hidden/></Link>
  </div></article>;})}</section>
 {tags.length > 0 && <section className="container-site mt-10 sm:mt-14" aria-labelledby="trending-tags">
   <SectionHeader headingId="trending-tags" eyebrow="Popular" title="Trending tags" />
   <div className="flex flex-wrap gap-2.5">{tags.map(([tag]) => <Link key={tag} href={"/search?" + new URLSearchParams({tag})}
     className="min-h-10 px-4 inline-flex items-center gap-1.5 rounded-[6px] bg-white ring-1 ring-line text-[14px] font-semibold text-ink-700 hover:text-brand-800 hover:shadow-lift">
       <Hash className="size-4 text-brand-500" aria-hidden />{tag}
     </Link>)}</div>
 </section>}
 </>;
}

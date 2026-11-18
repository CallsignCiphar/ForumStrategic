import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import Link from 'next/link';
import {ArrowRight,BookOpen,Globe,Hash,Landmark,Shield} from 'lucide-react';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {Cover,SectionHeader} from '@/components/ui';
import {StaticImage} from '@/components/StaticImage';
import {api} from '@/lib/api';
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
 <section className="container-site mt-10 sm:mt-14 grid md:grid-cols-2 gap-5 sm:gap-6" aria-label="Topic desks">{topics.map((topic,i)=>{const summary=catalogue.topics[topic.slug],items=summary?.recent||[],count=summary?.count||0,Icon=icons[topic.slug as keyof typeof icons]||Globe,image=topic.hero;return <article key={topic.slug} className="card overflow-hidden flex flex-col"><Link href={topicHref(topic.slug)} className="group relative h-44 sm:h-52 flex items-end p-6">{image?<StaticImage src={image.url} alt="" fill sizes="(max-width:767px) 100vw, 600px" className="object-cover transition-transform duration-500 group-hover:scale-105"/>:<Cover seed={80+i} dark className="absolute inset-0"/>}<span className="absolute inset-0 bg-linear-to-t from-brand-950/90 to-brand-950/10"/><span className="relative flex items-center gap-3 text-white"><span className="size-12 rounded-2xl bg-white/15 grid place-items-center shrink-0">{topic.icon?<StaticImage src={topic.icon.url} alt="" width={28} height={28} className="size-7 object-contain"/>:<Icon className="size-6" aria-hidden/>}</span><span><h2 className="font-serif text-[28px] font-semibold leading-none text-white">{topic.name}</h2><span className="block mt-1.5 text-sm text-white/75">{count} {count===1?'piece':'pieces'}</span></span></span></Link><div className="p-5 sm:p-6 flex flex-col gap-5 flex-1"><p className="text-ink-600">{topic.description}</p><ul className="flex flex-wrap gap-2" role="list" aria-label={topic.name+' sections'}>{topic.subtopics.filter(sub=>sub.active!==false).map(sub=><li key={sub.slug}><Link href={topicHref(topic.slug,sub.slug)} className="min-h-9 px-3.5 inline-flex items-center gap-2 rounded-full bg-brand-50 text-brand-800 text-sm font-medium hover:bg-brand-100">{sub.icon&&<StaticImage src={sub.icon.url} alt="" width={20} height={20} className="size-5 object-contain"/>}{sub.name}</Link></li>)}</ul>{items.length>0&&<ul className="divide-y divide-line" role="list" aria-label={'Recent '+topic.name.toLowerCase()+' coverage'}>{items.slice(0,2).map(item=><li key={item.slug}><Link href={contentHref(item)} className="block py-3 font-medium leading-snug hover:text-brand-700">{item.title}</Link></li>)}</ul>}<Link href={topicHref(topic.slug)} className="mt-auto inline-flex items-center justify-between min-h-12 gap-3 px-4 rounded-xl bg-canvas font-semibold text-brand-800 hover:bg-brand-50">Go to {topic.name}<ArrowRight className="size-4 shrink-0" aria-hidden/></Link></div></article>;})}</section>
 {tags.length > 0 && <section className="container-site mt-14 sm:mt-20" aria-labelledby="trending-tags">
   <SectionHeader headingId="trending-tags" eyebrow="Popular" title="Trending tags" />
   <div className="flex flex-wrap gap-2.5">{tags.map(([tag]) => <Link key={tag} href={"/search?" + new URLSearchParams({tag})}
     className="min-h-10 px-4 inline-flex items-center gap-1.5 rounded-full bg-white shadow-soft text-[15px] font-medium text-ink-700 hover:text-brand-800 hover:shadow-lift">
       <Hash className="size-4 text-brand-500" aria-hidden />{tag}
     </Link>)}</div>
 </section>}
 </>;
}

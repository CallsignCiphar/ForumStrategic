import {listingCanonicalPath} from '@/lib/listing-metadata';
import {PublicAd} from './PublicAd';
import type {Topic} from '@psf/contracts';
import Link from 'next/link';
import {api} from '@/lib/api';
import {loadBrowse,hasBrowseFilters,type BrowseParams} from '@/lib/public-browse';
import {topicHref} from '@/lib/site';
import {breadcrumbSchema,browseCollectionSchema,graph} from '@/lib/schema';
import {JsonLd} from './JsonLd';
import {type Crumb} from './PageParts';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {PublicBrowse} from './PublicBrowse';
export async function TopicView({topic,subSlug,query}:{topic:Topic;subSlug?:string;query:BrowseParams}){
 const sub=subSlug?topic.subtopics.find(s=>s.slug===subSlug):undefined,href=topicHref(topic.slug,sub?.slug),locked:Record<string,string>={topic:topic.slug,...sub?{subtopic:sub.slug}:{}};
 const catalogue=await loadBrowse(query,locked),key=sub?'subtopic_featured:'+topic.slug+'/'+sub.slug:'topic_featured:'+topic.slug;
 const featured=!catalogue.error&&!hasBrowseFilters(catalogue.values,locked)&&catalogue.data.page===1?(await api.featured([key]).catch(()=>null))?.slots[key]?.[0]:null;
 const crumbs:Crumb[]=[{name:'Home',href:'/'},{name:'Topics',href:'/topics'},{name:topic.name,href:topicHref(topic.slug)},...sub?[{name:sub.name,href}]:[]],hero=sub?.hero||topic.hero;
 return <><PageHero backgroundImage={hero||undefined} collection crumbs={crumbs} eyebrow={sub?topic.name:undefined} title={sub?sub.name:topic.name} lede={sub?sub.description:topic.description} metadata={!catalogue.error&&!hasBrowseFilters(catalogue.values,locked)?`${new Intl.NumberFormat("en-GB").format(catalogue.data.total)} ${catalogue.data.total===1?"publication":"publications"}`:undefined}>
 {topic.subtopics.some(s=>s.active!==false)&&<ul className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 sm:mx-0 sm:px-0 pb-1" role="list" aria-label={topic.name+' sections'}><li className="shrink-0"><Link className={'min-h-11 px-4 inline-flex items-center rounded-full text-sm font-medium transition '+(!sub?'bg-white text-brand-900':'bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15')} href={topicHref(topic.slug)} aria-current={!sub?'page':undefined}>All {topic.name}</Link></li>{topic.subtopics.filter(s=>s.active!==false).map(s=><li key={s.slug} className="shrink-0"><Link href={topicHref(topic.slug,s.slug)} aria-current={s.slug===sub?.slug?'page':undefined} className={'min-h-11 px-4 inline-flex items-center rounded-full text-sm font-medium transition '+(s.slug===sub?.slug?'bg-white text-brand-900':'bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15')}>{s.name}</Link></li>)}</ul>}
 </PageHero><div className="container page-body"><PublicBrowse path={href} {...catalogue} locked={locked} topics={[topic]} featured={featured} afterFeatured={<PublicAd key={href} slotKey="topic_banner" topic={topic.slug} subtopic={sub?.slug}/>}/></div>
 <JsonLd data={graph(browseCollectionSchema(sub?sub.name+' — '+topic.name:topic.name,sub?.description??topic.description,listingCanonicalPath(href,query,locked),catalogue.data.items),breadcrumbSchema(crumbs))}/></>;
}

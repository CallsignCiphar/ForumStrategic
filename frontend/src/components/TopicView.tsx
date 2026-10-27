import {listingCanonicalPath} from '@/lib/listing-metadata';
import {PublicAd} from './PublicAd';
import type {Topic} from '@psf/contracts';
import Link from 'next/link';
import {StaticImage as Image} from './StaticImage';
import {api} from '@/lib/api';
import {loadBrowse,hasBrowseFilters,type BrowseParams} from '@/lib/public-browse';
import {topicHref} from '@/lib/site';
import {breadcrumbSchema,browseCollectionSchema,graph} from '@/lib/schema';
import {JsonLd} from './JsonLd';
import {PageHero,type Crumb} from './PageParts';
import {PublicBrowse} from './PublicBrowse';
export async function TopicView({topic,subSlug,query}:{topic:Topic;subSlug?:string;query:BrowseParams}){
 const sub=subSlug?topic.subtopics.find(s=>s.slug===subSlug):undefined,href=topicHref(topic.slug,sub?.slug),locked:Record<string,string>={topic:topic.slug,...sub?{subtopic:sub.slug}:{}};
 const [catalogue,mostRead]=await Promise.all([loadBrowse(query,locked),api.mostRead({topic:topic.slug,...sub?{subtopic:sub.slug}:{}}).catch(()=>({items:[]}))]),key=sub?'subtopic_featured:'+topic.slug+'/'+sub.slug:'topic_featured:'+topic.slug;
 const featured=!catalogue.error&&!hasBrowseFilters(catalogue.values,locked)&&catalogue.data.page===1?(await api.featured([key]).catch(()=>null))?.slots[key]?.[0]:null;
 const crumbs:Crumb[]=[{name:'Home',href:'/'},{name:'Topics',href:'/topics'},{name:topic.name,href:topicHref(topic.slug)},...sub?[{name:sub.name,href}]:[]],hero=sub?.hero||topic.hero;
 return <><PageHero collection crumbs={crumbs} eyebrow={sub?topic.name:undefined} title={sub?sub.name:topic.name} lede={sub?sub.description:topic.description} metadata={!catalogue.error&&!hasBrowseFilters(catalogue.values,locked)?`${new Intl.NumberFormat("en-GB").format(catalogue.data.total)} ${catalogue.data.total===1?"publication":"publications"}`:undefined}>
 {topic.subtopics.some(s=>s.active!==false)&&<ul className="chips chips-dark" role="list" aria-label={topic.name+' sections'}><li><Link className="chip" href={topicHref(topic.slug)} aria-current={!sub?'page':undefined}>All {topic.name}</Link></li>{topic.subtopics.filter(s=>s.active!==false).map(s=><li key={s.slug}><Link className="chip" href={topicHref(topic.slug,s.slug)} aria-current={s.slug===sub?.slug?'page':undefined}>{s.name}</Link></li>)}</ul>}
 {hero&&<Image className="category-hero-image" src={hero.url} alt={hero.alt} width={hero.width} height={hero.height} sizes="(max-width:767px) 100vw, 1200px" priority/>}
 </PageHero><div className="container page-body"><PublicBrowse path={href} {...catalogue} locked={locked} topics={[topic]} featured={featured} mostRead={mostRead.items} mostReadTitle={'Most read in '+(sub?.name||topic.name)} afterFeatured={<PublicAd slotKey="topic_banner"/>}/></div>
 <JsonLd data={graph(browseCollectionSchema(sub?sub.name+' — '+topic.name:topic.name,sub?.description??topic.description,listingCanonicalPath(href,query,locked),catalogue.data.items),breadcrumbSchema(crumbs))}/></>;
}

import {listingCanonicalPath} from '@/lib/listing-metadata';
import {listingMetadata} from '@/lib/listing-metadata';
import {StaticImage as Image} from './StaticImage';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {api} from '@/lib/api';
import {loadBrowse,hasBrowseFilters,type BrowseParams} from '@/lib/public-browse';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {PublicBrowse} from './PublicBrowse';
import {JsonLd} from './JsonLd';
import {breadcrumbSchema,browseCollectionSchema,graph} from '@/lib/schema';
export async function sectionCategoryMetadata(path:string,query:BrowseParams={}){const result=await api.taxonomyResolve(path),c=result.category;return c?listingMetadata(c.path,query,{title:c.seoTitle||c.name,description:c.seoDescription||c.description,alternates:{canonical:c.path}},{kind:c.kind==='report_category'?'report':'research',category:c.slug}):{};}
export async function SectionCategoryView({path,kind,query}:{path:string;kind:'report'|'research';query:BrowseParams}){
 const result=await api.taxonomyResolve(path),category=result.category;if(result.state!=='available'||!category)notFound();
 const slug=category.path.split('/category/')[1],locked={kind,category:slug},[taxonomy,topics,catalogue]=await Promise.all([api.taxonomy(),api.topics(),loadBrowse(query,locked)]);
 const categories=kind==='report'?taxonomy.reportCategories:taxonomy.researchCategories,children=categories.filter(c=>c.parentId===category.id),parent=categories.find(c=>c.id===category.parentId),hub=kind==='report'?'/reports':'/research',label=kind==='report'?'Reports':'Research';
 const mostRead=kind==='research'?await api.mostRead({kind:'research',category:slug}).catch(()=>({items:[]})):{items:[]};
 const featured=kind==='report'&&!catalogue.error&&!hasBrowseFilters(catalogue.values,locked)&&catalogue.data.page===1?(await api.featured(['report_category_featured:'+slug]).catch(()=>null))?.slots['report_category_featured:'+slug]?.[0]:null;
 const crumbs=[{name:'Home',href:'/'},{name:label,href:hub},...parent?[{name:parent.name,href:parent.path}]:[],{name:category.name,href:category.path}];
 return <><PageHero collection crumbs={crumbs} eyebrow={'PSF '+label} title={category.name} lede={category.description}>{category.hero&&<Image className="category-hero-image" src={category.hero.url} alt={category.hero.alt} width={category.hero.width} height={category.hero.height} sizes="(max-width:767px) 100vw, 1200px" priority/>}{children.length>0&&<ul role="list" className="chips">{children.map(c=><li key={c.id}><Link className="chip" href={c.path}>{c.name}</Link></li>)}</ul>}</PageHero>
 <div className="container page-body"><PublicBrowse path={category.path} {...catalogue} locked={locked} topics={topics} featured={featured} featuredTitle={kind==='report'?'Featured report':undefined} mostRead={mostRead.items} mostReadTitle={kind==='research'?'Most read in '+category.name:undefined} coverageMap={kind==='research'}/></div><JsonLd data={graph(browseCollectionSchema(category.name,category.description,listingCanonicalPath(category.path,query,locked),catalogue.data.items),breadcrumbSchema(crumbs))}/></>;
}
